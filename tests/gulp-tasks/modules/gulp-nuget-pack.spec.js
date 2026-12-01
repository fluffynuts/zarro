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
const os = __importStar(require("os"));
const path = __importStar(require("path"));
describe(`gulp-nuget-pack`, () => {
    const nodeFs = require("fs"), { pack } = requireModule("gulp-nuget-pack");
    function endOf(stream) {
        return new Promise((resolve, reject) => {
            stream.on("error", reject);
            stream.on("end", resolve);
            stream.resume();
            stream.end();
        });
    }
    it(`should work in a folder under the system temp folder, and remove it when done`, async () => {
        // Arrange
        const created = [], original = nodeFs.mkdtempSync, spy = jest.spyOn(nodeFs, "mkdtempSync").mockImplementation((...args) => {
            const result = original.apply(nodeFs, args);
            created.push(result);
            return result;
        });
        try {
            // Act
            const stream = pack({});
            const existedWhileWorking = created.map(c => nodeFs.existsSync(c));
            await endOf(stream);
            // Assert
            expect(created)
                .toHaveLength(1);
            expect(path.dirname(created[0]))
                .toEqual(os.tmpdir());
            expect(existedWhileWorking)
                .toEqual([true]);
            expect(nodeFs.existsSync(created[0]))
                .toBeFalse();
        }
        finally {
            spy.mockRestore();
        }
    });
});
