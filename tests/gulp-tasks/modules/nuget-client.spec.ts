import "expect-even-more-jest";
import * as path from "path";
import { execFileSync } from "child_process";
import { createHash } from "crypto";
import { readFileSync } from "fs";
import { FsEntities, ls } from "yafs";
import { Sandbox } from "filesystem-sandbox";
import { shouldSkipSlowNetworkTests } from "../../test-helpers/should-skip-slow-network-tests";

describe(`nuget-client`, () => {
  const
    AdmZip = require("adm-zip"),
    { NugetClient, extractNupkg } = requireModule<NugetClientModule>("nuget-client");

  afterAll(async () => {
    await Sandbox.destroyAll();
  });

  describe(`extracting a package`, () => {
    function nupkgWith(entries: Record<string, string>): Buffer {
      const zip = new AdmZip();
      for (const [ name, contents ] of Object.entries(entries)) {
        zip.addFile(name, Buffer.from(contents));
      }
      return zip.toBuffer();
    }

    it(`should write every file, creating folders as required`, async () => {
      // Arrange
      const
        sandbox = await Sandbox.create(),
        nupkg = nupkgWith({
          "pkg.nuspec": "<package />",
          "tools/net8.0/tool.dll": "dll",
          "tools/readme.txt": "read me"
        });
      // Act
      await extractNupkg(nupkg, sandbox.fullPathFor("out"));
      // Assert
      expect(await sandbox.readTextFile("out/pkg.nuspec"))
        .toEqual("<package />");
      expect(await sandbox.readTextFile("out/tools/net8.0/tool.dll"))
        .toEqual("dll");
      expect(await sandbox.readTextFile("out/tools/readme.txt"))
        .toEqual("read me");
    });

    // adm-zip tidies up a name like ../x when one is added, so a hostile archive is made by changing the name, which is in the
    // archive twice (local header and central directory), to one of the same length
    function nupkgWithHostileEntry(): Buffer {
      const
        buffer = nupkgWith({ "xx/escaped.txt": "gotcha" }),
        from = Buffer.from("xx/escaped.txt"),
        to = Buffer.from("../escaped.txt");
      for (let at = buffer.indexOf(from); at >= 0; at = buffer.indexOf(from, at + from.length)) {
        to.copy(buffer, at);
      }
      return buffer;
    }

    it(`should refuse an entry which would be written outside the target folder, and write nothing`, async () => {
      // Arrange
      const sandbox = await Sandbox.create();
      // Act
      const error = await extractNupkg(nupkgWithHostileEntry(), sandbox.fullPathFor("out")).then(() => undefined, (e: Error) => e);
      // Assert
      expect(error?.constructor.name)
        .toEqual("ZarroError");
      expect(error?.message)
        .toEqual(`Refusing to extract '../escaped.txt': it would be written outside ${ sandbox.fullPathFor("out") }`);
      expect(await sandbox.fileExists("escaped.txt"))
        .toBeFalse();
    });
  });

  if (shouldSkipSlowNetworkTests()) {
    it(`skipping the tests which use nuget.org`, () => {
      expect(true).toBeTrue();
    });
    return;
  }

  describe(`against nuget.org`, () => {
    const
      packageId = "NUnit.ConsoleRunner",
      knownVersion = "3.22.0";

    it(`should find a package at an exact version`, async () => {
      // Arrange
      const sut = new NugetClient();
      // Act
      const result = await sut.findPackage({ packageId, version: knownVersion });
      // Assert
      expect(result?.id)
        .toEqual(packageId);
      expect(result?.version)
        .toEqual(knownVersion);
    });

    it(`should find the latest version of a package`, async () => {
      // Arrange
      const sut = new NugetClient();
      // Act
      const result = await sut.findPackage({ packageId });
      // Assert
      expect(result?.id)
        .toEqual(packageId);
      expect(result?.version)
        .toEqual(result?.currentVersion);
    });

    it(`should find a package whatever the case of its id`, async () => {
      // Arrange
      const sut = new NugetClient();
      // Act
      const result = await sut.findPackage({ packageId: packageId.toLowerCase(), version: knownVersion });
      // Assert
      expect(result?.id)
        .toEqual(packageId);
    });

    it(`should find nothing for a package which isn't there`, async () => {
      // Arrange
      const sut = new NugetClient();
      // Act
      const result = await sut.findPackage({ packageId: "this.package.does.not.exist.zarro" });
      // Assert
      expect(result)
        .toBeUndefined();
    });

    it(`should say, rather than quietly do nothing, when asked to download a package which isn't there`, async () => {
      // Arrange
      const
        sandbox = await Sandbox.create(),
        sut = new NugetClient();
      // Act
      const error = await sut.downloadPackage({ packageId: "this.package.does.not.exist.zarro", output: sandbox.path })
        .then(() => undefined, (e: Error) => e);
      // Assert
      expect(error?.constructor.name)
        .toEqual("ZarroError");
      expect(error?.message)
        .toEqual(
          `Package 'this.package.does.not.exist.zarro' was not found at https://api.nuget.org/v3/index.json`
        );
    });

    it(`should say which version isn't there`, async () => {
      // Arrange
      const
        sandbox = await Sandbox.create(),
        sut = new NugetClient();
      // Act
      const error = await sut.downloadPackage({ packageId, version: "0.0.0-nope", output: sandbox.path })
        .then(() => undefined, (e: Error) => e);
      // Assert
      expect(error?.message)
        .toEqual(`Package '${ packageId }' version '0.0.0-nope' was not found at https://api.nuget.org/v3/index.json`);
    });

    it(`should download a package into <Id>.<version> under the output folder, with the nupkg and its contents`, async () => {
      // Arrange
      const
        sandbox = await Sandbox.create(),
        sut = new NugetClient();
      // Act
      const result = await sut.downloadPackage({ packageId, version: knownVersion, output: sandbox.path });
      // Assert
      const folder = `${ packageId }.${ knownVersion }`;
      expect(result.fullPath)
        .toEqual(path.join(sandbox.path, folder));
      expect(await sandbox.fileExists(`${ folder }/${ folder }.nupkg`))
        .toBeTrue();
      expect(await sandbox.fileExists(`${ folder }/${ packageId }.nuspec`))
        .toBeTrue();
      const tools = await ls(result.fullPath, { recurse: true, entities: FsEntities.files, fullPaths: false });
      expect(tools.some((f: string) => f.replace(/\\/g, "/").startsWith("tools/")))
        .toBeTrue();
    });

    it(`should replace what was there from an earlier download, rather than leave stale files`, async () => {
      // Arrange
      const
        sandbox = await Sandbox.create(),
        sut = new NugetClient(),
        folder = `${ packageId }.${ knownVersion }`;
      await sandbox.writeFile(`${ folder }/stale.txt`, "left over");
      // Act
      await sut.downloadPackage({ packageId, version: knownVersion, output: sandbox.path });
      // Assert
      expect(await sandbox.fileExists(`${ folder }/stale.txt`))
        .toBeFalse();
    });

    // `dotnet package download` needs the .NET SDK 10 or later, so this only runs where there is one
    const haveDotnetDownload = (() => {
      try {
        execFileSync("dotnet", [ "package", "download", "--help" ], { stdio: "ignore", timeout: 30000 });
        return true;
      } catch (e) {
        return false;
      }
    })();

    (haveDotnetDownload ? it : it.skip)(`should download the same files as dotnet does (needs the .NET SDK 10 or later)`, async () => {
      // Arrange
      const
        sutSandbox = await Sandbox.create(),
        referenceSandbox = await Sandbox.create(),
        sut = new NugetClient();
      // Act
      execFileSync(
        "dotnet",
        [ "package", "download", `${ packageId }@${ knownVersion }`, "--output", referenceSandbox.path ],
        { cwd: referenceSandbox.path, stdio: "ignore", timeout: 120000 }
      );
      await sut.downloadPackage({ packageId, version: knownVersion, output: sutSandbox.path });
      // Assert
      // dotnet writes <id>/<version>/ in lower case, and adds files describing its own packages folder; the client writes
      // <Id>.<version>/ and also extracts the zip's own packaging entries: only what is in the package is compared
      const
        dotnetOnly = [ ".nupkg.metadata", ".nupkg.sha512" ],
        packaging = [ "[content_types].xml", "_rels/", "package/" ],
        isPackageContent = (relative: string) => !dotnetOnly.some(d => relative.endsWith(d)) &&
                                                 !packaging.some(p => relative === p || relative.startsWith(p)),
        describeFiles = async (root: string, foldersToSkip: number) => {
          const files = await ls(root, { recurse: true, entities: FsEntities.files, fullPaths: false }) as string[];
          return files
            .map(f => ({
              relative: f.replace(/\\/g, "/").split("/").slice(foldersToSkip).join("/").toLowerCase(),
              hash: createHash("md5").update(readFileSync(path.join(root, f))).digest("hex")
            }))
            .filter(f => isPackageContent(f.relative))
            .sort((a, b) => a.relative.localeCompare(b.relative));
        },
        reference = await describeFiles(referenceSandbox.path, 2),
        ours = await describeFiles(sutSandbox.path, 1);
      expect(reference.length)
        .toBeGreaterThan(0);
      expect(ours)
        .toEqual(reference);
    });
  });
});
