import "expect-even-more-jest";
import { faker } from "@faker-js/faker";
import * as path from "path";
import { spawnSync } from "child_process";

// zarro's gulp is gulp 5, with the gulp 3 style of defining tasks still working (and forward references),
// so tasks written long ago, and tasks which people write the way they always have, keep working
describe(`gulp`, () => {
  const gulp = requireModule<Gulp>("gulp");

  function uniqueName(prefix: string) {
    return `${ prefix }-${ faker.string.alphanumeric(8) }`;
  }

  function run(task: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      (gulp as any).series(task)((err: Error | undefined) => err ? reject(err) : resolve());
    });
  }

  it(`should run a task defined with just a name and a function`, async () => {
    // Arrange
    const
      name = uniqueName("plain"),
      ran = [] as string[];
    gulp.task(name, async () => {
      ran.push(name);
    });
    // Act
    await run(name);
    // Assert
    expect(ran)
      .toEqual([ name ]);
  });

  it(`should take a help string as the second argument, as a description`, () => {
    // Arrange
    const
      name = uniqueName("helpful"),
      help = faker.lorem.sentence();
    // Act
    const task = (gulp as any).task(name, help, async () => {
    });
    // Assert
    expect(task.description)
      .toEqual(help);
  });

  it(`should run the tasks in a dependency array before the task itself`, async () => {
    // Arrange
    const
      first = uniqueName("dep-a"),
      second = uniqueName("dep-b"),
      name = uniqueName("with-deps"),
      ran = [] as string[];
    gulp.task(first, async () => {
      ran.push("a");
    });
    gulp.task(second, async () => {
      ran.push("b");
    });
    (gulp as any).task(name, [ first, second ], async () => {
      ran.push("task");
    });
    // Act
    await run(name);
    // Assert
    expect(ran.slice(-1))
      .toEqual([ "task" ]);
    expect(ran.slice().sort())
      .toEqual([ "a", "b", "task" ]);
  });

  it(`should allow a dependency array and a help string together`, async () => {
    // Arrange
    const
      dep = uniqueName("dep"),
      name = uniqueName("both"),
      ran = [] as string[];
    gulp.task(dep, async () => {
      ran.push("dep");
    });
    // Act
    (gulp as any).task(name, "does both", [ dep ], async () => {
      ran.push("task");
    });
    await run(name);
    // Assert
    expect(ran)
      .toEqual([ "dep", "task" ]);
  });

  it(`should allow a task to depend on one which is defined later`, async () => {
    // Arrange
    const
      early = uniqueName("early"),
      late = uniqueName("late"),
      ran = [] as string[];
    (gulp as any).task(early, [ late ], async () => {
      ran.push("early");
    });
    gulp.task(late, async () => {
      ran.push("late");
    });
    // Act
    await run(early);
    // Assert
    expect(ran)
      .toEqual([ "late", "early" ]);
  });

  it(`should provide a help task`, () => {
    // Arrange
    // Act
    const help = (gulp as any).task("help");
    // Assert
    expect(help)
      .toBeDefined();
  });

  it(`should not leak its working variables into the global scope`, () => {
    // Arrange
    const
      requireModulePath = path.resolve("gulp-tasks/modules/require-module"),
      script = `
        const requireModule = require(${ JSON.stringify(requireModulePath) });
        requireModule("gulp");
        console.log(JSON.stringify([ "gulp", "help", "FwdRef" ].filter(name => name in globalThis)));
      `;
    // Act
    const result = spawnSync(process.execPath, [ "-e", script ], { encoding: "utf8", timeout: 60000 });
    // Assert
    expect(result.stderr)
      .toEqual("");
    expect(JSON.parse(result.stdout.trim().split("\n").pop() as string))
      .toEqual([]);
  });
});
