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
                .toEqual("        see: x\ny\n        also");
        });
        // heredoc-ts counts the later lines of a value as lines of the text, so these, at column 0, mean that no
        // indentation is dropped at all. Our own heredoc changes this (see below); this pins what it replaces.
        it(`[heredoc-ts] should drop no indentation when a multi-line value follows text, because its later lines are at column 0`, () => {
            // Arrange
            const block = "x\ny";
            // Act
            const result = heredoc `
        see: ${block}
      `;
            // Assert
            expect(result)
                .toEqual("        see: x\ny");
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
});
