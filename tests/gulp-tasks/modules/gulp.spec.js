"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const faker_1 = require("@faker-js/faker");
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
});
