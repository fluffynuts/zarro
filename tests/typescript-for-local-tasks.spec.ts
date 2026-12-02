import "expect-even-more-jest";
import * as path from "path";
import { spawnSync } from "child_process";
import { Sandbox } from "filesystem-sandbox";
import { shouldSkipSlowNetworkTests } from "./test-helpers/should-skip-slow-network-tests";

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

  // TypeScript 7 is a native compiler: its package has no transpileModule (or anything else of the compiler api) to call
  // in-process, but its tsc is fast when it doesn't type-check
  describe(`when the typescript of the project has no api to transpile with (TypeScript 7 and later)`, () => {
    it(`should transpile with its tsc, without type-checking, to the same module system and target as ever`, async () => {
      // Arrange
      const sandbox = await Sandbox.create();
      await sandbox.writeFile("local-tasks/hello.ts", "export const hello: string = 'hello';\n");
      await sandbox.writeFile("node_modules/typescript/package.json", JSON.stringify({
        name: "typescript", version: "7.0.0-stub", main: "index.js", bin: { tsc: "bin/tsc" }
      }));
      await sandbox.writeFile("node_modules/typescript/index.js", `module.exports = { version: "7.0.0-stub", versionMajorMinor: "7.0" };`);
      // stands in for tsc: writes <outDir>/<name>.js for the file it is given, and notes how it was called
      await sandbox.writeFile(
        "node_modules/typescript/bin/tsc",
        `const fs = require("fs"), path = require("path"), args = process.argv.slice(2);
         const outDir = args[args.indexOf("--outDir") + 1], file = args[args.length - 1];
         fs.writeFileSync(path.join(process.cwd(), "tsc-args.json"), JSON.stringify(args));
         fs.mkdirSync(outDir, { recursive: true });
         fs.writeFileSync(path.join(outDir, path.basename(file).replace(/\\.ts$/, ".js")), "// transpiled by the native tsc\\n");`
      );
      // Act
      const result = runZarroIn(sandbox);
      // Assert
      expect(result.status)
        .toEqual(0);
      expect(await sandbox.readTextFile("local-tasks/hello.generated.js"))
        .toContain("transpiled by the native tsc");
      const args = JSON.parse(await sandbox.readTextFile("tsc-args.json")) as string[];
      expect(args)
        .toContain("--noCheck");
      expect(args.slice(args.indexOf("--module"), args.indexOf("--module") + 2))
        .toEqual([ "--module", "commonjs" ]);
      expect(args.slice(args.indexOf("--target"), args.indexOf("--target") + 2))
        .toEqual([ "--target", "es2017" ]);
      expect(args)
        .toContain("--esModuleInterop");
      expect(args[args.length - 1])
        .toEqual(path.join(sandbox.path, "local-tasks", "hello.ts"));
    });

    it(`should say what is wrong, rather than fail obscurely, when it has no tsc to use either`, async () => {
      // Arrange
      const sandbox = await Sandbox.create();
      await sandbox.writeFile("local-tasks/hello.ts", "export const hello: string = 'hello';\n");
      await sandbox.writeFile("node_modules/typescript/package.json", JSON.stringify({ name: "typescript", version: "9.9.9", main: "index.js" }));
      await sandbox.writeFile("node_modules/typescript/index.js", `module.exports = { version: "9.9.9" };`);
      // Act
      const result = runZarroIn(sandbox);
      // Assert
      expect(result.status)
        .toEqual(2);
      expect(result.stderr)
        .toContain(
          `The typescript of this project (9.9.9) can't be used to transpile: ` +
          `it has no transpileModule, and no tsc to run instead.`
        );
    });
  });

  if (shouldSkipSlowNetworkTests()) {
    return;
  }

  describe(`with the real TypeScript 7`, () => {
    it(`should transpile a local task`, async () => {
      // Arrange
      const sandbox = await Sandbox.create();
      await sandbox.writeFile("package.json", JSON.stringify({ name: "ts7-project", version: "1.0.0" }));
      // real projects have one, and tsc won't take files from the command line when it is there
      await sandbox.writeFile("tsconfig.json", JSON.stringify({ compilerOptions: { strict: true } }));
      await sandbox.writeFile("local-tasks/hello.ts", "export const hello = (name: string): string => `hello ${ name }`;\n");
      const install = spawnSync(
        process.platform === "win32" ? "npm.cmd" : "npm",
        [ "install", "--no-audit", "--no-fund", "--ignore-scripts", "typescript@7" ],
        { cwd: sandbox.path, encoding: "utf8", timeout: 240000, shell: process.platform === "win32" }
      );
      expect(install.status)
        .toEqual(0);
      // Act
      const result = runZarroIn(sandbox);
      // Assert
      expect(result.status)
        .toEqual(0);
      expect(await sandbox.readTextFile("local-tasks/hello.generated.js"))
        .toContain("exports.hello");
    });
  });
});
