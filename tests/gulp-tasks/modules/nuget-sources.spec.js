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
const filesystem_sandbox_1 = require("filesystem-sandbox");
describe(`nuget-sources`, () => {
    const { resolveNugetSourceUrl, defaultNugetSourceUrl } = requireModule("nuget-sources");
    afterAll(async () => {
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    function config(...sources) {
        const adds = sources.map(([key, value]) => `    <add key="${key}" value="${value}" protocolVersion="3" />`).join("\n");
        return `<?xml version="1.0" encoding="utf-8"?>\n<configuration>\n  <packageSources>\n${adds}\n  </packageSources>\n</configuration>\n`;
    }
    it(`should give the default (nuget.org) source when none is asked for`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        // Act
        const result = await resolveNugetSourceUrl(undefined, { startFolder: sandbox.path, userConfigFolders: [] });
        // Assert
        expect(result)
            .toEqual(defaultNugetSourceUrl);
    });
    it(`should use an url as it is`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        // Act
        const result = await resolveNugetSourceUrl("https://nuget.example.com/v3/index.json", { startFolder: sandbox.path, userConfigFolders: [] });
        // Assert
        expect(result)
            .toEqual("https://nuget.example.com/v3/index.json");
    });
    it(`should resolve a name from the nuget config in the start folder, ignoring case in the name and the file name`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("NuGet.Config", config(["MyCompany", "https://feed.mycompany.example/v3/index.json"]));
        // Act
        const result = await resolveNugetSourceUrl("mycompany", { startFolder: sandbox.path, userConfigFolders: [] });
        // Assert
        expect(result)
            .toEqual("https://feed.mycompany.example/v3/index.json");
    });
    it(`should find a config in a folder above the start folder`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("nuget.config", config(["upper", "https://upper.example/index.json"]));
        await sandbox.mkdir("a/b");
        // Act
        const result = await resolveNugetSourceUrl("upper", { startFolder: sandbox.fullPathFor("a/b"), userConfigFolders: [] });
        // Assert
        expect(result)
            .toEqual("https://upper.example/index.json");
    });
    it(`should prefer the config nearest the start folder`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("nuget.config", config(["shared", "https://outer.example/index.json"]));
        await sandbox.writeFile("inner/nuget.config", config(["shared", "https://inner.example/index.json"]));
        // Act
        const result = await resolveNugetSourceUrl("shared", { startFolder: sandbox.fullPathFor("inner"), userConfigFolders: [] });
        // Assert
        expect(result)
            .toEqual("https://inner.example/index.json");
    });
    it(`should stop looking in outer configs after a config which clears the sources`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("nuget.config", config(["outer-only", "https://outer.example/index.json"]));
        await sandbox.writeFile("inner/nuget.config", `<configuration><packageSources><clear /><add key="inner" value="https://inner.example/index.json" /></packageSources></configuration>`);
        // Act
        const error = await resolveNugetSourceUrl("outer-only", { startFolder: sandbox.fullPathFor("inner"), userConfigFolders: [] })
            .then(() => undefined, (e) => e);
        // Assert
        expect(error === null || error === void 0 ? void 0 : error.message)
            .toContain("'outer-only'");
    });
    it(`should use the user-level config last`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("user/NuGet.Config", config(["from-user", "https://user.example/index.json"]));
        await sandbox.mkdir("project");
        // Act
        const result = await resolveNugetSourceUrl("from-user", {
            startFolder: sandbox.fullPathFor("project"),
            userConfigFolders: [sandbox.fullPathFor("user")]
        });
        // Assert
        expect(result)
            .toEqual("https://user.example/index.json");
    });
    it(`should know nuget.org even when no config names it`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        // Act
        const result = await resolveNugetSourceUrl("nuget.org", { startFolder: sandbox.path, userConfigFolders: [] });
        // Assert
        expect(result)
            .toEqual(defaultNugetSourceUrl);
    });
    it(`should say which source is unknown, where it looked, and how to add it`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("nuget.config", config(["known", "https://known.example/index.json"]));
        // Act
        const error = await resolveNugetSourceUrl("mystery", { startFolder: sandbox.path, userConfigFolders: [] })
            .then(() => undefined, (e) => e);
        // Assert
        expect(error === null || error === void 0 ? void 0 : error.constructor.name)
            .toEqual("ZarroError");
        expect(error === null || error === void 0 ? void 0 : error.message)
            .toEqual(`NuGet source 'mystery' is not defined in any NuGet.Config (looked at: ${path.join(sandbox.path, "nuget.config")}). ` +
            `Add it with: dotnet nuget add source <url> --name mystery`);
    });
    it(`should look for the three spellings of the config file in each folder, not list the folders`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create(), listing = jest.spyOn(require("fs"), "readdirSync");
        await sandbox.writeFile("a/b/NuGet.config", config(["spelled-oddly", "https://odd.example/index.json"]));
        try {
            // Act
            const result = await resolveNugetSourceUrl("spelled-oddly", { startFolder: sandbox.fullPathFor("a/b"), userConfigFolders: [] });
            // Assert
            expect(result)
                .toEqual("https://odd.example/index.json");
            expect(listing)
                .not.toHaveBeenCalled();
        }
        finally {
            listing.mockRestore();
        }
    });
    it(`should say which config can't be read`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("nuget.config", "<configuration><packageSources>");
        // Act
        const error = await resolveNugetSourceUrl("anything", { startFolder: sandbox.path, userConfigFolders: [] })
            .then(() => undefined, (e) => e);
        // Assert
        expect(error === null || error === void 0 ? void 0 : error.message)
            .toContain(`Unable to read the NuGet config at ${path.join(sandbox.path, "nuget.config")}`);
    });
});
