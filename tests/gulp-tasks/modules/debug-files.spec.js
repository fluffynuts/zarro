"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const stream_1 = require("stream");
const Vinyl = require("vinyl");
describe(`debug-files`, () => {
    const debugFiles = requireModule("debug-files");
    async function run(stream, paths) {
        const source = stream_1.Readable.from(paths.map(p => new Vinyl({ path: p, contents: Buffer.from("") }))), result = [];
        await new Promise((resolve, reject) => {
            source.pipe(stream)
                .on("data", (f) => result.push(f))
                .on("end", resolve)
                .on("error", reject);
        });
        return result;
    }
    it(`should log the title and path of each file with the logger it is given`, async () => {
        // Arrange
        const logged = [];
        const sut = debugFiles({ title: "before", logger: (s) => logged.push(s) });
        // Act
        await run(sut, ["/a/b.dll", "/c/d.dll"]);
        // Assert
        expect(logged)
            .toEqual(["before: /a/b.dll", "before: /c/d.dll"]);
    });
    it(`should pass the files through untouched and in order`, async () => {
        // Arrange
        const sut = debugFiles({ title: "t", logger: () => {
            } });
        // Act
        const result = await run(sut, ["/a", "/b", "/c"]);
        // Assert
        expect(result.map(f => f.path))
            .toEqual(["/a", "/b", "/c"]);
    });
});
