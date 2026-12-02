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
require("expect-even-more-jest");
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const events_1 = require("events");
// with teamcity on and no result file asked for, the runner has nunit write one to the temp folder, reads it, and
// removes it
describe(`gulp-nunit-runner when reporting to teamcity`, () => {
    const nodeFs = require("fs");
    function runnerWithFakeNunit(onSpawn) {
        let runner;
        jest.isolateModules(() => {
            const realChildProcess = jest.requireActual("child_process");
            jest.doMock("child_process", () => ({
                ...realChildProcess,
                spawn: (exe, args) => {
                    onSpawn(args);
                    const child = new events_1.EventEmitter();
                    // a real process emits both, in this order
                    setImmediate(() => {
                        child.emit("exit", 0);
                        child.emit("close", 0);
                    });
                    return child;
                }
            }));
            runner = require(path.resolve("gulp-tasks/modules/gulp-nunit-runner/lib/index"));
        });
        jest.dontMock("child_process");
        return runner;
    }
    it(`should have nunit write its result under the temp folder, and clean it up afterwards`, async () => {
        // Arrange
        spyOn(console, "log");
        let resultFile = "";
        const runner = runnerWithFakeNunit(args => {
            const resultArg = args.find(a => a.startsWith("-result:") || a.startsWith("/result:"));
            resultFile = (resultArg || "").substring("-result:".length);
            nodeFs.writeFileSync(resultFile, `<test-results><test-suite type="Assembly" name="some.dll"></test-suite></test-results>`);
        });
        const stream = runner({ teamcity: true }), events = [];
        // Act
        await new Promise(resolve => {
            stream.on("error", (e) => events.push(`error: ${e.message}`));
            stream.on("end", () => events.push("end"));
            stream.resume();
            stream.write({ path: "some.dll" });
            stream.end();
            // long enough for anything which is going to happen after the first end
            setTimeout(resolve, 100);
        });
        // Assert
        expect(resultFile)
            .not.toEqual("");
        expect(path.dirname(resultFile))
            .toEqual(os.tmpdir());
        expect(path.extname(resultFile))
            .toEqual(".xml");
        expect(nodeFs.existsSync(resultFile))
            .toBeFalse();
    });
    it(`should end once, without complaint, when the process goes through exit and then close`, async () => {
        // Arrange
        spyOn(console, "log");
        const runner = runnerWithFakeNunit(args => {
            const resultArg = args.find(a => a.startsWith("-result:") || a.startsWith("/result:"));
            nodeFs.writeFileSync((resultArg || "").substring("-result:".length), `<test-results><test-suite type="Assembly" name="some.dll"></test-suite></test-results>`);
        }), stream = runner({ teamcity: true }), events = [];
        // Act
        await new Promise(resolve => {
            stream.on("error", (e) => events.push(`error: ${e.message}`));
            stream.on("end", () => events.push("end"));
            stream.resume();
            stream.write({ path: "some.dll" });
            stream.end();
            setTimeout(resolve, 100);
        });
        // Assert
        expect(events)
            .toEqual(["end"]);
    });
});
