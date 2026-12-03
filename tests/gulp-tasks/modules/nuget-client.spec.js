"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const path = __importStar(require("path"));
const child_process_1 = require("child_process");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const yafs_1 = require("yafs");
const filesystem_sandbox_1 = require("filesystem-sandbox");
const should_skip_slow_network_tests_1 = require("../../test-helpers/should-skip-slow-network-tests");
describe(`nuget-client`, () => {
    const AdmZip = require("adm-zip"), { NugetClient, extractNupkg } = requireModule("nuget-client");
    afterAll(async () => {
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    function nupkgWith(entries) {
        const zip = new AdmZip();
        for (const [name, contents] of Object.entries(entries)) {
            zip.addFile(name, Buffer.from(contents));
        }
        return zip.toBuffer();
    }
    // adm-zip tidies up a name like ../x when one is added, so a hostile archive is made by changing the name, which is in the
    // archive twice (local header and central directory), to one of the same length
    function nupkgWithHostileEntry() {
        const buffer = nupkgWith({ "xx/escaped.txt": "gotcha" }), from = Buffer.from("xx/escaped.txt"), to = Buffer.from("../escaped.txt");
        for (let at = buffer.indexOf(from); at >= 0; at = buffer.indexOf(from, at + from.length)) {
            to.copy(buffer, at);
        }
        return buffer;
    }
    describe(`extracting a package`, () => {
        it(`should write every file, creating folders as required`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), nupkg = nupkgWith({
                "pkg.nuspec": "<package />",
                "tools/net8.0/tool.dll": "dll",
                "tools/readme.txt": "read me"
            });
            // Act
            await extractNupkg(nupkg, sandbox.fullPathFor("out"));
            // Assert
            expect(await sandbox.readTextFile("out/pkg.nuspec"))
                .toEqual("<package />");
            expect(await sandbox.readTextFile("out/tools/net8.0/tool.dll"))
                .toEqual("dll");
            expect(await sandbox.readTextFile("out/tools/readme.txt"))
                .toEqual("read me");
        });
        it(`should refuse an entry which would be written outside the target folder, and write nothing`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create();
            // Act
            const error = await extractNupkg(nupkgWithHostileEntry(), sandbox.fullPathFor("out")).then(() => undefined, (e) => e);
            // Assert
            expect(error === null || error === void 0 ? void 0 : error.constructor.name)
                .toEqual("ZarroError");
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toEqual(`Refusing to extract '../escaped.txt': it would be written outside ${sandbox.fullPathFor("out")}`);
            expect(await sandbox.fileExists("escaped.txt"))
                .toBeFalse();
        });
    });
    // A NuGet source made up of what `fetch` is told to answer, so what happens when it is slow, down or has no such
    // version can be seen without a network.
    describe(`against a source made up for the test`, () => {
        let fetchSpy;
        let sourceCount = 0;
        afterEach(() => {
            fetchSpy === null || fetchSpy === void 0 ? void 0 : fetchSpy.mockRestore();
        });
        function json(body, status = 200, statusText = "OK") {
            return new Response(JSON.stringify(body), { status, statusText, headers: { "content-type": "application/json" } });
        }
        function fakeSource(options = {}) {
            var _a, _b;
            // a url of its own each time: the client remembers where the search service of a source is
            const host = `https://source-${++sourceCount}.example`, packageId = (_a = options.packageId) !== null && _a !== void 0 ? _a : "Fake.Pkg", versions = (_b = options.versions) !== null && _b !== void 0 ? _b : ["3.22.0"], requested = [], hang = (init) => new Promise((_, reject) => {
                var _a;
                (_a = init === null || init === void 0 ? void 0 : init.signal) === null || _a === void 0 ? void 0 : _a.addEventListener("abort", () => { var _a; return reject((_a = init.signal) === null || _a === void 0 ? void 0 : _a.reason); });
            });
            fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
                var _a, _b;
                const url = `${input}`;
                requested.push(url);
                if (url === `${host}/v3/index.json`) {
                    return options.hangOn === "index"
                        ? hang(init)
                        : options.indexStatus
                            ? json({}, options.indexStatus, "Not Found")
                            : json({ version: "3.0.0", resources: [{ "@id": `${host}/search`, "@type": "SearchQueryService" }] });
                }
                if (url.startsWith(`${host}/search?`)) {
                    return options.hangOn === "search"
                        ? hang(init)
                        : json({
                            data: [{
                                    id: packageId,
                                    version: (_a = versions.filter(v => !v.includes("-")).slice(-1)[0]) !== null && _a !== void 0 ? _a : versions[0],
                                    versions: versions.map(v => ({ version: v, downloads: 1, "@id": `${host}/registration/${v}.json` }))
                                }]
                        });
                }
                if (url.startsWith(`${host}/registration/`)) {
                    return options.hangOn === "registration"
                        ? hang(init)
                        : json({ packageContent: `${host}/package/${url.split("/").pop().replace(/\.json$/, "")}.nupkg` });
                }
                if (url.startsWith(`${host}/package/`)) {
                    if (options.hangOn === "package") {
                        return hang(init);
                    }
                    return options.nupkgStatus
                        ? new Response("nope", { status: options.nupkgStatus, statusText: "Server Error" })
                        : new Response(new Uint8Array((_b = options.nupkg) !== null && _b !== void 0 ? _b : nupkgWith({ "pkg.nuspec": "<package />", "tools/tool.dll": "dll" })));
                }
                return new Response("not found", { status: 404, statusText: "Not Found" });
            });
            return { url: `${host}/v3/index.json`, requested };
        }
        it.each([
            ["the NuGet service index", "index"],
            ["the NuGet search results", "search"],
            ["the package registration", "registration"],
            ["the package", "package"]
        ])(`should say which request timed out, rather than wait for ever: %s`, async (what, stage) => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), source = fakeSource({ hangOn: stage }), sut = new NugetClient(source.url, { timeoutMs: 50 });
            // Act
            const error = await sut.downloadPackage({ packageId: "Fake.Pkg", output: sandbox.path }).then(() => undefined, (e) => e);
            // Assert
            expect(error === null || error === void 0 ? void 0 : error.constructor.name)
                .toEqual("ZarroError");
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toMatch(new RegExp(`^Timed out after 0\\.05s reading ${what} at https://source-\\d+\\.example/`));
        });
        it(`should leave what was installed before as it was when the download fails`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), source = fakeSource({ nupkgStatus: 500 }), sut = new NugetClient(source.url);
            await sandbox.writeFile("Fake.Pkg.3.22.0/tools/tool.dll", "the one which works");
            // Act
            const error = await sut.downloadPackage({ packageId: "Fake.Pkg", output: sandbox.path }).then(() => undefined, (e) => e);
            // Assert
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toContain("(HTTP 500)");
            expect(await sandbox.readTextFile("Fake.Pkg.3.22.0/tools/tool.dll"))
                .toEqual("the one which works");
        });
        it(`should leave what was installed before as it was when the new package is refused`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), source = fakeSource({ nupkg: nupkgWithHostileEntry() }), sut = new NugetClient(source.url);
            await sandbox.writeFile("Fake.Pkg.3.22.0/tools/tool.dll", "the one which works");
            // Act
            const error = await sut.downloadPackage({ packageId: "Fake.Pkg", output: sandbox.path }).then(() => undefined, (e) => e);
            // Assert
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toContain("would be written outside");
            expect(await sandbox.readTextFile("Fake.Pkg.3.22.0/tools/tool.dll"))
                .toEqual("the one which works");
        });
        it(`should leave no half-installed folder behind when the new package is refused`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), source = fakeSource({ nupkg: nupkgWithHostileEntry() }), sut = new NugetClient(source.url);
            // Act
            await sut.downloadPackage({ packageId: "Fake.Pkg", output: sandbox.path }).then(() => undefined, () => undefined);
            // Assert
            expect(await (0, yafs_1.ls)(sandbox.path, { recurse: false, entities: yafs_1.FsEntities.folders, fullPaths: false }))
                .toEqual([]);
        });
        it(`should replace what was installed before, once the new package has arrived`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), source = fakeSource(), sut = new NugetClient(source.url);
            await sandbox.writeFile("Fake.Pkg.3.22.0/stale.txt", "left over");
            // Act
            await sut.downloadPackage({ packageId: "Fake.Pkg", output: sandbox.path });
            // Assert
            expect(await sandbox.fileExists("Fake.Pkg.3.22.0/stale.txt"))
                .toBeFalse();
            expect(await sandbox.readTextFile("Fake.Pkg.3.22.0/tools/tool.dll"))
                .toEqual("dll");
        });
        describe(`finding a version`, () => {
            const searchUrls = (source) => source.requested.filter(u => u.includes("/search?"));
            it.each([
                ["3.22", "3.22.0"],
                ["3.22.0.0", "3.22.0"],
                ["03.022.0", "3.22.0"],
                ["2.0.0.1", "2.0.0.1"],
                ["1.0.0-BETA.1", "1.0.0-beta.1"],
                ["1.0.0-beta.1+build.5", "1.0.0-beta.1"]
            ])(`should find %p however it is written, as the source spells it (%p)`, async (asked, spelling) => {
                // Arrange
                const source = fakeSource({ versions: ["3.22.0", "2.0.0.1", "1.0.0-beta.1"] }), sut = new NugetClient(source.url);
                // Act
                const result = await sut.findPackage({ packageId: "Fake.Pkg", version: asked });
                // Assert
                expect(result === null || result === void 0 ? void 0 : result.version)
                    .toEqual(spelling);
            });
            it(`should not mistake 2.0.0 for 2.0.0.1`, async () => {
                // Arrange
                const source = fakeSource({ versions: ["2.0.0.1"] }), sut = new NugetClient(source.url);
                // Act
                const result = await sut.findPackage({ packageId: "Fake.Pkg", version: "2.0.0" });
                // Assert
                expect(result)
                    .toBeUndefined();
            });
            it(`should ask for pre-releases to be searched when the version asked for is one`, async () => {
                // Arrange
                const source = fakeSource({ versions: ["1.0.0-beta.1"] }), sut = new NugetClient(source.url);
                // Act
                await sut.findPackage({ packageId: "Fake.Pkg", version: "1.0.0-beta.1" });
                // Assert
                expect(searchUrls(source))
                    .toHaveLength(1);
                expect(searchUrls(source)[0])
                    .toContain("&prerelease=true");
            });
            it.each(["3.22.0", undefined])(`should not search pre-releases when the version asked for (%p) isn't one`, async (asked) => {
                // Arrange
                const source = fakeSource({ versions: ["3.22.0"] }), sut = new NugetClient(source.url);
                // Act
                await sut.findPackage({ packageId: "Fake.Pkg", version: asked });
                // Assert
                expect(searchUrls(source)[0])
                    .not.toContain("prerelease");
            });
        });
        it(`should say what the source answered when it says no`, async () => {
            // Arrange
            const source = fakeSource({ indexStatus: 404 }), sut = new NugetClient(source.url);
            // Act
            const error = await sut.findPackage({ packageId: "Fake.Pkg" }).then(() => undefined, (e) => e);
            // Assert
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toEqual(`Unable to read the NuGet service index at ${source.url} (HTTP 404): Not Found`);
        });
    });
    if ((0, should_skip_slow_network_tests_1.shouldSkipSlowNetworkTests)()) {
        it(`skipping the tests which use nuget.org`, () => {
            expect(true).toBeTrue();
        });
        return;
    }
    describe(`against nuget.org`, () => {
        const packageId = "NUnit.ConsoleRunner", knownVersion = "3.22.0";
        it(`should find a package at an exact version`, async () => {
            // Arrange
            const sut = new NugetClient();
            // Act
            const result = await sut.findPackage({ packageId, version: knownVersion });
            // Assert
            expect(result === null || result === void 0 ? void 0 : result.id)
                .toEqual(packageId);
            expect(result === null || result === void 0 ? void 0 : result.version)
                .toEqual(knownVersion);
        });
        it(`should find the latest version of a package`, async () => {
            // Arrange
            const sut = new NugetClient();
            // Act
            const result = await sut.findPackage({ packageId });
            // Assert
            expect(result === null || result === void 0 ? void 0 : result.id)
                .toEqual(packageId);
            expect(result === null || result === void 0 ? void 0 : result.version)
                .toEqual(result === null || result === void 0 ? void 0 : result.currentVersion);
        });
        it(`should find and download a pre-release when asked for that version`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), sut = new NugetClient();
            // Act
            const result = await sut.downloadPackage({ packageId, version: "3.12.0-beta1", output: sandbox.path });
            // Assert
            expect(result.version)
                .toEqual("3.12.0-beta1");
            expect(await sandbox.fileExists(`${packageId}.3.12.0-beta1/${packageId}.3.12.0-beta1.nupkg`))
                .toBeTrue();
        });
        it(`should find a package whatever the case of its id`, async () => {
            // Arrange
            const sut = new NugetClient();
            // Act
            const result = await sut.findPackage({ packageId: packageId.toLowerCase(), version: knownVersion });
            // Assert
            expect(result === null || result === void 0 ? void 0 : result.id)
                .toEqual(packageId);
        });
        it(`should find nothing for a package which isn't there`, async () => {
            // Arrange
            const sut = new NugetClient();
            // Act
            const result = await sut.findPackage({ packageId: "this.package.does.not.exist.zarro" });
            // Assert
            expect(result)
                .toBeUndefined();
        });
        it(`should say, rather than quietly do nothing, when asked to download a package which isn't there`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), sut = new NugetClient();
            // Act
            const error = await sut.downloadPackage({ packageId: "this.package.does.not.exist.zarro", output: sandbox.path })
                .then(() => undefined, (e) => e);
            // Assert
            expect(error === null || error === void 0 ? void 0 : error.constructor.name)
                .toEqual("ZarroError");
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toEqual(`Package 'this.package.does.not.exist.zarro' was not found at https://api.nuget.org/v3/index.json`);
        });
        it(`should say which version isn't there`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), sut = new NugetClient();
            // Act
            const error = await sut.downloadPackage({ packageId, version: "0.0.0-nope", output: sandbox.path })
                .then(() => undefined, (e) => e);
            // Assert
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toEqual(`Package '${packageId}' version '0.0.0-nope' was not found at https://api.nuget.org/v3/index.json`);
        });
        it(`should download a package into <Id>.<version> under the output folder, with the nupkg and its contents`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), sut = new NugetClient();
            // Act
            const result = await sut.downloadPackage({ packageId, version: knownVersion, output: sandbox.path });
            // Assert
            const folder = `${packageId}.${knownVersion}`;
            expect(result.fullPath)
                .toEqual(path.join(sandbox.path, folder));
            expect(await sandbox.fileExists(`${folder}/${folder}.nupkg`))
                .toBeTrue();
            expect(await sandbox.fileExists(`${folder}/${packageId}.nuspec`))
                .toBeTrue();
            const tools = await (0, yafs_1.ls)(result.fullPath, { recurse: true, entities: yafs_1.FsEntities.files, fullPaths: false });
            expect(tools.some((f) => f.replace(/\\/g, "/").startsWith("tools/")))
                .toBeTrue();
        });
        it(`should replace what was there from an earlier download, rather than leave stale files`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), sut = new NugetClient(), folder = `${packageId}.${knownVersion}`;
            await sandbox.writeFile(`${folder}/stale.txt`, "left over");
            // Act
            await sut.downloadPackage({ packageId, version: knownVersion, output: sandbox.path });
            // Assert
            expect(await sandbox.fileExists(`${folder}/stale.txt`))
                .toBeFalse();
        });
        // `dotnet package download` is not in every .NET SDK, not even every SDK 10 (10.0.115 lacks it, 10.0.404 has it),
        // so this only runs where it exists. SDKs without it still have a `package` verb: they exit 0 and print the help
        // for `package`, so the exit code can't tell the two apart; only the usage line for the download command can
        const haveDotnetDownload = (() => {
            try {
                const help = (0, child_process_1.execFileSync)("dotnet", ["package", "download", "--help"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 30000 });
                return help.includes("dotnet package download");
            }
            catch (e) {
                return false;
            }
        })();
        (haveDotnetDownload ? it : it.skip)(`should download the same files as dotnet does (needs an SDK which has "dotnet package download")`, async () => {
            var _a, _b;
            // Arrange
            const sutSandbox = await filesystem_sandbox_1.Sandbox.create(), referenceSandbox = await filesystem_sandbox_1.Sandbox.create(), sut = new NugetClient();
            // Act
            try {
                (0, child_process_1.execFileSync)("dotnet", ["package", "download", `${packageId}@${knownVersion}`, "--output", referenceSandbox.path], { cwd: referenceSandbox.path, encoding: "utf8", stdio: "pipe", timeout: 120000 });
            }
            catch (e) {
                const failure = e;
                throw new Error(`${failure.message}\n${(_a = failure.stdout) !== null && _a !== void 0 ? _a : ""}\n${(_b = failure.stderr) !== null && _b !== void 0 ? _b : ""}`);
            }
            await sut.downloadPackage({ packageId, version: knownVersion, output: sutSandbox.path });
            // Assert
            // dotnet writes <id>/<version>/ in lower case, and adds files describing its own packages folder; the client writes
            // <Id>.<version>/ and also extracts the zip's own packaging entries: only what is in the package is compared
            const dotnetOnly = [".nupkg.metadata", ".nupkg.sha512"], packaging = ["[content_types].xml", "_rels/", "package/"], isPackageContent = (relative) => !dotnetOnly.some(d => relative.endsWith(d)) &&
                !packaging.some(p => relative === p || relative.startsWith(p)), describeFiles = async (root, foldersToSkip) => {
                const files = await (0, yafs_1.ls)(root, { recurse: true, entities: yafs_1.FsEntities.files, fullPaths: false });
                return files
                    .map(f => ({
                    relative: f.replace(/\\/g, "/").split("/").slice(foldersToSkip).join("/").toLowerCase(),
                    hash: (0, crypto_1.createHash)("md5").update((0, fs_1.readFileSync)(path.join(root, f))).digest("hex")
                }))
                    .filter(f => isPackageContent(f.relative))
                    .sort((a, b) => a.relative.localeCompare(b.relative));
            }, reference = await describeFiles(referenceSandbox.path, 2), ours = await describeFiles(sutSandbox.path, 1);
            expect(reference.length)
                .toBeGreaterThan(0);
            expect(ours)
                .toEqual(reference);
        });
    });
});
