"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useLegacyToolchain = useLegacyToolchain;
// The nuget.exe / msbuild / NUnit toolchain is selected by DOTNET_CORE=0 (the default is the dotnet cli).
// Call at the top of a describe, before requireModule: some modules read the flag when they load.
function useLegacyToolchain() {
    const saved = process.env.DOTNET_CORE;
    process.env.DOTNET_CORE = "0";
    afterAll(() => {
        if (saved === undefined) {
            delete process.env.DOTNET_CORE;
        }
        else {
            process.env.DOTNET_CORE = saved;
        }
    });
}
