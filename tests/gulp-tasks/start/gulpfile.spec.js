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
    function runGulpfile(gulpfile, cwd, extraEnv) {
        const env = { ...process.env, ...extraEnv };
        delete env.RUNNING_AS_ZARRO;
        return (0, child_process_1.spawnSync)(process.execPath, [gulpfile], {
            cwd,
            env: env,
            input: "",
            timeout: 60000,
            encoding: "utf8"
        });
    }
    it(`should say so, and exit, when GULP_TASKS_FOLDER points at a folder which isn't there`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create(), missing = sandbox.fullPathFor("not-there");
        // Act
        const result = runGulpfile(path.resolve("gulp-tasks/start/gulpfile.js"), sandbox.path, { GULP_TASKS_FOLDER: missing });
        // Assert
        expect(result.status)
            .toEqual(2);
        expect(result.stderr)
            .toContain("GULP_TASKS_FOLDER");
        expect(result.stderr)
            .toContain(missing);
        expect(result.stderr)
            .not.toMatch(/clone/i);
    });
    it(`should say how to get zarro's tasks when it can't find them`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create(), copy = await sandbox.writeFile("gulpfile.js", require("fs").readFileSync(path.resolve("gulp-tasks/start/gulpfile.js"), "utf8")), env = { NODE_PATH: path.resolve("node_modules"), GULP_TASKS_FOLDER: "" };
        // Act
        const result = runGulpfile(sandbox.fullPathFor("gulpfile.js"), sandbox.path, env);
        // Assert
        expect(copy)
            .toBeDefined();
        expect(result.stderr)
            .toContain("npm install --save-dev zarro");
        expect(result.stderr)
            .toContain("GULP_TASKS_FOLDER");
        expect(result.stderr)
            .not.toMatch(/clone/i);
    });
});
