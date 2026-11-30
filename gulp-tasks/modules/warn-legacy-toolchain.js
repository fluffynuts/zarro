"use strict";
(function () {
    const log = requireModule("log");
    let warned = false;
    module.exports = function warnLegacyToolchain() {
        if (warned) {
            return;
        }
        warned = true;
        log.warn("The msbuild toolchain (DOTNET_CORE=0) is deprecated and will be removed in a future major " +
            "version of zarro: zarro now builds with the dotnet cli by default (DOTNET_CORE=1). " +
            "To keep using msbuild, set DOTNET_CORE=0 and install gulp-msbuild yourself: " +
            "npm install --save-dev gulp-msbuild@^0.11.3 uuid");
    };
})();
