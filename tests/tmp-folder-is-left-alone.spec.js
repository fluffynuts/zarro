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
const child_process_1 = require("child_process");
// tmp/ is where clones of other projects live while they are being worked on together with zarro (it is git-ignored).
// Zarro's own compile and test run must leave them alone: compiling put .js files into those clones, and testing ran
// their specs as zarro's.
describe(`zarro's tooling and the tmp folder`, () => {
    const probeFolder = path.resolve("tmp", "__probe_for_zarro_tooling__");
    beforeEach(() => {
        fs.mkdirSync(probeFolder, { recursive: true });
        fs.writeFileSync(path.join(probeFolder, "probe.ts"), "export const probe: number = 1;\n");
        fs.mkdirSync(path.join(probeFolder, "tests"), { recursive: true });
        fs.writeFileSync(path.join(probeFolder, "tests", "probe.spec.ts"), "describe('probe', () => { it('is not zarro', () => {}); });\n");
    });
    afterEach(() => {
        fs.rmSync(probeFolder, { recursive: true, force: true });
    });
    function run(args) {
        const result = (0, child_process_1.spawnSync)(process.execPath, args, { cwd: path.resolve("."), encoding: "utf8", timeout: 120000 });
        return `${result.stdout}${result.stderr}`;
    }
    it(`should not compile what is under tmp`, () => {
        // Arrange
        // Act
        const files = run([path.resolve("node_modules/typescript/lib/tsc.js"), "--listFilesOnly", "-p", "tsconfig.json"]);
        // Assert
        expect(files)
            .not.toContain("__probe_for_zarro_tooling__");
    });
    it(`should not run the specs under tmp`, () => {
        // Arrange
        // Act
        const tests = run([path.resolve("node_modules/jest/bin/jest.js"), "--listTests"]);
        // Assert
        expect(tests)
            .not.toContain("__probe_for_zarro_tooling__");
    });
});
