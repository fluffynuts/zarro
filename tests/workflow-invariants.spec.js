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
describe(`workflow invariants`, () => {
    const folder = path.join(path.dirname(__dirname), ".github", "workflows"), workflows = fs.readdirSync(folder)
        .filter(f => /\.ya?ml$/.test(f))
        .map(file => ({ file, text: fs.readFileSync(path.join(folder, file), "utf8") }));
    it(`should find the workflows`, () => {
        // Arrange
        // Act
        // Assert
        expect(workflows.length)
            .toBeGreaterThan(0);
    });
    describe(`apt`, () => {
        const usesApt = /\bapt(-get)?\s+(update|install)\b/, withApt = workflows.filter(w => usesApt.test(w.text));
        it(`should be used by at least one workflow (or this rule can go)`, () => {
            // Arrange
            // Act
            // Assert
            expect(withApt.length)
                .toBeGreaterThan(0);
        });
        withApt.forEach(({ file, text }) => {
            it(`should retry failed downloads, set up before it is first used, in ${file}: mirrors have transient 503s`, () => {
                // Arrange
                const retries = text.search(/Acquire::Retries\s+"?[1-9]/), firstUse = text.search(usesApt);
                // Act
                // Assert
                expect(retries)
                    .toBeGreaterThanOrEqual(0);
                expect(retries)
                    .toBeLessThan(firstUse);
            });
        });
    });
});
