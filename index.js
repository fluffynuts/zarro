#!/usr/bin/env node
// TODO: this file should be verified as having unix line-endings

const requireModule = require("./gulp-tasks/modules/require-module");
const { init } = requireModule("git-sha");

const
  {
    FsEntities,
    stat,
    ls,
    readTextFile,
    fileExists,
    writeTextFile,
    rm
  } = require("yafs"),
  log = require("./gulp-tasks/modules/log"),
  path = require("path"),
  fs = require("fs"),
  os = require("os"),
  execFile = require("util").promisify(require("child_process").execFile),
  debug = require("debug")("zarro::main"),
  ZarroError = require("./gulp-tasks/modules/zarro-error"),
  gatherArgs = require("./index-modules/gather-args"),
  loadDefaults = require("./index-modules/load-defaults");

function requireHandler(name) {
  const result = require(`./index-modules/handlers/${name}`);
  return {
    ...result,
    name
  };
}

const handlers = [
  requireHandler("init"),
  requireHandler("help"),
  requireHandler("show-env"),
  requireHandler("create-task"),
  // must always come last as it will always volunteer to handle
  requireHandler("invoke-gulp")
];

async function findHandlerFor(args) {
  for (let handler of handlers) {
    debug({
      label: "investigating handler",
      name: handler.name
    });
    if (await handler.test(args)) {
      debug(`  -> invoking handler: ${handler.name}`);
      return handler.handler;
    }
  }
  return null;
}

async function transpileLocalTaskModules() {
  await Promise.all([
    transpileModulesUnder("local-tasks"),
    transpileModulesUnder("override-tasks")
  ]);

  const externalTaskFolders = await ls(
      "external-tasks", {
        entities: FsEntities.folders,
        recurse: false,
        fullPaths: true
      }
    ),
    promises = externalTaskFolders.map(
      f => transpileModulesUnder(f)
    );
  await Promise.all(promises);
}

async function transpileLocalTasks() {
  await Promise.all([
    transpileTasksUnder("local-tasks"),
    transpileTasksUnder("override-tasks")
  ]);
  const externalTaskFolders = await ls(
      "external-tasks", {
        entities: FsEntities.folders,
        recurse: false,
        fullPaths: true
      }
    ),
    promises = externalTaskFolders.map(
      f => transpileTasksUnder(f)
    );
  await Promise.all(promises);
}

async function transpileModulesUnder(folder) {
  await transpileTypeScriptFiles(
    path.join(folder, "modules"),
    true,
    s => s.replace(/\.ts$/, ".js")
  );
}

async function transpileTypeScriptFiles(
  inFolder,
  transpileAnyTypeScript,
  outputNameGenerator
) {
  const toTranspile = [];
  const fullPath = path.isAbsolute(inFolder)
    ? inFolder
    : path.join(process.cwd(), inFolder);
  const contents = await ls(fullPath, {
    recurse: false,
    entities: FsEntities.files,
    match: /\.ts$/,
    fullPaths: true
  });
  for (const item of contents) {
    toTranspile.push(item);
  }

  if (toTranspile.length === 0) {
    debug(`no typescript modules found; skipping transpile phase.`);
    return;
  }

  const
    { typescript, folder } = loadTypeScript(toTranspile),
    transpile = makeTranspiler(typescript, folder);

  try {
    const
      { ExecStepContext } = require("exec-step"),
      ctx = new ExecStepContext();
    for (const src of toTranspile) {
      if (!transpileAnyTypeScript) {
        const test = src.replace(/\.ts$/, ".js");
        if (await fileExists(test)) {
          // assume this is a compilation handled elsewhere
          continue;
        }
      }
      const output = outputNameGenerator(src);
      if (await fileExists(output)) {
        const srcStat = await stat(src);
        const outStat = await stat(output);

        const srcLastModified = srcStat.mtime.getTime();
        const outLastModified = outStat.mtime.getTime();


        if (srcLastModified <= outLastModified) {
          debug(`${output} modified after ${src}; skipping transpile`);
          continue;
        }
        debug(`will transpile: ${src}`);
      }
      await ctx.exec(
        `transpiling ${src}`,
        () => transpile(src, output)
      );
    }
  } catch (e) {
    log.error(`one or more typescript modules could not be transpiled:\n${e}`);
    // carrying on would only show up later as a task which isn't there
    process.exit(2);
  }
}

async function transpileTasksUnder(folder) {
  await transpileTypeScriptFiles(
    folder,
    false,
    s => s.replace(/\.ts$/, ".generated.js")
  );
}

// Zarro does not bring TypeScript: it is only needed when a project has TypeScript tasks, and the version is the
// project's to choose. It is looked for from the project first, so that it is the project's, and so that package
// managers which keep a package's own dependencies apart from the project's still find it.
function loadTypeScript(toTranspile) {
  const paths = [ process.cwd(), __dirname ];
  let entry, folder;
  // only not finding it means it isn't installed
  try {
    entry = require.resolve("typescript", { paths });
    folder = path.dirname(require.resolve("typescript/package.json", { paths }));
  } catch (e) {
    if (e.code !== "MODULE_NOT_FOUND") {
      throw e;
    }
    const files = (toTranspile || []).slice().sort().map(f => `- ${f}`).join("\n");
    console.error(
      `There are TypeScript files to transpile, but the 'typescript' package can't be found:\n` +
      `${files}\n` +
      `Zarro doesn't bring its own, so that the TypeScript version of your project is never overridden: ` +
      `install one in your project (eg: npm install --save-dev typescript) and run zarro again.`
    );
    process.exit(2);
  }
  try {
    return { typescript: require(entry), folder };
  } catch (e) {
    console.error(`The typescript of this project (${folder}) can't be loaded: ${e.message}`);
    process.exit(2);
  }
}

// Where the typescript has transpileModule, that is used. TypeScript 7 and later is a native compiler without an
// api to call in-process, but its tsc is fast when it doesn't type-check, so that is run instead.
function makeTranspiler(typescript, folder) {
  if (typeof typescript.transpileModule === "function") {
    return async (src, output) => {
      const transpiled = typescript.transpileModule(await readTextFile(src), {
        compilerOptions: {
          esModuleInterop: true,
          module: typescript.ModuleKind.CommonJS,
          target: "es2017"
        }
      }).outputText;
      await writeTextFile(output, transpiled);
    };
  }
  const tsc = findTsc(folder);
  if (!tsc) {
    console.error(
      `The typescript of this project (${typescript.version}) can't be used to transpile: ` +
      `it has no transpileModule, and no tsc to run instead.`
    );
    process.exit(2);
  }
  return async (src, output) => {
    const outDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "zarro-tsc-"));
    try {
      // --ignoreConfig: tsc refuses to take files from the command line when a tsconfig.json is there
      await execFile(process.execPath, [
        tsc,
        "--noCheck", "--ignoreConfig",
        "--module", "commonjs", "--target", "es2017", "--esModuleInterop", "--skipLibCheck",
        "--outDir", outDir, "--rootDir", path.dirname(src),
        src
      ]).catch(e => {
        throw new Error(`tsc could not transpile ${src}:\n${`${e.stdout || ""}${e.stderr || ""}`.trim() || e.message}`);
      });
      await writeTextFile(output, await readTextFile(path.join(outDir, path.basename(src).replace(/\.ts$/, ".js"))));
    } finally {
      await fs.promises.rm(outDir, { recursive: true, force: true });
    }
  };
}

function findTsc(folder) {
  try {
    const
      manifest = JSON.parse(fs.readFileSync(path.join(folder, "package.json"), "utf8")),
      relative = typeof manifest.bin === "string"
        ? manifest.bin
        : (manifest.bin || {}).tsc,
      full = relative
        ? path.join(folder, relative)
        : undefined;
    return full && fs.existsSync(full)
      ? full
      : undefined;
  } catch (e) {
    return undefined;
  }
}


const timestampMatcher = /\[\d\d:\d\d:\d\d]/;

function patchConsoleOutputToSuppressIntermediateTasks() {
  patchConsoleFunction("log");
  patchConsoleFunction("error");
  // don't need to patch console.warn right now...
  // patchConsoleFunction("warn");

  const original = process.stdout.write.bind(process.stdout);
  let last = "";
  process.stdout.write = (...args) => {
    const main = plainText(`${args[0]}`);
    if (main.match(timestampMatcher) && last.match(timestampMatcher)) {
      // suppress duplicated timestamps
      last = main;
      return;
    }
    last = main;
    original.apply(process.stdout, args);
  };
}

// https://stackoverflow.com/a/29497680/1697008
function plainText(str) {
  return str.replace(
    /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, ''
  );
}

let eatNewLines = {};

function patchConsoleFunction(fn) {
  const original = console[fn].bind(console);
  console[fn] = (...args) => {
    const main = `${args[0]}`;
    if (shouldSuppressLog(main)) {
      eatNewLines[fn] = true;
      return;
    }
    if (!main.trim() && eatNewLines[fn]) {
      return;
    }
    eatNewLines[fn] = false;
    original.apply(console, args);
  };
}

function shouldSuppressLog(str) {
  return str.includes("::: [suppress] :::") ||
    looksLikeAnonymousTaskMessage(str);
}

function looksLikeAnonymousTaskMessage(str) {
  if (!str) {
    return false;
  }
  const firstQuotePos = str.indexOf("'");
  if (firstQuotePos === -1) {
    return false;
  }
  const anonymousPos = str.indexOf("<anonymous>", firstQuotePos);
  return anonymousPos > -1;
}

const generatedFileMatcher = /\.generated\.js$/;

async function removeOrphanedGeneratedFilesUnder(dir) {
  const allFiles = await ls(dir, {
    recurse: true,
    entities: FsEntities.files,
    fullPaths: true
  });
  const lookup = new Set(allFiles);
  for (let i = 0; i < allFiles.length; i++) {
    const current = allFiles[i];
    if (current.match(generatedFileMatcher)) {
      const seek = current.replace(generatedFileMatcher, ".ts");
      if (!lookup.has(seek)) {
        await rm(current);
      }
    }
  }
}

async function removeOrphanedGeneratedFiles() {
  await Promise.all([
    removeOrphanedGeneratedFilesUnder("local-tasks"),
    removeOrphanedGeneratedFilesUnder("override-tasks")
  ]);
  const externalTaskFolders = await ls(
      "external-tasks", {
        entities: FsEntities.folders,
        recurse: false,
        fullPaths: true
      }
    ),
    promises = externalTaskFolders.map(
      f => removeOrphanedGeneratedFilesUnder(f)
    );
  await Promise.all(promises);

}

(async function () {
  patchConsoleOutputToSuppressIntermediateTasks();
  try {
    const rawArgs = await gatherArgs([ path.join(path.dirname(__dirname), ".bin", "zarro"), __filename ]);
    const args = [];
    let shouldChangeDir = false;
    for (const arg of rawArgs) {
      if (arg === "--in") {
        shouldChangeDir = true;
        continue;
      }
      if (shouldChangeDir) {
        log.info(` --- running in ${arg} ---`);
        process.chdir(arg);
        shouldChangeDir = false;
        continue;
      }
      args.push(arg);
    }
    await Promise.all([
      loadDefaults(),
      init()
    ]);
    await Promise.all([
      transpileLocalTaskModules(),
      transpileLocalTasks(),
      removeOrphanedGeneratedFiles()
    ]);
    const handler = await findHandlerFor(args);
    if (!handler) {
      throw new ZarroError("no handler for current args");
    }
    if (typeof handler !== "function") {
      throw new ZarroError(`handler for ${JSON.stringify(args)} is not a function?!`);
    }
    await handler(args);
  } catch (e) {
    debug(e.stack || e);
    process.exit(1);
  }
})();


