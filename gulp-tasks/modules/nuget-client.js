"use strict";
(function () {
    // The part of a NuGet (v3) client which zarro needs: find a package at a source and download it, laid out as
    // <output>/<Id>.<version>/ (the same as nuget.exe's `install`).
    const path = require("path"), bent = require("bent"), AdmZip = require("adm-zip"), { folderExists, mkdir, rm, writeFile } = require("yafs"), ZarroError = requireModule("zarro-error"), debug = requireModule("debug")(__filename), { resolveNugetSourceUrl } = requireModule("nuget-sources"), getJson = bent("json"), getBuffer = bent("buffer");
    const searchUrlCache = new Map();
    async function fetchFrom(what, url, get) {
        try {
            return await get(url);
        }
        catch (e) {
            const err = e, status = err.statusCode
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
            this._source = source;
            this._options = options;
        }
        async findPackage(identifier) {
            const { packageId, version } = resolvePackageIdentifier(identifier), sourceUrl = await resolveNugetSourceUrl(this._source, this._options), searchUrl = await this.searchUrlFor(sourceUrl), queryUrl = `${searchUrl}?q=${encodeURIComponent(`packageId:${packageId}`)}`;
            debug(`looking for ${packageId} ${version !== null && version !== void 0 ? version : "(latest)"} at ${queryUrl}`);
            const found = await fetchFrom("the NuGet search results", queryUrl, getJson), data = (found.data || []).find((d) => `${d.id}`.toLowerCase() === packageId.toLowerCase());
            if (!data) {
                return undefined;
            }
            const versionData = data.versions.find((v) => v.version === (version !== null && version !== void 0 ? version : data.version));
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
            const registration = await fetchFrom("the package registration", info.indexUrl, getJson), fullName = `${info.id}.${info.version}`, outDir = path.join((_a = options.output) !== null && _a !== void 0 ? _a : process.cwd(), fullName);
            if (await folderExists(outDir)) {
                await rm(outDir);
            }
            await mkdir(outDir);
            debug(`downloading ${fullName}`);
            const nupkg = await fetchFrom("the package", registration.packageContent, getBuffer);
            await writeFile(path.join(outDir, `${fullName}.nupkg`), nupkg);
            await extractNupkg(nupkg, outDir);
            return { ...info, fullName, fullPath: outDir };
        }
        async searchUrlFor(sourceUrl) {
            const cached = searchUrlCache.get(sourceUrl);
            if (cached) {
                return cached;
            }
            const index = await fetchFrom("the NuGet service index", sourceUrl, getJson), searchService = (index.resources || []).find((r) => r["@type"] === "SearchQueryService");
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
