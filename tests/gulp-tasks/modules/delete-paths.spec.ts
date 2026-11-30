import "expect-even-more-jest";
import * as fs from "fs";
import { Sandbox } from "filesystem-sandbox";

describe(`delete-paths`, () => {
  const sut = requireModule<DeletePaths>("delete-paths");

  // the sandbox is the working directory: deletions are only allowed at or below it
  async function createSandboxAsCwd() {
    const sandbox = await Sandbox.create();
    jest.spyOn(process, "cwd").mockReturnValue(sandbox.path);
    return sandbox;
  }

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await Sandbox.destroyAll();
  });

  it(`should delete a folder and everything in it`, async () => {
    // Arrange
    const
      sandbox = await createSandboxAsCwd(),
      folder = sandbox.fullPathFor("packages");
    await sandbox.mkdir("packages");
    await sandbox.writeFile("packages/one.nupkg", "1");
    await sandbox.mkdir("packages/nested");
    await sandbox.writeFile("packages/nested/two.nupkg", "2");
    // Act
    await sut(folder);
    // Assert
    expect(fs.existsSync(folder))
      .toBeFalse();
  });

  it(`should delete every path when given several`, async () => {
    // Arrange
    const
      sandbox = await createSandboxAsCwd(),
      first = sandbox.fullPathFor("first"),
      second = sandbox.fullPathFor("second");
    await sandbox.mkdir("first");
    await sandbox.mkdir("second");
    // Act
    await sut([ first, second ]);
    // Assert
    expect(fs.existsSync(first))
      .toBeFalse();
    expect(fs.existsSync(second))
      .toBeFalse();
  });

  it(`should not mind a path which is already gone`, async () => {
    // Arrange
    const sandbox = await createSandboxAsCwd();
    // Act
    const result = sut(sandbox.fullPathFor("never-existed"));
    // Assert
    await expect(result)
      .resolves.not.toThrow();
  });

  it(`should refuse to delete the working directory`, async () => {
    // Arrange
    const sandbox = await createSandboxAsCwd();
    await sandbox.writeFile("keep.txt", "keep");
    // Act
    await expect(sut(sandbox.path))
      .rejects.toThrow(/current working directory/);
    // Assert
    expect(fs.existsSync(sandbox.fullPathFor("keep.txt")))
      .toBeTrue();
  });

  it(`should refuse to delete a folder outside the working directory`, async () => {
    // Arrange
    const
      working = await createSandboxAsCwd(),
      elsewhere = await Sandbox.create();
    await elsewhere.writeFile("keep.txt", "keep");
    // Act
    await expect(sut(elsewhere.path))
      .rejects.toThrow(/outside the current working directory/);
    // Assert
    expect(fs.existsSync(elsewhere.fullPathFor("keep.txt")))
      .toBeTrue();
    expect(working.path)
      .not.toEqual(elsewhere.path);
  });

  it(`should delete nothing at all when any one path is refused`, async () => {
    // Arrange
    const
      sandbox = await createSandboxAsCwd(),
      elsewhere = await Sandbox.create();
    await sandbox.mkdir("fine");
    // Act
    await expect(sut([ sandbox.fullPathFor("fine"), elsewhere.path ]))
      .rejects.toBeDefined();
    // Assert
    expect(fs.existsSync(sandbox.fullPathFor("fine")))
      .toBeTrue();
  });

  // A busy file can't be provoked reliably here, so this pins the option which gives the behaviour: del (via
  // rimraf 3) retried EBUSY, ENOTEMPTY and EPERM three times, which is what absorbs a file Windows is briefly holding
  // (an antivirus scan, an indexer), and fs.rm does not retry unless it is told to.
  it(`should retry removals which fail because something is briefly holding a file, as del did`, async () => {
    // Arrange
    const
      fs = require("fs"),
      rm = jest.spyOn(fs.promises, "rm"),
      sandbox = await createSandboxAsCwd();
    await sandbox.mkdir("packages");
    // Act
    await sut(sandbox.fullPathFor("packages"));
    // Assert
    expect(rm)
      .toHaveBeenCalledOnceWith(
        sandbox.fullPathFor("packages"),
        { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }
      );
  });
});
