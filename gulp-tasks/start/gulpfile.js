/*
  Zarro's gulpfile: the `zarro` binary runs gulp against this file, which loads zarro's tasks and
  any local-tasks, override-tasks and external-tasks of the project it is run in.

  NB: gulpfile.js must be synchronous - no awaiting in here!
 */
const
  path = require("path"),
  {
    folderExistsSync,
    lsSync, FsEntities
  } = require("yafs"),
  debug = require("debug")("zarro::gulpfile");

function tryFindGulpTasks(){
  const attempts = [
    path.join(__dirname, "gulp-tasks"),
    path.join(__dirname, "..", "..", "gulp-tasks")
  ];
  for (let attempt of attempts) {
    try {
      if (folderExistsSync(attempt)) {
        return attempt;
      }
    } catch (e) {
      // suppress
    }
  }
  throw new Error("Can't automagically find gulp-tasks folder; try defining GULP_TASKS_FOLDER env var");
}

const
  gulpTasksFolder = process.env.GULP_TASKS_FOLDER || tryFindGulpTasks(),
  requireModule = require(path.join(gulpTasksFolder, "modules", "require-module")),
  requireDir = require("require-dir");

debug(`using gulp tasks from ${ gulpTasksFolder }`);

if (!folderExistsSync(gulpTasksFolder)) {
  console.error("Either clone `gulp-tasks` to the `gulp-tasks` folder or modify this script to avoid sadness");
  process.exit(2);
}

bootstrapGulp();

function requireDirIfFound(dir){
  const fullPath = path.join(process.cwd(), dir);
  if (folderExistsSync(fullPath)) {
    requireDir(fullPath);
  }
}

function importExternalTasks(){
  const externalTaskFolders = lsSync(
    "external-tasks",
    {
      recurse: false,
      entities: FsEntities.folders,
      fullPaths: true
    }
  );
  for (const folder of externalTaskFolders) {
    requireDir(folder);
  }
}

function bootstrapGulp(){
  const { importNpmTasks } = requireModule("import-npm-tasks");
  try {
    importNpmTasks();
    const
      requireDir = require("require-dir");
    requireDir(gulpTasksFolder);
    requireDirIfFound("local-tasks");
    requireDirIfFound("override-tasks");
    importExternalTasks();
  } catch (e) {
    if (shouldDump(e)) {
      console.error(e);
    } else {
      if (!process.env.DEBUG) {
        console.log(
          "Error occurred. For more info, set the DEBUG environment variable (eg set DEBUG=*)."
        );
      }
    }
    process.exit(1);
  }

  function shouldDump(e){
    return isZarroError(e) ||
      e.shouldAlwaysSurface ||
      process.env.ALWAYS_DUMP_GULP_ERRORS ||
      process.env.DEBUG === "*" ||
      probablyNotReportedByGulp(e);
  }

  function isZarroError(e){
    return e && e.constructor.name === "ZarroError";
  }

  function probablyNotReportedByGulp(e){
    const
      message = (e || "").toString().toLowerCase();
    return [ "cannot find module", "referenceerror", "syntaxerror" ].reduce(
      (acc, cur) => {
        return acc || message.indexOf(cur) > -1;
      },
      false
    );
  }
}
