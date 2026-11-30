"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
// The contract of gulp-util's `log` (what consumers' tasks and zarro's own modules call): a timestamp, then the
// message, on stdout (or stderr for warn and error), with the timestamp in grey when the terminal supports colour.
// It was written against fancy-log 1.3.3, which provided it, before that was replaced by our own: both pass.
describe(`gulp-util log`, () => {
    const grey = (s) => `\u001b[90m${s}\u001b[39m`, envVars = ["TERM", "COLORTERM", "CI", "TEAMCITY_VERSION", "TRAVIS", "TMUX", "TERM_PROGRAM", "TERM_PROGRAM_VERSION"];
    let saved;
    let savedArgv;
    let savedPlatform;
    let savedIsTTY;
    let stdout;
    let stderr;
    beforeEach(() => {
        saved = {};
        for (const name of envVars) {
            saved[name] = process.env[name];
            delete process.env[name];
        }
        savedArgv = process.argv.slice();
        savedPlatform = Object.getOwnPropertyDescriptor(process, "platform");
        savedIsTTY = Object.getOwnPropertyDescriptor(process.stdout, "isTTY");
        setTTY(false);
        jest.useFakeTimers({ now: new Date(2026, 10, 30, 9, 5, 7) });
        stdout = [];
        stderr = [];
        jest.spyOn(process.stdout, "write").mockImplementation((chunk) => {
            stdout.push(`${chunk}`);
            return true;
        });
        jest.spyOn(process.stderr, "write").mockImplementation((chunk) => {
            stderr.push(`${chunk}`);
            return true;
        });
    });
    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
        for (const name of envVars) {
            if (saved[name] === undefined) {
                delete process.env[name];
            }
            else {
                process.env[name] = saved[name];
            }
        }
        process.argv.splice(0, process.argv.length, ...savedArgv);
        Object.defineProperty(process, "platform", savedPlatform);
        if (savedIsTTY) {
            Object.defineProperty(process.stdout, "isTTY", savedIsTTY);
        }
        else {
            delete process.stdout.isTTY;
        }
    });
    function setTTY(value) {
        Object.defineProperty(process.stdout, "isTTY", { value, configurable: true, writable: true });
    }
    function onPlatform(platform) {
        Object.defineProperty(process, "platform", { value: platform, configurable: true });
    }
    // fresh each time: fancy-log reads the platform when it loads
    function freshLog() {
        let log;
        jest.isolateModules(() => {
            log = requireModule("gulp-util").log;
        });
        return log;
    }
    describe(`what is written`, () => {
        it(`should write the timestamp, local time as HH:mm:ss, then the message, to stdout`, () => {
            // Arrange
            process.argv.push("--no-color");
            const log = freshLog();
            // Act
            log("hello");
            // Assert
            expect(stdout)
                .toEqual(["[09:05:07] ", "hello\n"]);
            expect(stderr)
                .toEqual([]);
        });
        it(`should pad the timestamp with zeros`, () => {
            // Arrange
            process.argv.push("--no-color");
            jest.setSystemTime(new Date(2026, 0, 2, 1, 2, 3));
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual("[01:02:03] ");
        });
        it(`should format the arguments as console.log does`, () => {
            // Arrange
            process.argv.push("--no-color");
            const log = freshLog();
            // Act
            log("a", 1, { x: 1 });
            log("%s-%d", "b", 5);
            // Assert
            expect(stdout.filter((_, i) => i % 2 === 1))
                .toEqual(["a 1 { x: 1 }\n", "b-5\n"]);
        });
        it(`should not colour the message: only the timestamp is coloured`, () => {
            // Arrange
            process.argv.push("--color");
            const log = freshLog();
            // Act
            log("plain");
            // Assert
            expect(stdout)
                .toEqual([`[${grey("09:05:07")}] `, "plain\n"]);
        });
        it.each([
            ["info", "stdout"],
            ["dir", "stdout"],
            ["warn", "stderr"],
            ["error", "stderr"]
        ])(`should write %s to %s, with the timestamp first`, (method, stream) => {
            // Arrange
            process.argv.push("--no-color");
            const log = freshLog();
            // Act
            log[method]("message");
            // Assert
            const written = stream === "stdout" ? stdout : stderr;
            expect(written[0])
                .toEqual("[09:05:07] ");
            expect(written[1])
                .toContain("message");
            expect(stream === "stdout" ? stderr : stdout)
                .toEqual([]);
        });
        it(`should write dir the way console.dir does: objects inspected, to the default depth`, () => {
            // Arrange
            process.argv.push("--no-color");
            const log = freshLog();
            // Act
            log.dir({ a: { b: { c: { d: 1 } } } });
            // Assert
            expect(stdout[1])
                .toEqual("{ a: { b: { c: [Object] } } }\n");
        });
    });
    describe(`when the timestamp is coloured`, () => {
        const coloured = `[${grey("09:05:07")}] `;
        const plain = "[09:05:07] ";
        it(`should be forced on by --color, whatever the terminal`, () => {
            // Arrange
            process.argv.push("--color");
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(coloured);
        });
        it(`should be forced off by --no-color, which wins over --color`, () => {
            // Arrange
            setTTY(true);
            process.env.TERM = "xterm-256color";
            process.argv.push("--color", "--no-color");
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(plain);
        });
        it(`should not be when stdout is not a terminal`, () => {
            // Arrange
            setTTY(false);
            process.env.TERM = "xterm-256color";
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(plain);
        });
        it.each([
            ["xterm-256color"],
            ["xterm"],
            ["screen"],
            ["vt100"],
            ["linux"],
            ["ansi"],
            ["rxvt-color"]
        ])(`should be on in a terminal which says it is %s`, (term) => {
            // Arrange
            setTTY(true);
            process.env.TERM = term;
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(coloured);
        });
        it(`should be on in a terminal which only sets COLORTERM`, () => {
            // Arrange
            setTTY(true);
            process.env.COLORTERM = "truecolor";
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(coloured);
        });
        it(`should be off for a dumb terminal, unless COLORTERM says otherwise`, () => {
            // Arrange
            setTTY(true);
            process.env.TERM = "dumb";
            const log = freshLog();
            // Act
            log("x");
            process.env.COLORTERM = "1";
            log("y");
            // Assert
            expect(stdout[0])
                .toEqual(plain);
            expect(stdout[2])
                .toEqual(coloured);
        });
        it(`should be off for an unknown terminal`, () => {
            // Arrange
            setTTY(true);
            process.env.TERM = "mystery";
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(plain);
        });
        it(`should be on under tmux`, () => {
            // Arrange
            setTTY(true);
            process.env.TERM = "mystery";
            process.env.TMUX = "/tmp/tmux-1000/default,1,0";
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(coloured);
        });
        it.each([
            [{ CI: "true" }],
            [{ TEAMCITY_VERSION: "2024.1" }]
        ])(`should be off on a build server (%p), which is why CI logs are plain`, (vars) => {
            // Arrange
            setTTY(true);
            process.env.TERM = "xterm-256color";
            Object.assign(process.env, vars);
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(plain);
        });
        it(`should be on under Travis, a build server which does show colour`, () => {
            // Arrange
            setTTY(true);
            process.env.TERM = "xterm-256color";
            process.env.CI = "true";
            process.env.TRAVIS = "true";
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(coloured);
        });
        it.each([
            ["iTerm.app"],
            ["Hyper"],
            ["HyperTerm"],
            ["MacTerm"],
            ["Apple_Terminal"]
        ])(`should be on in %s`, (program) => {
            // Arrange
            setTTY(true);
            process.env.TERM_PROGRAM = program;
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(coloured);
        });
        it(`should be on for Windows even when stdout is not a terminal (some CI hosts there fail the check)`, () => {
            // Arrange
            onPlatform("win32");
            setTTY(false);
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(coloured);
        });
        it(`should be off for Windows with a dumb terminal`, () => {
            // Arrange
            onPlatform("win32");
            process.env.TERM = "dumb";
            const log = freshLog();
            // Act
            log("x");
            // Assert
            expect(stdout[0])
                .toEqual(plain);
        });
    });
});
