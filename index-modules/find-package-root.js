"use strict";
(function () {
    const path = require("path"), { fileExistsSync, readTextFileSync } = require("yafs");
    function findPackageRoot(startFile, packageName) {
        let dir = path.dirname(startFile);
        while (true) {
            const pkg = tryReadPackageJson(path.join(dir, "package.json"));
            if ((pkg === null || pkg === void 0 ? void 0 : pkg.name) === packageName) {
                return { dir, pkg };
            }
            const parent = path.dirname(dir);
            if (parent === dir) {
                throw new Error(`Could not find ${packageName}'s package.json`);
            }
            dir = parent;
        }
    }
    function tryReadPackageJson(file) {
        if (!fileExistsSync(file)) {
            return undefined;
        }
        try {
            return JSON.parse(readTextFileSync(file));
        }
        catch (e) {
            return undefined;
        }
    }
    module.exports = findPackageRoot;
})();
