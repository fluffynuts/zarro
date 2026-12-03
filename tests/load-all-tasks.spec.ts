import "expect-even-more-jest";
import * as path from "path";
import { spawnSync } from "child_process";

// every task file is loaded, in one process, whenever zarro runs, so one task file which can't load (say, one which
// uses a variable that no longer happens to be global) stops zarro for everyone
describe(`loading all of zarro's tasks`, () => {
  it(`should list the tasks, which means every task file loaded`, () => {
    // Arrange
    const env = { ...process.env } as Record<string, string | undefined>;
    delete env.RUNNING_AS_ZARRO;
    // Act
    const result = spawnSync(process.execPath, [ path.resolve("index.js"), "--tasks" ], {
      cwd: path.resolve("."),
      env: env as NodeJS.ProcessEnv,
      input: "",
      timeout: 120000,
      encoding: "utf8"
    });
    // Assert
    expect(result.stderr)
      .not.toMatch(/ReferenceError|Error:/);
    expect(result.status)
      .toEqual(0);
    expect(result.stdout)
      .toContain("nuget-push");
    expect(result.stdout)
      .toContain("build");
  });
});
