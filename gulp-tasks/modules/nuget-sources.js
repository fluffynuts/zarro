"use strict";
(function () {
    // Works out which NuGet (v3) source to use from a name or an url, the way NuGet does: the NuGet.Config files from
    // the start folder upwards, nearest first, then the user's own.
    const fs = require("fs"), os = require("os"), path = require("path"), parseXml = requireModule("parse-xml"), ZarroError = requireModule("zarro-error"), defaultNugetSourceUrl = "https://api.nuget.org/v3/index.json", defaultSourceName = "nuget.org";
    function userConfigFolders() {
        if (os.platform() === "win32") {
            return process.env.APPDATA
                ? [path.join(process.env.APPDATA, "NuGet")]
                : [];
        }
        const home = os.homedir();
        return [
            path.join(home, ".nuget", "NuGet"),
            path.join(home, ".config", "NuGet")
        ];
    }
    // the spellings NuGet looks for: probed one by one, as listing the folders on the way up (a big temp or source folder, the
    // root of a drive) to find one file is a lot of reading for nothing
    const configFileNames = ["NuGet.Config", "nuget.config", "NuGet.config"];
    function findConfigIn(folder) {
        return configFileNames
            .map(name => path.join(folder, name))
            .find(candidate => fs.existsSync(candidate));
    }
    function foldersFrom(start) {
        const result = [];
        let current = path.resolve(start);
        while (true) {
            result.push(current);
            const parent = path.dirname(current);
            if (parent === current) {
                return result;
            }
            current = parent;
        }
    }
    async function readConfig(file) {
        var _a, _b;
        let doc;
        try {
            doc = await parseXml(fs.readFileSync(file, "utf8"));
        }
        catch (e) {
            throw new ZarroError(`Unable to read the NuGet config at ${file}: ${e.message}`);
        }
        const packageSources = (_b = (_a = doc === null || doc === void 0 ? void 0 : doc.configuration) === null || _a === void 0 ? void 0 : _a.packageSources) === null || _b === void 0 ? void 0 : _b[0];
        const adds = (packageSources && typeof packageSources === "object" ? packageSources.add : undefined) || [];
        return {
            file,
            clearsEarlierSources: !!(packageSources && typeof packageSources === "object" && packageSources.clear),
            sources: adds
                .filter((a) => { var _a, _b; return ((_a = a === null || a === void 0 ? void 0 : a.$) === null || _a === void 0 ? void 0 : _a.key) && ((_b = a === null || a === void 0 ? void 0 : a.$) === null || _b === void 0 ? void 0 : _b.value); })
                .map((a) => ({ key: a.$.key, value: a.$.value }))
        };
    }
    function isHttpUrl(s) {
        try {
            const protocol = new URL(s).protocol;
            return protocol === "http:" || protocol === "https:";
        }
        catch (e) {
            return false;
        }
    }
    async function resolveNugetSourceUrl(nameOrUrl, options) {
        var _a, _b;
        if (!nameOrUrl) {
            return defaultNugetSourceUrl;
        }
        if (isHttpUrl(nameOrUrl)) {
            return nameOrUrl;
        }
        const folders = foldersFrom((_a = options === null || options === void 0 ? void 0 : options.startFolder) !== null && _a !== void 0 ? _a : process.cwd())
            .concat((_b = options === null || options === void 0 ? void 0 : options.userConfigFolders) !== null && _b !== void 0 ? _b : userConfigFolders()), files = folders
            .map(findConfigIn)
            .filter((f) => !!f)
            .filter((f, i, all) => all.indexOf(f) === i), wanted = nameOrUrl.toLowerCase(), consulted = [];
        for (const file of files) {
            const config = await readConfig(file);
            consulted.push(file);
            const match = config.sources.find((s) => s.key.toLowerCase() === wanted);
            if (match) {
                return match.value;
            }
            if (config.clearsEarlierSources) {
                break;
            }
        }
        if (wanted === defaultSourceName) {
            return defaultNugetSourceUrl;
        }
        const looked = consulted.length
            ? `looked at: ${consulted.join(", ")}`
            : "there are no NuGet.Config files";
        throw new ZarroError(`NuGet source '${nameOrUrl}' is not defined in any NuGet.Config (${looked}). ` +
            `Add it with: dotnet nuget add source <url> --name ${nameOrUrl}`);
    }
    module.exports = {
        defaultNugetSourceUrl,
        resolveNugetSourceUrl
    };
})();
