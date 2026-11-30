(function() {
    module.exports = {
        PluginError: require("plugin-error"),
        log: require("./timestamped-log"),
        colors: require("ansi-colors")
    } satisfies GulpUtil;
})()
