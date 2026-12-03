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
const filesystem_sandbox_1 = require("filesystem-sandbox");
describe(`start-dev-smtp-server`, () => {
    const gulp = requireModule("gulp"), variables = ["BUILD_TOOLS_FOLDER", "DEV_SMTP_BIND_IP", "DEV_SMTP_INTERFACE_BIND_IP"], saved = {};
    beforeAll(() => {
        require(path.resolve("gulp-tasks/start-dev-smtp-server"));
    });
    beforeEach(() => {
        variables.forEach(v => saved[v] = process.env[v]);
    });
    afterEach(async () => {
        variables.forEach(v => {
            if (saved[v] === undefined) {
                delete process.env[v];
            }
            else {
                process.env[v] = saved[v];
            }
        });
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    async function errorWhenStartedWith(variable, value) {
        const sandbox = await filesystem_sandbox_1.Sandbox.create();
        await sandbox.writeFile(`tools/mailpit/${process.platform === "win32" ? "mailpit.exe" : "mailpit"}`, "");
        process.env.BUILD_TOOLS_FOLDER = sandbox.fullPathFor("tools");
        process.env[variable] = value;
        try {
            await gulp.task("start-dev-smtp-server")();
        }
        catch (e) {
            return e;
        }
        throw new Error("expected the task to fail");
    }
    it.each([
        ["DEV_SMTP_BIND_IP"],
        ["DEV_SMTP_INTERFACE_BIND_IP"]
    ])(`should say which variable holds an IP which isn't one: %s`, async (variable) => {
        // Arrange
        // Act
        const error = await errorWhenStartedWith(variable, "banana");
        // Assert
        expect(error.message)
            .toEqual(`${variable} is 'banana', which is not a valid IP address: ` +
            `use an IPv4 address like 127.0.0.1, or [::] for all interfaces`);
    });
});
