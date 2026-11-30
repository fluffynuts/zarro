"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
describe(`open`, () => {
    // the real module object (an `import *` namespace is a frozen copy which can't be spied on)
    const os = require("os");
    const url = "http://localhost:8025/";
    function load() {
        const system = jest.fn().mockResolvedValue(undefined);
        let open;
        // system-wrapper is required when the module loads, so mock it first
        jest.isolateModules(() => {
            jest.doMock("system-wrapper", () => ({ system }));
            open = requireModule("open").open;
        });
        return { open, system };
    }
    function onPlatform(platform) {
        jest.spyOn(os, "platform").mockReturnValue(platform);
    }
    afterEach(() => {
        jest.restoreAllMocks();
        jest.dontMock("system-wrapper");
    });
    it(`should use cmd on windows: 'start' is a cmd built-in, not a program which can be spawned`, async () => {
        // Arrange
        onPlatform("win32");
        const { open, system } = load();
        // Act
        await open(url);
        // Assert
        // the empty argument is the window title which start insists on when anything is quoted
        expect(system)
            .toHaveBeenCalledOnceWith("cmd.exe", ["/c", "start", "", url]);
    });
    it(`should escape what cmd would take as an operator, so a url can't run a second command`, async () => {
        // Arrange
        onPlatform("win32");
        const { open, system } = load();
        // Act
        await open("http://localhost:8025/?a=1&b=2|c^d(e)");
        // Assert
        expect(system)
            .toHaveBeenCalledOnceWith("cmd.exe", ["/c", "start", "", "http://localhost:8025/?a=1^&b=2^|c^^d^(e^)"]);
    });
    describe(`the url`, () => {
        it.each(["win32", "linux", "darwin"])(`should be percent-encoded where it needs to be (spaces, quotes, angle brackets), on %s`, async (platform) => {
            // Arrange
            onPlatform(platform);
            const { open, system } = load();
            // Act
            await open("http://localhost:8025/a b\"c?d=<e>");
            // Assert
            const opened = system.mock.calls[0][1].slice(-1)[0];
            expect(opened.replace(/\^/g, ""))
                .toEqual("http://localhost:8025/a%20b%22c?d=%3Ce%3E");
        });
        it.each(["win32", "linux"])(`should be refused, before anything is run, when it isn't a url, on %s`, async (platform) => {
            // Arrange
            onPlatform(platform);
            const { open, system } = load();
            // Act
            // Assert
            await expect(open("not a url & calc"))
                .rejects.toThrow(/Invalid URL/);
            expect(system)
                .not.toHaveBeenCalled();
        });
        it(`should not leave a % where cmd would take it for the start of %VARIABLE%`, async () => {
            // Arrange
            onPlatform("win32");
            const { open, system } = load();
            // Act
            await open("http://localhost:8025/?x=%PATH%&y=%20ok");
            // Assert
            expect(system)
                .toHaveBeenCalledOnceWith("cmd.exe", ["/c", "start", "", "http://localhost:8025/?x=%25PATH%25^&y=%20ok"]);
        });
    });
    it.each([
        ["darwin", "open"],
        ["linux", "xdg-open"],
        ["freebsd", "xdg-open"],
        ["openbsd", "xdg-open"],
        ["netbsd", "xdg-open"],
        ["cygwin", "cygstart"]
    ])(`should use the platform's own opener on %s: %s`, async (platform, opener) => {
        // Arrange
        onPlatform(platform);
        const { open, system } = load();
        // Act
        await open(url);
        // Assert
        expect(system)
            .toHaveBeenCalledOnceWith(opener, [url]);
    });
    it(`should refuse, saying so, on a platform with no known opener`, async () => {
        // Arrange
        onPlatform("aix");
        const { open, system } = load();
        // Act
        await expect(open(url))
            .rejects.toThrow(/Platform not supported/);
        // Assert
        expect(system)
            .not.toHaveBeenCalled();
    });
});
