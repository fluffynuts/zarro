import "expect-even-more-jest";
import * as fs from "fs";
import * as path from "path";
import { Sandbox } from "filesystem-sandbox";
import { spyOnConsole } from "./test-helpers/spy-on-console";

describe(`integration testing`, () => {
  spyOnConsole();
  const system = requireModule<System>("system");
  it(`should be able to run with --show-env`, async () => {
    // Arrange
    const args = [
        "index.js",
        "--show-env"
      ],
      stdoutData: string[] = [];

    // Act
    await system("node", args, {
      stdout: (data: string) => stdoutData.push(data),
      stderr: (data: string) => {
      }
    });
    // Assert
    expect(stdoutData.join(""))
      .toContain("BUILD_CONFIGURATION");
  });

  it(`should be able to run an npm task as if it were a gulp task`, async () => {
    // Arrange
    const args = [
        "index.js",
        "test-npm-gulp-task"
      ],
      stdoutData: string[] = [];
    // Act
    try {
      await system("node", args, {
        stdout: (data: string) => stdoutData.push(data.toString()),
        stderr: (data: string) => {
        }
      });
    } catch (e) {
      console.log(e);
      throw e;
    }
    // Assert
    expect(stdoutData.join("\n"))
      .toContain("this is a test");
  });


  describe(`clean-packages (the real task, run the way a consumer runs it: from their project folder)`, () => {
    const zarro = path.join(path.dirname(__dirname), "index.js");

    afterAll(async () => {
      await Sandbox.destroyAll();
    });

    async function runCleanPackages(
      cwd: string,
      env: Record<string, string> = {}
    ): Promise<{ succeeded: boolean, output: string }> {
      const output = [] as string[];
      const collect = (data: string) => output.push(`${ data }`);
      try {
        await system("node", [ zarro, "clean-packages" ], {
          cwd,
          env: { ...process.env, ...env },
          stdout: collect,
          stderr: collect
        });
        return { succeeded: true, output: output.join("") };
      } catch (e) {
        return { succeeded: false, output: output.join("") };
      }
    }

    it(`should empty the packages folder, leaving it there`, async () => {
      // Arrange
      const project = await Sandbox.create();
      await project.mkdir("packages/nested");
      await project.writeFile("packages/a.nupkg", "a");
      await project.writeFile("packages/nested/b.nupkg", "b");
      await project.writeFile("keep.txt", "not a package");
      // Act
      const result = await runCleanPackages(project.path);
      // Assert
      expect(result.succeeded)
        .toBeTrue();
      expect(fs.readdirSync(project.fullPathFor("packages")))
        .toEqual([]);
      expect(fs.existsSync(project.fullPathFor("keep.txt")))
        .toBeTrue();
    });

    it(`should refuse a packages folder outside the project, and leave it alone`, async () => {
      // Arrange
      const
        project = await Sandbox.create(),
        elsewhere = await Sandbox.create();
      await elsewhere.writeFile("keep.txt", "keep");
      // Act
      const result = await runCleanPackages(
        project.path,
        { PACK_TARGET_FOLDER: elsewhere.path }
      );
      // Assert
      expect(result.succeeded)
        .toBeFalse();
      expect(result.output)
        .toContain("outside the current working directory");
      expect(fs.existsSync(elsewhere.fullPathFor("keep.txt")))
        .toBeTrue();
    });

    it(`should refuse to clean the project folder itself`, async () => {
      // Arrange
      const project = await Sandbox.create();
      await project.writeFile("precious.txt", "precious");
      // Act
      const result = await runCleanPackages(
        project.path,
        { PACK_TARGET_FOLDER: "." }
      );
      // Assert
      expect(result.succeeded)
        .toBeFalse();
      expect(result.output)
        .toContain("Cannot delete the current working directory");
      expect(fs.existsSync(project.fullPathFor("precious.txt")))
        .toBeTrue();
    });
  });
});
