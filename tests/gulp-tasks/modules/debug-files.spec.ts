import "expect-even-more-jest";
import { Readable } from "stream";
import Vinyl = require("vinyl");

describe(`debug-files`, () => {
  const debugFiles = requireModule<DebugFiles>("debug-files");

  async function run(stream: NodeJS.ReadWriteStream, paths: string[]): Promise<Vinyl[]> {
    const
      source = Readable.from(paths.map(p => new Vinyl({ path: p, contents: Buffer.from("") }))),
      result = [] as Vinyl[];
    await new Promise<void>((resolve, reject) => {
      source.pipe(stream)
        .on("data", (f: Vinyl) => result.push(f))
        .on("end", resolve)
        .on("error", reject);
    });
    return result;
  }

  it(`should log the title and path of each file with the logger it is given`, async () => {
    // Arrange
    const logged = [] as string[];
    const sut = debugFiles({ title: "before", logger: (s: string) => logged.push(s) });
    // Act
    await run(sut, [ "/a/b.dll", "/c/d.dll" ]);
    // Assert
    expect(logged)
      .toEqual([ "before: /a/b.dll", "before: /c/d.dll" ]);
  });

  it(`should pass the files through untouched and in order`, async () => {
    // Arrange
    const sut = debugFiles({ title: "t", logger: () => {
    } });
    // Act
    const result = await run(sut, [ "/a", "/b", "/c" ]);
    // Assert
    expect(result.map(f => f.path))
      .toEqual([ "/a", "/b", "/c" ]);
  });
});
