"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
// gulp-msbuild is an optional peer dependency of zarro: only the deprecated msbuild toolchain
// (DOTNET_CORE=0) needs it, so it is loaded only when used, and its absence is explained
describe(`gulp-msbuild wrapper`, () => {
    beforeEach(() => {
        jest.resetModules();
    });
    function notInstalled(missing) {
        return () => {
            const error = new Error(`Cannot find module '${missing}'\nRequire stack:\n- somewhere`);
            error.code = "MODULE_NOT_FOUND";
            throw error;
        };
    }
    it(`should not load gulp-msbuild until it is used`, () => {
        // Arrange
        const loaded = jest.fn();
        jest.doMock("gulp-msbuild", () => {
            loaded();
            return jest.fn();
        }, { virtual: true });
        // Act
        requireModule("gulp-msbuild");
        // Assert
        expect(loaded)
            .not.toHaveBeenCalled();
    });
    it(`should call through to gulp-msbuild when used`, () => {
        // Arrange
        const stream = {}, real = jest.fn().mockReturnValue(stream), opts = { targets: ["Build"] };
        jest.doMock("gulp-msbuild", () => real, { virtual: true });
        const sut = requireModule("gulp-msbuild");
        // Act
        const result = sut(opts);
        // Assert
        expect(real)
            .toHaveBeenCalledOnceWith(opts);
        expect(result)
            .toBe(stream);
    });
    it(`should say what to install when gulp-msbuild is not installed`, () => {
        // Arrange
        jest.doMock("gulp-msbuild", notInstalled("gulp-msbuild"), { virtual: true });
        const sut = requireModule("gulp-msbuild");
        // Act
        const act = () => sut({});
        // Assert
        expect(act)
            .toThrow(/npm install --save-dev gulp-msbuild uuid/);
        expect(act)
            .toThrow(/DOTNET_CORE/);
    });
    it(`should say what to install when gulp-msbuild is there but its uuid is not`, () => {
        // Arrange
        jest.doMock("gulp-msbuild", notInstalled("uuid"), { virtual: true });
        const sut = requireModule("gulp-msbuild");
        // Act
        const act = () => sut({});
        // Assert
        expect(act)
            .toThrow(/uuid/);
        expect(act)
            .toThrow(/npm install --save-dev gulp-msbuild uuid/);
    });
    it(`should not disguise other failures to load gulp-msbuild`, () => {
        // Arrange
        jest.doMock("gulp-msbuild", () => {
            throw new Error("something else went wrong");
        }, { virtual: true });
        const sut = requireModule("gulp-msbuild");
        // Act
        const act = () => sut({});
        // Assert
        expect(act)
            .toThrow("something else went wrong");
    });
});
