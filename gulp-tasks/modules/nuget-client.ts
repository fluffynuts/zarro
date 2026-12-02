(function() {
  // The part of a NuGet (v3) client which zarro needs: find a package at a source and download it, laid out as
  // <output>/<Id>.<version>/ (the same as nuget.exe's `install`).
  const
    path = require("path"),
    fs = require("fs"),
    AdmZip = require("adm-zip"),
    { mkdir, rm, writeFile } = require("yafs"),
    ZarroError = requireModule<ZarroError>("zarro-error"),
    debug = requireModule<DebugFactory>("debug")(__filename),
    { resolveNugetSourceUrl } = requireModule<NugetSourcesModule>("nuget-sources"),
    defaultTimeoutMs = 60000;

  const searchUrlCache = new Map<string, string>();

  type Reader<T> = (response: Response) => Promise<T>;
  const
    readJson: Reader<any> = r => r.json(),
    readBuffer: Reader<Buffer> = async r => Buffer.from(await r.arrayBuffer());

  // the timeout covers the body as well as the headers: a source which stalls half way through hangs no one
  async function fetchFrom<T>(what: string, url: string, read: Reader<T>, timeoutMs: number): Promise<T> {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) {
        throw Object.assign(new Error(response.statusText || `status ${ response.status }`), { statusCode: response.status });
      }
      return await read(response);
    } catch (e) {
      const err = e as { name?: string, statusCode?: number, message?: string };
      if (err.name === "TimeoutError" || err.name === "AbortError") {
        throw new ZarroError(`Timed out after ${ timeoutMs / 1000 }s reading ${ what } at ${ url }`);
      }
      const status = err.statusCode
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

  // NuGet's rules for comparing versions: case doesn't matter, build metadata (+x) doesn't count, leading zeros don't
  // count, and a missing or zero revision is the same as none (3.22 is 3.22.0 is 3.22.0.0)
  function normaliseVersion(version: string): string {
    const
      withoutMetadata = version.trim().split("+")[0],
      dash = withoutMetadata.indexOf("-"),
      core = dash < 0
        ? withoutMetadata
        : withoutMetadata.slice(0, dash),
      prerelease = dash < 0
        ? ""
        : withoutMetadata.slice(dash + 1).toLowerCase(),
      numbers = core.split(".").map(p => /^\d+$/.test(p) ? parseInt(p, 10) : NaN);
    if (numbers.length > 4 || numbers.some(isNaN)) {
      return version.trim().toLowerCase();
    }
    while (numbers.length < 3) {
      numbers.push(0);
    }
    if (numbers.length === 4 && numbers[3] === 0) {
      numbers.pop();
    }
    return `${ numbers.join(".") }${ prerelease ? `-${ prerelease }` : "" }`;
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
    private readonly _options?: NugetClientOptions;
    private readonly _timeoutMs: number;

    constructor(source?: string, options?: NugetClientOptions) {
      this._source = source;
      this._options = options;
      this._timeoutMs = options?.timeoutMs ?? defaultTimeoutMs;
    }

    public async findPackage(identifier: NugetPackageIdentifier): Promise<NugetPackageInfo | undefined> {
      const
        { packageId, version } = resolvePackageIdentifier(identifier),
        sourceUrl = await resolveNugetSourceUrl(this._source, this._options),
        searchUrl = await this.searchUrlFor(sourceUrl),
        // pre-releases are left out of a search unless it asks for them
        asksForPrerelease = !!version && version.includes("-"),
        queryUrl = `${ searchUrl }?q=${ encodeURIComponent(`packageId:${ packageId }`) }${ asksForPrerelease ? "&prerelease=true" : "" }`;
      debug(`looking for ${ packageId } ${ version ?? "(latest)" } at ${ queryUrl }`);
      const
        found = await fetchFrom("the NuGet search results", queryUrl, readJson, this._timeoutMs),
        data = (found.data || []).find((d: any) => `${ d.id }`.toLowerCase() === packageId.toLowerCase());
      if (!data) {
        return undefined;
      }
      const
        wanted = normaliseVersion(version ?? data.version),
        versionData = data.versions.find((v: any) => normaliseVersion(v.version) === wanted);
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
        registration = await fetchFrom("the package registration", info.indexUrl, readJson, this._timeoutMs),
        fullName = `${ info.id }.${ info.version }`,
        outDir = path.join(options.output ?? process.cwd(), fullName);
      debug(`downloading ${ fullName }`);
      // Fetched, and unpacked beside it, before anything is removed: what was installed before is only replaced by a
      // package which has arrived whole and been accepted
      const
        nupkg = await fetchFrom("the package", registration.packageContent, readBuffer, this._timeoutMs),
        staging = `${ outDir }.downloading`;
      await rm(staging);
      await mkdir(staging);
      try {
        await writeFile(path.join(staging, `${ fullName }.nupkg`), nupkg);
        await extractNupkg(nupkg, staging);
        await rm(outDir);
        await fs.promises.rename(staging, outDir);
      } finally {
        await rm(staging);
      }
      return { ...info, fullName, fullPath: outDir };
    }

    private async searchUrlFor(sourceUrl: string): Promise<string> {
      const cached = searchUrlCache.get(sourceUrl);
      if (cached) {
        return cached;
      }
      const
        index = await fetchFrom("the NuGet service index", sourceUrl, readJson, this._timeoutMs),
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
