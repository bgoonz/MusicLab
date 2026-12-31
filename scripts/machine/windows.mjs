// What the release scripts need on Windows to run the same commands as on the Mac. Nothing here changes
// anything on another system. The lock is in scripts/machine/lockf.mjs; setting up the PC is in docs/setup.md.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";

const windows = process.platform === "win32";

/** A shell script, ready to spawn with its arguments after it: Windows can't run a .sh file itself. @param {string} script */
export const shellScript = (script) => (windows ? ["sh", script] : [script]);

/** Whether two paths are one folder ("C:/a" and "c:\A" are, on Windows). @param {string} a @param {string} b */
export function samePath(a, b) {
  if (a === b) return true;
  try {
    return realpathSync.native(a) === realpathSync.native(b);
  } catch {
    return false;
  }
}

/** The version in a pnpm package folder that has its pnpm.exe, or null. @param {string} dir */
function pnpmVersion(dir) {
  try {
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    return pkg.name === "pnpm" && existsSync(join(dir, "pnpm.exe"))
      ? String(pkg.version)
      : null;
  } catch {
    return null;
  }
}

/**
 * The folder holding the pnpm.exe of exactly this version: one already on the PATH, or the copy
 * `npx pnpm@<version>` keeps in npm's cache. Null when there is none.
 * @param {string} version @param {NodeJS.ProcessEnv} env
 */
export function findPnpm(version, env) {
  const cache = join(
    env.npm_config_cache || join(env.LOCALAPPDATA ?? "", "npm-cache"),
    "_npx",
  );
  const cached = existsSync(cache)
    ? readdirSync(cache).map((d) => join(cache, d, "node_modules", "pnpm"))
    : [];
  const onPath = (env.PATH ?? "").split(delimiter).filter(Boolean);
  return (
    [...onPath, ...cached].find((dir) => pnpmVersion(dir) === version) ?? null
  );
}

/**
 * Puts the programs a release runs on this process's PATH, so everything it starts finds them: first the
 * pnpm version package.json pins (another one ignores the lockfile) and this Node (the PC's own may be
 * older), last Git's `sh` and tools. Throws, saying what to run, when one is missing. Does nothing off Windows.
 * @param {string} root the checkout whose package.json names the pnpm version
 */
export function useReleaseTools(root, env = process.env) {
  if (!windows) return;
  const manifest = join(root, "package.json");
  if (!existsSync(manifest)) return; // a scratch repository in a test
  const { packageManager = "" } = JSON.parse(readFileSync(manifest, "utf8"));
  const version = /^pnpm@(\d[\w.-]*)/.exec(packageManager)?.[1];
  if (!version) return;
  const pnpm = findPnpm(version, env);
  if (!pnpm)
    throw new Error(
      `pnpm ${version}, the version this repository pins, isn't on this PC. Run: npx --yes pnpm@${version} --version`,
    );
  // <Git>/mingw64/libexec/git-core
  const gitCore = execFileSync("git", ["--exec-path"], { encoding: "utf8" });
  const unix = join(gitCore.trim(), "../../../usr/bin");
  if (!existsSync(join(unix, "sh.exe")))
    throw new Error(`Git for Windows' sh.exe isn't in ${unix}.`);
  const first = [pnpm, dirname(process.execPath)];
  const rest = (env.PATH ?? "")
    .split(delimiter)
    .filter((dir) => dir && !first.includes(dir) && dir !== unix);
  env.PATH = [...first, ...rest, unix].join(delimiter);
}
