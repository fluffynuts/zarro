import "expect-even-more-jest";
import * as os from "os";
import * as path from "path";
import { EventEmitter } from "events";

// with teamcity on and no result file asked for, the runner has nunit write one to the temp folder, reads it, and
// removes it
describe(`gulp-nunit-runner when reporting to teamcity`, () => {
  const nodeFs = require("fs");

  function runnerWithFakeNunit(onSpawn: (args: string[]) => void) {
    let runner: any;
    jest.isolateModules(() => {
      const realChildProcess = jest.requireActual("child_process");
      jest.doMock("child_process", () => ({
        ...realChildProcess,
        spawn: (exe: string, args: string[]) => {
          onSpawn(args);
          const child = new EventEmitter();
          setImmediate(() => child.emit("exit", 0));
          return child;
        }
      }));
      runner = require(path.resolve("gulp-tasks/modules/gulp-nunit-runner/lib/index"));
    });
    jest.dontMock("child_process");
    return runner;
  }

  it(`should have nunit write its result under the temp folder, and clean it up afterwards`, async () => {
    // Arrange
    spyOn(console, "log");
    let resultFile = "";
    const runner = runnerWithFakeNunit(args => {
      const resultArg = args.find(a => a.startsWith("-result:") || a.startsWith("/result:"));
      resultFile = (resultArg || "").substring("-result:".length);
      nodeFs.writeFileSync(
        resultFile,
        `<test-results><test-suite type="Assembly" name="some.dll"></test-suite></test-results>`
      );
    });
    const stream = runner({ teamcity: true });
    // Act
    await new Promise<void>((resolve, reject) => {
      stream.on("error", reject);
      stream.on("end", resolve);
      stream.resume();
      stream.write({ path: "some.dll" });
      stream.end();
    });
    // Assert
    expect(resultFile)
      .not.toEqual("");
    expect(path.dirname(resultFile))
      .toEqual(os.tmpdir());
    expect(path.extname(resultFile))
      .toEqual(".xml");
    expect(nodeFs.existsSync(resultFile))
      .toBeFalse();
  });
});
