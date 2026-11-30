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


  describe(`real tasks, run the way a consumer runs them: from their project folder`, () => {
    const
      zarro = path.join(path.dirname(__dirname), "index.js"),
      which = require("which");

    afterAll(async () => {
      await Sandbox.destroyAll();
    });

    // an env value of undefined removes the variable, so a developer's own settings can't leak in
    async function runZarro(
      args: string[],
      cwd: string,
      env: Record<string, string | undefined> = {}
    ): Promise<{ succeeded: boolean, output: string }> {
      const
        output = [] as string[],
        collect = (data: string) => output.push(`${ data }`),
        childEnv = { ...process.env } as Record<string, string | undefined>;
      for (const key of Object.keys(env)) {
        if (env[key] === undefined) {
          delete childEnv[key];
        } else {
          childEnv[key] = env[key];
        }
      }
      // the callbacks get one line at a time, without its newline; colours are not of interest
      const text = () => output.join("\n").replace(/\u001b\[[0-9;]*m/g, "");
      try {
        await system("node", [ zarro, ...args ], {
          cwd,
          env: childEnv as NodeJS.ProcessEnv,
          stdout: collect,
          stderr: collect
        });
        return { succeeded: true, output: text() };
      } catch (e) {
        return { succeeded: false, output: text() };
      }
    }

    describe(`clean-packages`, () => {
      it(`should empty the packages folder, leaving it there`, async () => {
        // Arrange
        const project = await Sandbox.create();
        await project.mkdir("packages/nested");
        await project.writeFile("packages/a.nupkg", "a");
        await project.writeFile("packages/nested/b.nupkg", "b");
        await project.writeFile("keep.txt", "not a package");
        // Act
        const result = await runZarro([ "clean-packages" ], project.path);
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
        const result = await runZarro(
          [ "clean-packages" ],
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
        const result = await runZarro(
          [ "clean-packages" ],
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

    describe(`the deprecated msbuild toolchain (DOTNET_CORE=0)`, () => {
      // not require.resolve: under jest that finds zarro's own gulp-msbuild wrapper module, and it is the
      // child process (plain node, looking in zarro's node_modules) which matters
      function installedInZarro(name: string): boolean {
        return fs.existsSync(path.join(path.dirname(__dirname), "node_modules", name));
      }

      it(`should say it is deprecated, point to SDK-style projects, and list what to install, without gulp-msbuild`, async () => {
        // Arrange
        expect(installedInZarro("gulp-msbuild"))
          .toBeFalse(); // this test relies on zarro, like its consumers now, not providing gulp-msbuild
        const project = await Sandbox.create();
        await project.writeFile("legacy.sln", "not really a solution: the toolchain is chosen before it is read");
        // Act
        const result = await runZarro([ "clean" ], project.path, { DOTNET_CORE: "0" });
        // Assert
        expect(result.succeeded)
          .toBeFalse();
        expect(result.output)
          .toContain("The msbuild toolchain (DOTNET_CORE=0) is deprecated");
        expect(result.output)
          .toContain("SDK-style");
        expect(result.output)
          .toContain("Microsoft.NET.Sdk");
        expect(result.output)
          .toContain("needs:\n- gulp-msbuild\n- uuid\nwhich zarro no longer installs");
        expect(result.output)
          .toContain("npm install --save-dev gulp-msbuild@^0.11.3 uuid");
        expect(result.output)
          .toContain(".zarro-defaults");
      });
    });

    describe(`the default toolchain (DOTNET_CORE not set): the dotnet cli`, () => {
      it(`should clean with dotnet, without a word about the msbuild toolchain`, async () => {
        // Arrange
        const project = await Sandbox.create();
        await project.writeFile("some.sln", "not a valid solution: only the choice of toolchain matters here");
        // Act
        const result = await runZarro([ "clean" ], project.path, { DOTNET_CORE: undefined });
        // Assert
        expect(result.output)
          .toContain("Cleaning");
        expect(result.output)
          .not.toContain("msbuild toolchain");
        expect(result.output)
          .not.toContain("gulp-msbuild");
      });

      // needs the dotnet sdk, and nuget.org for the restore
      const canBuildWithDotnet = !!which.sync("dotnet", { nothrow: true }) &&
        !(process.env.SKIP_SLOW_NETWORK_TESTS);
      (canBuildWithDotnet ? it : it.skip)(`should build an SDK-style solution`, async () => {
        // Arrange
        const
          fixture = path.join(path.dirname(__dirname), "tests", "resources", "dotnet-core-unit-tests", "src"),
          project = await Sandbox.create();
        fs.cpSync(fixture, project.fullPathFor("src"), { recursive: true });
        // Act
        const result = await runZarro([ "build" ], project.path, { DOTNET_CORE: undefined });
        // Assert
        expect(result.output)
          .not.toContain("msbuild toolchain");
        expect(result.output)
          .toContain("Build succeeded");
        expect(result.succeeded)
          .toBeTrue();
      }, 240000);
    });

    describe(`reporting a failed build (quick-build, so only the build is attempted)`, () => {
      // a solution which dotnet refuses fails the build every time, quickly, and without the network
      const haveDotnet = !!which.sync("dotnet", { nothrow: true });

      async function failingBuild(env: Record<string, string | undefined>) {
        const project = await Sandbox.create();
        await project.writeFile("bad.sln", "not a solution");
        return runZarro([ "quick-build" ], project.path, { DOTNET_CORE: undefined, ...env });
      }

      (haveDotnet ? it : it.skip)(`should summarise the failure, and suggest BUILD_RETRIES, when no retries were asked for`, async () => {
        // Arrange
        // Act
        const result = await failingBuild({ BUILD_RETRIES: undefined });
        // Assert
        expect(result.succeeded)
          .toBeFalse();
        expect(result.output)
          .toContain("Build fails!");
        expect(result.output)
          .toContain("I suggest setting the environment");
        expect(result.output)
          .toContain("BUILD_RETRIES");
        expect(result.output)
          .not.toContain("Gave up");
      });

      (haveDotnet ? it : it.skip)(`should say it gave up after retries + 1 attempts, and still summarise, without suggesting retries again`, async () => {
        // Arrange
        // Act
        const result = await failingBuild({ BUILD_RETRIES: "1" });
        // Assert
        expect(result.succeeded)
          .toBeFalse();
        expect(result.output)
          .toContain("Build fails: ");
        expect(result.output)
          .toContain("Gave up after 2 attempts");
        expect(result.output)
          .toContain("Build fails!");
        expect(result.output)
          .not.toContain("I suggest setting the environment");
      });
    });
  });
});

