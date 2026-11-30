"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const filesystem_sandbox_1 = require("filesystem-sandbox");
describe(`test-zarro`, () => {
    const packageVar = "TEST_ZARRO_PACKAGE";
    let savedCwd;
    let savedPackage;
    beforeEach(() => {
        jest.resetModules();
        savedCwd = process.cwd();
        savedPackage = process.env[packageVar];
        delete process.env[packageVar];
    });
    afterEach(async () => {
        process.chdir(savedCwd);
        jest.restoreAllMocks();
        jest.dontMock("system-wrapper");
        if (savedPackage === undefined) {
            delete process.env[packageVar];
        }
        else {
            process.env[packageVar] = savedPackage;
        }
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    // runs in a sandbox as the working directory, with a stand-in for the zarro which "installing" would provide
    async function arrange(failOn) {
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile("node_modules/zarro/package.json", JSON.stringify({ name: "zarro", version: "9.9.9" }));
        process.chdir(sandbox.path);
        const calls = [];
        const system = jest.fn(async (exe, args) => {
            calls.push([exe, ...args]);
            if (failOn && args.join(" ") === failOn) {
                throw new Error(`${exe} ${args.join(" ")} failed`);
            }
        });
        jest.doMock("system-wrapper", () => ({ system }));
        const log = requireModule("log"), logError = jest.spyOn(log, "error").mockImplementation(() => {
        }), sut = requireModule("test-zarro");
        jest.spyOn(console, "warn").mockImplementation(() => {
        });
        return { sut, calls, logError };
    }
    it.each([
        ["beta", "zarro@beta"],
        ["latest", "zarro@latest"]
    ])(`should install the %s zarro without saving it, then run the tasks in order`, async (version, spec) => {
        // Arrange
        const { sut, calls } = await arrange();
        // Act
        await sut({ packageVersion: version, tasks: ["test", "pack"] });
        // Assert
        expect(calls)
            .toEqual([
            ["npm", "install", "--no-save", spec],
            ["npm", "run", "test"],
            ["npm", "run", "pack"]
        ]);
    });
    it(`should not install anything for 'local': it tests the zarro which is already there`, async () => {
        // Arrange
        const { sut, calls } = await arrange();
        // Act
        await sut({ packageVersion: "local", tasks: "test" });
        // Assert
        expect(calls)
            .toEqual([["npm", "run", "test"]]);
    });
    describe(`TEST_ZARRO_PACKAGE`, () => {
        it(`should be installed instead of the version asked for: how CI tests a checkout, not a published beta`, async () => {
            // Arrange
            process.env[packageVar] = "file:/tmp/zarro-2.0.0.tgz";
            const { sut, calls } = await arrange();
            // Act
            await sut({ packageVersion: "beta", tasks: "test" });
            // Assert
            expect(calls)
                .toEqual([
                ["npm", "install", "--no-save", "file:/tmp/zarro-2.0.0.tgz"],
                ["npm", "run", "test"]
            ]);
        });
        it(`should be installed even when the version asked for is 'local'`, async () => {
            // Arrange
            process.env[packageVar] = "zarro@2.0.1";
            const { sut, calls } = await arrange();
            // Act
            await sut({ packageVersion: "local", tasks: "test" });
            // Assert
            expect(calls[0])
                .toEqual(["npm", "install", "--no-save", "zarro@2.0.1"]);
        });
        it(`should be ignored when it is empty`, async () => {
            // Arrange
            process.env[packageVar] = "";
            const { sut, calls } = await arrange();
            // Act
            await sut({ packageVersion: "beta", tasks: "test" });
            // Assert
            expect(calls[0])
                .toEqual(["npm", "install", "--no-save", "zarro@beta"]);
        });
    });
    describe(`when a task fails`, () => {
        it(`should say so, and then fail too: a consumer's failing tests must fail the run`, async () => {
            // Arrange
            const { sut, logError } = await arrange("run test");
            // Act
            await expect(sut({ packageVersion: "local", tasks: ["test", "pack"] }))
                .rejects.toThrow(/npm run test failed/);
            // Assert
            expect(logError)
                .toHaveBeenCalledTimes(1);
            expect(`${logError.mock.calls[0][0]}`)
                .toContain("test run fails");
        });
        it(`should not go on to the tasks after the one which failed`, async () => {
            // Arrange
            const { sut, calls } = await arrange("run test");
            // Act
            await sut({ packageVersion: "local", tasks: ["test", "pack"] }).catch(() => {
            });
            // Assert
            expect(calls)
                .toEqual([["npm", "run", "test"]]);
        });
        it(`should still roll back when asked to`, async () => {
            // Arrange
            const { sut, calls } = await arrange("run test");
            // Act
            await sut({ packageVersion: "local", tasks: "test", rollback: true }).catch(() => {
            });
            // Assert
            expect(calls)
                .toEqual([["npm", "run", "test"], ["git", "reset", "--hard"]]);
        });
    });
    it(`should roll back after success too, when asked to`, async () => {
        // Arrange
        const { sut, calls } = await arrange();
        // Act
        await sut({ packageVersion: "local", tasks: "test", rollback: true });
        // Assert
        expect(calls)
            .toEqual([["npm", "run", "test"], ["git", "reset", "--hard"]]);
    });
    it(`should refuse options without tasks`, async () => {
        // Arrange
        const { sut } = await arrange();
        // Act
        // Assert
        await expect(sut({ packageVersion: "local" }))
            .rejects.toThrow(/'tasks' not defined/);
    });
});
