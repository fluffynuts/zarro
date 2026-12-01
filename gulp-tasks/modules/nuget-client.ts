(function() {
  // The part of a NuGet (v3) client which zarro needs: find a package at a source and download it, laid out as
  // <output>/<Id>.<version>/ (the same as nuget.exe's `install`).
  const
    path = require("path"),
    bent = require("bent"),
    AdmZip = require("adm-zip"),
    { folderExists, mkdir, rm, writeFile } = require("yafs"),
    ZarroError = requireModule<ZarroError>("zarro-error"),
    debug = requireModule<DebugFactory>("debug")(__filename),
    { resolveNugetSourceUrl } = requireModule<NugetSourcesModule>("nuget-sources"),
    getJson = bent("json"),
    getBuffer = bent("buffer");

  const searchUrlCache = new Map<string, string>();

  async function fetchFrom<T>(what: string, url: string, get: (url: string) => Promise<T>): Promise<T> {
    try {
      return await get(url);
    } catch (e) {
      const
        err = e as { statusCode?: number, message?: string },
        status = err.statusCode
          ? ` (HTTP ${ err.statusCode })`
          : "";
      throw new ZarroError(`Unable to read ${ what } at ${ url }${ status }: ${ err.message || e }`);
    }
  }

  // nuget.exe's `install` accepts a package id with the version on the end, eg 'nunit.consolerunner.3.22.0'
  function resolvePackageIdentifier(identifier: NugetPackageIdentifier): NugetPackageIdentifier {
    if (identifier.packageId && identifier.version) {
      return { ...identifier };
    }
    const parts = (identifier.packageId || "").split(".");
    if (parts.length < 4) {
      return { ...identifier };
    }
    const lastThree = parts.slice(parts.length - 3);
    return lastThree.every(p => !isNaN(parseInt(p)))
      ? { packageId: parts.slice(0, parts.length - 3).join("."), version: lastThree.join(".") }
      : { ...identifier };
  }

  // checked before anything is written: a package which tries to write outside the target writes nothing at all
  async function extractNupkg(nupkg: Buffer, targetFolder: string): Promise<void> {
    const
      root = path.resolve(targetFolder),
      files = (new AdmZip(nupkg).getEntries() as any[]).filter(e => !e.isDirectory),
      targets = files.map(entry => {
        const target = path.resolve(root, entry.entryName);
        if (!target.startsWith(root + path.sep)) {
          throw new ZarroError(`Refusing to extract '${ entry.entryName }': it would be written outside ${ root }`);
        }
        return { entry, target };
      });
    for (const { entry, target } of targets) {
      await mkdir(path.dirname(target));
      await writeFile(target, entry.getData());
    }
  }

  class NugetClient implements NugetClientApi {
    private readonly _source?: string;
    private readonly _options?: NugetSourceResolveOptions;

    constructor(source?: string, options?: NugetSourceResolveOptions) {
      this._source = source;
      this._options = options;
    }

    public async findPackage(identifier: NugetPackageIdentifier): Promise<NugetPackageInfo | undefined> {
      const
        { packageId, version } = resolvePackageIdentifier(identifier),
        sourceUrl = await resolveNugetSourceUrl(this._source, this._options),
        searchUrl = await this.searchUrlFor(sourceUrl),
        queryUrl = `${ searchUrl }?q=${ encodeURIComponent(`packageId:${ packageId }`) }`;
      debug(`looking for ${ packageId } ${ version ?? "(latest)" } at ${ queryUrl }`);
      const
        found = await fetchFrom<any>("the NuGet search results", queryUrl, getJson),
        data = (found.data || []).find((d: any) => `${ d.id }`.toLowerCase() === packageId.toLowerCase());
      if (!data) {
        return undefined;
      }
      const versionData = data.versions.find((v: any) => v.version === (version ?? data.version));
      if (!versionData) {
        return undefined;
      }
      return {
        id: data.id,
        currentVersion: data.version,
        version: versionData.version,
        description: data.description,
        summary: data.summary,
        title: data.title,
        iconUrl: data.iconUrl,
        licenseUrl: data.licenseUrl,
        projectUrl: data.projectUrl,
        tags: data.tags,
        authors: data.authors,
        totalDownloads: data.totalDownloads,
        downloads: versionData.downloads,
        verified: data.verified,
        indexUrl: versionData["@id"]
      };
    }

    public async downloadPackage(options: NugetDownloadOptions): Promise<NugetDownloadResult> {
      const
        info = await this.findPackage(options),
        resolved = resolvePackageIdentifier(options);
      if (!info) {
        const
          sourceUrl = await resolveNugetSourceUrl(this._source, this._options),
          versionInfo = resolved.version
            ? ` version '${ resolved.version }'`
            : "";
        throw new ZarroError(`Package '${ resolved.packageId }'${ versionInfo } was not found at ${ sourceUrl }`);
      }
      const
        registration = await fetchFrom<any>("the package registration", info.indexUrl, getJson),
        fullName = `${ info.id }.${ info.version }`,
        outDir = path.join(options.output ?? process.cwd(), fullName);
      if (await folderExists(outDir)) {
        await rm(outDir);
      }
      await mkdir(outDir);
      debug(`downloading ${ fullName }`);
      const nupkg = await fetchFrom("the package", registration.packageContent, getBuffer) as Buffer;
      await writeFile(path.join(outDir, `${ fullName }.nupkg`), nupkg);
      await extractNupkg(nupkg, outDir);
      return { ...info, fullName, fullPath: outDir };
    }

    private async searchUrlFor(sourceUrl: string): Promise<string> {
      const cached = searchUrlCache.get(sourceUrl);
      if (cached) {
        return cached;
      }
      const
        index = await fetchFrom<any>("the NuGet service index", sourceUrl, getJson),
        searchService = (index.resources || []).find((r: any) => r["@type"] === "SearchQueryService");
      if (!searchService) {
        throw new ZarroError(`The NuGet service index at ${ sourceUrl } has no search service: only NuGet v3 sources can be used`);
      }
      searchUrlCache.set(sourceUrl, searchService["@id"]);
      return searchService["@id"];
    }
  }

  module.exports = {
    NugetClient,
    extractNupkg
  };
})();
