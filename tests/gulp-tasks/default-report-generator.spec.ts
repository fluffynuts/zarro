import "expect-even-more-jest";
import * as path from "path";
import { Sandbox } from "filesystem-sandbox";

describe(`default-report-generator`, () => {
  const gulp = requireModule<Gulp>("gulp");
  let savedToolsFolder: string | undefined, savedCoverageXml: string | undefined;

  beforeAll(() => {
    require(path.resolve("gulp-tasks/default-report-generator"));
  });
  beforeEach(() => {
    savedToolsFolder = process.env.BUILD_TOOLS_FOLDER;
    savedCoverageXml = process.env.COVERAGE_XML;
  });
  afterEach(async () => {
    restore("BUILD_TOOLS_FOLDER", savedToolsFolder);
    restore("COVERAGE_XML", savedCoverageXml);
    await Sandbox.destroyAll();
  });

  function restore(name: string, value: string | undefined) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }

  async function errorFrom(task: string): Promise<Error> {
    try {
      await (gulp as any).task(task)();
    } catch (e) {
      return e instanceof Error
        ? e
        : new Error(`${ e }`);
    }
    throw new Error(`expected ${ task } to fail`);
  }

  it(`should say where it looked for ReportGenerator, and how to get it`, async () => {
    // Arrange
    const
      sandbox = await Sandbox.create(),
      tools = await sandbox.mkdir("tools");
    process.env.BUILD_TOOLS_FOLDER = sandbox.fullPathFor("tools");
    // Act
    const error = await errorFrom("default-report-generator");
    // Assert
    expect(tools)
      .toBeDefined();
    expect(error.message)
      .toEqual(
        `ReportGenerator.exe not found in the tools folder (${ sandbox.fullPathFor("tools") }). ` +
        `Run the install-tools task to install it.`
      );
  });

  it(`should say which coverage report it can't find, and how to make one`, async () => {
    // Arrange
    const sandbox = await Sandbox.create();
    await sandbox.writeFile("tools/ReportGenerator.exe", "");
    process.env.BUILD_TOOLS_FOLDER = sandbox.fullPathFor("tools");
    const missing = sandbox.fullPathFor("buildreports/coverage.xml");
    process.env.COVERAGE_XML = missing;
    // Act
    const error = await errorFrom("default-report-generator");
    // Assert
    expect(error.message)
      .toEqual(
        `The coverage report to generate from (${ missing }, from COVERAGE_XML) does not exist. ` +
        `Run the cover-dotnet task first.`
      );
  });
});
