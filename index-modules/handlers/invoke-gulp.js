"use strict";
(function () {
    const os = require("os"), { fileExistsSync, readTextFileSync } = require("yafs"), requireModule = require("../../gulp-tasks/modules/require-module"), chalk = requireModule("ansi-colors"), quoteIfRequired = requireModule("quote-if-required"), which = require("which"), { splitPath } = requireModule("path-utils"), path = require("path"), isFile = require("../is-file"), isDir = require("../is-dir"), debug = require("debug")("zarro::invoke-gulp"), projectDir = path.dirname(path.dirname(__dirname)), ZarroError = requireModule("zarro-error");
    function alwaysAccept() {
        return true;
    }
    async function tryToFindGulpCliFromInstalledModule() {
        const nodeModulesDir = path.dirname(path.dirname(path.dirname(__dirname))), binDir = path.join(nodeModulesDir, ".bin");
        await validate(nodeModulesDir, binDir);
        return generateFullGulpCliPathFor(binDir);
    }
    function unableToFindGulp(detail) {
        return new ZarroError(`Unable to find gulp. It is a dependency of zarro, so it should have been installed with it, but it can't be ` +
            `resolved from ${projectDir}, it isn't on your PATH, and ${detail}. ` +
            `Try reinstalling your project's dependencies (npm install).`);
    }
    async function validate(nodeModulesDir, nodeBinDir) {
        const nodeModulesDirName = path.basename(nodeModulesDir);
        if (nodeModulesDirName !== "node_modules") {
            throw unableToFindGulp(`${nodeModulesDir}, where I would look for .bin, is not a node_modules folder`);
        }
        if (!(await isDir(nodeBinDir))) {
            throw unableToFindGulp(`there is no ${nodeBinDir} folder to look in`);
        }
    }
    async function generateFullGulpCliPathFor(nodeModulesBinDir) {
        const stub = os.platform() === "win32"
            ? "gulp.cmd"
            : "gulp";
        const fullStubPath = path.join(nodeModulesBinDir, stub);
        if (!(await isFile(fullStubPath))) {
            const message = `Can't find gulp cli at ${fullStubPath}\nDo you have gulp installed?`;
            console.error(chalk.red(message));
            console.error(chalk.yellow("(gulp should have been installed as a dependency of zarro; if it's missing, npm did something wrong)"));
            throw new ZarroError(message);
        }
        return fullStubPath;
    }
    async function tryToFindGulpFromOwnNodeModules() {
        // mostly needed for testing
        const nodeModulesDir = path.join(projectDir, "node_modules"), binDir = path.join(nodeModulesDir, ".bin");
        await validate(nodeModulesDir, binDir);
        return generateFullGulpCliPathFor(binDir);
    }
    function findPkgRoot(startFile, pkgName) {
        let dir = path.dirname(startFile);
        while (true) {
            const test = path.join(dir, "package.json");
            if (fileExistsSync(test)) {
                try {
                    const pkg = JSON.parse(readTextFileSync(test));
                    if (pkg.name === pkgName) {
                        return {
                            dir,
                            pkg
                        };
                    }
                }
                catch (e) {
                    // ignore
                }
                const parent = path.dirname(dir);
                if (parent === dir) {
                    throw new Error(`Could not find ${pkgName}'s package.json`);
                }
            }
        }
    }
    async function findGulp() {
        var _a;
        try {
            const gulpEntry = require.resolve("gulp"), { dir: gulpDir, pkg } = findPkgRoot(gulpEntry, "gulp"), binRel = typeof pkg.bin === "string" ? pkg.bin : (_a = pkg.bin) === null || _a === void 0 ? void 0 : _a.gulp, gulpBin = path.resolve(gulpDir, binRel);
            if (fileExistsSync(gulpBin)) {
                return gulpBin;
            }
        }
        catch (e) {
            console.warn("fancy new gulp appropriation not working; falling back on Ye Olde Methodes", e);
        }
        try {
            return await which("gulp");
        }
        catch (e) {
            console.error(chalk.red(`Can't find gulp in the path
- when running zarro as an npm script, gulp should be in your path
  from your node_modules/.bin folder as gulp is a dependency of zarro.
  I'll try finding gulp manually, but things are probably going to end badly`));
            const isInstalledAsModule = !!splitPath(__dirname).find(d => d === "node_modules");
            return isInstalledAsModule
                // gulp really should be in the path...
                ? tryToFindGulpCliFromInstalledModule()
                : tryToFindGulpFromOwnNodeModules();
        }
    }
    async function invokeGulp(args) {
        if (args && args[0] === "@") {
            args[0] = process.env.npm_lifecycle_event;
        }
        const gulp = await findGulp(), gulpTasksFolder = path.join(projectDir, "gulp-tasks"), gulpFile = path.join(gulpTasksFolder, "start", "gulpfile.js"), cwd = process.cwd(), trueFlags = new Set(["true", "1", "T", "on"]), noColor = trueFlags.has(`${process.env.NO_COLOR}`), allArgs = [
            // this will be run via spawn, which now collects output for error
            // reporting, so we have to force color on again because gulp
            // realises that it's being piped
            noColor ? "--no-color" : "--color",
            "--gulpfile",
            quoteIfRequired(gulpFile),
            "--cwd",
            quoteIfRequired(cwd),
        ].concat(args);
        debug({
            label: "running gulp with",
            gulp,
            allArgs
        });
        process.env["RUNNING_AS_ZARRO"] = "1";
        process.argv = [process.argv[0], process.argv[1]].concat(allArgs);
        const gulpCli = tryRequire("gulp-cli") || tryRequire("gulp/node_modules/gulp-cli");
        if (!gulpCli) {
            console.error(chalk.redBright(`
Unable to load ${chalk.yellowBright("gulp-cli")} module.
This should have been brought in with gulp, and should
either be found at one of the following places, depending
on what npm decided to do at unpack time:

- node_modules/gulp-cli
- node_modules/gulp/node_modules/gulp-cli

If, however, it's still not available, you can fix this
by running 'npm install --save-dev gulp-cli'

Please report this if you have to do the above. I'll need
to know:
- version of zarro
- result of 'npm ls gulp-cli'
`.trim()));
            throw new Error(`Unable to load required module: gulp-cli`);
        }
        return gulpCli();
    }
    function tryRequire(mod) {
        try {
            return require(mod);
        }
        catch (e) {
            // suppress;
        }
    }
    module.exports = {
        test: alwaysAccept,
        handler: invokeGulp
    };
})();
