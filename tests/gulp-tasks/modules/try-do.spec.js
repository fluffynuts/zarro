"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const ansi_colors_1 = require("ansi-colors");
describe(`try-do`, () => {
    const sut = requireModule("try-do");
    const retriesVar = "BUILD_RETRIES";
    let savedRetries;
    beforeEach(() => {
        savedRetries = process.env[retriesVar];
        delete process.env[retriesVar];
    });
    afterEach(() => {
        jest.restoreAllMocks();
        if (savedRetries === undefined) {
            delete process.env[retriesVar];
        }
        else {
            process.env[retriesVar] = savedRetries;
        }
    });
    function captureOutput() {
        const output = [];
        // try-do colours its messages when the terminal supports it (never in CI): what is said matters, not the colour
        const capture = (...args) => {
            output.push((0, ansi_colors_1.unstyle)(args.join(" ")));
        };
        jest.spyOn(console, "log").mockImplementation(capture);
        jest.spyOn(console, "info").mockImplementation(capture);
        return output;
    }
    function failing(times, result = "done") {
        let calls = 0;
        const errors = [];
        const logic = jest.fn(async () => {
            calls++;
            if (calls <= times) {
                const error = new Error(`failure ${calls}`);
                errors.push(error);
                throw error;
            }
            return result;
        });
        return { logic, errors };
    }
    it(`should resolve with the result of the logic, running it once, when it succeeds first time`, async () => {
        // Arrange
        const { logic } = failing(0, "all good");
        const output = captureOutput();
        // Act
        const result = await sut(logic, 3, jest.fn(), jest.fn());
        // Assert
        expect(result)
            .toEqual("all good");
        expect(logic)
            .toHaveBeenCalledTimes(1);
        expect(output)
            .toEqual([]);
    });
    it(`should try again after each failure, up to the number of retries, and resolve when one attempt works`, async () => {
        // Arrange
        const { logic, errors } = failing(2, "third time lucky"), onTransient = jest.fn(), output = captureOutput();
        // Act
        const result = await sut(logic, 2, onTransient, jest.fn());
        // Assert
        expect(result)
            .toEqual("third time lucky");
        expect(logic)
            .toHaveBeenCalledTimes(3);
        expect(onTransient.mock.calls.map(c => c[0]))
            .toEqual(errors);
        expect(output)
            .toEqual(["Retrying (1 / 2)", "Retrying (2 / 2)"]);
    });
    it(`should reject with the last error once the retries are used up: retries + 1 attempts`, async () => {
        // Arrange
        const { logic, errors } = failing(10), onTransient = jest.fn();
        captureOutput();
        // Act
        const rejection = await sut(logic, 2, onTransient, jest.fn()).catch((e) => e);
        // Assert
        expect(logic)
            .toHaveBeenCalledTimes(3);
        expect(rejection)
            .toBe(errors[2]);
        expect(onTransient)
            .toHaveBeenCalledTimes(2);
    });
    describe(`when the retries are used up`, () => {
        it.each([
            [1, 2],
            [2, 3],
            [5, 6]
        ])(`should say it gave up after retries + 1 attempts: %i retries, %i attempts`, async (retries, attempts) => {
            // Arrange
            const { logic } = failing(100), output = captureOutput();
            // Act
            await sut(logic, retries, jest.fn(), jest.fn()).catch(() => {
            });
            // Assert
            expect(logic)
                .toHaveBeenCalledTimes(attempts);
            expect(output[output.length - 1])
                .toEqual(`Gave up after ${attempts} attempts`);
        });
        it(`should say so after the last retry, and only once`, async () => {
            // Arrange
            const output = captureOutput();
            // Act
            await sut(failing(100).logic, 2, jest.fn(), jest.fn()).catch(() => {
            });
            // Assert
            expect(output)
                .toEqual(["Retrying (1 / 2)", "Retrying (2 / 2)", "Gave up after 3 attempts"]);
        });
        it(`should say so whether or not there is an onFinalFailure`, async () => {
            // Arrange
            const output = captureOutput();
            // Act
            await sut(failing(100).logic, 1, jest.fn(), undefined).catch(() => {
            });
            // Assert
            expect(output[output.length - 1])
                .toEqual("Gave up after 2 attempts");
        });
        it(`should not say it gave up when a retry works`, async () => {
            // Arrange
            const output = captureOutput();
            // Act
            await sut(failing(1).logic, 3, jest.fn(), jest.fn());
            // Assert
            expect(output.join("\n"))
                .not.toContain("Gave up");
        });
    });
    describe(`onFinalFailure`, () => {
        it(`should be called once, with the last error and the number of attempts made, when the retries are used up`, async () => {
            // Arrange
            const { logic, errors } = failing(100), onFinal = jest.fn();
            captureOutput();
            // Act
            await sut(logic, 2, jest.fn(), onFinal).catch(() => {
            });
            // Assert
            expect(onFinal)
                .toHaveBeenCalledOnceWith(errors[2], 3);
        });
        it(`should come after the 'gave up' line`, async () => {
            // Arrange
            const output = captureOutput();
            // Act
            await sut(failing(100).logic, 1, jest.fn(), () => {
                output.push("<onFinalFailure>");
            }).catch(() => {
            });
            // Assert
            expect(output)
                .toEqual(["Retrying (1 / 1)", "Gave up after 2 attempts", "<onFinalFailure>"]);
        });
        it(`should be awaited before the rejection`, async () => {
            // Arrange
            const order = [];
            captureOutput();
            // Act
            await sut(failing(100).logic, 1, jest.fn(), async () => {
                await new Promise(resolve => setTimeout(resolve, 20));
                order.push("handler done");
            }).catch(() => {
                order.push("rejected");
            });
            // Assert
            expect(order)
                .toEqual(["handler done", "rejected"]);
        });
        it(`should not be called when a retry works`, async () => {
            // Arrange
            const onFinal = jest.fn();
            captureOutput();
            // Act
            await sut(failing(2).logic, 3, jest.fn(), onFinal);
            // Assert
            expect(onFinal)
                .not.toHaveBeenCalled();
        });
        it(`should not be called for a failure which is going to be retried`, async () => {
            // Arrange
            const onFinal = jest.fn(), calls = [];
            captureOutput();
            // Act
            await sut(failing(100).logic, 3, () => {
                calls.push(onFinal.mock.calls.length);
            }, onFinal).catch(() => {
            });
            // Assert
            expect(calls)
                .toEqual([0, 0, 0]);
            expect(onFinal)
                .toHaveBeenCalledTimes(1);
        });
    });
    it(`should report each failure which is going to be retried when there is no onTransientError`, async () => {
        // Arrange
        const output = captureOutput();
        // Act
        await sut(failing(100).logic, 2, undefined, jest.fn()).catch(() => {
        });
        // Assert
        expect(output)
            .toEqual([
            "Error: failure 1", "Retrying (1 / 2)",
            "Error: failure 2", "Retrying (2 / 2)",
            "Gave up after 3 attempts"
        ]);
    });
    describe(`with no retries`, () => {
        it(`should attempt once, hand the error to onFinalFailure, and reject with it`, async () => {
            // Arrange
            const { logic, errors } = failing(10), onTransient = jest.fn(), onFinal = jest.fn();
            captureOutput();
            // Act
            const rejection = await sut(logic, 0, onTransient, onFinal).catch((e) => e);
            // Assert
            expect(logic)
                .toHaveBeenCalledTimes(1);
            expect(onTransient)
                .not.toHaveBeenCalled();
            expect(onFinal)
                .toHaveBeenCalledOnceWith(errors[0], 1);
            expect(rejection)
                .toBe(errors[0]);
        });
        it(`should report the number of attempts made, in the singular: 'Failed after 1 attempt'`, async () => {
            // Arrange
            const { logic } = failing(10), output = captureOutput();
            // Act
            await sut(logic, 0, jest.fn(), undefined).catch(() => {
            });
            // Assert
            expect(logic)
                .toHaveBeenCalledTimes(1);
            expect(output[0])
                .toEqual("Failed after 1 attempt");
        });
    });
    describe(`with an invalid number of retries: a mistake in the caller's configuration, so stop and say so`, () => {
        it.each([-1, -5, 1.5])(`should reject %p before running anything, saying what is needed`, async (retries) => {
            // Arrange
            const { logic } = failing(10), onFinal = jest.fn();
            captureOutput();
            // Act
            const result = sut(logic, retries, jest.fn(), onFinal);
            // Assert
            await expect(result)
                .rejects.toThrow(`invalid number of retries (${retries}): it must be a whole number, 0 or more`);
            expect(logic)
                .not.toHaveBeenCalled();
            expect(onFinal)
                .not.toHaveBeenCalled();
        });
        it(`should name the environment variable when that is where the number came from`, async () => {
            // Arrange
            process.env[retriesVar] = "-2";
            const { logic } = failing(10);
            captureOutput();
            // Act
            const result = sut(logic, retriesVar, jest.fn(), jest.fn());
            // Assert
            await expect(result)
                .rejects.toThrow(`invalid number of retries (-2) from ${retriesVar}: it must be a whole number, 0 or more`);
            expect(logic)
                .not.toHaveBeenCalled();
        });
        it(`should be a ZarroError, which zarro reports without a stack trace`, async () => {
            // Arrange
            const ZarroError = requireModule("zarro-error"), { logic } = failing(10);
            captureOutput();
            // Act
            const rejection = await sut(logic, -1, jest.fn(), jest.fn()).catch((e) => e);
            // Assert
            expect(rejection)
                .toBeInstanceOf(ZarroError);
        });
    });
    describe(`when the retries are the name of an environment variable`, () => {
        it(`should read the number of retries from it`, async () => {
            // Arrange
            process.env[retriesVar] = "2";
            const { logic } = failing(10);
            captureOutput();
            // Act
            await sut(logic, retriesVar, jest.fn(), jest.fn()).catch(() => {
            });
            // Assert
            expect(logic)
                .toHaveBeenCalledTimes(3);
        });
        it(`should say it gave up after 1 + the number of retries from it`, async () => {
            // Arrange
            process.env[retriesVar] = "4";
            const output = captureOutput();
            // Act
            await sut(failing(100).logic, retriesVar, jest.fn(), jest.fn()).catch(() => {
            });
            // Assert
            expect(output[output.length - 1])
                .toEqual("Gave up after 5 attempts");
        });
        it(`should suggest setting the variable when it isn't set`, async () => {
            // Arrange
            const output = captureOutput();
            // Act
            await sut(failing(10).logic, retriesVar, jest.fn(), undefined).catch(() => {
            });
            // Assert
            expect(output.join("\n"))
                .toContain(`try setting the '${retriesVar}' environment variable.`);
        });
        it(`should suggest a larger value, naming the current one, when it is set`, async () => {
            // Arrange
            process.env[retriesVar] = "0";
            const output = captureOutput();
            // Act
            await sut(failing(10).logic, retriesVar, jest.fn(), undefined).catch(() => {
            });
            // Assert
            expect(output.join("\n"))
                .toContain(`to a larger value (currently: 0)`);
        });
    });
});
