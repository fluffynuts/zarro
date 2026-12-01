import "expect-even-more-jest";
import * as path from "path";
import { spawnSync } from "child_process";
import { Sandbox } from "filesystem-sandbox";

// Zarro does not bring TypeScript: it is only needed when a project has TypeScript tasks, and the project's own version
// must never be overridden by one of zarro's. So when it is needed, it is the project's, and when it isn't there, the
// project is told what to do.
describe(`transpiling TypeScript local tasks`, () => {
  afterAll(async () => {
    await Sandbox.destroyAll();
  });

  function runZarroIn(sandbox: Sandbox, preload?: string) {
    const
      env = { ...process.env } as Record<string, string | undefined>,
      args = [ ...(preload ? [ "-r", preload ] : []), path.resolve("index.js"), "--help" ];
    delete env.RUNNING_AS_ZARRO;
    return spawnSync(process.execPath, args, {
      cwd: sandbox.path,
      env: env as NodeJS.ProcessEnv,
      input: "",
      timeout: 120000,
      encoding: "utf8"
    });
  }

  it(`should say which files need it and how to get it, and stop, when the project has none`, async () => {
    // Arrange
    const sandbox = await Sandbox.create();
    await sandbox.writeFile("local-tasks/first.ts", "export {};\n");
    await sandbox.writeFile("local-tasks/second.ts", "export {};\n");
    // typescript is in zarro's own checkout: hide it, as it would be in a project which hasn't got it
    const preload = await sandbox.writeFile(
      "hide-typescript.js",
      `const Module = require("module"), original = Module._resolveFilename;
       Module._resolveFilename = function(request) {
         if (request === "typescript") { const e = new Error("Cannot find module 'typescript'"); e.code = "MODULE_NOT_FOUND"; throw e; }
         return original.apply(this, arguments);
       };`
    );
    // Act
    const result = runZarroIn(sandbox, sandbox.fullPathFor("hide-typescript.js"));
    // Assert
    expect(preload)
      .toBeDefined();
    expect(result.status)
      .toEqual(2);
    expect(result.stderr)
      .toContain(
        `There are TypeScript files to transpile, but the 'typescript' package can't be found:\n` +
        `- ${ path.join(sandbox.path, "local-tasks", "first.ts") }\n` +
        `- ${ path.join(sandbox.path, "local-tasks", "second.ts") }\n` +
        `Zarro doesn't bring its own, so that the TypeScript version of your project is never overridden: ` +
        `install one in your project (eg: npm install --save-dev typescript) and run zarro again.`
      );
  });

  it(`should use the typescript of the project, rather than one which happens to be near zarro`, async () => {
    // Arrange
    const sandbox = await Sandbox.create();
    await sandbox.writeFile("local-tasks/hello.ts", "export const hello: string = 'hello';\n");
    await sandbox.writeFile("node_modules/typescript/package.json", JSON.stringify({ name: "typescript", version: "0.0.0-stub", main: "index.js" }));
    await sandbox.writeFile(
      "node_modules/typescript/index.js",
      `module.exports = {
         ModuleKind: { CommonJS: 1 },
         transpileModule: () => ({ outputText: "// transpiled by the typescript of the project\\n" })
       };`
    );
    // Act
    const result = runZarroIn(sandbox);
    // Assert
    expect(result.status)
      .toEqual(0);
    expect(await sandbox.readTextFile("local-tasks/hello.generated.js"))
      .toContain("transpiled by the typescript of the project");
  });
});
