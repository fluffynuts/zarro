import "expect-even-more-jest";
import * as fs from "fs";
import * as path from "path";

describe(`workflow invariants`, () => {
  const
    folder = path.join(path.dirname(__dirname), ".github", "workflows"),
    workflows = fs.readdirSync(folder)
      .filter(f => /\.ya?ml$/.test(f))
      .map(file => ({ file, text: fs.readFileSync(path.join(folder, file), "utf8") }));

  it(`should find the workflows`, () => {
    // Arrange
    // Act
    // Assert
    expect(workflows.length)
      .toBeGreaterThan(0);
  });

  describe(`apt`, () => {
    const
      usesApt = /\bapt(-get)?\s+(update|install)\b/,
      withApt = workflows.filter(w => usesApt.test(w.text));

    it(`should be used by at least one workflow (or this rule can go)`, () => {
      // Arrange
      // Act
      // Assert
      expect(withApt.length)
        .toBeGreaterThan(0);
    });

    withApt.forEach(({ file, text }) => {
      it(`should retry failed downloads, set up before it is first used, in ${ file }: mirrors have transient 503s`, () => {
        // Arrange
        const
          retries = text.search(/Acquire::Retries\s+"?[1-9]/),
          firstUse = text.search(usesApt);
        // Act
        // Assert
        expect(retries)
          .toBeGreaterThanOrEqual(0);
        expect(retries)
          .toBeLessThan(firstUse);
      });
    });
  });
});
