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
// a stray .only quietly skips every other test in its file (30 of the env tests were skipped this way for a long
// time), and jest doesn't mind
describe(`the specs`, () => {
    const root = path.resolve("tests"), focused = /\b(?:describe|it|test)\.only\(|\b(?:fit|fdescribe)\(/;
    function specsUnder(folder) {
        return fs.readdirSync(folder, { withFileTypes: true })
            .flatMap(entry => {
            const full = path.join(folder, entry.name);
            if (entry.isDirectory()) {
                return entry.name === "resources" || entry.name === "node_modules"
                    ? []
                    : specsUnder(full);
            }
            return entry.name.endsWith(".spec.ts")
                ? [full]
                : [];
        });
    }
    it(`should not focus on any test or suite`, () => {
        // Arrange
        // Act
        const offending = specsUnder(root)
            .filter(file => focused.test(fs.readFileSync(file, "utf8")))
            .map(file => path.relative(root, file));
        // Assert
        expect(offending)
            .toEqual([]);
    });
});
