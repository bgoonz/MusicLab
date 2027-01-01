// The folder every worktree on this computer shares: `practice-lab/` inside the git common dir
// (`git rev-parse --git-common-dir`, the main checkout's `.git`). Claims (scripts/agents/claim.mjs) and recorded
// checks (scripts/checks.mjs) live there, beside deploy.mjs's deploy locks, so a write is seen by every
// worktree at once and never makes a commit or a merge conflict. Nothing here is pushed or shared with
// other computers.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { isAbsolute, join } from "node:path";

/** Runs git in `cwd` and returns trimmed stdout. @param {string} cwd @param {string[]} args */
export function git(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** The absolute git common dir for the checkout at `cwd`. @param {string} cwd */
export function commonDir(cwd) {
  const dir = git(cwd, ["rev-parse", "--git-common-dir"]);
  return isAbsolute(dir) ? dir : join(cwd, dir);
}

/** The working tree's top folder for `cwd`. @param {string} cwd */
export const topLevel = (cwd) => git(cwd, ["rev-parse", "--show-toplevel"]);

/**
 * `<common dir>/practice-lab/<...sub>`, created if missing. `PRACTICE_LAB_SHARED_DIR` overrides the base
 * (tests use a temporary folder).
 * @param {string} cwd
 * @param {...string} sub
 */
export function sharedDir(cwd, ...sub) {
  const base =
    process.env.PRACTICE_LAB_SHARED_DIR ?? join(commonDir(cwd), "practice-lab");
  const dir = join(base, ...sub);
  mkdirSync(dir, { recursive: true });
  return dir;
}
