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
        await open("http://localhost:8025/?a=1&b=2|c<d>e^f(g)");
        // Assert
        expect(system)
            .toHaveBeenCalledOnceWith("cmd.exe", ["/c", "start", "", "http://localhost:8025/?a=1^&b=2^|c^<d^>e^^f^(g^)"]);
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
