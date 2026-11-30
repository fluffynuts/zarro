"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
require("expect-even-more-jest");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
describe(`workflow invariants`, () => {
    const folder = path.join(path.dirname(__dirname), ".github", "workflows"), workflows = fs.readdirSync(folder)
        .filter(f => /\.ya?ml$/.test(f))
        .map(file => ({ file, text: fs.readFileSync(path.join(folder, file), "utf8") }));
    it(`should find the workflows`, () => {
        // Arrange
        // Act
        // Assert
        expect(workflows.length)
            .toBeGreaterThan(0);
    });
    // job blocks: the text of each job under `jobs:`, by name (two-space-indented keys)
    function jobsOf(text) {
        const jobsSection = /^jobs:\s*\n([\s\S]*)$/m.exec(text)[1], starts = Array.from(jobsSection.matchAll(/^  ([A-Za-z0-9_-]+):\s*$/gm));
        return starts.map((m, i) => ({
            name: m[1],
            block: jobsSection.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : undefined)
        }));
    }
    describe(`jobs`, () => {
        const withJobs = workflows.map(w => ({ file: w.file, jobs: jobsOf(w.text) })), 
        // a job which calls a reusable workflow can't have its own timeout: the called workflow's jobs do
        running = withJobs.flatMap(w => w.jobs
            .filter(j => /^\s+runs-on:/m.test(j.block))
            .map(j => ({ file: w.file, ...j })));
        it(`should find jobs which run on a runner`, () => {
            // Arrange
            // Act
            // Assert
            expect(running.length)
                .toBeGreaterThan(5);
        });
        it(`should each have a timeout, so a hang can't hold up (or hold back) a release for GitHub's six hours`, () => {
            // Arrange
            // Act
            const without = running
                .filter(j => !/^\s+timeout-minutes:\s*\d+\s*$/m.test(j.block))
                .map(j => `${j.file}: ${j.name}`);
            // Assert
            expect(without)
                .toEqual([]);
        });
        it(`should have timeouts of an hour or less`, () => {
            // Arrange
            // Act
            const long = running
                .map(j => { var _a; return ({ job: `${j.file}: ${j.name}`, minutes: parseInt(((_a = /timeout-minutes:\s*(\d+)/.exec(j.block)) === null || _a === void 0 ? void 0 : _a[1]) || "0", 10) }); })
                .filter(j => j.minutes > 60);
            // Assert
            expect(long)
                .toEqual([]);
        });
    });
    describe(`permissions`, () => {
        it.each(workflows.map(w => [w.file, w.text]))(`should be declared for the whole workflow, as read-only unless it needs more, in %s`, (file, text) => {
            // Arrange
            // Act
            const declared = /^permissions:\s*\n((?:[ \t]+.*\n)+)/m.exec(text);
            // Assert
            expect(declared)
                .not.toBeNull();
            expect(declared[1])
                .toMatch(/contents:\s*(read|write)/);
        });
        it.each(workflows.filter(w => w.file !== "release.yml").map(w => [w.file, w.text]))(`should be read-only in %s: it only reads the repository`, (file, text) => {
            // Arrange
            // Act
            const declared = /^permissions:\s*\n((?:[ \t]+.*\n)+)/m.exec(text);
            // Assert
            expect(declared[1])
                .toMatch(/contents:\s*read/);
            expect(declared[1])
                .not.toMatch(/write/);
        });
    });
    describe(`apt`, () => {
        const usesApt = /\bapt(-get)?\s+(update|install)\b/, withApt = workflows.filter(w => usesApt.test(w.text));
        it(`should be used by at least one workflow (or this rule can go)`, () => {
            // Arrange
            // Act
            // Assert
            expect(withApt.length)
                .toBeGreaterThan(0);
        });
        withApt.forEach(({ file, text }) => {
            it(`should retry failed downloads, set up before it is first used, in ${file}: mirrors have transient 503s`, () => {
                // Arrange
                const retries = text.search(/Acquire::Retries\s+"?[1-9]/), firstUse = text.search(usesApt);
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
        const release = workflows.find(w => w.file === "release.yml").text, integration = workflows.find(w => w.file === "integration-testing.yml").text;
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
            expect(releaseNeeds[1].split(",").map(s => s.trim()))
                .toContain("integration");
        });
        it(`should only run when called (or by hand), so it is not run twice for every push`, () => {
            // Arrange
            // Act
            const triggers = /^on:\s*\n([\s\S]*?)^jobs:/m.exec(integration)[1];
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
