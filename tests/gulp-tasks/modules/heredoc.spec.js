"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
// A heredoc is a template string whose indentation, in the source, is not part of the text.
describe(`heredoc`, () => {
    const heredoc = requireModule("heredoc");
    describe(`the text`, () => {
        it(`should drop the indentation which every line has, and the blank line after the opening backtick and before the closing one`, () => {
            // Arrange
            // Act
            const result = heredoc `
        first line
        second line
      `;
            // Assert
            expect(result)
                .toEqual("first line\nsecond line");
        });
        it(`should keep indentation which some lines have more of`, () => {
            // Arrange
            // Act
            const result = heredoc `
        a
          b
            c
        d
      `;
            // Assert
            expect(result)
                .toEqual("a\n  b\n    c\nd");
        });
        it(`should cope with text on the first line (no blank line after the opening backtick)`, () => {
            // Arrange
            // Act
            const result = heredoc `  first
          second`;
            // Assert
            expect(result)
                .toEqual("first\n        second");
        });
        it(`should drop only one blank line at each end: more may be there on purpose`, () => {
            // Arrange
            // Act
            const result = heredoc `

        a

      `;
            // Assert
            expect(result)
                .toEqual("\na\n");
        });
        it(`should keep blank and whitespace-only lines in the middle, relative to the indentation which was dropped`, () => {
            // Arrange
            // Act
            const result = heredoc `
        a
                
        b
      `;
            // Assert
            expect(result)
                .toEqual("a\n        \nb");
        });
        it(`should not count blank lines when working out the indentation`, () => {
            // Arrange
            // Act
            const result = heredoc `
          a

          b
      `;
            // Assert
            expect(result)
                .toEqual("a\n\nb");
        });
        it(`should give an empty string for nothing but blank lines`, () => {
            // Arrange
            // Act
            const result = heredoc `
      `;
            // Assert
            expect(result)
                .toEqual("");
        });
        it(`should leave a single line's trailing space alone`, () => {
            // Arrange
            // Act
            const result = heredoc `  just one `;
            // Assert
            expect(result)
                .toEqual("just one ");
        });
    });
    describe(`interpolation`, () => {
        it(`should put values in as strings, and nothing for null or undefined`, () => {
            // Arrange
            const nothing = undefined, none = null;
            // Act
            const result = heredoc `
        n=${42} b=${true} u=${nothing} l=${none} s=${"text"}
      `;
            // Assert
            expect(result)
                .toEqual("n=42 b=true u= l= s=text");
        });
        it(`should line up the later lines of a multi-line value with the indentation of the line it is on`, () => {
            // Arrange
            const block = "x\ny";
            // Act
            const result = heredoc `
        list:
          ${block}
        done
      `;
            // Assert
            expect(result)
                .toEqual("list:\n  x\n  y\ndone");
        });
        it(`should not re-indent the later lines of a multi-line value which follows text on its line`, () => {
            // Arrange
            const block = "x\ny";
            // Act
            const result = heredoc `
        see: ${block}
        also
      `;
            // Assert
            expect(result)
                .toEqual("see: x\ny\nalso");
        });
        // heredoc-ts counted the later lines of a value as lines of the text, so these, at column 0, meant that no
        // indentation was dropped at all: a multi-line error message in a value defeated the whole thing. The
        // indentation is now worked out from the template's own lines.
        it(`should drop the template's indentation whatever the later lines of a multi-line value look like`, () => {
            // Arrange
            const block = "x\ny";
            // Act
            const result = heredoc `
        see: ${block}
      `;
            // Assert
            expect(result)
                .toEqual("see: x\ny");
        });
        it(`should work out the indentation to drop from the text with the values in it`, () => {
            // Arrange
            const value = "less\n  more";
            // Act
            const result = heredoc `
          ${value}
      `;
            // Assert
            expect(result)
                .toEqual("less\n  more");
        });
    });
    describe(`tabs`, () => {
        // built by hand: a tag is only a function of strings and values, and no tab need be in this file
        const tab = "\t";
        const tagged = (tag, text, ...values) => {
            const strings = text.split("${}");
            return tag(strings, ...values);
        };
        it(`should make a tab which starts a line as wide as the tab width asked for, so they are indentation like any other`, () => {
            // Arrange
            const sut = heredoc.withTabWidth(2);
            // Act
            const result = tagged(sut, `\n${tab}${tab}a\n${tab}${tab}${tab}b\n${tab}`);
            // Assert
            expect(result)
                .toEqual("a\n  b");
        });
        it(`should work out the indentation after the tabs are spaces, so tabs and spaces can be mixed`, () => {
            // Arrange
            const sut = heredoc.withTabWidth(4);
            // Act
            const result = tagged(sut, `\n${tab}a\n    b\n${tab}  c\n`);
            // Assert
            expect(result)
                .toEqual("a\nb\n  c");
        });
        it(`should not touch a tab which is not at the start of a line`, () => {
            // Arrange
            const sut = heredoc.withTabWidth(4);
            // Act
            const result = tagged(sut, `\n  a${tab}b\n`);
            // Assert
            expect(result)
                .toEqual(`a${tab}b`);
        });
        it(`should not touch the text of a value, tabs included`, () => {
            // Arrange
            const sut = heredoc.withTabWidth(4);
            // Act
            const result = tagged(sut, `\n  x: \${}\n`.replace("\\${}", "${}"), `${tab}in a value\n${tab}and another`);
            // Assert
            expect(result)
                .toEqual(`x: ${tab}in a value\n${tab}and another`);
        });
        it(`should line up a multi-line value with a line indented by tabs, as spaces`, () => {
            // Arrange
            const sut = heredoc.withTabWidth(2);
            // Act
            const result = tagged(sut, `\n${tab}list:\n${tab}${tab}\${}\n${tab}done\n`.replace("\\${}", "${}"), "x\ny");
            // Assert
            expect(result)
                .toEqual("list:\n  x\n  y\ndone");
        });
        it.each([0, -1, 1.5, NaN])(`should refuse a tab width of %p`, (width) => {
            // Arrange
            // Act
            const act = () => heredoc.withTabWidth(width);
            // Assert
            expect(act)
                .toThrow(/invalid tab width/);
        });
    });
    describe(`the tab width an .editorconfig asks for`, () => {
        it.each([
            ["[*.ts]\nindent_size = 2\n", 2, "indent_size, in the section for ts files"],
            ["[*.js]\nindent_size = 3\n", 3, "indent_size, in the section for js files"],
            ["[*]\nindent_size = 8\n", 8, "indent_size, in the section for all files"],
            ["[*.ts]\nindent_size = 2\ntab_width = 6\n", 6, "tab_width in preference to indent_size"],
            ["[*]\nindent_size = 8\n[*.ts]\nindent_size = 2\n", 2, "a later, more specific section over an earlier one"],
            ["[*.ts]\nindent_size = 2\n[*]\nindent_size = 8\n", 8, "the later section, as .editorconfig has it"],
            ["[*.ts]\nINDENT_SIZE = 2\n", 2, "the property names in any case"],
            ["[*.ts]\nindent_size=2\n", 2, "no spaces around the ="],
            ["# a comment\n; another\n\n[*.ts]\n# and one inside\nindent_size = 2\n", 2, "comments and blank lines"],
            ["[*.ts]\r\nindent_size = 2\r\n", 2, "windows line endings"],
            ["[*.cs]\nindent_size = 4\ntab_width = 4\n", undefined, "nothing for sections about other files"],
            ["[*.ts]\nindent_size = tab\n", undefined, "no number when indent_size is tab and there is no tab_width"],
            ["[*.ts]\nindent_size = tab\ntab_width = 3\n", 3, "tab_width when indent_size is tab"],
            ["[*.ts]\nindent_size = 0\n", undefined, "no zero"],
            ["[*.ts]\nindent_size = lots\n", undefined, "no non-number"],
            ["root = true\n", undefined, "nothing when it says nothing"],
            ["", undefined, "nothing for an empty file"]
        ])(`should read %j as %p: %s`, (text, expected) => {
            // Arrange
            // Act
            const result = heredoc.tabWidthFrom(text);
            // Assert
            expect(result)
                .toEqual(expected);
        });
        it(`should be what the .editorconfig of this very project asks for`, () => {
            // Arrange
            const text = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "..", ".editorconfig"), "utf8");
            // Act
            const result = heredoc.tabWidthFrom(text);
            // Assert
            expect(result)
                .toEqual(2);
        });
    });
    describe(`finding the .editorconfig`, () => {
        const { Sandbox } = require("filesystem-sandbox");
        afterAll(async () => {
            await Sandbox.destroyAll();
        });
        it(`should use the nearest one, looking from the folder up`, async () => {
            // Arrange
            const sandbox = await Sandbox.create();
            await sandbox.writeFile(".editorconfig", "[*.ts]\nindent_size = 8\n");
            await sandbox.mkdir("a/b");
            await sandbox.writeFile("a/.editorconfig", "[*.ts]\nindent_size = 3\n");
            // Act
            const nearest = heredoc.tabWidthFor(sandbox.fullPathFor("a/b"));
            const further = heredoc.tabWidthFor(sandbox.path);
            // Assert
            expect(nearest)
                .toEqual(3);
            expect(further)
                .toEqual(8);
        });
        it(`should fall back on 4 when there is none, or it asks for nothing`, async () => {
            // Arrange
            const sandbox = await Sandbox.create();
            await sandbox.mkdir("none");
            await sandbox.mkdir("silent");
            await sandbox.writeFile("silent/.editorconfig", "root = true\n");
            // Act
            const none = heredoc.tabWidthFor(sandbox.fullPathFor("none"));
            const silent = heredoc.tabWidthFor(sandbox.fullPathFor("silent"));
            // Assert
            expect(none)
                .toEqual(4);
            expect(silent)
                .toEqual(4);
        });
    });
});
