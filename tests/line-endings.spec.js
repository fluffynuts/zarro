"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const child_process_1 = require("child_process");
// Zarro has been worked on from Windows and from Linux, and with nothing to say which line ending the files have, a mix
// of the two crept in: whole-file rewrites in the diffs, and git blame useless for them. .gitattributes (and
// .editorconfig, for the editors) now say it: LF, whatever the platform, except the batch files which need CRLF.
describe(`line endings`, () => {
    function trackedFiles() {
        return (0, child_process_1.execFileSync)("git", ["ls-files", "--eol"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
            .split("\n")
            .filter(line => !!line)
            .map(line => {
            const match = line.match(/^i\/(\S+)\s+w\/\S+\s+attr\/(.*?)\s*\t(.*)$/);
            if (!match) {
                throw new Error(`can't read this line of 'git ls-files --eol': ${line}`);
            }
            return { inIndex: match[1], attributes: match[2], file: match[3] };
        });
    }
    const needsCrlf = (file) => /\.(bat|cmd)$/i.test(file);
    it(`should have no text file in the repository with CRLF in it (the batch files excepted)`, () => {
        // Arrange
        // Act
        const offending = trackedFiles()
            .filter(f => (f.inIndex === "crlf" || f.inIndex === "mixed") && !needsCrlf(f.file))
            .map(f => f.file);
        // Assert
        expect(offending)
            .toEqual([]);
    });
    it(`should have .gitattributes say which line ending every text file has, so it is not left to the platform`, () => {
        // Arrange
        // Act
        const unsaid = trackedFiles()
            .filter(f => f.inIndex !== "-text" && !f.attributes.includes("eol="))
            .map(f => f.file);
        // Assert
        expect(unsaid)
            .toEqual([]);
    });
});
