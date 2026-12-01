import { Transform } from "stream";
import * as vinyl from "vinyl";

(function() {
  const through = require("through2");

  interface DebugFilesOptions {
    title: string;
    logger: (message: string) => void;
  }

  function debugFiles(options: DebugFilesOptions): Transform {
    const { title, logger } = options;
    return through.obj(function(
      this: Transform,
      file: vinyl,
      enc: string,
      cb: (err: Error | null, file: vinyl) => void
    ) {
      logger(`${ title }: ${ file.path }`);
      cb(null, file);
    });
  }

  module.exports = debugFiles;
})();
