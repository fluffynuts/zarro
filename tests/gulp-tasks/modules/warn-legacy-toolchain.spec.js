"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
describe(`warn-legacy-toolchain`, () => {
    function load() {
        let sut;
        let warn;
        // fresh module state each time: the warning is given once per process
        jest.isolateModules(() => {
            const log = requireModule("log");
            warn = jest.spyOn(log, "warn").mockImplementation(() => {
            });
            sut = requireModule("warn-legacy-toolchain");
        });
        return { sut, warn };
    }
    afterEach(() => {
        jest.restoreAllMocks();
    });
    it(`should warn that the msbuild toolchain is deprecated, and how to opt in or move on`, () => {
        // Arrange
        const { sut, warn } = load();
        // Act
        sut();
        // Assert
        expect(warn)
            .toHaveBeenCalledTimes(1);
        const message = `${warn.mock.calls[0].join(" ")}`;
        expect(message)
            .toMatch(/deprecated/i);
        expect(message)
            .toContain("DOTNET_CORE");
        expect(message)
            .toContain("gulp-msbuild");
    });
    it(`should warn only once per process, however often it is asked to`, () => {
        // Arrange
        const { sut, warn } = load();
        // Act
        sut();
        sut();
        sut();
        // Assert
        expect(warn)
            .toHaveBeenCalledTimes(1);
    });
});
