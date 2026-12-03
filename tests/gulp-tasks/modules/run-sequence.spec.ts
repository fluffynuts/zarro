import "expect-even-more-jest";

describe(`run-sequence`, () => {
  const
    gulp = requireModule<Gulp>("gulp"),
    runSequence = requireModule<RunSequence>("run-sequence");

  function register(name: string, fn: () => Promise<void> | void) {
    gulp.task(name, async () => fn());
  }

  it(`should run the tasks in the order given, then call back`, async () => {
    // Arrange
    const ran = [] as string[];
    register("rs-first", async () => {
      await new Promise(resolve => setTimeout(resolve, 20));
      ran.push("first");
    });
    register("rs-second", () => {
      ran.push("second");
    });
    // Act
    await new Promise<void>(resolve => runSequence("rs-first", "rs-second", () => {
      ran.push("done");
      resolve();
    }));
    // Assert
    expect(ran)
      .toEqual([ "first", "second", "done" ]);
  });

  it(`should say a callback is needed when given just one task and no callback`, () => {
    // Arrange
    register("rs-lonely", () => {
    });
    // Act
    const act = () => runSequence("rs-lonely");
    // Assert
    expect(act)
      .toThrow(/callback/);
  });

  it(`should insist on a callback as the last argument`, () => {
    // Arrange
    register("rs-only", () => {
    });
    // Act
    const act = () => runSequence("rs-only", "rs-only");
    // Assert
    expect(act)
      .toThrow(/callback/);
  });
});
