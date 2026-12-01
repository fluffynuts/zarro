import "expect-even-more-jest";
import { Sandbox } from "filesystem-sandbox";
import { FsEntities, ls } from "yafs";
import { shouldSkipSlowNetworkTests } from "../../test-helpers/should-skip-slow-network-tests";

describe(`install-local-tools`, () => {
  if (shouldSkipSlowNetworkTests()) {
    it(`skipping the tests which use nuget.org`, () => {
      expect(true).toBeTrue();
    });
    return;
  }
  const { install } = requireModule<{ install: (tools: string | string[], toolsFolder?: string) => Promise<void> }>("install-local-tools");
  let savedForceNugetExe: string | undefined;

  beforeEach(() => {
    savedForceNugetExe = process.env.BUILD_TOOLS_INSTALL_FORCE_NUGET_EXE;
    delete process.env.BUILD_TOOLS_INSTALL_FORCE_NUGET_EXE;
  });
  afterEach(async () => {
    if (savedForceNugetExe === undefined) {
      delete process.env.BUILD_TOOLS_INSTALL_FORCE_NUGET_EXE;
    } else {
      process.env.BUILD_TOOLS_INSTALL_FORCE_NUGET_EXE = savedForceNugetExe;
    }
    await Sandbox.destroyAll();
  });

  it(`should install a tool from nuget.org into the tools folder`, async () => {
    // Arrange
    const sandbox = await Sandbox.create();
    // Act
    await install([ "NUnit.ConsoleRunner" ], sandbox.path);
    // Assert
    const folders = await ls(sandbox.path, { recurse: false, entities: FsEntities.folders, fullPaths: false }) as string[];
    expect(folders.some(f => f.startsWith("NUnit.ConsoleRunner.")))
      .toBeTrue();
  });

  it(`should say when the source a tool is to come from is not one it knows`, async () => {
    // Arrange
    const sandbox = await Sandbox.create();
    // Act
    const error = await install([ "mystery.source.zarro/NUnit.ConsoleRunner" ], sandbox.path).then(() => undefined, (e: Error) => e);
    // Assert
    expect(error?.message)
      .toContain("NuGet source 'mystery.source.zarro' is not defined in any NuGet.Config");
  });

  it(`should say when a tool is not on the source, rather than quietly install nothing`, async () => {
    // Arrange
    const sandbox = await Sandbox.create();
    // Act
    const error = await install([ "this.package.does.not.exist.zarro" ], sandbox.path).then(() => undefined, (e: Error) => e);
    // Assert
    expect(error?.message)
      .toEqual(`Package 'this.package.does.not.exist.zarro' was not found at https://api.nuget.org/v3/index.json`);
  });
});
