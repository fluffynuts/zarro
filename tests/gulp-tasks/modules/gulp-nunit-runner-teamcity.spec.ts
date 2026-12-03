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
          // a real process emits both, in this order
          setImmediate(() => {
            child.emit("exit", 0);
            child.emit("close", 0);
          });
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
    const
      stream = runner({ teamcity: true }),
      events = [] as string[];
    // Act
    await new Promise<void>(resolve => {
      stream.on("error", (e: Error) => events.push(`error: ${ e.message }`));
      stream.on("end", () => events.push("end"));
      stream.resume();
      stream.write({ path: "some.dll" });
      stream.end();
      // long enough for anything which is going to happen after the first end
      setTimeout(resolve, 100);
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

  it(`should end once, without complaint, when the process goes through exit and then close`, async () => {
    // Arrange
    spyOn(console, "log");
    const
      runner = runnerWithFakeNunit(args => {
        const resultArg = args.find(a => a.startsWith("-result:") || a.startsWith("/result:"));
        nodeFs.writeFileSync(
          (resultArg || "").substring("-result:".length),
          `<test-results><test-suite type="Assembly" name="some.dll"></test-suite></test-results>`
        );
      }),
      stream = runner({ teamcity: true }),
      events = [] as string[];
    // Act
    await new Promise<void>(resolve => {
      stream.on("error", (e: Error) => events.push(`error: ${ e.message }`));
      stream.on("end", () => events.push("end"));
      stream.resume();
      stream.write({ path: "some.dll" });
      stream.end();
      setTimeout(resolve, 100);
    });
    // Assert
    expect(events)
      .toEqual([ "end" ]);
  });
});
