"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const realSystem = { ...require("system-wrapper") };
jest.doMock("system-wrapper", () => realSystem);
require("expect-even-more-jest");
const use_legacy_toolchain_1 = require("../../test-helpers/use-legacy-toolchain");
describe(`nuget-update-self`, () => {
    (0, use_legacy_toolchain_1.useLegacyToolchain)();
    const { spyOn } = jest;
    const path = require("path"), findLocalNuget = requireModule("find-local-nuget"), nugetUpdateSelf = requireModule("nuget-update-self"), os = require("os"), isWindows = os.platform() === "win32";
    it(`should run the update -self command`, async () => {
        // Arrange
        spyOn(realSystem, "system").mockImplementation((exe, args, options) => new realSystem.SystemResult(exe, args, 0, [], []));
        const nuget = await findLocalNuget();
        // Act
        await nugetUpdateSelf(nuget);
        // Assert
        if (isWindows) {
            expect(realSystem.system)
                .toHaveBeenCalledWith(nuget, ["update", "-self"], expect.anything());
        }
        else {
            const shim = path.join(path.dirname(nuget), "nuget");
            expect(realSystem.system)
                .toHaveBeenCalledWith(shim, ["update", "-self"], expect.anything());
        }
    }, 30000);
    (isWindows ? it.skip : it)(`should reject, not hang, when mono is not available`, async () => {
        // Arrange
        const originalPath = process.env.PATH;
        process.env.PATH = "";
        try {
            // Act
            // Assert
            await expect(nugetUpdateSelf("/some/path/nuget.exe"))
                .rejects.toThrow(/mono/);
        }
        finally {
            process.env.PATH = originalPath;
        }
    }, 5000);
});
