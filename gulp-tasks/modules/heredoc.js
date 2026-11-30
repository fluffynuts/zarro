"use strict";
(function () {
    // A heredoc is a template string whose indentation, in the source, is not part of the text:
    //
    //   heredoc`
    //     first line
    //       second, indented
    //   `   ->   "first line\n  second, indented"
    //
    // It drops the blank line after the opening backtick and the one before the closing backtick (only one of each:
    // more may be there on purpose), and the indentation which every line of the template has. A multi-line value
    // which is interpolated is lined up with the indentation of the line it is on.
    //
    // Only spaces count as indentation, so a tab which starts a line of the template is first made that many spaces
    // wide: the tab width of the .editorconfig of the project it runs in (tab_width, else a numeric indent_size), or 4.
    // The text of values is never touched. Replaces heredoc-ts, whose behaviour was kept except where noted in the spec.
    const fs = require("fs"), path = require("path"), defaultTabWidth = 4, wantedSections = ["*", "*.ts", "*.js"];
    function isBlank(line) {
        return /^\s*$/.test(line);
    }
    function expandLeadingTabs(line, tabWidth) {
        return line.replace(/^[ \t]+/, whitespace => whitespace.replace(/\t/g, " ".repeat(tabWidth)));
    }
    function toLines(strings, values, tabWidth) {
        var _a;
        const lines = [{ text: "", fromValue: false }];
        for (let i = 0; i < strings.length; i++) {
            const segments = String(strings[i]).split("\n");
            lines[lines.length - 1].text += segments[0];
            for (const segment of segments.slice(1)) {
                lines.push({ text: segment, fromValue: false });
            }
            if (i >= values.length) {
                continue;
            }
            const current = lines[lines.length - 1], valueLines = String((_a = values[i]) !== null && _a !== void 0 ? _a : "").split("\n"), 
            // later lines of a value are lined up with the line it is on, if that line is nothing but indentation
            indentOnly = !current.fromValue && /^[ \t]*$/.test(current.text), padding = indentOnly ? " ".repeat(expandLeadingTabs(current.text, tabWidth).length) : "";
            current.text += valueLines[0];
            for (const valueLine of valueLines.slice(1)) {
                lines.push({ text: padding + valueLine, fromValue: true });
            }
        }
        return lines;
    }
    function format(strings, values, tabWidth) {
        let lines = toLines(strings, values, tabWidth)
            .map(l => l.fromValue ? l : { ...l, text: expandLeadingTabs(l.text, tabWidth) });
        const dropFirst = lines.length > 0 && isBlank(lines[0].text), dropLast = lines.length > 0 && isBlank(lines[lines.length - 1].text);
        if (dropFirst || dropLast) {
            lines = lines.slice(dropFirst ? 1 : 0, dropLast ? lines.length - 1 : lines.length);
        }
        // the indentation comes from the template's own lines: a value is data, and its later lines start wherever
        const indents = lines
            .filter(l => !l.fromValue)
            .map(l => l.text.search(/[^ ]/))
            .filter(indent => indent !== -1);
        const strip = indents.length ? Math.min(...indents) : 0, stripper = new RegExp(`^ {${strip}}`);
        return lines.map(l => l.text.replace(stripper, "")).join("\n");
    }
    function withTabWidth(tabWidth) {
        if (!Number.isInteger(tabWidth) || tabWidth < 1) {
            throw new Error(`invalid tab width (${tabWidth}): it must be a whole number, 1 or more`);
        }
        return (strings, ...values) => format(strings, values, tabWidth);
    }
    // The tab width an .editorconfig asks for, as far as the sections for ts and js files (and all files) go:
    // later sections override earlier ones, as in .editorconfig itself. Not a full .editorconfig parser.
    function tabWidthFrom(editorconfig) {
        var _a;
        const effective = {};
        let inWantedSection = false;
        for (const raw of editorconfig.split(/\r?\n/)) {
            const line = raw.trim();
            if (line === "" || line.startsWith("#") || line.startsWith(";")) {
                continue;
            }
            const section = /^\[(.*)\]$/.exec(line);
            if (section) {
                inWantedSection = wantedSections.includes(section[1]);
                continue;
            }
            const property = /^([^=]+?)\s*=\s*(.*)$/.exec(line);
            if (inWantedSection && property) {
                effective[property[1].toLowerCase()] = property[2].trim().toLowerCase();
            }
        }
        const positive = (value) => /^\d+$/.test(value || "") && parseInt(value, 10) > 0
            ? parseInt(value, 10)
            : undefined;
        return (_a = positive(effective["tab_width"])) !== null && _a !== void 0 ? _a : positive(effective["indent_size"]);
    }
    // from the nearest .editorconfig, looking from this folder up
    function tabWidthFor(folder) {
        var _a;
        let current = path.resolve(folder);
        for (;;) {
            const candidate = path.join(current, ".editorconfig");
            if (fs.existsSync(candidate)) {
                return (_a = tabWidthFrom(fs.readFileSync(candidate, "utf8"))) !== null && _a !== void 0 ? _a : defaultTabWidth;
            }
            const parent = path.dirname(current);
            if (parent === current) {
                return defaultTabWidth;
            }
            current = parent;
        }
    }
    // looked up once, for the project the process runs in, the first time a tab is in the way
    let projectTabWidth;
    function heredoc(strings, ...values) {
        if (projectTabWidth === undefined) {
            projectTabWidth = tabWidthFor(process.cwd());
        }
        return format(strings, values, projectTabWidth);
    }
    heredoc.withTabWidth = withTabWidth;
    heredoc.tabWidthFrom = tabWidthFrom;
    heredoc.tabWidthFor = tabWidthFor;
    module.exports = heredoc;
})();
