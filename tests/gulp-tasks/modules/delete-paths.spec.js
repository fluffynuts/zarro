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
const filesystem_sandbox_1 = require("filesystem-sandbox");
describe(`delete-paths`, () => {
    const sut = requireModule("delete-paths");
    // the sandbox is the working directory: deletions are only allowed at or below it
    async function createSandboxAsCwd() {
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        jest.spyOn(process, "cwd").mockReturnValue(sandbox.path);
        return sandbox;
    }
    afterEach(() => {
        jest.restoreAllMocks();
    });
    afterAll(async () => {
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    it(`should delete a folder and everything in it`, async () => {
        // Arrange
        const sandbox = await createSandboxAsCwd(), folder = sandbox.fullPathFor("packages");
        await sandbox.mkdir("packages");
        await sandbox.writeFile("packages/one.nupkg", "1");
        await sandbox.mkdir("packages/nested");
        await sandbox.writeFile("packages/nested/two.nupkg", "2");
        // Act
        await sut(folder);
        // Assert
        expect(fs.existsSync(folder))
            .toBeFalse();
    });
    it(`should delete every path when given several`, async () => {
        // Arrange
        const sandbox = await createSandboxAsCwd(), first = sandbox.fullPathFor("first"), second = sandbox.fullPathFor("second");
        await sandbox.mkdir("first");
        await sandbox.mkdir("second");
        // Act
        await sut([first, second]);
        // Assert
        expect(fs.existsSync(first))
            .toBeFalse();
        expect(fs.existsSync(second))
            .toBeFalse();
    });
    it(`should not mind a path which is already gone`, async () => {
        // Arrange
        const sandbox = await createSandboxAsCwd();
        // Act
        const result = sut(sandbox.fullPathFor("never-existed"));
        // Assert
        await expect(result)
            .resolves.not.toThrow();
    });
    it(`should refuse to delete the working directory`, async () => {
        // Arrange
        const sandbox = await createSandboxAsCwd();
        await sandbox.writeFile("keep.txt", "keep");
        // Act
        await expect(sut(sandbox.path))
            .rejects.toThrow(/current working directory/);
        // Assert
        expect(fs.existsSync(sandbox.fullPathFor("keep.txt")))
            .toBeTrue();
    });
    it(`should refuse to delete a folder outside the working directory`, async () => {
        // Arrange
        const working = await createSandboxAsCwd(), elsewhere = await filesystem_sandbox_1.Sandbox.create();
        await elsewhere.writeFile("keep.txt", "keep");
        // Act
        await expect(sut(elsewhere.path))
            .rejects.toThrow(/outside the current working directory/);
        // Assert
        expect(fs.existsSync(elsewhere.fullPathFor("keep.txt")))
            .toBeTrue();
        expect(working.path)
            .not.toEqual(elsewhere.path);
    });
    it(`should delete nothing at all when any one path is refused`, async () => {
        // Arrange
        const sandbox = await createSandboxAsCwd(), elsewhere = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.mkdir("fine");
        // Act
        await expect(sut([sandbox.fullPathFor("fine"), elsewhere.path]))
            .rejects.toBeDefined();
        // Assert
        expect(fs.existsSync(sandbox.fullPathFor("fine")))
            .toBeTrue();
    });
    // A busy file can't be provoked reliably here, so this pins the option which gives the behaviour: del (via
    // rimraf 3) retried EBUSY, ENOTEMPTY and EPERM three times, which is what absorbs a file Windows is briefly holding
    // (an antivirus scan, an indexer), and fs.rm does not retry unless it is told to.
    it(`should retry removals which fail because something is briefly holding a file, as del did`, async () => {
        // Arrange
        const fs = require("fs"), rm = jest.spyOn(fs.promises, "rm"), sandbox = await createSandboxAsCwd();
        await sandbox.mkdir("packages");
        // Act
        await sut(sandbox.fullPathFor("packages"));
        // Assert
        expect(rm)
            .toHaveBeenCalledOnceWith(sandbox.fullPathFor("packages"), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    });
});
