// gulp-msbuild is an optional peer dependency: only the deprecated msbuild toolchain
// (DOTNET_CORE=0) needs it, so it is loaded when first used, and its absence is explained.
// uuid is named too because gulp-msbuild 0.11.1+ requires it without declaring it.
module.exports = function (...args) {
  let gulpMsBuild;
  try {
    gulpMsBuild = require("gulp-msbuild");
  } catch (e) {
    const notInstalled = e && e.code === "MODULE_NOT_FOUND" &&
      /Cannot find module '(gulp-msbuild|uuid)'/.test(e.message);
    if (!notInstalled) {
      throw e;
    }
    throw new Error(
      "The msbuild toolchain (DOTNET_CORE=0) needs gulp-msbuild, which zarro no longer installs. " +
      "Install it with: npm install --save-dev gulp-msbuild uuid " +
      "(or build with the dotnet cli by leaving DOTNET_CORE on). " +
      `(${ e.message.split("\n")[0] })`
    );
  }
  return gulpMsBuild(...args);
};
