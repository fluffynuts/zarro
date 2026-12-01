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
describe(`default-report-generator`, () => {
    const gulp = requireModule("gulp");
    let savedToolsFolder, savedCoverageXml;
    beforeAll(() => {
        require(path.resolve("gulp-tasks/default-report-generator"));
    });
    beforeEach(() => {
        savedToolsFolder = process.env.BUILD_TOOLS_FOLDER;
        savedCoverageXml = process.env.COVERAGE_XML;
    });
    afterEach(async () => {
        restore("BUILD_TOOLS_FOLDER", savedToolsFolder);
        restore("COVERAGE_XML", savedCoverageXml);
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    function restore(name, value) {
        if (value === undefined) {
            delete process.env[name];
        }
        else {
            process.env[name] = value;
        }
    }
    async function errorFrom(task) {
        try {
            await gulp.task(task)();
        }
        catch (e) {
            return e instanceof Error
                ? e
                : new Error(`${e}`);
        }
        throw new Error(`expected ${task} to fail`);
    }
    it(`should say where it looked for ReportGenerator, and how to get it`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create(), tools = await sandbox.mkdir("tools");
        process.env.BUILD_TOOLS_FOLDER = sandbox.fullPathFor("tools");
        // Act
        const error = await errorFrom("default-report-generator");
        // Assert
        expect(tools)
            .toBeDefined();
        expect(error.message)
            .toEqual(`ReportGenerator.exe not found in the tools folder (${sandbox.fullPathFor("tools")}). ` +
            `Run the install-tools task to install it.`);
    });
    it(`should say which coverage report it can't find, and how to make one`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("tools/ReportGenerator.exe", "");
        process.env.BUILD_TOOLS_FOLDER = sandbox.fullPathFor("tools");
        const missing = sandbox.fullPathFor("buildreports/coverage.xml");
        process.env.COVERAGE_XML = missing;
        // Act
        const error = await errorFrom("default-report-generator");
        // Assert
        expect(error.message)
            .toEqual(`The coverage report to generate from (${missing}, from COVERAGE_XML) does not exist. ` +
            `Run the cover-dotnet task first.`);
    });
});
