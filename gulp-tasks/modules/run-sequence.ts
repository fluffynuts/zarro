(function () {
  // The run-sequence package was for gulp 3, which zarro no longer supports: gulp 4+ has series
  const
    setTaskName = requireModule<SetTaskName>("set-task-name"),
    gulp = requireModule<Gulp>("gulp");
  module.exports = function () {
    const
      args = Array.from(arguments),
      callback = args.pop() as Function;
    if (typeof callback !== "function") {
      throw new Error(`runSequence should be called with any number of arguments, the last of which is a callback for when the sequence is completed`);
    }
    const composite = gulp.series.apply(gulp, args as string[]);
    setTaskName(composite, "(sequence)");
    composite((err: Error) => {
      if (err) {
        throw err;
      }
      callback();
    });
  };
})();
