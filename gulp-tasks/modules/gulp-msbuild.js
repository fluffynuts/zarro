// gulp-msbuild is an optional peer dependency: only the deprecated msbuild toolchain
// (DOTNET_CORE=0) needs it, so it is loaded when first used, and its absence is explained.
// uuid is named too because gulp-msbuild 0.11.1+ requires it without declaring it; 0.11.x is
// named because a bare `npm install gulp-msbuild` gets 1.0.x, which zarro has not been used with.
module.exports = function (...args) {
  let gulpMsBuild;
  try {
    gulpMsBuild = require("gulp-msbuild");
  } catch (e) {
    // either the bare name, or a path into the package (gulp-msbuild 1.0.3 has a "main" which isn't there)
    const notInstalled = e && e.code === "MODULE_NOT_FOUND" &&
      /Cannot find module '(?:[^']*[\\/]node_modules[\\/])?(?:gulp-msbuild|uuid)(?:[\\/][^']*)?'/.test(e.message);
    if (!notInstalled) {
      throw e;
    }
    throw new Error(
      "The msbuild toolchain (DOTNET_CORE=0) needs:\n" +
      "- gulp-msbuild\n" +
      "- uuid\n" +
      "which zarro no longer installs. Install them with:\n" +
      "  npm install --save-dev gulp-msbuild@^0.11.3 uuid\n" +
      "(or build with the dotnet cli instead: remove DOTNET_CORE=0, or set it to 1, wherever it is " +
      "configured - likely .zarro-defaults or an npm script)\n" +
      `(${ e.message.split("\n")[0] })`
    );
  }
  return gulpMsBuild(...args);
};
