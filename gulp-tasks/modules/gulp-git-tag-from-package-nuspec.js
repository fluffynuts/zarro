"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
(function () {
    const PLUGIN_NAME = __filename.replace(/\.js$/, ""), pluginName = "gulp-git-tag-from-package-nuspec", gutil = requireModule("gulp-util"), loadXmlFile = requireModule("load-xml-file"), es = require("event-stream"), gitTag = requireModule("git-tag"), gitPushTags = requireModule("git-push-tags"), gitPush = requireModule("git-push"), { parseNugetVersion } = requireModule("parse-nuget-version"), ZarroError = requireModule("zarro-error"), defaultOptions = {
        push: true,
        dryRun: false,
        ignorePreRelease: true
    };
    module.exports = function gitTagFromPackageNuspec(options) {
        options = Object.assign({}, defaultOptions, options);
        const nuspecs = [];
        return es.through(async function write(file) {
            nuspecs.push(file.path);
            this.emit("data", file);
        }, async function end() {
            if (nuspecs.length == 0) {
                return this.emit("error", new ZarroError(`No package.nuspec reached ${pluginName}, so there is no version to tag from. ` +
                    `Pipe a gulp.src() which matches the nuspec to tag from into it (relative globs are resolved from ${process.cwd()}).`));
            }
            if (nuspecs.length > 1) {
                return this.emit("error", new ZarroError(`More than one nuspec reached ${pluginName}: specify the one to use for creating a versioned tag:\n` +
                    nuspecs.map(n => `- ${n}`).join("\n")));
            }
            const xml = await loadXmlFile(nuspecs[0]), version = xml.package.metadata[0].version[0].trim(), versionInfo = parseNugetVersion(version);
            if (options.dryRun) {
                console.log(`Dry run: would have tagged at ${version}`);
                return this.emit("end");
            }
            try {
                const shouldNotTag = versionInfo.isPreRelease && options.ignorePreRelease;
                if (shouldNotTag) {
                    console.log(`Not tagging: this is a pre-release. Set ignorePreRelease: false on options to tag pre-releases.`);
                }
                else {
                    await gitTag(`v${version}`, `:bookmark: ${version}`);
                }
                if (options.push) {
                    if (!shouldNotTag) {
                        await gitPushTags();
                    }
                    await gitPush();
                    gutil.log(gutil.colors.green("-> all commits and tags pushed!"));
                }
                this.emit("end");
            }
            catch (e) {
                this.emit("error", new gutil.PluginError(PLUGIN_NAME, e));
            }
        });
    };
})();
