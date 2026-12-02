(function() {
  // Works out which NuGet (v3) source to use from a name or an url, the way NuGet does: the NuGet.Config files from
  // the start folder upwards, nearest first, then the user's own.
  const
    fs = require("fs"),
    os = require("os"),
    path = require("path"),
    parseXml = requireModule<ParseXml>("parse-xml"),
    ZarroError = requireModule<ZarroError>("zarro-error"),
    defaultNugetSourceUrl = "https://api.nuget.org/v3/index.json",
    defaultSourceName = "nuget.org";

  interface ConfiguredSource {
    key: string;
    value: string;
  }

  interface ConfigContents {
    file: string;
    sources: ConfiguredSource[];
    clearsEarlierSources: boolean;
  }

  function userConfigFolders(): string[] {
    if (os.platform() === "win32") {
      return process.env.APPDATA
        ? [ path.join(process.env.APPDATA, "NuGet") ]
        : [];
    }
    const home = os.homedir();
    return [
      path.join(home, ".nuget", "NuGet"),
      path.join(home, ".config", "NuGet")
    ];
  }

  // the spellings NuGet looks for: probed one by one, as listing the folders on the way up (a big temp or source folder, the
  // root of a drive) to find one file is a lot of reading for nothing
  const configFileNames = [ "NuGet.Config", "nuget.config", "NuGet.config" ];

  function findConfigIn(folder: string): string | undefined {
    return configFileNames
      .map(name => path.join(folder, name))
      .find(candidate => fs.existsSync(candidate));
  }

  function foldersFrom(start: string): string[] {
    const result = [] as string[];
    let current = path.resolve(start);
    while (true) {
      result.push(current);
      const parent = path.dirname(current);
      if (parent === current) {
        return result;
      }
      current = parent;
    }
  }

  async function readConfig(file: string): Promise<ConfigContents> {
    let doc: any;
    try {
      doc = await parseXml(fs.readFileSync(file, "utf8"));
    } catch (e) {
      throw new ZarroError(`Unable to read the NuGet config at ${ file }: ${ (e as Error).message }`);
    }
    const packageSources = doc?.configuration?.packageSources?.[0];
    const adds = (packageSources && typeof packageSources === "object" ? packageSources.add : undefined) || [];
    return {
      file,
      clearsEarlierSources: !!(packageSources && typeof packageSources === "object" && packageSources.clear),
      sources: adds
        .filter((a: any) => a?.$?.key && a?.$?.value)
        .map((a: any) => ({ key: a.$.key, value: a.$.value }))
    };
  }

  function isHttpUrl(s: string): boolean {
    try {
      const protocol = new URL(s).protocol;
      return protocol === "http:" || protocol === "https:";
    } catch (e) {
      return false;
    }
  }

  async function resolveNugetSourceUrl(
    nameOrUrl?: string,
    options?: NugetSourceResolveOptions
  ): Promise<string> {
    if (!nameOrUrl) {
      return defaultNugetSourceUrl;
    }
    if (isHttpUrl(nameOrUrl)) {
      return nameOrUrl;
    }
    const
      folders = foldersFrom(options?.startFolder ?? process.cwd())
        .concat(options?.userConfigFolders ?? userConfigFolders()),
      files = folders
        .map(findConfigIn)
        .filter((f: string | undefined): f is string => !!f)
        .filter((f: string, i: number, all: string[]) => all.indexOf(f) === i),
      wanted = nameOrUrl.toLowerCase(),
      consulted = [] as string[];
    for (const file of files) {
      const config = await readConfig(file);
      consulted.push(file);
      const match = config.sources.find((s: ConfiguredSource) => s.key.toLowerCase() === wanted);
      if (match) {
        return match.value;
      }
      if (config.clearsEarlierSources) {
        break;
      }
    }
    if (wanted === defaultSourceName) {
      return defaultNugetSourceUrl;
    }
    const looked = consulted.length
      ? `looked at: ${ consulted.join(", ") }`
      : "there are no NuGet.Config files";
    throw new ZarroError(
      `NuGet source '${ nameOrUrl }' is not defined in any NuGet.Config (${ looked }). ` +
      `Add it with: dotnet nuget add source <url> --name ${ nameOrUrl }`
    );
  }

  module.exports = {
    defaultNugetSourceUrl,
    resolveNugetSourceUrl
  };
})();
