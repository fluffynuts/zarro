// The nuget.exe / msbuild / NUnit toolchain is selected by DOTNET_CORE=0 (the default is the dotnet cli).
// Call at the top of a describe, before requireModule: some modules read the flag when they load.
export function useLegacyToolchain(): void {
  const saved = process.env.DOTNET_CORE;
  process.env.DOTNET_CORE = "0";
  afterAll(() => {
    if (saved === undefined) {
      delete process.env.DOTNET_CORE;
    } else {
      process.env.DOTNET_CORE = saved;
    }
  });
}
