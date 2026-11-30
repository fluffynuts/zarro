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
const filesystem_sandbox_1 = require("filesystem-sandbox");
const yafs_1 = require("yafs");
const path = __importStar(require("path"));
const use_legacy_toolchain_1 = require("../../test-helpers/use-legacy-toolchain");
describe(`shim-nuget`, () => {
    (0, use_legacy_toolchain_1.useLegacyToolchain)();
    const isWindows = requireModule("is-windows"), findLocalNuget = requireModule("find-local-nuget"), sut = requireModule("shim-nuget");
    if (isWindows()) {
        describe(`on windows`, () => {
            it(`should return the path provided`, async () => {
                // Arrange
                const sandbox = await filesystem_sandbox_1.Sandbox.create(), nugetPath = await sandbox.writeFile("nuget.exe", "");
                // Act
                const result = sut(nugetPath);
                // Assert
                expect(result)
                    .toEqual(nugetPath);
            });
            it(`should dequote the path if necessary`, async () => {
                // Arrange
                const sandbox = await filesystem_sandbox_1.Sandbox.create(), nugetPath = await sandbox.writeFile("foo bar/nuget.exe", "");
                // Act
                const result = sut(`"${nugetPath}"`);
                // Assert
                expect(result)
                    .toEqual(nugetPath);
            });
        });
    }
    else {
        describe(`on !windows`, () => {
            it(`should return the shim when given the .exe`, async () => {
                // Arrange
                const sandbox = await filesystem_sandbox_1.Sandbox.create(), localNuget = await findLocalNuget(), localNugetFolder = path.dirname(localNuget), localNugetBinary = path.join(localNugetFolder, "nuget.exe"), sandboxNugetBinary = sandbox.fullPathFor("nuget.exe"), sandboxShim = sandbox.fullPathFor("nuget");
                expect(localNugetBinary)
                    .toBeFile();
                await (0, yafs_1.copyFile)(localNugetBinary, sandboxNugetBinary);
                // Act
                const result = sut(sandboxNugetBinary);
                // Assert
                expect(result)
                    .toEqual(sandboxShim);
                const contents = await (0, yafs_1.readTextFile)(result);
                expect(contents.indexOf("#!/bin/sh"))
                    .toEqual(0);
                expect(contents)
                    .toContain("mono");
                expect(contents)
                    .toContain("$(dirname $0)/nuget.exe");
            });
        });
    }
});
