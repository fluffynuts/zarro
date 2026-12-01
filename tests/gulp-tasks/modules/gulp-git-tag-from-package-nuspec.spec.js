"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const Vinyl = require("vinyl");
describe(`gulp-git-tag-from-package-nuspec`, () => {
    const gitTagFromPackageNuspec = requireModule("gulp-git-tag-from-package-nuspec");
    function errorFrom(files) {
        return new Promise((resolve, reject) => {
            const stream = gitTagFromPackageNuspec({ dryRun: true, push: false });
            stream.on("error", (e) => resolve(e));
            stream.on("end", () => reject(new Error("expected an error, but the stream ended")));
            stream.resume();
            files.forEach(f => stream.write(new Vinyl({ path: f, contents: Buffer.from("") })));
            stream.end();
        });
    }
    it(`should say, as an error on the stream, that no nuspec reached it, and where relative globs are resolved from`, async () => {
        // Arrange
        // Act
        const error = await errorFrom([]);
        // Assert
        expect(error.message)
            .toEqual(`No package.nuspec reached gulp-git-tag-from-package-nuspec, so there is no version to tag from. ` +
            `Pipe a gulp.src() which matches the nuspec to tag from into it (relative globs are resolved from ${process.cwd()}).`);
    });
    it(`should list every nuspec when there is more than one, as an error on the stream`, async () => {
        // Arrange
        // Act
        const error = await errorFrom(["/a/one.nuspec", "/b/two.nuspec"]);
        // Assert
        expect(error.message)
            .toEqual(`More than one nuspec reached gulp-git-tag-from-package-nuspec: specify the one to use for creating a versioned tag:\n` +
            `- /a/one.nuspec\n- /b/two.nuspec`);
    });
});
