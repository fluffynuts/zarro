(function() {
  const
    path = require("path"),
    { fileExistsSync, readTextFileSync } = require("yafs");

  function findPackageRoot(startFile: string, packageName: string): { dir: string, pkg: PackageIndex } {
    let dir = path.dirname(startFile);
    while (true) {
      const pkg = tryReadPackageJson(path.join(dir, "package.json"));
      if (pkg?.name === packageName) {
        return { dir, pkg };
      }
      const parent = path.dirname(dir);
      if (parent === dir) {
        throw new Error(`Could not find ${ packageName }'s package.json`);
      }
      dir = parent;
    }
  }

  function tryReadPackageJson(file: string): PackageIndex | undefined {
    if (!fileExistsSync(file)) {
      return undefined;
    }
    try {
      return JSON.parse(readTextFileSync(file));
    } catch (e) {
      return undefined;
    }
  }

  module.exports = findPackageRoot;
})();
