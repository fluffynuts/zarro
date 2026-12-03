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
const semver = __importStar(require("semver"));
// Decisions about what zarro ships and requires, pinned so that a dependency tidy-up,
// a merge or a dependabot bump can't quietly undo them.
describe(`package.json invariants`, () => {
    const root = path.dirname(__dirname), pkg = require("../package.json"), read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
    it(`should not depend on itself (it once did, by accident)`, () => {
        // Arrange
        const sections = [
            pkg.dependencies, pkg.devDependencies, pkg.optionalDependencies, pkg.peerDependencies
        ];
        // Act
        const offending = sections.filter(s => s && Object.keys(s).includes(pkg.name));
        // Assert
        expect(offending)
            .toEqual([]);
    });
    it(`should type against the oldest node it supports, not the newest`, () => {
        // Arrange
        const floor = semver.minVersion(pkg.engines.node).major, typesRange = pkg.devDependencies["@types/node"];
        // Act
        const typesMajor = semver.minVersion(typesRange).major;
        // Assert
        expect(typesMajor)
            .toEqual(floor);
    });
    it(`should only depend on packages which run on the oldest node it supports`, () => {
        // Arrange
        const floor = semver.minVersion(pkg.engines.node).version, offending = Object.keys(pkg.dependencies || {})
            .map(name => {
            var _a;
            const installed = JSON.parse(read(path.join("node_modules", name, "package.json"))), range = (_a = installed.engines) === null || _a === void 0 ? void 0 : _a.node;
            return { name, version: installed.version, range };
        })
            .filter(d => d.range !== undefined && !semver.satisfies(floor, d.range))
            .map(d => `${d.name}@${d.version} needs node ${d.range}`);
        // Act
        // Assert
        expect(offending)
            .toEqual([]);
    });
    it.each(["cross-env", "npm-run-all2"])(`should keep %p to its own scripts: a consumer never gets its binaries from zarro, so it should not be installed for them`, (name) => {
        // Arrange
        // Act
        const asDependency = Object.keys(pkg.dependencies || {}).includes(name), asDevDependency = Object.keys(pkg.devDependencies || {}).includes(name);
        // Assert
        expect(asDependency)
            .toBeFalse();
        expect(asDevDependency)
            .toBeTrue();
    });
    it(`should declare the vinyl types it uses, rather than lean on @types/gulp (which describes gulp 4)`, () => {
        // Arrange
        // Act
        const declared = Object.keys(pkg.devDependencies);
        // Assert
        expect(declared)
            .toContain("@types/vinyl");
    });
    describe(`dependencies zarro has deliberately dropped`, () => {
        const dropped = {
            "request": "deprecated and vulnerable: @cypress/request replaced it",
            "decompress": "vulnerable: replaced by extract-archive (tar + adm-zip)",
            "del": "ESM-only from 7, and its require() is not a function: replaced by delete-paths",
            "gulp-dotnet-cli": "the npm package; zarro has its own gulp-dotnet-cli module",
            "gulp-msbuild": "an optional peer: only the deprecated msbuild toolchain needs it",
            "uuid": "an optional peer, needed only because gulp-msbuild requires it without declaring it",
            "fancy-log": "zarro prints its own timestamps now (timestamped-log), which was all it was for",
            "@types/gulp": "describes gulp 4; zarro uses gulp 5 and declares the vinyl types it needs directly",
            "run-sequence": "written for gulp 3; zarro's run-sequence module is a gulp.series shim",
            "gulp-debug": "zarro logs the paths of files in a stream itself (debug-files)",
            "npm-run-all": "unmaintained, and pulls an old cross-spawn with a critical advisory; npm-run-all2 is the maintained drop-in",
            "temp": "unmaintained, and pulls rimraf 2 (deprecated); node's fs.mkdtempSync and fs.rmSync do what zarro needs",
            "node-nuget-client": "it is archived; zarro has the part of it which it used (nuget-client), which also dropped its deprecated rimraf 3 / glob 7",
            "heredoc-ts": "zarro has its own heredoc module (gulp-tasks/modules/heredoc)"
        };
        Object.keys(dropped).forEach(name => {
            it(`should not install ${name} (${dropped[name]})`, () => {
                // Arrange
                // Act
                const declared = (pkg.dependencies || {})[name];
                // Assert
                expect(declared)
                    .not.toBeDefined();
            });
        });
    });
    describe(`peer dependencies`, () => {
        it(`should all be optional: zarro must not make consumers install them`, () => {
            // Arrange
            const peers = Object.keys(pkg.peerDependencies || {});
            // Act
            const notOptional = peers.filter(name => { var _a; return !((_a = (pkg.peerDependenciesMeta || {})[name]) === null || _a === void 0 ? void 0 : _a.optional); });
            // Assert
            expect(peers.length)
                .toBeGreaterThan(0);
            expect(notOptional)
                .toEqual([]);
        });
        it(`should not also be installed as dependencies`, () => {
            // Arrange
            const peers = Object.keys(pkg.peerDependencies || {});
            // Act
            const both = peers.filter(name => (pkg.dependencies || {})[name] !== undefined);
            // Assert
            expect(both)
                .toEqual([]);
        });
    });
    describe(`the Node floor`, () => {
        var _a;
        const floor = semver.minVersion(((_a = pkg.engines) === null || _a === void 0 ? void 0 : _a.node) || "");
        it(`should be declared, as a minimum`, () => {
            var _a;
            // Arrange
            // Act
            // Assert
            expect(floor)
                .toBeTruthy();
            expect((_a = pkg.engines) === null || _a === void 0 ? void 0 : _a.node)
                .toMatch(/^>=\d+\.\d+/);
        });
        it(`should be at least 22.12, where require() of ES modules works without a flag`, () => {
            // Arrange
            // Act
            // Assert
            expect(semver.gte(floor, "22.12.0"))
                .toBeTrue();
        });
        it(`should be the one the README tells people about`, () => {
            // Arrange
            const expected = `Node ${floor.major}.${floor.minor}`;
            // Act
            const readme = read("README.md");
            // Assert
            expect(readme)
                .toContain(expected);
        });
        it(`should have the same major version in .nvmrc`, () => {
            var _a;
            // Arrange
            // Act
            const nvmrc = read(".nvmrc").trim();
            // Assert
            expect((_a = semver.coerce(nvmrc)) === null || _a === void 0 ? void 0 : _a.major)
                .toEqual(floor.major);
        });
        it(`should be exactly what the "floor" job in the tests workflow runs on, so the claim is checked`, () => {
            // Arrange
            const workflow = read(".github/workflows/run-all-tests.yml");
            // Act
            const floorJob = /^  floor:[\s\S]*?node-version:\s*['"]?([\d.]+)['"]?/m.exec(workflow);
            // Assert
            expect(floorJob)
                .not.toBeNull();
            expect(floorJob[1])
                .toEqual(floor.version);
        });
        it(`should not be above the Node versions the workflows run on`, () => {
            // Arrange
            const workflowFolder = path.join(root, ".github", "workflows"), versions = fs.readdirSync(workflowFolder)
                .filter(f => /\.ya?ml$/.test(f))
                .flatMap(f => Array.from(fs.readFileSync(path.join(workflowFolder, f), "utf8")
                .matchAll(/node-version:\s*['"]?([\d.x]+)['"]?/g)).map(m => ({ file: f, version: m[1] })));
            // Act
            const below = versions.filter(v => { var _a, _b; return ((_b = (_a = semver.coerce(v.version)) === null || _a === void 0 ? void 0 : _a.major) !== null && _b !== void 0 ? _b : 0) < floor.major; });
            // Assert
            expect(versions.length)
                .toBeGreaterThan(0);
            expect(below)
                .toEqual([]);
        });
    });
});
