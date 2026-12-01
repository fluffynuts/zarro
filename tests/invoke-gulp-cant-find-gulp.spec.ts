import "expect-even-more-jest";
import * as path from "path";

// the last resort: zarro can't resolve gulp through its own dependencies, it isn't on the PATH, and the
// node_modules/.bin it falls back on isn't there either
describe(`invoke-gulp when gulp can't be found anywhere`, () => {
  const projectDir = path.resolve(".");

  function handlerWithGulpNowhere(): (args: string[]) => Promise<void> {
    let handler: any;
    jest.isolateModules(() => {
      const realYafs = jest.requireActual("yafs");
      jest.doMock("yafs", () => ({
        ...realYafs,
        fileExistsSync: (p: string) => p.endsWith("gulp.js")
          ? false
          : realYafs.fileExistsSync(p)
      }));
      jest.doMock("which", () => () => Promise.reject(new Error("not on the path")));
      jest.doMock(path.resolve("index-modules/is-dir"), () => async () => false);
      jest.doMock("gulp-cli", () => jest.fn());
      handler = require(path.resolve("index-modules/handlers/invoke-gulp")).handler;
    });
    return handler;
  }

  afterEach(() => {
    jest.dontMock("yafs");
    jest.dontMock("which");
  });

  it(`should say what it tried, and what to do, when there is no node_modules/.bin to look in`, async () => {
    // Arrange
    spyOn(console, "error");
    spyOn(console, "warn");
    const handler = handlerWithGulpNowhere();
    // Act
    const error = await handler([ "build" ]).then(() => undefined, (e: Error) => e);
    // Assert
    expect(error?.message)
      .toEqual(
        `Unable to find gulp. It is a dependency of zarro, so it should have been installed with it, but it can't be ` +
        `resolved from ${ projectDir }, it isn't on your PATH, and there is no ${ path.join(projectDir, "node_modules", ".bin") } ` +
        `folder to look in. Try reinstalling your project's dependencies (npm install).`
      );
  });
});
