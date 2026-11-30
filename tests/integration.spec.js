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
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const filesystem_sandbox_1 = require("filesystem-sandbox");
const spy_on_console_1 = require("./test-helpers/spy-on-console");
describe(`integration testing`, () => {
    (0, spy_on_console_1.spyOnConsole)();
    const system = requireModule("system");
    it(`should be able to run with --show-env`, async () => {
        // Arrange
        const args = [
            "index.js",
            "--show-env"
        ], stdoutData = [];
        // Act
        await system("node", args, {
            stdout: (data) => stdoutData.push(data),
            stderr: (data) => {
            }
        });
        // Assert
        expect(stdoutData.join(""))
            .toContain("BUILD_CONFIGURATION");
    });
    it(`should be able to run an npm task as if it were a gulp task`, async () => {
        // Arrange
        const args = [
            "index.js",
            "test-npm-gulp-task"
        ], stdoutData = [];
        // Act
        try {
            await system("node", args, {
                stdout: (data) => stdoutData.push(data.toString()),
                stderr: (data) => {
                }
            });
        }
        catch (e) {
            console.log(e);
            throw e;
        }
        // Assert
        expect(stdoutData.join("\n"))
            .toContain("this is a test");
    });
    describe(`clean-packages (the real task, run the way a consumer runs it: from their project folder)`, () => {
        const zarro = path.join(path.dirname(__dirname), "index.js");
        afterAll(async () => {
            await filesystem_sandbox_1.Sandbox.destroyAll();
        });
        async function runCleanPackages(cwd, env = {}) {
            const output = [];
            const collect = (data) => output.push(`${data}`);
            try {
                await system("node", [zarro, "clean-packages"], {
                    cwd,
                    env: { ...process.env, ...env },
                    stdout: collect,
                    stderr: collect
                });
                return { succeeded: true, output: output.join("") };
            }
            catch (e) {
                return { succeeded: false, output: output.join("") };
            }
        }
        it(`should empty the packages folder, leaving it there`, async () => {
            // Arrange
            const project = await filesystem_sandbox_1.Sandbox.create();
            await project.mkdir("packages/nested");
            await project.writeFile("packages/a.nupkg", "a");
            await project.writeFile("packages/nested/b.nupkg", "b");
            await project.writeFile("keep.txt", "not a package");
            // Act
            const result = await runCleanPackages(project.path);
            // Assert
            expect(result.succeeded)
                .toBeTrue();
            expect(fs.readdirSync(project.fullPathFor("packages")))
                .toEqual([]);
            expect(fs.existsSync(project.fullPathFor("keep.txt")))
                .toBeTrue();
        });
        it(`should refuse a packages folder outside the project, and leave it alone`, async () => {
            // Arrange
            const project = await filesystem_sandbox_1.Sandbox.create(), elsewhere = await filesystem_sandbox_1.Sandbox.create();
            await elsewhere.writeFile("keep.txt", "keep");
            // Act
            const result = await runCleanPackages(project.path, { PACK_TARGET_FOLDER: elsewhere.path });
            // Assert
            expect(result.succeeded)
                .toBeFalse();
            expect(result.output)
                .toContain("outside the current working directory");
            expect(fs.existsSync(elsewhere.fullPathFor("keep.txt")))
                .toBeTrue();
        });
        it(`should refuse to clean the project folder itself`, async () => {
            // Arrange
            const project = await filesystem_sandbox_1.Sandbox.create();
            await project.writeFile("precious.txt", "precious");
            // Act
            const result = await runCleanPackages(project.path, { PACK_TARGET_FOLDER: "." });
            // Assert
            expect(result.succeeded)
                .toBeFalse();
            expect(result.output)
                .toContain("Cannot delete the current working directory");
            expect(fs.existsSync(project.fullPathFor("precious.txt")))
                .toBeTrue();
        });
    });
});
