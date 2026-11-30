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
    function messageFor(missing) {
        jest.doMock("gulp-msbuild", notInstalled(missing), { virtual: true });
        const sut = requireModule("gulp-msbuild");
        try {
            sut({});
        }
        catch (e) {
            return e.message;
        }
        throw new Error("expected the call to throw");
    }
    it.each(["gulp-msbuild", "uuid"])(`should list everything the msbuild toolchain needs, when %p is what is missing`, (missing) => {
        // Arrange
        // Act
        const message = messageFor(missing);
        // Assert
        expect(message)
            .toMatch(/needs:\n- gulp-msbuild\n- uuid\nwhich zarro no longer installs/);
        expect(message)
            .toContain("npm install --save-dev gulp-msbuild@^0.11.3 uuid");
        expect(message)
            .toContain(`Cannot find module '${missing}'`);
    });
    it(`should give the same guidance when the installed gulp-msbuild can't be loaded (1.0.3 ships no index.js, its "main")`, () => {
        // Arrange
        jest.doMock("gulp-msbuild", () => {
            const error = new Error("Cannot find module 'C:\\code\\ghoul\\node_modules\\gulp-msbuild\\index.js'. " +
                "Please verify that the package.json has a valid \"main\" entry");
            error.code = "MODULE_NOT_FOUND";
            throw error;
        }, { virtual: true });
        const sut = requireModule("gulp-msbuild");
        // Act
        const act = () => sut({});
        // Assert
        expect(act)
            .toThrow(/needs:\n- gulp-msbuild\n- uuid\n/);
        expect(act)
            .toThrow("npm install --save-dev gulp-msbuild@^0.11.3 uuid");
    });
    it(`should not mistake some other missing module for gulp-msbuild or uuid`, () => {
        // Arrange
        jest.doMock("gulp-msbuild", () => {
            const error = new Error("Cannot find module '/projects/uuid-tools/node_modules/something-else/index.js'");
            error.code = "MODULE_NOT_FOUND";
            throw error;
        }, { virtual: true });
        const sut = requireModule("gulp-msbuild");
        // Act
        const act = () => sut({});
        // Assert
        expect(act)
            .toThrow("something-else");
        expect(act)
            .not.toThrow(/needs:/);
    });
    it(`should say how to switch to the dotnet cli instead`, () => {
        // Arrange
        // Act
        const message = messageFor("gulp-msbuild");
        // Assert
        expect(message)
            .toMatch(/DOTNET_CORE=0/);
        expect(message)
            .toMatch(/\.zarro-defaults/);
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
