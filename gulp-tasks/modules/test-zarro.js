"use strict";
(function () {
    const packageLookup = {
        [`local`]: undefined,
        [`beta`]: "zarro@beta",
        [`latest`]: "zarro@latest"
    }, readPackageJson = requireModule("read-package-json"), packageOverrideVariable = "TEST_ZARRO_PACKAGE";
    async function testZarro(opts) {
        const log = requireModule("log"), { system } = require("system-wrapper");
        if (!opts) {
            throw new Error(`no options provided`);
        }
        const tasks = opts.tasks;
        if (!tasks) {
            throw new Error(`'tasks' not defined on options`);
        }
        const taskArray = Array.isArray(tasks)
            ? tasks
            : [tasks];
        // lets CI test a checkout (a tarball of it) with consumers which ask for "beta" in their own code
        const toInstall = process.env[packageOverrideVariable] || packageLookup[opts.packageVersion];
        if (toInstall) {
            await system("npm", ["install", "--no-save", toInstall]);
            const installedPackageIndex = await readPackageJson("node_modules/zarro/package.json");
            console.warn(`Running tests with zarro@${installedPackageIndex.version}`);
        }
        try {
            for (const task of taskArray) {
                await system("npm", ["run", task]);
            }
        }
        catch (e) {
            log.error(`test run fails:\n${e}`);
            // a failing consumer must fail the run, or nothing would ever notice
            throw e;
        }
        finally {
            if (opts.rollback) {
                await system("git", ["reset", "--hard"]);
            }
        }
    }
    module.exports = testZarro;
})();
