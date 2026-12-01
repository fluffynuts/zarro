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
const child_process_1 = require("child_process");
describe(`start/gulpfile.js`, () => {
    afterAll(async () => {
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    // zarro used to be a folder of tasks to submodule into a repo, and this gulpfile would then
    // bootstrap the repo: npm init, install packages, add npm scripts. Zarro is a package now, and
    // the zarro binary is the way in, so loading this file only ever loads the tasks.
    it(`should not try to bootstrap the project it is run in`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create(), gulpfile = path.resolve("gulp-tasks/start/gulpfile.js"), env = { ...process.env };
        delete env.RUNNING_AS_ZARRO;
        // Act
        const result = (0, child_process_1.spawnSync)(process.execPath, [gulpfile], {
            cwd: sandbox.path,
            env: env,
            input: "",
            timeout: 60000,
            encoding: "utf8"
        });
        // Assert
        const output = `${result.stdout}${result.stderr}`;
        expect(output)
            .not.toMatch(/package\.json first|install the dependencies|installing missing deps/);
        expect(await sandbox.fileExists("package.json"))
            .toBeFalse();
    });
});
