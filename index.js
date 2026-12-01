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

  const {
    transpileModule,
    ModuleKind
  } = loadTypeScript(toTranspile);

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
        async () => {
          const contents = await readTextFile(src);
          const transpiled = transpileModule(contents, {
            compilerOptions: {
              esModuleInterop: true,
              module: ModuleKind.CommonJS,
              target: "es2017"
            }
          }).outputText;
          await writeTextFile(output, transpiled);
        }
      );
    }
  } catch (e) {
    log.error(`one or more typescript modules could not be transpiled:\n${e}`);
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
  try {
    return require(require.resolve("typescript", { paths: [ process.cwd(), __dirname ] }));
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


