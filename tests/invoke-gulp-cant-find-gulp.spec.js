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
const path = __importStar(require("path"));
// the last resort: zarro can't resolve gulp through its own dependencies, it isn't on the PATH, and the
// node_modules/.bin it falls back on isn't there either
describe(`invoke-gulp when gulp can't be found anywhere`, () => {
    const projectDir = path.resolve(".");
    function handlerWithGulpNowhere() {
        let handler;
        jest.isolateModules(() => {
            const realYafs = jest.requireActual("yafs");
            jest.doMock("yafs", () => ({
                ...realYafs,
                fileExistsSync: (p) => p.endsWith("gulp.js")
                    ? false
                    : realYafs.fileExistsSync(p)
            }));
            jest.doMock("which", () => () => Promise.reject(new Error("not on the path")));
            jest.doMock(path.resolve("index-modules/is-dir"), () => async () => false);
            jest.doMock("gulp-cli", () => jest.fn());
            handler = require(path.resolve("index-modules/handlers/invoke-gulp")).handler;
        });
        return handler;
    }
    afterEach(() => {
        jest.dontMock("yafs");
        jest.dontMock("which");
    });
    it(`should say what it tried, and what to do, when there is no node_modules/.bin to look in`, async () => {
        // Arrange
        spyOn(console, "error");
        spyOn(console, "warn");
        const handler = handlerWithGulpNowhere();
        // Act
        const error = await handler(["build"]).then(() => undefined, (e) => e);
        // Assert
        expect(error === null || error === void 0 ? void 0 : error.message)
            .toEqual(`Unable to find gulp. It is a dependency of zarro, so it should have been installed with it, but it can't be ` +
            `resolved from ${projectDir}, it isn't on your PATH, and there is no ${path.join(projectDir, "node_modules", ".bin")} ` +
            `folder to look in. Try reinstalling your project's dependencies (npm install).`);
    });
});
