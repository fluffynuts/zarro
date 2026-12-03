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
const faker_1 = require("@faker-js/faker");
const path = __importStar(require("path"));
const child_process_1 = require("child_process");
// zarro's gulp is gulp 5, with the gulp 3 style of defining tasks still working (and forward references),
// so tasks written long ago, and tasks which people write the way they always have, keep working
describe(`gulp`, () => {
    const gulp = requireModule("gulp");
    function uniqueName(prefix) {
        return `${prefix}-${faker_1.faker.string.alphanumeric(8)}`;
    }
    function run(task) {
        return new Promise((resolve, reject) => {
            gulp.series(task)((err) => err ? reject(err) : resolve());
        });
    }
    it(`should run a task defined with just a name and a function`, async () => {
        // Arrange
        const name = uniqueName("plain"), ran = [];
        gulp.task(name, async () => {
            ran.push(name);
        });
        // Act
        await run(name);
        // Assert
        expect(ran)
            .toEqual([name]);
    });
    it(`should take a help string as the second argument, as a description`, () => {
        // Arrange
        const name = uniqueName("helpful"), help = faker_1.faker.lorem.sentence();
        // Act
        const task = gulp.task(name, help, async () => {
        });
        // Assert
        expect(task.description)
            .toEqual(help);
    });
    it(`should run the tasks in a dependency array before the task itself`, async () => {
        // Arrange
        const first = uniqueName("dep-a"), second = uniqueName("dep-b"), name = uniqueName("with-deps"), ran = [];
        gulp.task(first, async () => {
            ran.push("a");
        });
        gulp.task(second, async () => {
            ran.push("b");
        });
        gulp.task(name, [first, second], async () => {
            ran.push("task");
        });
        // Act
        await run(name);
        // Assert
        expect(ran.slice(-1))
            .toEqual(["task"]);
        expect(ran.slice().sort())
            .toEqual(["a", "b", "task"]);
    });
    it(`should allow a dependency array and a help string together`, async () => {
        // Arrange
        const dep = uniqueName("dep"), name = uniqueName("both"), ran = [];
        gulp.task(dep, async () => {
            ran.push("dep");
        });
        // Act
        gulp.task(name, "does both", [dep], async () => {
            ran.push("task");
        });
        await run(name);
        // Assert
        expect(ran)
            .toEqual(["dep", "task"]);
    });
    it(`should allow a task to depend on one which is defined later`, async () => {
        // Arrange
        const early = uniqueName("early"), late = uniqueName("late"), ran = [];
        gulp.task(early, [late], async () => {
            ran.push("early");
        });
        gulp.task(late, async () => {
            ran.push("late");
        });
        // Act
        await run(early);
        // Assert
        expect(ran)
            .toEqual(["late", "early"]);
    });
    it(`should provide a help task`, () => {
        // Arrange
        // Act
        const help = gulp.task("help");
        // Assert
        expect(help)
            .toBeDefined();
    });
    it(`should not leak its working variables into the global scope`, () => {
        // Arrange
        const requireModulePath = path.resolve("gulp-tasks/modules/require-module"), script = `
        const requireModule = require(${JSON.stringify(requireModulePath)});
        requireModule("gulp");
        console.log(JSON.stringify([ "gulp", "help", "FwdRef" ].filter(name => name in globalThis)));
      `;
        // Act
        const result = (0, child_process_1.spawnSync)(process.execPath, ["-e", script], { encoding: "utf8", timeout: 60000 });
        // Assert
        expect(result.stderr)
            .toEqual("");
        expect(JSON.parse(result.stdout.trim().split("\n").pop()))
            .toEqual([]);
    });
});
