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
            warn = jest.spyOn(log, "warnProminently").mockImplementation(() => {
            });
            sut = requireModule("warn-legacy-toolchain");
        });
        return { sut, warn };
    }
    afterEach(() => {
        jest.restoreAllMocks();
    });
    it(`should warn that the msbuild toolchain is deprecated`, () => {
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
            .toContain("DOTNET_CORE=0");
    });
    it(`should point to SDK-style projects, which dotnet builds, as the way forward`, () => {
        // Arrange
        const { sut, warn } = load();
        // Act
        sut();
        // Assert
        const message = `${warn.mock.calls[0].join(" ")}`;
        expect(message)
            .toContain("SDK-style");
        expect(message)
            .toContain("Microsoft.NET.Sdk");
        expect(message)
            .toMatch(/\.NET Framework/);
    });
    it(`should leave installation advice to the missing-module error (one place to keep right)`, () => {
        // Arrange
        const { sut, warn } = load();
        // Act
        sut();
        // Assert
        const message = `${warn.mock.calls[0].join(" ")}`;
        expect(message)
            .not.toMatch(/npm install/);
        expect(message)
            .not.toContain("uuid");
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
