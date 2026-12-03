"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const faker_1 = require("@faker-js/faker");
const ansi_colors_1 = require("ansi-colors");
describe(`log`, () => {
    const log = requireModule("log");
    beforeAll(() => {
        log.enableOutput();
    });
    describe(`when threshold at or lower than log level`, () => {
        beforeEach(() => {
            log.setThreshold(log.LogLevels.Info);
            log.showTimestamps();
        });
        const testCases = [
            { fn: "fail", level: log.LogLevels.Error },
            { fn: "fail", level: log.LogLevels.Warning },
            { fn: "fail", level: log.LogLevels.Notice },
            { fn: "fail", level: log.LogLevels.Info },
            { fn: "fail", level: log.LogLevels.Debug },
            { fn: "error", level: log.LogLevels.Error },
            { fn: "error", level: log.LogLevels.Warning },
            { fn: "error", level: log.LogLevels.Notice },
            { fn: "error", level: log.LogLevels.Info },
            { fn: "error", level: log.LogLevels.Debug },
            { fn: "warn", level: log.LogLevels.Warning },
            { fn: "warn", level: log.LogLevels.Notice },
            { fn: "warn", level: log.LogLevels.Info },
            { fn: "warn", level: log.LogLevels.Debug },
            { fn: "warning", level: log.LogLevels.Warning },
            { fn: "warning", level: log.LogLevels.Notice },
            { fn: "warning", level: log.LogLevels.Info },
            { fn: "warning", level: log.LogLevels.Debug },
            { fn: "notice", level: log.LogLevels.Notice },
            { fn: "notice", level: log.LogLevels.Info },
            { fn: "notice", level: log.LogLevels.Debug },
            { fn: "info", level: log.LogLevels.Info },
            { fn: "info", level: log.LogLevels.Debug },
            { fn: "debug", level: log.LogLevels.Debug },
        ];
        testCases.forEach(testCase => {
            const { fn, level } = testCase;
            it(`should output for log.${fn} when threshold is ${level}`, async () => {
                // Arrange
                spyOn(console, "log").and.stub();
                const expected = faker_1.faker.word.words(), method = log[fn];
                expect(method)
                    .toExist();
                const sut = method.bind(log);
                log.setThreshold(level);
                log.suppressTimestamps();
                // Act
                sut(expected);
                // Assert
                expect(console.log)
                    .toHaveBeenCalledWith(expect.stringContaining(expected));
            });
        });
    });
    describe(`when threshold higher than log level`, () => {
        beforeEach(() => {
            log.setThreshold(log.LogLevels.Info);
            log.showTimestamps();
        });
        const testCases = [
            { fn: "warn", level: log.LogLevels.Error },
            { fn: "warning", level: log.LogLevels.Error },
            { fn: "notice", level: log.LogLevels.Warning },
            { fn: "notice", level: log.LogLevels.Error },
            { fn: "info", level: log.LogLevels.Warning },
            { fn: "info", level: log.LogLevels.Error },
            { fn: "info", level: log.LogLevels.Notice },
            { fn: "debug", level: log.LogLevels.Error },
            { fn: "debug", level: log.LogLevels.Warning },
            { fn: "debug", level: log.LogLevels.Notice },
            { fn: "debug", level: log.LogLevels.Info },
        ];
        testCases.forEach(testCase => {
            const { fn, level } = testCase;
            it(`should not output for log.${fn} when threshold is ${level}`, async () => {
                // Arrange
                spyOn(console, "log").and.stub();
                const expected = faker_1.faker.word.words(), method = log[fn];
                expect(method)
                    .toExist();
                const sut = method.bind(log);
                log.setThreshold(level);
                log.suppressTimestamps();
                // Act
                sut(expected);
                // Assert
                expect(console.log)
                    .not.toHaveBeenCalledWith(expect.stringContaining(expected));
            });
        });
    });
    describe(`warnProminently`, () => {
        // ansi-colors has an "enabled" switch which its typings for the style functions do not show
        const colors = requireModule("gulp-util").colors;
        beforeEach(() => {
            log.enableOutput();
            log.setThreshold(log.LogLevels.Info);
            log.suppressTimestamps();
        });
        afterEach(() => {
            jest.restoreAllMocks();
            log.showTimestamps();
            log.enableOutput();
        });
        function printed() {
            return console.log.mock.calls.map(c => c[0]);
        }
        it(`should put a blank line before, between and after the paragraphs`, () => {
            // Arrange
            jest.spyOn(console, "log").mockImplementation(() => {
            });
            const first = faker_1.faker.word.words(5), second = faker_1.faker.word.words(5);
            // Act
            log.warnProminently(first, second);
            // Assert
            expect(printed())
                .toEqual([
                "",
                expect.stringContaining(first),
                "",
                expect.stringContaining(second),
                ""
            ]);
        });
        it(`should print the paragraphs in bright red, not the magenta of log.warn`, () => {
            // Arrange
            jest.spyOn(console, "log").mockImplementation(() => {
            });
            const wereEnabled = colors.enabled, message = faker_1.faker.word.words(5);
            colors.enabled = true;
            try {
                // Act
                log.warnProminently(message);
                log.warn(message);
                // Assert
                const [prominent, ordinary] = printed().filter(p => p !== "");
                expect(prominent)
                    .toContain("\u001b[91m");
                expect(prominent)
                    .not.toContain("\u001b[35m");
                expect(ordinary)
                    .toContain("\u001b[35m");
            }
            finally {
                colors.enabled = wereEnabled;
            }
        });
        it(`should output when the threshold is at warnings, like log.warn`, () => {
            // Arrange
            jest.spyOn(console, "log").mockImplementation(() => {
            });
            log.setThreshold(log.LogLevels.Warning);
            const message = faker_1.faker.word.words(5);
            // Act
            log.warnProminently(message);
            // Assert
            expect(printed())
                .toContainEqual(expect.stringContaining(message));
        });
        it(`should say nothing when the threshold is above warnings, like log.warn`, () => {
            // Arrange
            jest.spyOn(console, "log").mockImplementation(() => {
            });
            log.setThreshold(log.LogLevels.Error);
            // Act
            log.warnProminently(faker_1.faker.word.words(5));
            // Assert
            expect(console.log)
                .not.toHaveBeenCalled();
        });
        it(`should say nothing, not even the blank lines, when output is disabled`, () => {
            // Arrange
            jest.spyOn(console, "log").mockImplementation(() => {
            });
            log.disableOutput();
            // Act
            log.warnProminently(faker_1.faker.word.words(5));
            // Assert
            expect(console.log)
                .not.toHaveBeenCalled();
        });
    });
    describe(`colours`, () => {
        // ansi-colors has an "enabled" switch which its typings for the style functions do not show
        const colors = requireModule("gulp-util").colors;
        const wereEnabled = colors.enabled;
        beforeEach(() => {
            colors.enabled = true;
            log.enableOutput();
            log.setThreshold(log.LogLevels.Debug);
            log.suppressTimestamps();
        });
        afterEach(() => {
            colors.enabled = wereEnabled;
            jest.restoreAllMocks();
            log.showTimestamps();
            log.setThreshold(log.LogLevels.Info);
        });
        const bold = "\u001b[1m";
        const testCases = [
            { fn: "debug", colour: "grey", code: 90 },
            { fn: "info", colour: "yellow", code: 33 },
            { fn: "notice", colour: "cyan", code: 36 },
            { fn: "warn", colour: "magenta", code: 35 },
            { fn: "warning", colour: "magenta", code: 35 },
            { fn: "ok", colour: "green", code: 32 },
            { fn: "error", colour: "bright red", code: 91 },
            { fn: "fail", colour: "bright red", code: 91 }
        ];
        testCases.forEach(({ fn, colour, code }) => {
            it(`log.${fn} should print in ${colour}`, () => {
                // Arrange
                jest.spyOn(console, "log").mockImplementation(() => {
                });
                const message = faker_1.faker.word.words(3);
                // Act
                log[fn](message);
                // Assert
                const printed = console.log.mock.calls[0][0];
                expect(printed)
                    .toContain(`\u001b[${code}m`);
                expect(printed)
                    .toContain(message);
            });
        });
        it(`log.error should not also be bold: bright red already stands out`, () => {
            // Arrange
            jest.spyOn(console, "log").mockImplementation(() => {
            });
            // Act
            log.error(faker_1.faker.word.words(3));
            // Assert
            expect(console.log.mock.calls[0][0])
                .not.toContain(bold);
        });
    });
    describe(`output`, () => {
        // timestamped output goes through gulp-util's log (timestamped-log), which writes the timestamp straight to stdout
        function captureOutput() {
            const output = [];
            // log colours its output when the terminal supports it (never in CI): what is said matters, not the colour
            jest.spyOn(console, "log").mockImplementation((...args) => {
                output.push((0, ansi_colors_1.unstyle)(args.join(" ")));
            });
            jest.spyOn(process.stdout, "write").mockImplementation((chunk) => {
                output.push((0, ansi_colors_1.unstyle)(`${chunk}`));
                return true;
            });
            return output;
        }
        afterEach(() => {
            jest.restoreAllMocks();
            log.enableOutput();
            log.showTimestamps();
            log.setThreshold(log.LogLevels.Info);
        });
        it.each(["debug", "info", "notice", "warn", "warning", "error", "fail", "ok"])(`log.%s should print nothing when output is disabled (with or without timestamps)`, (fn) => {
            // Arrange
            const output = captureOutput();
            log.setThreshold(log.LogLevels.Debug);
            log.disableOutput();
            // Act
            log.showTimestamps();
            log[fn](faker_1.faker.word.words(3));
            log.suppressTimestamps();
            log[fn](faker_1.faker.word.words(3));
            // Assert
            expect(output)
                .toEqual([]);
        });
        it(`should prefix a timestamp unless timestamps are suppressed`, () => {
            // Arrange
            const output = captureOutput();
            log.enableOutput();
            const stamped = faker_1.faker.word.words(3), plain = faker_1.faker.word.words(3);
            // Act
            log.showTimestamps();
            log.info(stamped);
            log.suppressTimestamps();
            log.info(plain);
            // Assert
            const lines = output.join("").split("\n");
            const stampedLine = lines.find(l => l.includes(stamped)), plainLine = lines.find(l => l.includes(plain));
            expect(stampedLine)
                .toMatch(/\[\d\d:\d\d:\d\d\]/);
            expect(plainLine)
                .toBeDefined();
            expect(plainLine)
                .not.toMatch(/\[\d\d:\d\d:\d\d\]/);
        });
    });
    describe(`setThreshold`, () => {
        afterEach(() => {
            log.setThreshold(log.LogLevels.Info);
        });
        it.each(["DEBUG", "INFO", "NOTICE", "WARNING", "ERROR"])(`should accept the level name %p`, (name) => {
            // Arrange
            // Act
            log.setThreshold(name);
            // Assert
            expect(log.threshold)
                .toEqual(log.LogLevels[name[0] + name.slice(1).toLowerCase()]);
        });
        describe(`from the LOG_LEVEL environment variable`, () => {
            let saved;
            beforeEach(() => {
                saved = process.env.LOG_LEVEL;
            });
            afterEach(() => {
                if (saved === undefined) {
                    delete process.env.LOG_LEVEL;
                }
                else {
                    process.env.LOG_LEVEL = saved;
                }
            });
            function thresholdWhenStartedWith(level) {
                process.env.LOG_LEVEL = level;
                let result = -1;
                jest.isolateModules(() => {
                    result = requireModule("log").threshold;
                });
                return result;
            }
            it.each([
                ["DEBUG", 1],
                ["INFO", 2],
                ["NOTICE", 3],
                ["WARNING", 4],
                ["ERROR", 5],
                ["error", 5]
            ])(`should start at the level named %p (threshold %p), case-insensitively`, (name, expected) => {
                // Arrange
                // Act
                const result = thresholdWhenStartedWith(name);
                // Assert
                expect(result)
                    .toEqual(expected);
            });
            function startWithAndCaptureStderr(level) {
                if (level === undefined) {
                    delete process.env.LOG_LEVEL;
                }
                else {
                    process.env.LOG_LEVEL = level;
                }
                const written = [], spy = jest.spyOn(process.stderr, "write").mockImplementation((chunk) => {
                    written.push(`${chunk}`);
                    return true;
                });
                let threshold = -1;
                try {
                    jest.isolateModules(() => {
                        threshold = requireModule("log").threshold;
                    });
                }
                finally {
                    spy.mockRestore();
                }
                return { threshold, stderr: written.join("") };
            }
            it.each(["WARN", "verbose", "3", "nonsense"])(`should fall back to INFO and say so when LOG_LEVEL is %p`, (value) => {
                // Arrange
                // Act
                const { threshold, stderr } = startWithAndCaptureStderr(value);
                // Assert
                expect(threshold)
                    .toEqual(2);
                expect(stderr)
                    .toContain(`LOG_LEVEL`);
                expect(stderr)
                    .toContain(`'${value}'`);
                expect(stderr)
                    .toContain(`DEBUG, INFO, NOTICE, WARNING, ERROR`);
            });
            it.each([undefined, ""])(`should be quietly INFO when LOG_LEVEL is %p`, (value) => {
                // Arrange
                // Act
                const { threshold, stderr } = startWithAndCaptureStderr(value);
                // Assert
                expect(threshold)
                    .toEqual(2);
                expect(stderr)
                    .toEqual("");
            });
        });
        it.each([0, 6, "NOT-A-LEVEL", "nonsense"])(`should refuse %p, saying what to use instead`, (value) => {
            // Arrange
            // Act
            const act = () => log.setThreshold(value);
            // Assert
            expect(act)
                .toThrow(/LogLevels/);
        });
    });
});
