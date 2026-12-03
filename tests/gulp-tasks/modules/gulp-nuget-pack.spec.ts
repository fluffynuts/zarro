import "expect-even-more-jest";
import * as os from "os";
import * as path from "path";

describe(`gulp-nuget-pack`, () => {
  const
    nodeFs = require("fs"),
    { pack } = requireModule<{ pack: (options: any) => NodeJS.ReadWriteStream }>("gulp-nuget-pack");

  function endOf(stream: NodeJS.ReadWriteStream): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      stream.on("error", reject);
      stream.on("end", resolve);
      stream.resume();
      stream.end();
    });
  }

  it(`should work in a folder under the system temp folder, and remove it when done`, async () => {
    // Arrange
    const
      created = [] as string[],
      original = nodeFs.mkdtempSync,
      spy = jest.spyOn(nodeFs, "mkdtempSync").mockImplementation((...args: any[]) => {
        const result = original.apply(nodeFs, args);
        created.push(result);
        return result;
      });
    try {
      // Act
      const stream = pack({});
      const existedWhileWorking = created.map(c => nodeFs.existsSync(c));
      await endOf(stream);
      // Assert
      expect(created)
        .toHaveLength(1);
      expect(path.dirname(created[0]))
        .toEqual(os.tmpdir());
      expect(existedWhileWorking)
        .toEqual([ true ]);
      expect(nodeFs.existsSync(created[0]))
        .toBeFalse();
    } finally {
      spy.mockRestore();
    }
  });
});
