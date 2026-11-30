"use strict";
(function () {
    // What fancy-log 1.x did, which is all that gulp-util's `log` has been: a [HH:mm:ss] timestamp, in grey when the
    // terminal supports colour, then the message, to stdout (stderr for warn and error). It is small and stable, and
    // we would rather own it than keep up with a package for it: tests/gulp-tasks/modules/gulp-util-log.spec.ts
    // pins its behaviour, which was taken from fancy-log (and its color-support) as it was.
    const { Console } = require("console"), greyOn = "\u001b[90m", greyOff = "\u001b[39m", 
    // a console of our own which never colours (node 10 started colouring console output on its own)
    plainConsole = new Console({
        stdout: process.stdout,
        stderr: process.stderr,
        colorMode: false
    });
    function hasFlag(flag) {
        return process.argv.indexOf(`--${flag}`) !== -1;
    }
    // the rules of color-support, as fancy-log applied them
    function terminalSupportsColor() {
        const env = process.env, isWindows = process.platform === "win32", term = env.TERM || "";
        // on Windows, stdout is not asked to be a terminal: some hosts there fail the check
        if (!isWindows && !process.stdout.isTTY) {
            return false;
        }
        if (term === "dumb" && !env.COLORTERM) {
            return false;
        }
        if (isWindows || env.TMUX) {
            return true;
        }
        if (env.CI || env.TEAMCITY_VERSION) {
            return !!env.TRAVIS;
        }
        switch (env.TERM_PROGRAM) {
            case "iTerm.app":
            case "HyperTerm":
            case "Hyper":
            case "MacTerm":
            case "Apple_Terminal":
                return true;
        }
        if (/^xterm-256/.test(term) || /^screen|^xterm|^vt100|color|ansi|cygwin|linux/i.test(term)) {
            return true;
        }
        return !!env.COLORTERM;
    }
    function shouldColour() {
        if (hasFlag("no-color")) {
            return false;
        }
        if (hasFlag("color")) {
            return true;
        }
        return terminalSupportsColor();
    }
    function pad(value) {
        return `0${value}`.slice(-2);
    }
    function timestamp() {
        const now = new Date(), time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
        return `[${shouldColour() ? `${greyOn}${time}${greyOff}` : time}] `;
    }
    function log(...args) {
        process.stdout.write(timestamp());
        plainConsole.log(...args);
        return this;
    }
    log.info = function (...args) {
        process.stdout.write(timestamp());
        plainConsole.info(...args);
        return this;
    };
    log.dir = function (...args) {
        process.stdout.write(timestamp());
        plainConsole.dir(...args);
        return this;
    };
    log.warn = function (...args) {
        process.stderr.write(timestamp());
        plainConsole.warn(...args);
        return this;
    };
    log.error = function (...args) {
        process.stderr.write(timestamp());
        plainConsole.error(...args);
        return this;
    };
    module.exports = log;
})();
