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
    describe(`extracting a package`, () => {
        function nupkgWith(entries) {
            const zip = new AdmZip();
            for (const [name, contents] of Object.entries(entries)) {
                zip.addFile(name, Buffer.from(contents));
            }
            return zip.toBuffer();
        }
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
        // adm-zip tidies up a name like ../x when one is added, so a hostile archive is made by changing the name, which is in the
        // archive twice (local header and central directory), to one of the same length
        function nupkgWithHostileEntry() {
            const buffer = nupkgWith({ "xx/escaped.txt": "gotcha" }), from = Buffer.from("xx/escaped.txt"), to = Buffer.from("../escaped.txt");
            for (let at = buffer.indexOf(from); at >= 0; at = buffer.indexOf(from, at + from.length)) {
                to.copy(buffer, at);
            }
            return buffer;
        }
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
        // `dotnet package download` needs the .NET SDK 10 or later, so this only runs where there is one
        const haveDotnetDownload = (() => {
            try {
                (0, child_process_1.execFileSync)("dotnet", ["package", "download", "--help"], { stdio: "ignore", timeout: 30000 });
                return true;
            }
            catch (e) {
                return false;
            }
        })();
        (haveDotnetDownload ? it : it.skip)(`should download the same files as dotnet does (needs the .NET SDK 10 or later)`, async () => {
            // Arrange
            const sutSandbox = await filesystem_sandbox_1.Sandbox.create(), referenceSandbox = await filesystem_sandbox_1.Sandbox.create(), sut = new NugetClient();
            // Act
            (0, child_process_1.execFileSync)("dotnet", ["package", "download", `${packageId}@${knownVersion}`, "--output", referenceSandbox.path], { cwd: referenceSandbox.path, stdio: "ignore", timeout: 120000 });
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
