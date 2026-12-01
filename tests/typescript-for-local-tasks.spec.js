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
// Zarro does not bring TypeScript: it is only needed when a project has TypeScript tasks, and the project's own version
// must never be overridden by one of zarro's. So when it is needed, it is the project's, and when it isn't there, the
// project is told what to do.
describe(`transpiling TypeScript local tasks`, () => {
    afterAll(async () => {
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    function runZarroIn(sandbox, preload) {
        const env = { ...process.env }, args = [...(preload ? ["-r", preload] : []), path.resolve("index.js"), "--help"];
        delete env.RUNNING_AS_ZARRO;
        return (0, child_process_1.spawnSync)(process.execPath, args, {
            cwd: sandbox.path,
            env: env,
            input: "",
            timeout: 120000,
            encoding: "utf8"
        });
    }
    it(`should say which files need it and how to get it, and stop, when the project has none`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("local-tasks/first.ts", "export {};\n");
        await sandbox.writeFile("local-tasks/second.ts", "export {};\n");
        // typescript is in zarro's own checkout: hide it, as it would be in a project which hasn't got it
        const preload = await sandbox.writeFile("hide-typescript.js", `const Module = require("module"), original = Module._resolveFilename;
       Module._resolveFilename = function(request) {
         if (request === "typescript") { const e = new Error("Cannot find module 'typescript'"); e.code = "MODULE_NOT_FOUND"; throw e; }
         return original.apply(this, arguments);
       };`);
        // Act
        const result = runZarroIn(sandbox, sandbox.fullPathFor("hide-typescript.js"));
        // Assert
        expect(preload)
            .toBeDefined();
        expect(result.status)
            .toEqual(2);
        expect(result.stderr)
            .toContain(`There are TypeScript files to transpile, but the 'typescript' package can't be found:\n` +
            `- ${path.join(sandbox.path, "local-tasks", "first.ts")}\n` +
            `- ${path.join(sandbox.path, "local-tasks", "second.ts")}\n` +
            `Zarro doesn't bring its own, so that the TypeScript version of your project is never overridden: ` +
            `install one in your project (eg: npm install --save-dev typescript) and run zarro again.`);
    });
    it(`should use the typescript of the project, rather than one which happens to be near zarro`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("local-tasks/hello.ts", "export const hello: string = 'hello';\n");
        await sandbox.writeFile("node_modules/typescript/package.json", JSON.stringify({ name: "typescript", version: "0.0.0-stub", main: "index.js" }));
        await sandbox.writeFile("node_modules/typescript/index.js", `module.exports = {
         ModuleKind: { CommonJS: 1 },
         transpileModule: () => ({ outputText: "// transpiled by the typescript of the project\\n" })
       };`);
        // Act
        const result = runZarroIn(sandbox);
        // Assert
        expect(result.status)
            .toEqual(0);
        expect(await sandbox.readTextFile("local-tasks/hello.generated.js"))
            .toContain("transpiled by the typescript of the project");
    });
});
