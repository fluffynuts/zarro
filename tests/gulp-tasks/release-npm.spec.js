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
describe(`release-npm`, () => {
    const gulp = requireModule("gulp");
    let originalCwd;
    beforeAll(() => {
        // the real one would give the package a version: here, we want to see what happens when it has none
        gulp.task("increment-package-json-version", async () => {
        });
        require(path.resolve("gulp-tasks/release-npm"));
    });
    beforeEach(() => {
        originalCwd = process.cwd();
    });
    afterEach(async () => {
        process.chdir(originalCwd);
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    it(`should say which package.json has no version`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("package.json", JSON.stringify({ name: "no-version-here" }));
        process.chdir(sandbox.path);
        // Act
        const onError = (e) => captured.push(e.error), captured = [];
        gulp.on("error", onError);
        const error = await new Promise(resolve => {
            gulp.series("release-npm")((err) => resolve(err));
        }).finally(() => gulp.removeListener("error", onError));
        // Assert
        expect(error === null || error === void 0 ? void 0 : error.message)
            .toEqual(`The package.json at ${path.join(fs_realpath(sandbox.path), "package.json")} has no version, ` +
            `so there is nothing to release: add a "version" to it.`);
    });
    function fs_realpath(p) {
        return require("fs").realpathSync(p);
    }
});
