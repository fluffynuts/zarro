import "expect-even-more-jest";
import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";

// tmp/ is where clones of other projects live while they are being worked on together with zarro (it is git-ignored).
// Zarro's own compile and test run must leave them alone: compiling put .js files into those clones, and testing ran
// their specs as zarro's.
describe(`zarro's tooling and the tmp folder`, () => {
  const probeFolder = path.resolve("tmp", "__probe_for_zarro_tooling__");

  beforeEach(() => {
    fs.mkdirSync(probeFolder, { recursive: true });
    fs.writeFileSync(path.join(probeFolder, "probe.ts"), "export const probe: number = 1;\n");
    fs.mkdirSync(path.join(probeFolder, "tests"), { recursive: true });
    fs.writeFileSync(path.join(probeFolder, "tests", "probe.spec.ts"), "describe('probe', () => { it('is not zarro', () => {}); });\n");
  });
  afterEach(() => {
    fs.rmSync(probeFolder, { recursive: true, force: true });
  });

  function run(args: string[]): string {
    const result = spawnSync(process.execPath, args, { cwd: path.resolve("."), encoding: "utf8", timeout: 120000 });
    return `${ result.stdout }${ result.stderr }`;
  }

  it(`should not compile what is under tmp`, () => {
    // Arrange
    // Act
    const files = run([ path.resolve("node_modules/typescript/lib/tsc.js"), "--listFilesOnly", "-p", "tsconfig.json" ]);
    // Assert
    expect(files)
      .not.toContain("__probe_for_zarro_tooling__");
  });

  it(`should not run the specs under tmp`, () => {
    // Arrange
    // Act
    const tests = run([ path.resolve("node_modules/jest/bin/jest.js"), "--listTests" ]);
    // Assert
    expect(tests)
      .not.toContain("__probe_for_zarro_tooling__");
  });
});
