"use strict";
(function () {
    const gulp = requireModule("gulp"), path = require("path"), findTool = requireModule("test-util-finder").findTool, { system } = require("system-wrapper"), quoteIfRequired = requireModule("quote-if-required"), { rm, mkdir, exists } = require("yafs"), env = requireModule("env"), getToolsFolder = requireModule("get-tools-folder"), ZarroError = requireModule("zarro-error");
    env.associate(["COVERAGE_XML", "COVERAGE_REPORTING_EXCLUDE"], "cover-dotnet");
    gulp.task("default-report-generator", `Generates HTML reports from existing coverage XML reports`, async () => {
        const reportGenerator = findTool("ReportGenerator.exe");
        if (!reportGenerator) {
            throw new ZarroError(`ReportGenerator.exe not found in the tools folder (${path.resolve(getToolsFolder())}). ` +
                `Run the install-tools task to install it.`);
        }
        const coverageXml = env.resolve("COVERAGE_XML");
        if (!await exists(coverageXml)) {
            throw new ZarroError(`The coverage report to generate from (${path.resolve(coverageXml)}, from COVERAGE_XML) does not exist. ` +
                `Run the cover-dotnet task first.`);
        }
        const inclusions = env.resolveArray("COVERAGE_INCLUDE");
        const exclusions = env
            .resolveArray("COVERAGE_EXCLUDE")
            .concat(env.resolveArray("COVERAGE_ADDITIONAL_EXCLUDE"))
            .filter(e => inclusions.indexOf(e) === -1);
        const coverageExclude = exclusions.map(e => `-${e}`).join(";"), coverageInclude = inclusions.map(e => `+${e}`).join(";"), assemblyfilters = `${coverageInclude};${coverageExclude}`;
        return system(reportGenerator, [
            `-reports:${quoteIfRequired(coverageXml)}`,
            `-targetdir:${quoteIfRequired(path.join("buildreports", "coverage"))}`,
            `"-assemblyfilters:${assemblyfilters}"`
        ]);
    });
    gulp.task("clean-reports", `Cleans out the build reports folder`, async () => {
        const buildReportsFolder = path.dirname(env.resolve("COVERAGE_XML")), alreadyExists = await exists(buildReportsFolder);
        if (alreadyExists) {
            await rm(buildReportsFolder);
        }
        await mkdir(buildReportsFolder);
    });
})();
