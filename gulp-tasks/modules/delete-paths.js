"use strict";
(function () {
    const fs = require("fs"), path = require("path");
    function isInside(folder, target) {
        const relative = path.relative(folder, target);
        return relative !== ".." &&
            !relative.startsWith(`..${path.sep}`) &&
            !path.isAbsolute(relative);
    }
    // Deletes folders (recursively) and files, but, like the del package this replaced, never the
    // working directory or anything outside it: a mistyped environment variable must not be able to
    // point a clean-up at somewhere else. Every path is checked before any is deleted.
    module.exports = async function deletePaths(paths) {
        const cwd = path.resolve(process.cwd()), targets = (Array.isArray(paths) ? paths : [paths]).map(p => path.resolve(p));
        for (const target of targets) {
            if (target === cwd) {
                throw new Error(`Cannot delete the current working directory: ${target}`);
            }
            if (!isInside(cwd, target)) {
                throw new Error(`Cannot delete files/directories outside the current working directory: ${target}`);
            }
        }
        await Promise.all(
        // the retries give what del (through rimraf) did: a file which something is briefly holding (on Windows,
        // an antivirus scan or an indexer) is tried again for a moment, not failed on straight away
        targets.map(target => fs.promises.rm(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })));
    };
})();
