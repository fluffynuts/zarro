import "expect-even-more-jest";
import * as fs from "fs";
import * as path from "path";

// a stray .only quietly skips every other test in its file (30 of the env tests were skipped this way for a long
// time), and jest doesn't mind
describe(`the specs`, () => {
  const
    root = path.resolve("tests"),
    focused = /\b(?:describe|it|test)\.only\(|\b(?:fit|fdescribe)\(/;

  function specsUnder(folder: string): string[] {
    return fs.readdirSync(folder, { withFileTypes: true })
      .flatMap(entry => {
        const full = path.join(folder, entry.name);
        if (entry.isDirectory()) {
          return entry.name === "resources" || entry.name === "node_modules"
            ? []
            : specsUnder(full);
        }
        return entry.name.endsWith(".spec.ts")
          ? [ full ]
          : [];
      });
  }

  it(`should not focus on any test or suite`, () => {
    // Arrange
    // Act
    const offending = specsUnder(root)
      .filter(file => focused.test(fs.readFileSync(file, "utf8")))
      .map(file => path.relative(root, file));
    // Assert
    expect(offending)
      .toEqual([]);
  });
});
