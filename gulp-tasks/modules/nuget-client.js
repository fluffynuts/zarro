"use strict";
(function () {
    // The part of a NuGet (v3) client which zarro needs: find a package at a source and download it, laid out as
    // <output>/<Id>.<version>/ (the same as nuget.exe's `install`).
    const path = require("path"), fs = require("fs"), AdmZip = require("adm-zip"), { mkdir, rm, writeFile } = require("yafs"), ZarroError = requireModule("zarro-error"), debug = requireModule("debug")(__filename), { resolveNugetSourceUrl } = requireModule("nuget-sources"), defaultTimeoutMs = 60000;
    const searchUrlCache = new Map();
    const readJson = r => r.json(), readBuffer = async (r) => Buffer.from(await r.arrayBuffer());
    // the timeout covers the body as well as the headers: a source which stalls half way through hangs no one
    async function fetchFrom(what, url, read, timeoutMs) {
        try {
            const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
            if (!response.ok) {
                throw Object.assign(new Error(response.statusText || `status ${response.status}`), { statusCode: response.status });
            }
            return await read(response);
        }
        catch (e) {
            const err = e;
            if (err.name === "TimeoutError" || err.name === "AbortError") {
                throw new ZarroError(`Timed out after ${timeoutMs / 1000}s reading ${what} at ${url}`);
            }
            const status = err.statusCode
                ? ` (HTTP ${err.statusCode})`
                : "";
            throw new ZarroError(`Unable to read ${what} at ${url}${status}: ${err.message || e}`);
        }
    }
    // nuget.exe's `install` accepts a package id with the version on the end, eg 'nunit.consolerunner.3.22.0'
    function resolvePackageIdentifier(identifier) {
        if (identifier.packageId && identifier.version) {
            return { ...identifier };
        }
        const parts = (identifier.packageId || "").split(".");
        if (parts.length < 4) {
            return { ...identifier };
        }
        const lastThree = parts.slice(parts.length - 3);
        return lastThree.every(p => !isNaN(parseInt(p)))
            ? { packageId: parts.slice(0, parts.length - 3).join("."), version: lastThree.join(".") }
            : { ...identifier };
    }
    // NuGet's rules for comparing versions: case doesn't matter, build metadata (+x) doesn't count, leading zeros don't
    // count, and a missing or zero revision is the same as none (3.22 is 3.22.0 is 3.22.0.0)
    function normaliseVersion(version) {
        const withoutMetadata = version.trim().split("+")[0], dash = withoutMetadata.indexOf("-"), core = dash < 0
            ? withoutMetadata
            : withoutMetadata.slice(0, dash), prerelease = dash < 0
            ? ""
            : withoutMetadata.slice(dash + 1).toLowerCase(), numbers = core.split(".").map(p => /^\d+$/.test(p) ? parseInt(p, 10) : NaN);
        if (numbers.length > 4 || numbers.some(isNaN)) {
            return version.trim().toLowerCase();
        }
        while (numbers.length < 3) {
            numbers.push(0);
        }
        if (numbers.length === 4 && numbers[3] === 0) {
            numbers.pop();
        }
        return `${numbers.join(".")}${prerelease ? `-${prerelease}` : ""}`;
    }
    // checked before anything is written: a package which tries to write outside the target writes nothing at all
    async function extractNupkg(nupkg, targetFolder) {
        const root = path.resolve(targetFolder), files = new AdmZip(nupkg).getEntries().filter(e => !e.isDirectory), targets = files.map(entry => {
            const target = path.resolve(root, entry.entryName);
            if (!target.startsWith(root + path.sep)) {
                throw new ZarroError(`Refusing to extract '${entry.entryName}': it would be written outside ${root}`);
            }
            return { entry, target };
        });
        for (const { entry, target } of targets) {
            await mkdir(path.dirname(target));
            await writeFile(target, entry.getData());
        }
    }
    class NugetClient {
        constructor(source, options) {
            var _a;
            this._source = source;
            this._options = options;
            this._timeoutMs = (_a = options === null || options === void 0 ? void 0 : options.timeoutMs) !== null && _a !== void 0 ? _a : defaultTimeoutMs;
        }
        async findPackage(identifier) {
            const { packageId, version } = resolvePackageIdentifier(identifier), sourceUrl = await resolveNugetSourceUrl(this._source, this._options), searchUrl = await this.searchUrlFor(sourceUrl), 
            // pre-releases are left out of a search unless it asks for them
            asksForPrerelease = !!version && version.includes("-"), queryUrl = `${searchUrl}?q=${encodeURIComponent(`packageId:${packageId}`)}${asksForPrerelease ? "&prerelease=true" : ""}`;
            debug(`looking for ${packageId} ${version !== null && version !== void 0 ? version : "(latest)"} at ${queryUrl}`);
            const found = await fetchFrom("the NuGet search results", queryUrl, readJson, this._timeoutMs), data = (found.data || []).find((d) => `${d.id}`.toLowerCase() === packageId.toLowerCase());
            if (!data) {
                return undefined;
            }
            const wanted = normaliseVersion(version !== null && version !== void 0 ? version : data.version), versionData = data.versions.find((v) => normaliseVersion(v.version) === wanted);
            if (!versionData) {
                return undefined;
            }
            return {
                id: data.id,
                currentVersion: data.version,
                version: versionData.version,
                description: data.description,
                summary: data.summary,
                title: data.title,
                iconUrl: data.iconUrl,
                licenseUrl: data.licenseUrl,
                projectUrl: data.projectUrl,
                tags: data.tags,
                authors: data.authors,
                totalDownloads: data.totalDownloads,
                downloads: versionData.downloads,
                verified: data.verified,
                indexUrl: versionData["@id"]
            };
        }
        async downloadPackage(options) {
            var _a;
            const info = await this.findPackage(options), resolved = resolvePackageIdentifier(options);
            if (!info) {
                const sourceUrl = await resolveNugetSourceUrl(this._source, this._options), versionInfo = resolved.version
                    ? ` version '${resolved.version}'`
                    : "";
                throw new ZarroError(`Package '${resolved.packageId}'${versionInfo} was not found at ${sourceUrl}`);
            }
            const registration = await fetchFrom("the package registration", info.indexUrl, readJson, this._timeoutMs), fullName = `${info.id}.${info.version}`, outDir = path.join((_a = options.output) !== null && _a !== void 0 ? _a : process.cwd(), fullName);
            debug(`downloading ${fullName}`);
            // Fetched, and unpacked beside it, before anything is removed: what was installed before is only replaced by a
            // package which has arrived whole and been accepted
            const nupkg = await fetchFrom("the package", registration.packageContent, readBuffer, this._timeoutMs), staging = `${outDir}.downloading`;
            await rm(staging);
            await mkdir(staging);
            try {
                await writeFile(path.join(staging, `${fullName}.nupkg`), nupkg);
                await extractNupkg(nupkg, staging);
                await rm(outDir);
                await fs.promises.rename(staging, outDir);
            }
            finally {
                await rm(staging);
            }
            return { ...info, fullName, fullPath: outDir };
        }
        async searchUrlFor(sourceUrl) {
            const cached = searchUrlCache.get(sourceUrl);
            if (cached) {
                return cached;
            }
            const index = await fetchFrom("the NuGet service index", sourceUrl, readJson, this._timeoutMs), searchService = (index.resources || []).find((r) => r["@type"] === "SearchQueryService");
            if (!searchService) {
                throw new ZarroError(`The NuGet service index at ${sourceUrl} has no search service: only NuGet v3 sources can be used`);
            }
            searchUrlCache.set(sourceUrl, searchService["@id"]);
            return searchService["@id"];
        }
    }
    module.exports = {
        NugetClient,
        extractNupkg
    };
})();
