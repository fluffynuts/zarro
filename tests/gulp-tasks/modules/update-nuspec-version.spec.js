"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const filesystem_sandbox_1 = require("filesystem-sandbox");
describe(`update-nuspec-version`, () => {
    const sut = requireModule("update-nuspec-version");
    const { Parser } = require("xml2js");
    it(`should be a function`, async () => {
        // Arrange
        // Act
        expect(sut)
            .toBeFunction();
        // Assert
    });
    describe(`when the xml is not read as the structure a package.nuspec has`, () => {
        function updaterWhichParsesAs(parsed) {
            let result;
            jest.isolateModules(() => {
                jest.doMock(require("path").resolve("gulp-tasks/modules/parse-xml"), () => () => Promise.resolve(parsed));
                result = requireModule("update-nuspec-version");
            });
            jest.dontMock(require("path").resolve("gulp-tasks/modules/parse-xml"));
            return result;
        }
        it(`should say which file it could not update`, async () => {
            // Arrange
            const sandbox = await filesystem_sandbox_1.Sandbox.create(), file = await sandbox.writeFile("package.nuspec", packageNuspec), updater = updaterWhichParsesAs({ package: { metadata: "not a list" } });
            // Act
            const error = await updater(sandbox.fullPathFor("package.nuspec"), "1.2.3").then(() => undefined, (e) => e);
            // Assert
            expect(file)
                .toBeDefined();
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toEqual(`Unable to update the version in '${sandbox.fullPathFor("package.nuspec")}': its <metadata> element isn't in the form ` +
                `a package.nuspec has (a single <metadata> holding <id>, <version> and so on)`);
        });
        it(`should say so when the xml was given as text`, async () => {
            // Arrange
            const updater = updaterWhichParsesAs({ package: { metadata: "not a list" } });
            // Act
            const error = await updater(packageNuspec, "1.2.3").then(() => undefined, (e) => e);
            // Assert
            expect(error === null || error === void 0 ? void 0 : error.message)
                .toEqual(`Unable to update the version in the xml provided: its <metadata> element isn't in the form ` +
                `a package.nuspec has (a single <metadata> holding <id>, <version> and so on)`);
        });
    });
    it(`should update the version in the text blob`, async () => {
        // Arrange
        const expected = "6.6.6";
        // Act
        const result = await sut(packageNuspec, expected);
        // Assert
        const parser = new Parser();
        const resultObj = await parser.parseStringPromise(result);
        expect(resultObj.package.metadata[0].version[0])
            .toEqual(expected);
    });
    it(`should update the version in the file`, async () => {
        // Arrange
        const sandbox = await filesystem_sandbox_1.Sandbox.create(), nuspec = await sandbox.writeFile("Package.nuspec", packageNuspec), expected = "1.2.3-foo.bar";
        // Act
        const result = await sut(nuspec, expected);
        // Assert
        const contents = await sandbox.readTextFile("Package.nuspec");
        expect(contents)
            .toEqual(result);
        const parser = new Parser();
        const resultObj = await parser.parseStringPromise(result);
        expect(resultObj.package.metadata[0].version[0])
            .toEqual(expected);
    });
    afterEach(async () => {
        await filesystem_sandbox_1.Sandbox.destroyAll();
    });
    const packageNuspec = `
  <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<package>
  <metadata>
    <id>NExpect.Matchers.AspNetCore</id>
    <version>1.0.158</version>
    <title>NExpect.Matchers.AspNetCore</title>
    <authors>Davyd McColl</authors>
    <owners>Davyd McColl</owners>
    <description>&#xD;&#xD;&#xD;&#xD;&#xD;
        ASP.Net core extensions for NExpect&#xD;&#xD;&#xD;&#xD;&#xD;
    </description>
    <releaseNotes>&#xD;&#xD;&#xD;&#xD;&#xD;
    </releaseNotes>
    <summary>&#xD;&#xD;&#xD;&#xD;&#xD;
      NExpect Provides Expect() syntax for doing assertions in .NET. Framework-agnostic, throwing&#xD;&#xD;&#xD;&#xD;&#xD;
      UnmetExpectationExceptions for failures. Assertion exception type can be overridden at run-time.&#xD;&#xD;&#xD;&#xD;&#xD;
      NExpect has grammar inspired by Chai and extensibility inspired by Jasmine.&#xD;&#xD;&#xD;&#xD;&#xD;
      &#xD;&#xD;&#xD;&#xD;&#xD;
      This library adds ASP.Net core extensions for NExpect so you can test your&#xD;&#xD;&#xD;&#xD;&#xD;
      [Route] and [Http*] annotations like so:&#xD;&#xD;&#xD;&#xD;&#xD;
      \`\`\`&#xD;&#xD;&#xD;&#xD;&#xD;
      Expect(typeof(SomeController)&#xD;&#xD;&#xD;&#xD;&#xD;
      .To.Have.Method(nameof(SomeController.MethodName))&#xD;&#xD;&#xD;&#xD;&#xD;
      .Supporting(HttpMethod.Delete)&#xD;&#xD;&#xD;&#xD;&#xD;
      .And(HttpMethod.Post)&#xD;&#xD;&#xD;&#xD;&#xD;
      .With.Route("first-route")&#xD;&#xD;&#xD;&#xD;&#xD;
      .And.Route("second-route");&#xD;&#xD;&#xD;&#xD;&#xD;
      \`\`\`&#xD;&#xD;&#xD;&#xD;&#xD;
    </summary>
    <language>en-US</language>
    <projectUrl>https://github.com/fluffynuts/NExpect</projectUrl>
    <icon>icon.png</icon>
    <requireLicenseAcceptance>false</requireLicenseAcceptance>
    <license type="expression">BSD-3-Clause</license>
    <copyright>Copyright 2019</copyright>
    <dependencies>
      <group targetFramework="net452">
        <dependency id="NExpect" version="1.0.159"/>
        <dependency id="Microsoft.AspNetCore.Mvc.Core" version="4.1.0"/>
      </group>
      <group targetFramework="netstandard2.0">
        <dependency id="NExpect" version="1.0.159"/>
        <dependency id="Microsoft.AspNetCore.Mvc.Core" version="4.1.0"/>
      </group>
    </dependencies>
    <references/>
    <tags/>
  </metadata>
  <files>
    <file src="icon.png" target="" />
    <file src="bin\\BuildForRelease\\netstandard2.0\\NExpect.Matchers.AspNetCore.xml" target="lib\\net452"/>
    <file src="bin\\BuildForRelease\\netstandard2.0\\NExpect.Matchers.AspNetCore.dll" target="lib\\netstandard2.0"/>
    <file src="bin\\BuildForRelease\\netstandard2.0\\NExpect.Matchers.AspNetCore.xml" target="lib\\netstandard2.0"/>
    <file src="bin\\BuildForRelease\\netstandard2.0\\NExpect.Matchers.AspNetCore.pdb" target="lib\\netstandard2.0"/>
    <file src="bin\\BuildForRelease\\netstandard2.0\\NExpect.Matchers.AspNetCore.deps.json" target="lib\\netstandard2.0"/>
  </files>
</package>
  `.trim();
});
