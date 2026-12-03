import "expect-even-more-jest";
import * as path from "path";
import { Sandbox } from "filesystem-sandbox";

describe(`release-npm`, () => {
  const gulp = requireModule<Gulp>("gulp");
  let originalCwd: string;

  beforeAll(() => {
    // the real one would give the package a version: here, we want to see what happens when it has none
    gulp.task("increment-package-json-version", async () => {
    });
    require(path.resolve("gulp-tasks/release-npm"));
  });
  beforeEach(() => {
    originalCwd = process.cwd();
  });
  afterEach(async () => {
    process.chdir(originalCwd);
    await Sandbox.destroyAll();
  });

  it(`should say which package.json has no version`, async () => {
    // Arrange
    const sandbox = await Sandbox.create();
    await sandbox.writeFile("package.json", JSON.stringify({ name: "no-version-here" }));
    process.chdir(sandbox.path);
    // Act
    const
      onError = (e: { error: Error }) => captured.push(e.error),
      captured = [] as Error[];
    (gulp as any).on("error", onError);
    const error = await new Promise<Error | undefined>(resolve => {
      (gulp as any).series("release-npm")((err?: Error) => resolve(err));
    }).finally(() => (gulp as any).removeListener("error", onError));
    // Assert
    expect(error?.message)
      .toEqual(
        `The package.json at ${ path.join(fs_realpath(sandbox.path), "package.json") } has no version, ` +
        `so there is nothing to release: add a "version" to it.`
      );
  });

  function fs_realpath(p: string) {
    return require("fs").realpathSync(p);
  }
});
