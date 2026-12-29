import { execFileSync } from "node:child_process";
import type { Plugin } from "vite";

const ID = "virtual:practice-lab-repo-files";
const RESOLVED = `\0${ID}`;

/** Names never listed, even when tracked: env files, Wrangler's local vars, keys. */
const NEVER = /(^|\/)(\.env[^/]*|\.dev\.vars[^/]*|[^/]*\.(pem|key|p12|p8))$/i;

/** Tracked files only (so nothing git-ignored), minus anything that looks like a secret. */
export function trackedFiles(output: string): string[] {
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter((path) => path && !NEVER.test(path))
    .sort();
}

/**
 * `import files from "virtual:practice-lab-repo-files"` gives the paths of the files git tracks in the
 * checkout being built (`git ls-files`), for Admin → Docs: a doc's mention of a repository file becomes a
 * link only when that file exists. Names only, never contents. Empty when git isn't there.
 * `builtFrom` is the date of the commit being built (ISO, "" without git): how old the bundled docs are.
 */
export function repoFiles(): Plugin {
  return {
    name: "practice-lab:repo-files",
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      let files: string[] = [];
      let builtFrom = "";
      try {
        files = trackedFiles(
          // From the repository root, whichever folder the build runs in (apps/worker, apps/web).
          execFileSync("git", ["ls-files", "--full-name", ":/"], {
            encoding: "utf8",
            maxBuffer: 16 * 1024 * 1024,
            stdio: ["ignore", "pipe", "ignore"],
          })
        );
        builtFrom = execFileSync("git", ["log", "-1", "--format=%cI"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
      } catch {
        // No git (a tarball build): no repository files, so mentions stay text, and no date.
      }
      return `export default ${JSON.stringify(files)};\nexport const builtFrom = ${JSON.stringify(builtFrom)};`;
    },
  };
}
