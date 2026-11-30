import "expect-even-more-jest";
import * as fs from "fs";
import * as path from "path";

describe(`workflow invariants`, () => {
  const
    folder = path.join(path.dirname(__dirname), ".github", "workflows"),
    workflows = fs.readdirSync(folder)
      .filter(f => /\.ya?ml$/.test(f))
      .map(file => ({ file, text: fs.readFileSync(path.join(folder, file), "utf8") }));

  it(`should find the workflows`, () => {
    // Arrange
    // Act
    // Assert
    expect(workflows.length)
      .toBeGreaterThan(0);
  });

  describe(`apt`, () => {
    const
      usesApt = /\bapt(-get)?\s+(update|install)\b/,
      withApt = workflows.filter(w => usesApt.test(w.text));

    it(`should be used by at least one workflow (or this rule can go)`, () => {
      // Arrange
      // Act
      // Assert
      expect(withApt.length)
        .toBeGreaterThan(0);
    });

    withApt.forEach(({ file, text }) => {
      it(`should retry failed downloads, set up before it is first used, in ${ file }: mirrors have transient 503s`, () => {
        // Arrange
        const
          retries = text.search(/Acquire::Retries\s+"?[1-9]/),
          firstUse = text.search(usesApt);
        // Act
        // Assert
        expect(retries)
          .toBeGreaterThanOrEqual(0);
        expect(retries)
          .toBeLessThan(firstUse);
      });
    });
  });

  describe(`the integration tests (zarro, built with the consumers)`, () => {
    const
      release = workflows.find(w => w.file === "release.yml")!.text,
      integration = workflows.find(w => w.file === "integration-testing.yml")!.text;

    it(`should be called by the release workflow, as a job`, () => {
      // Arrange
      // Act
      // Assert
      expect(release)
        .toMatch(/^  integration:\s*\n\s+uses: \.\/\.github\/workflows\/integration-testing\.yml/m);
    });

    it(`should gate the release: the release job needs it`, () => {
      // Arrange
      // Act
      const releaseNeeds = /^  release:\s*\n\s+needs:\s*\[([^\]]*)\]/m.exec(release);
      // Assert
      expect(releaseNeeds)
        .not.toBeNull();
      expect(releaseNeeds![1].split(",").map(s => s.trim()))
        .toContain("integration");
    });

    it(`should only run when called (or by hand), so it is not run twice for every push`, () => {
      // Arrange
      // Act
      const triggers = /^on:\s*\n([\s\S]*?)^jobs:/m.exec(integration)![1];
      // Assert
      expect(triggers)
        .toContain("workflow_call");
      expect(triggers)
        .not.toMatch(/^\s+(push|pull_request):/m);
    });

    it(`should test this checkout, packed as it would be published, not whatever zarro is on the registry`, () => {
      // Arrange
      // Act
      // Assert
      expect(integration)
        .toContain("npm pack");
      expect(integration)
        .toContain("TEST_ZARRO_PACKAGE");
    });

    it(`should install that package into the consumer first: the zarro which runs test-zarro must be the new one`, () => {
      // Arrange
      // Act
      const install = integration.search(/npm install --no-save "file:\$ZARRO_TARBALL"/);
      const run = integration.search(/npm run test-zarro/);
      // Assert
      expect(install)
        .toBeGreaterThanOrEqual(0);
      expect(install)
        .toBeLessThan(run);
    });

    it(`should clone the consumers with their submodules (some of their sources live there)`, () => {
      // Arrange
      // Act
      // Assert
      expect(integration)
        .toContain("--recurse-submodules");
    });

    it(`should not stop at the first consumer which fails`, () => {
      // Arrange
      // Act
      // Assert
      expect(integration)
        .toMatch(/fail-fast:\s*false/);
    });
  });
});
