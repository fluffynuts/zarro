import "expect-even-more-jest";
import * as path from "path";
import { spawnSync } from "child_process";
import { Sandbox } from "filesystem-sandbox";

// the search is run in a child process with a timeout: a search which never ends would otherwise hang the whole run
describe(`find-package-root`, () => {
  afterAll(async () => {
    await Sandbox.destroyAll();
  });

  interface Outcome {
    found?: { dir: string, name: string };
    error?: string;
    timedOut: boolean;
  }

  function search(startFile: string, packageName: string): Outcome {
    const script = `
      const find = require(${ JSON.stringify(path.resolve("index-modules/find-package-root")) });
      try {
        const { dir, pkg } = find(${ JSON.stringify(startFile) }, ${ JSON.stringify(packageName) });
        console.log(JSON.stringify({ found: { dir, name: pkg.name } }));
      } catch (e) {
        console.log(JSON.stringify({ error: e.message }));
      }
    `;
    const result = spawnSync(process.execPath, [ "-e", script ], { encoding: "utf8", timeout: 10000 });
    if (result.error || result.status === null) {
      return { timedOut: true };
    }
    return { ...JSON.parse(result.stdout.trim()), timedOut: false };
  }

  async function sandboxWith(files: Record<string, string>) {
    const sandbox = await Sandbox.create();
    for (const [ name, contents ] of Object.entries(files)) {
      await sandbox.writeFile(name, contents);
    }
    return sandbox;
  }

  it(`should find the package.json next to the start file`, async () => {
    // Arrange
    const sandbox = await sandboxWith({
      "pkg/package.json": JSON.stringify({ name: "wanted" }),
      "pkg/index.js": ""
    });
    // Act
    const result = search(sandbox.fullPathFor("pkg/index.js"), "wanted");
    // Assert
    expect(result)
      .toEqual({ found: { dir: sandbox.fullPathFor("pkg"), name: "wanted" }, timedOut: false });
  });

  it(`should keep looking upwards when the start file's folder has no package.json`, async () => {
    // Arrange
    const sandbox = await sandboxWith({
      "pkg/package.json": JSON.stringify({ name: "wanted" }),
      "pkg/lib/deeper/index.js": ""
    });
    // Act
    const result = search(sandbox.fullPathFor("pkg/lib/deeper/index.js"), "wanted");
    // Assert
    expect(result)
      .toEqual({ found: { dir: sandbox.fullPathFor("pkg"), name: "wanted" }, timedOut: false });
  });

  it(`should keep looking upwards past a package.json for another package`, async () => {
    // Arrange
    const sandbox = await sandboxWith({
      "pkg/package.json": JSON.stringify({ name: "wanted" }),
      "pkg/inner/package.json": JSON.stringify({ name: "something-else" }),
      "pkg/inner/index.js": ""
    });
    // Act
    const result = search(sandbox.fullPathFor("pkg/inner/index.js"), "wanted");
    // Assert
    expect(result)
      .toEqual({ found: { dir: sandbox.fullPathFor("pkg"), name: "wanted" }, timedOut: false });
  });

  it(`should keep looking upwards past a package.json it can't read`, async () => {
    // Arrange
    const sandbox = await sandboxWith({
      "pkg/package.json": JSON.stringify({ name: "wanted" }),
      "pkg/broken/package.json": "{ this is not json",
      "pkg/broken/index.js": ""
    });
    // Act
    const result = search(sandbox.fullPathFor("pkg/broken/index.js"), "wanted");
    // Assert
    expect(result)
      .toEqual({ found: { dir: sandbox.fullPathFor("pkg"), name: "wanted" }, timedOut: false });
  });

  it(`should say it could not find the package, rather than search forever, when no package.json above is for it`, async () => {
    // Arrange
    const sandbox = await sandboxWith({
      "pkg/package.json": JSON.stringify({ name: "something-else" }),
      "pkg/lib/index.js": ""
    });
    // Act
    const result = search(sandbox.fullPathFor("pkg/lib/index.js"), "wanted-but-not-there");
    // Assert
    expect(result)
      .toEqual({ error: "Could not find wanted-but-not-there's package.json", timedOut: false });
  });
});
