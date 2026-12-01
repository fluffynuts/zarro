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
const filesystem_sandbox_1 = require("filesystem-sandbox");
// the search is run in a child process with a timeout: a search which never ends would otherwise hang the whole run
describe(`find-package-root`, () => {
    afterAll(async () => {
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    function search(startFile, packageName) {
        const script = `
      const find = require(${JSON.stringify(path.resolve("index-modules/find-package-root"))});
      try {
        const { dir, pkg } = find(${JSON.stringify(startFile)}, ${JSON.stringify(packageName)});
        console.log(JSON.stringify({ found: { dir, name: pkg.name } }));
      } catch (e) {
        console.log(JSON.stringify({ error: e.message }));
      }
    `;
        const result = (0, child_process_1.spawnSync)(process.execPath, ["-e", script], { encoding: "utf8", timeout: 10000 });
        if (result.error || result.status === null) {
            return { timedOut: true };
        }
        return { ...JSON.parse(result.stdout.trim()), timedOut: false };
    }
    async function sandboxWith(files) {
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        for (const [name, contents] of Object.entries(files)) {
            await sandbox.writeFile(name, contents);
        }
        return sandbox;
    }
    it(`should find the package.json next to the start file`, async () => {
        // Arrange
        const sandbox = await sandboxWith({
            "pkg/package.json": JSON.stringify({ name: "wanted" }),
            "pkg/index.js": ""
        });
        // Act
        const result = search(sandbox.fullPathFor("pkg/index.js"), "wanted");
        // Assert
        expect(result)
            .toEqual({ found: { dir: sandbox.fullPathFor("pkg"), name: "wanted" }, timedOut: false });
    });
    it(`should keep looking upwards when the start file's folder has no package.json`, async () => {
        // Arrange
        const sandbox = await sandboxWith({
            "pkg/package.json": JSON.stringify({ name: "wanted" }),
            "pkg/lib/deeper/index.js": ""
        });
        // Act
        const result = search(sandbox.fullPathFor("pkg/lib/deeper/index.js"), "wanted");
        // Assert
        expect(result)
            .toEqual({ found: { dir: sandbox.fullPathFor("pkg"), name: "wanted" }, timedOut: false });
    });
    it(`should keep looking upwards past a package.json for another package`, async () => {
        // Arrange
        const sandbox = await sandboxWith({
            "pkg/package.json": JSON.stringify({ name: "wanted" }),
            "pkg/inner/package.json": JSON.stringify({ name: "something-else" }),
            "pkg/inner/index.js": ""
        });
        // Act
        const result = search(sandbox.fullPathFor("pkg/inner/index.js"), "wanted");
        // Assert
        expect(result)
            .toEqual({ found: { dir: sandbox.fullPathFor("pkg"), name: "wanted" }, timedOut: false });
    });
    it(`should keep looking upwards past a package.json it can't read`, async () => {
        // Arrange
        const sandbox = await sandboxWith({
            "pkg/package.json": JSON.stringify({ name: "wanted" }),
            "pkg/broken/package.json": "{ this is not json",
            "pkg/broken/index.js": ""
        });
        // Act
        const result = search(sandbox.fullPathFor("pkg/broken/index.js"), "wanted");
        // Assert
        expect(result)
            .toEqual({ found: { dir: sandbox.fullPathFor("pkg"), name: "wanted" }, timedOut: false });
    });
    it(`should say it could not find the package, rather than search forever, when no package.json above is for it`, async () => {
        // Arrange
        const sandbox = await sandboxWith({
            "pkg/package.json": JSON.stringify({ name: "something-else" }),
            "pkg/lib/index.js": ""
        });
        // Act
        const result = search(sandbox.fullPathFor("pkg/lib/index.js"), "wanted-but-not-there");
        // Assert
        expect(result)
            .toEqual({ error: "Could not find wanted-but-not-there's package.json", timedOut: false });
    });
});
