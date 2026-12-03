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

  function runGulpfile(gulpfile: string, cwd: string, extraEnv: Record<string, string>) {
    const env = { ...process.env, ...extraEnv } as Record<string, string | undefined>;
    delete env.RUNNING_AS_ZARRO;
    return spawnSync(process.execPath, [ gulpfile ], {
      cwd,
      env: env as NodeJS.ProcessEnv,
      input: "",
      timeout: 60000,
      encoding: "utf8"
    });
  }

  it(`should say so, and exit, when GULP_TASKS_FOLDER points at a folder which isn't there`, async () => {
    // Arrange
    const
      sandbox = await Sandbox.create(),
      missing = sandbox.fullPathFor("not-there");
    // Act
    const result = runGulpfile(path.resolve("gulp-tasks/start/gulpfile.js"), sandbox.path, { GULP_TASKS_FOLDER: missing });
    // Assert
    expect(result.status)
      .toEqual(2);
    expect(result.stderr)
      .toContain("GULP_TASKS_FOLDER");
    expect(result.stderr)
      .toContain(missing);
    expect(result.stderr)
      .not.toMatch(/clone/i);
  });

  it(`should say how to get zarro's tasks when it can't find them`, async () => {
    // Arrange
    const
      sandbox = await Sandbox.create(),
      copy = await sandbox.writeFile("gulpfile.js", require("fs").readFileSync(path.resolve("gulp-tasks/start/gulpfile.js"), "utf8")),
      env = { NODE_PATH: path.resolve("node_modules"), GULP_TASKS_FOLDER: "" };
    // Act
    const result = runGulpfile(sandbox.fullPathFor("gulpfile.js"), sandbox.path, env);
    // Assert
    expect(copy)
      .toBeDefined();
    expect(result.stderr)
      .toContain("npm install --save-dev zarro");
    expect(result.stderr)
      .toContain("GULP_TASKS_FOLDER");
    expect(result.stderr)
      .not.toMatch(/clone/i);
  });
});
