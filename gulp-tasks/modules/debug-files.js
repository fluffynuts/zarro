"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
(function () {
    const through = require("through2");
    function debugFiles(options) {
        const { title, logger } = options;
        return through.obj(function (file, enc, cb) {
            logger(`${title}: ${file.path}`);
            cb(null, file);
        });
    }
    module.exports = debugFiles;
})();
