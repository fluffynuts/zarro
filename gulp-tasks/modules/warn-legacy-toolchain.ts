(function() {
  const log = requireModule<Log>("log");

  let warned = false;

  module.exports = function warnLegacyToolchain(): void {
    if (warned) {
      return;
    }
    warned = true;
    log.warnProminently(
      "The msbuild toolchain (DOTNET_CORE=0) is deprecated and will be removed in a future major " +
      "version of zarro.",
      "The way forward is to convert your projects to SDK-style " +
      "(<Project Sdk=\"Microsoft.NET.Sdk\">), which `dotnet build` supports, including for .NET " +
      "Framework targets, and then drop DOTNET_CORE=0."
    );
  };
})();
