import "expect-even-more-jest";
import * as path from "path";
import { Sandbox } from "filesystem-sandbox";
import { spawnSync } from "child_process";

describe(`start/gulpfile.js`, () => {
  afterAll(async () => {
    await Sandbox.destroyAll();
  });

  // zarro used to be a folder of tasks to submodule into a repo, and this gulpfile would then
  // bootstrap the repo: npm init, install packages, add npm scripts. Zarro is a package now, and
  // the zarro binary is the way in, so loading this file only ever loads the tasks.
  it(`should not try to bootstrap the project it is run in`, async () => {
    // Arrange
    const
      sandbox = await Sandbox.create(),
      gulpfile = path.resolve("gulp-tasks/start/gulpfile.js"),
      env = { ...process.env } as Record<string, string | undefined>;
    delete env.RUNNING_AS_ZARRO;
    // Act
    const result = spawnSync(process.execPath, [ gulpfile ], {
      cwd: sandbox.path,
      env: env as NodeJS.ProcessEnv,
      input: "",
      timeout: 60000,
      encoding: "utf8"
    });
    // Assert
    const output = `${ result.stdout }${ result.stderr }`;
    expect(output)
      .not.toMatch(/package\.json first|install the dependencies|installing missing deps/);
    expect(await sandbox.fileExists("package.json"))
      .toBeFalse();
  });
});
