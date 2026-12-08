"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const filesystem_sandbox_1 = require("filesystem-sandbox");
const expect_even_more_jest_1 = require("expect-even-more-jest");
const realSystem = require("system-wrapper");
const fakeSystem = { ...realSystem };
jest.doMock("../../../gulp-tasks/modules/system", () => fakeSystem);
jest.doMock("system-wrapper", () => fakeSystem);
require("expect-even-more-jest");
const yafs_1 = require("yafs");
const path = __importStar(require("path"));
const should_skip_slow_network_tests_1 = require("../../test-helpers/should-skip-slow-network-tests");
const system_wrapper_1 = require("system-wrapper");
if ((0, should_skip_slow_network_tests_1.shouldSkipSlowNetworkTests)()) {
    const ansiColors = requireModule("ansi-colors");
    describe(`test-dotnet-logic`, () => {
        it(`skipping tests`, async () => {
            // Arrange
            // Act
            expect(true).toBeTrue();
            // Assert
        });
    });
}
else {
    describe(`test-dotnet-logic`, () => {
        const { spyOn } = jest;
        describe(`testOneDotNetCoreProject`, () => {
            beforeEach(() => {
                const isError = fakeSystem.system.isError;
                const isResult = fakeSystem.system.isResult;
                spyOn(fakeSystem, "system");
                const hax = fakeSystem;
                hax.system.isError = isError;
                hax.system.isResult = isResult;
            });
            const { testOneDotNetCoreProject } = requireModule("test-dotnet-logic");
            it(`should test the project`, async () => {
                // Arrange
                process.env.FORCE_TEST_FAILURE = "0";
                spyOn(console, "log").mockImplementation((...args) => {
                });
                const project = await findProject("Project1.Tests"), testResults = {
                    quackersEnabled: true,
                    failed: 0,
                    skipped: 0,
                    failureSummary: [],
                    slowSummary: [],
                    started: 0,
                    passed: 0,
                    fullLog: []
                };
                // Act
                const result = await testOneDotNetCoreProject(project, "Debug", "normal", testResults, true, true, true);
                // Assert
                if (result.exitCode !== 0) {
                    console.warn(result.stdout.join("\n"));
                }
                expect(result.exitCode)
                    .toEqual(0);
                // assumes the standard zarro log prefix of ::
                expect(result.stdout.find(line => line.match(/:quackers_log:total:\s+\d+/i))).toExist();
                expect(result.stdout.find(line => line.match(/:quackers_log:passed:\s+\d+/i))).toExist();
                const args = fakeSystem.system.mock.calls[0];
                let nextIsVerbosity = false;
                for (const arg of args) {
                    if (arg === "--verbosity") {
                        nextIsVerbosity = true;
                        continue;
                    }
                    if (!nextIsVerbosity) {
                        continue;
                    }
                    expect(arg)
                        .toEqual("quiet");
                    break;
                }
            }, 90000);
        });
        describe(`testAsDotNetCore`, () => {
            const { testAsDotNetCore } = requireModule("test-dotnet-logic");
            beforeEach(() => {
                const isError = fakeSystem.system.isError;
                const isResult = fakeSystem.system.isResult;
                spyOn(fakeSystem, "system");
                const hax = fakeSystem;
                hax.system.isError = isError;
                hax.system.isResult = isResult;
            });
            it(`should report the correct totals`, async () => {
                // Arrange
                process.env.FORCE_TEST_FAILURE = "1";
                process.env.DOTNET_TEST_REBUILD = "1";
                const stdout = [];
                const stderr = [];
                const originalError = console.error.bind(console);
                spyOn(console, "log").mockImplementation((line) => stdout.push(...line.split("\n").map(l => l.replace(/\r$/, ""))));
                spyOn(console, "error").mockImplementation((line) => stderr.push(line));
                const project1 = await findProject("Project1.Tests");
                const project2 = await findProject("Project2.Tests");
                const expected = {
                    total: 6,
                    passed: 3,
                    failed: 2,
                    skipped: 1,
                    slow: 1
                };
                // Act
                try {
                    await testAsDotNetCore("Debug", [project1, project2]);
                }
                catch (e) {
                    // suppress - test _should_ throw if there are failures
                }
                // Assert
                let inSummary = false;
                const results = {
                    total: -1,
                    passed: -1,
                    failed: -1,
                    skipped: -1,
                    slow: -1
                };
                // originalLog("--- start full stdout dump ---");
                // originalLog(stdout.join("\n"));
                // originalLog("--- end full stdout dump ---");
                let foundTotal = false;
                let foundPassed = false;
                let foundFailed = false;
                let foundSkipped = false;
                let foundSlow = false;
                let foundTotals = false;
                const parseLog = [];
                for (const line of stdout) {
                    if (line.toLowerCase().includes("overall result:")) {
                        inSummary = true;
                        continue;
                    }
                    if (!inSummary) {
                        continue;
                    }
                    foundTotal || (foundTotal = tryParse(line, totalRe, (i) => results.total = i, parseLog));
                    foundPassed || (foundPassed = tryParse(line, passedRe, (i) => results.passed = i, parseLog));
                    foundFailed || (foundFailed = tryParse(line, failedRe, (i) => results.failed = i, parseLog));
                    foundSkipped || (foundSkipped = tryParse(line, skippedRe, (i) => results.skipped = i, parseLog));
                    foundSlow || (foundSlow = tryParse(line, slowRe, (i) => results.slow = i, parseLog));
                    foundTotals = foundPassed &&
                        foundTotal &&
                        foundSkipped &&
                        foundFailed &&
                        foundSlow;
                    if (foundTotals) {
                        inSummary = false;
                        break;
                    }
                }
                if (!foundTotals || results.total < 1) {
                    originalError("no totals found");
                    originalError(`[raw stdout]\n${stdout.join("\n")}`);
                    originalError(`\n[parse logs]\n${parseLog.join("\n")}`);
                }
                expect(results)
                    .toEqual(expected);
            }, 90000);
        });
        describe(`logTestSuiteTimes`, () => {
            const { logTestSuiteTimes } = requireModule("test-dotnet-logic");
            it(`producing a sorted list of test runtimes`, async () => {
                // Arrange
                const result1 = system_wrapper_1.SystemResult.create()
                    .withExe("dotnet")
                    .withArgs(["test", "project1.dll"])
                    .build(), result2 = system_wrapper_1.SystemResult.create()
                    .withExe("dotnet")
                    .withArgs(["test", "project2.dll"])
                    .build(), fail = new system_wrapper_1.SystemError("fail", "dotnet", ["test", "failed.dll"], 2, [], [], Date.now() - 5000), collected = [];
                await (0, expect_even_more_jest_1.sleep)(100);
                result1.complete();
                await (0, expect_even_more_jest_1.sleep)(100);
                result2.complete();
                spyOn(console, "log")
                    .mockReturnValue();
                const yellow = jest.fn()
                    .mockImplementation(s => {
                    collected.push(s);
                    return s;
                });
                // Act
                logTestSuiteTimes([result1, result2, fail], yellow);
                // Assert
                expect(collected.length)
                    .toEqual(4);
                expect(collected[0])
                    .toEqual("\nTest suite timings:");
                expect(collected[1].trimStart())
                    .toEqual("failed: 5.0 seconds");
                expect(collected[2].trimStart())
                    .toStartWith("project2:");
                expect(collected[3].trimStart())
                    .toStartWith("project1:");
            });
        });
        describe(`sortTestProjects`, () => {
            const env = requireModule("env"), { sortTestProjects } = requireModule("test-dotnet-logic");
            describe(`when TEST_ORDER env var not set`, () => {
                it(`should not change the order`, async () => {
                    // Arrange
                    const projects = [
                        "bbb.csproj",
                        "aaa.csproj"
                    ], expected = [...projects];
                    process.env.TEST_ORDER = "";
                    // Act
                    const result = sortTestProjects(projects);
                    // Assert
                    expect(result)
                        .toEqual(expected);
                });
            });
            describe(`when TEST_ORDER env var set`, () => {
                it(`should prioritise according to the var`, async () => {
                    // Arrange
                    const projects = [
                        "aaa.csproj",
                        "bbb.csproj",
                        "ccc.csproj"
                    ];
                    spyOn(env, "resolveArray")
                        .mockReturnValue(["bbb", "ccc"]);
                    const expected = [
                        "bbb.csproj",
                        "ccc.csproj",
                        "aaa.csproj"
                    ];
                    // Act
                    const result = sortTestProjects(projects);
                    // Assert
                    expect(result)
                        .toEqual(expected);
                });
                it(`larger list: should prioritise according to the var`, async () => {
                    // Arrange
                    const projects = [
                        "/path/to/projectRoot/BLL.Tests/BLL.Tests.csproj",
                        "/path/to/projectRoot/BLL.Tests.Commands/BLL.Tests.Commands.csproj",
                        "/path/to/projectRoot/BLL.Tests.Models/BLL.Tests.Models.csproj",
                        "/path/to/projectRoot/BLL.Tests.Queries/BLL.Tests.Queries.csproj",
                        "/path/to/projectRoot/BLL.Tests.Workflows/BLL.Tests.Workflows.csproj",
                        "/path/to/projectRoot/BLL.Vouchers.Tests/BLL.Vouchers.Tests.csproj",
                        "/path/to/projectRoot/Claxon.Queue.Tests/Clyral.PrinterQueue.Tests.csproj",
                        "/path/to/projectRoot/DAL.Tests/DAL.Tests.csproj",
                        "/path/to/projectRoot/Moocows.BLL.Tests/Moocows.BLL.Tests.csproj",
                        "/path/to/projectRoot/ServiceHost.Tests/ServiceHost.Tests.csproj",
                        "/path/to/projectRoot/CowMoos.LoadTest.MinimalDatabase.Tests/CowMoos.LoadTest.MinimalDatabase.Tests.csproj",
                        "/path/to/projectRoot/CowMoos.LoadTestClient.Tests/CowMoos.LoadTestClient.Tests.csproj",
                        "/path/to/projectRoot/CowMoos.Shared.Tests/CowMoos.Shared.Tests.csproj",
                        "/path/to/projectRoot/CowMoos.Tests.Common.Tests/CowMoos.Tests.Common.Tests.csproj",
                        "/path/to/projectRoot/CowMoos.Tests.LongRunningBatchSagaTests/CowMoos.Tests.LongRunningBatchSagaTests.csproj",
                        "/path/to/projectRoot/CowMoos.Web.Areas.Admin.Tests/CowMoos.Web.Areas.Admin.Tests.csproj",
                        "/path/to/projectRoot/CowMoos.Web.Areas.Api.Tests/CowMoos.Web.Areas.Api.Tests.csproj",
                        "/path/to/projectRoot/CowMoos.Web.Areas.Application.Tests/CowMoos.Web.Areas.Application.Tests.csproj",
                        "/path/to/projectRoot/CowMoos.Web.Tests/CowMoos.Web.Tests.csproj"
                    ];
                    spyOn(env, "resolveArray")
                        .mockReturnValue([
                        "BLL.Tests.Commands",
                        "BLL.Tests.Queries",
                        "BLL.Tests",
                        "CowMoos.Web.Areas.Api.Tests"
                    ]);
                    // Act
                    const result = sortTestProjects(projects);
                    // Assert
                    expect(result[0])
                        .toContain("BLL.Tests.Commands");
                    expect(result[1])
                        .toContain("BLL.Tests.Queries");
                    expect(result[2])
                        .toContain("BLL.Tests");
                    expect(result[3])
                        .toContain("CowMoos.Web.Areas.Api.Tests");
                });
            });
        });
        const totalRe = /\s*test count:\s*(?<value>\d+)/i;
        const passedRe = /\s*passed:\s*(?<value>\d+)/i;
        const failedRe = /\s*failed:\s*(?<value>\d+)/i;
        const skippedRe = /\s*skipped:\s*(?<value>\d+)/i;
        const slowRe = /\s*slow:\s*(?<value>\d+)/i;
        function tryParse(line, re, callback, log) {
            const match = line.match(re);
            if (!match || !match.groups) {
                if (log) {
                    log.push(`no match for ${re.toString()} on line: '${line}'`);
                    log.push(`   ${JSON.stringify(match)}`);
                }
                return false;
            }
            const value = parseInt(match.groups["value"]);
            if (log) {
                log.push(`line '${line}' is a match for ${re.toString()} - calling callback with ${value}`);
            }
            callback(value);
            return true;
        }
        async function findProject(name) {
            const basedir = path.dirname(path.dirname(path.dirname(__dirname)));
            const matches = await (0, yafs_1.ls)(basedir, {
                entities: yafs_1.FsEntities.files,
                recurse: true,
                match: new RegExp(`${name}\\.csproj$`),
                fullPaths: true
            });
            const result = matches[0];
            if (!result) {
                throw new Error(`Can't find project: '${name}' under '${basedir}'`);
            }
            return matches[0];
        }
        afterAll(async () => {
            await filesystem_sandbox_1.Sandbox.destroyAll();
        });
    });
}
describe(`test-dotnet-logic: overallResultFor`, () => {
    const { overallResultFor } = requireModule("test-dotnet-logic");
    it(`should be Failed when a test run exited non-zero, even with no failed tests counted`, async () => {
        // Arrange
        // eg the test host was killed by the dotnet blame collector before quackers
        //    could report any results for it
        const testResults = createTestResults({ passed: 10 });
        const testProcessResults = [
            createProcessResult(0),
            createProcessResult(1)
        ];
        // Act
        const result = overallResultFor(testResults, testProcessResults);
        // Assert
        expect(result)
            .toEqual("Failed");
    });
    it(`should be Failed when tests failed`, async () => {
        // Arrange
        const testResults = createTestResults({ passed: 10, failed: 1 });
        // Act
        const result = overallResultFor(testResults, [createProcessResult(1)]);
        // Assert
        expect(result)
            .toEqual("Failed");
    });
    it(`should be Warning when tests were skipped and every test run exited zero`, async () => {
        // Arrange
        const testResults = createTestResults({ passed: 10, skipped: 1 });
        // Act
        const result = overallResultFor(testResults, [createProcessResult(0)]);
        // Assert
        expect(result)
            .toEqual("Warning");
    });
    it(`should be Passed when tests passed and every test run exited zero`, async () => {
        // Arrange
        const testResults = createTestResults({ passed: 10 });
        // Act
        const result = overallResultFor(testResults, [createProcessResult(0), createProcessResult(0)]);
        // Assert
        expect(result)
            .toEqual("Passed");
    });
    function createTestResults(counts) {
        return {
            quackersEnabled: true,
            passed: 0,
            failed: 0,
            skipped: 0,
            started: Date.now(),
            failureSummary: [],
            slowSummary: [],
            fullLog: [],
            ...counts
        };
    }
    function createProcessResult(exitCode) {
        return { exitCode };
    }
});
