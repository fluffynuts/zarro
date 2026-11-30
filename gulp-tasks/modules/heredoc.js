"use strict";
// a stand-in for the moment: the behaviour is pinned by tests/gulp-tasks/modules/heredoc.spec.ts against heredoc-ts,
// so that it can be replaced by our own with the same spec passing
module.exports = require("heredoc-ts").heredoc;
