"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const faker_1 = require("@faker-js/faker");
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
});
