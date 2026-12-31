// What both landing routes share: scripts/land.mjs (the line) and scripts/release/landing/land-docs.mjs (docs only).
import { spawnSync } from "node:child_process";
import { git } from "../../machine/shared-dir.mjs";

export const say = (/** @type {string} */ text) =>
  console.log(`\nland: ${text}`);

/**
 * @param {string} cwd @param {string[]} cmd @param {Record<string, string | undefined>} [env]
 * @returns {number}
 */
export const run = (cwd, cmd, env = process.env) =>
  spawnSync(cmd[0] ?? "", cmd.slice(1), { cwd, stdio: "inherit", env })
    .status ?? 1;

/** @param {string} root @param {string} a @param {string} b */
export function isAncestor(root, a, b) {
  try {
    git(root, ["merge-base", "--is-ancestor", a, b]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Moves a worktree between commits, with a pnpm install whenever the lockfile differs.
 * @param {string} root
 */
export function mover(root) {
  let at = git(root, ["rev-parse", "HEAD"]);
  return {
    /** The commit the worktree is at. */
    at: () => at,
    /** @param {string[]} cmd the git command that moves it @param {string} to where that leads */
    moveTo(cmd, to) {
      if (run(root, cmd) !== 0) return false;
      const changed =
        git(root, ["diff", "--name-only", at, to, "--", "pnpm-lock.yaml"]) !==
        "";
      at = to;
      return (
        !changed ||
        run(root, ["pnpm", "install", "--frozen-lockfile", "--offline"]) === 0
      );
    },
  };
}
