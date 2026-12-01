"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const filesystem_sandbox_1 = require("filesystem-sandbox");
const yafs_1 = require("yafs");
const should_skip_slow_network_tests_1 = require("../../test-helpers/should-skip-slow-network-tests");
describe(`install-local-tools`, () => {
    if ((0, should_skip_slow_network_tests_1.shouldSkipSlowNetworkTests)()) {
        it(`skipping the tests which use nuget.org`, () => {
            expect(true).toBeTrue();
        });
        return;
    }
    const { install } = requireModule("install-local-tools");
    let savedForceNugetExe;
    beforeEach(() => {
        savedForceNugetExe = process.env.BUILD_TOOLS_INSTALL_FORCE_NUGET_EXE;
        delete process.env.BUILD_TOOLS_INSTALL_FORCE_NUGET_EXE;
    });
    afterEach(async () => {
        if (savedForceNugetExe === undefined) {
            delete process.env.BUILD_TOOLS_INSTALL_FORCE_NUGET_EXE;
        }
        else {
            process.env.BUILD_TOOLS_INSTALL_FORCE_NUGET_EXE = savedForceNugetExe;
        }
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    it(`should install a tool from nuget.org into the tools folder`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        // Act
        await install(["NUnit.ConsoleRunner"], sandbox.path);
        // Assert
        const folders = await (0, yafs_1.ls)(sandbox.path, { recurse: false, entities: yafs_1.FsEntities.folders, fullPaths: false });
        expect(folders.some(f => f.startsWith("NUnit.ConsoleRunner.")))
            .toBeTrue();
    });
    it(`should say when the source a tool is to come from is not one it knows`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        // Act
        const error = await install(["mystery.source.zarro/NUnit.ConsoleRunner"], sandbox.path).then(() => undefined, (e) => e);
        // Assert
        expect(error === null || error === void 0 ? void 0 : error.message)
            .toContain("NuGet source 'mystery.source.zarro' is not defined in any NuGet.Config");
    });
    it(`should say when a tool is not on the source, rather than quietly install nothing`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        // Act
        const error = await install(["this.package.does.not.exist.zarro"], sandbox.path).then(() => undefined, (e) => e);
        // Assert
        expect(error === null || error === void 0 ? void 0 : error.message)
            .toEqual(`Package 'this.package.does.not.exist.zarro' was not found at https://api.nuget.org/v3/index.json`);
    });
});
