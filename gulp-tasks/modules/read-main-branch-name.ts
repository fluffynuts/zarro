(function() {
  const
    chalk = requireModule<AnsiColors>("ansi-colors"),
    { simpleGit } = require("simple-git"),
    readGitRemote = requireModule<ReadGitRemote>("read-git-remote"),
    exec = requireModule<Exec>("exec");

  module.exports = async function readMainBranchName(): Promise<string | undefined> {
    const
      all = await listBranchesRaw("*"),
      headRef = all.map(b => {
        const match = b.match(/HEAD -> (.*)/);
        return match
          ? match[1]
          : ""
      }).filter(b => !!b)[0];
    // we don't want "origin" (or whatever the upstream is called)
    if (!headRef) {
      // take a guess
      const possibles = [
          "master",
          "main",
          "default"
        ],
        probableRemote = await readGitRemote(),
        git = simpleGit(),
        branchesResult = await git.branch(["-a"]),
        allBranches = new Set(branchesResult.all);
      for (const branch of possibles) {
        const test = `remotes/${ probableRemote }/${ branch }`
        if (allBranches.has(test)) {
          const assumed = `${ probableRemote }/${ branch }`;
          console.warn(
            chalk.yellowBright(
              warn(
                `Assuming main branch is: '${ assumed }'`)
            )
          );
          return assumed;
        }
      }
      console.warn(
        chalk.yellowBright(
          warn(`Assuming main branch is 'master'`)
        )
      )
      return "master";
    }
    return headRef.split("/").slice(1).join("/");
  }

  function warn(baseMessage: string) {
    return `${ baseMessage }; override this with the GIT_MAIN_BRANCH environment variable`;
  }

  async function listBranchesRaw(spec?: string): Promise<string[]> {
    if (!spec) {
      spec = "*";
    }
    const raw = await git("--no-pager", "branch", "-a", "--list", spec);
    return (
      raw || ""
    ).split("\n");
  }

  async function git(...args: string[]) {
    return exec("git", args, { shell: false, suppressOutput: true, mergeIo: true, timeout: 5000 });
  }

})();
