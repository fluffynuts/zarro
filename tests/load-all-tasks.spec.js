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
// every task file is loaded, in one process, whenever zarro runs, so one task file which can't load (say, one which
// uses a variable that no longer happens to be global) stops zarro for everyone
describe(`loading all of zarro's tasks`, () => {
    it(`should list the tasks, which means every task file loaded`, () => {
        // Arrange
        const env = { ...process.env };
        delete env.RUNNING_AS_ZARRO;
        // Act
        const result = (0, child_process_1.spawnSync)(process.execPath, [path.resolve("index.js"), "--tasks"], {
            cwd: path.resolve("."),
            env: env,
            input: "",
            timeout: 120000,
            encoding: "utf8"
        });
        // Assert
        expect(result.stderr)
            .not.toMatch(/ReferenceError|Error:/);
        expect(result.status)
            .toEqual(0);
        expect(result.stdout)
            .toContain("nuget-push");
        expect(result.stdout)
            .toContain("build");
    });
});
