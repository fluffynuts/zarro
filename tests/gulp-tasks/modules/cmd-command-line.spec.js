"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
// Batch files (.cmd, .bat: npm is one) can only be run through cmd.exe, which parses the whole command line. Node
// quotes an argument only when it has whitespace or a double quote in it, so `a&b` would reach cmd as it is, and run b.
// So the command line is built here, with every argument which cmd treats specially in quotes (where it doesn't), and
// those which can't be made safe refused.
describe(`cmd-command-line`, () => {
    const { commandLineFor } = requireModule("cmd-command-line");
    it(`should leave plain words alone`, () => {
        // Arrange
        // Act
        const result = commandLineFor("npm", ["run", "build", "--silent", "dist\\main.js"]);
        // Assert
        expect(result)
            .toEqual("npm run build --silent dist\\main.js");
    });
    it.each([
        ["a space in it", "my script", `"my script"`],
        ["an ampersand", "a&b", `"a&b"`],
        ["a pipe", "a|b", `"a|b"`],
        ["a less-than", "a<b", `"a<b"`],
        ["a greater-than", "a>b", `"a>b"`],
        ["a caret", "a^b", `"a^b"`],
        ["parentheses", "(a)", `"(a)"`],
        ["an exclamation mark", "a!b", `"a!b"`],
        ["an equals sign, which batch files take as a separator", "a=b", `"a=b"`],
        ["a comma, which batch files take as a separator", "a,b", `"a,b"`],
        ["a semicolon, which batch files take as a separator", "a;b", `"a;b"`],
        ["a tab", "a\tb", `"a\tb"`],
        ["nothing at all", "", `""`]
    ])(`should quote an argument with %s`, (_, arg, expected) => {
        // Arrange
        // Act
        const result = commandLineFor("npm", ["run", arg]);
        // Assert
        expect(result)
            .toEqual(`npm run ${expected}`);
    });
    it(`should double the backslashes at the end of a quoted argument, which would otherwise escape the closing quote`, () => {
        // Arrange
        // Act
        const result = commandLineFor("tool", ["C:\\my folder\\"]);
        // Assert
        expect(result)
            .toEqual(`tool "C:\\my folder\\\\"`);
    });
    it(`should quote the command too, when it has spaces in it`, () => {
        // Arrange
        // Act
        const result = commandLineFor("C:\\Program Files\\nodejs\\npm.cmd", ["run", "x"]);
        // Assert
        expect(result)
            .toEqual(`"C:\\Program Files\\nodejs\\npm.cmd" run x`);
    });
    it(`should refuse a % : cmd expands %NAME% even in quotes, and there is no way to escape it safely`, () => {
        // Arrange
        // Act
        const act = () => commandLineFor("npm", ["run", "%PATH%"]);
        // Assert
        expect(act)
            .toThrow(`Can't pass "%PATH%" to a batch file: cmd.exe would expand the % in it, and that can't be escaped safely. ` +
            `Run it through something which isn't a batch file, or leave the % out.`);
    });
    it(`should refuse a double quote, which can't be quoted for cmd safely`, () => {
        // Arrange
        // Act
        const act = () => commandLineFor("npm", ["run", `a"b`]);
        // Assert
        expect(act)
            .toThrow(`Can't pass "a\\"b" to a batch file: it has a double quote in it, which can't be quoted safely for cmd.exe.`);
    });
    it.each(["a\nb", "a\rb"])(`should refuse a line break (%j), which ends the command line`, (arg) => {
        // Arrange
        // Act
        const act = () => commandLineFor("npm", ["run", arg]);
        // Assert
        expect(act)
            .toThrow(`Can't pass ${JSON.stringify(arg)} to a batch file: it has a line break in it, which ends the command line for cmd.exe.`);
    });
    it(`should refuse an unsafe command as well as an unsafe argument`, () => {
        // Arrange
        // Act
        const act = () => commandLineFor("np%m", ["run"]);
        // Assert
        expect(act)
            .toThrow(`Can't pass "np%m" to a batch file`);
    });
});
