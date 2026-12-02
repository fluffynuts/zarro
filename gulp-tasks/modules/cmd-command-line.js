"use strict";
(function () {
    // Batch files can only be run through cmd.exe, which parses the whole command line. Node only quotes an argument which
    // has whitespace or a double quote in it, so the line is built here: inside double quotes cmd treats & | < > ^ ( ) as
    // the text they are, so every argument which has one of them (or one of the separators batch files split on) is quoted.
    // Arguments which can't be made safe are refused rather than passed on.
    const ZarroError = requireModule("zarro-error"), needsQuotes = /[\s&|<>^()!,;=]/;
    function refuse(arg, why) {
        throw new ZarroError(`Can't pass ${JSON.stringify(arg)} to a batch file: ${why}`);
    }
    function quoteForCmd(arg) {
        if (arg.includes("%")) {
            refuse(arg, "cmd.exe would expand the % in it, and that can't be escaped safely. Run it through something which isn't a batch file, or leave the % out.");
        }
        if (arg.includes("\"")) {
            refuse(arg, "it has a double quote in it, which can't be quoted safely for cmd.exe.");
        }
        if (/[\r\n\0]/.test(arg)) {
            refuse(arg, "it has a line break in it, which ends the command line for cmd.exe.");
        }
        if (arg === "") {
            return `""`;
        }
        return needsQuotes.test(arg)
            // backslashes at the end of a quoted argument would escape the closing quote
            ? `"${arg.replace(/(\\+)$/, "$1$1")}"`
            : arg;
    }
    function commandLineFor(cmd, args) {
        return [cmd, ...args].map(quoteForCmd).join(" ");
    }
    module.exports = {
        commandLineFor
    };
})();
