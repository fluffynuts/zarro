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
const module_1 = require("module");
// Code which requires a package it doesn't declare works only while something else happens to bring that package along
// (npm keeps them in one flat folder), and stops working when that something changes, or under a package manager
// which doesn't. A package which is only used in a task folder of the consumer's own, or which is dropped, is not an
// excuse: if it ships, it declares what it needs.
describe(`the code zarro ships`, () => {
    const root = path.resolve("."), pkg = require("../package.json"), declared = new Set([
        ...Object.keys(pkg.dependencies || {}),
        ...Object.keys(pkg.optionalDependencies || {}),
        ...Object.keys(pkg.peerDependencies || {})
    ]), 
    // not declared on purpose, and each says why
    deliberatelyUndeclared = {
        typescript: "the consumer's own: zarro only needs it to transpile TypeScript tasks, and says so when it's missing"
    }, 
    // never loaded when zarro runs: the vendored NUnit runner's own development tooling
    notLoadedByZarro = ["gulp-tasks/modules/gulp-nunit-runner/gulpfile.js"], skipFolders = new Set(["node_modules", "test", "tests", "__tests__", "dist", "tmp"]);
    function shippedScripts(folder) {
        return fs.readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
            const full = path.join(folder, entry.name);
            if (entry.isDirectory()) {
                return skipFolders.has(entry.name)
                    ? []
                    : shippedScripts(full);
            }
            const relative = path.relative(root, full).replace(/\\/g, "/");
            return entry.name.endsWith(".js") && !notLoadedByZarro.includes(relative)
                ? [full]
                : [];
        });
    }
    function packageNameOf(specifier) {
        const parts = specifier.split("/");
        return specifier.startsWith("@")
            ? parts.slice(0, 2).join("/")
            : parts[0];
    }
    it(`should require only packages it declares`, () => {
        // Arrange
        const requireCall = /\brequire\(\s*["']([^"']+)["']\s*\)/g, scripts = [
            path.join(root, "index.js"),
            ...shippedScripts(path.join(root, "gulp-tasks")),
            ...shippedScripts(path.join(root, "index-modules"))
        ], undeclared = {};
        // Act
        for (const script of scripts) {
            const source = fs.readFileSync(script, "utf8");
            for (const match of source.matchAll(requireCall)) {
                const specifier = match[1];
                if (specifier.startsWith(".") || specifier.startsWith("/") || specifier.startsWith("node:")) {
                    continue;
                }
                const name = packageNameOf(specifier);
                if (module_1.builtinModules.includes(name) || declared.has(name) || deliberatelyUndeclared[name]) {
                    continue;
                }
                (undeclared[name] = undeclared[name] || new Set()).add(path.relative(root, script).replace(/\\/g, "/"));
            }
        }
        // Assert
        expect(Object.fromEntries(Object.entries(undeclared).map(([name, files]) => [name, [...files].sort()])))
            .toEqual({});
        expect(scripts.length)
            .toBeGreaterThan(100);
    });
    it(`should not claim a package is deliberately undeclared when it is declared (so the list stays honest)`, () => {
        // Arrange
        // Act
        const alsoDeclared = Object.keys(deliberatelyUndeclared).filter(n => declared.has(n));
        // Assert
        expect(alsoDeclared)
            .toEqual([]);
    });
});
