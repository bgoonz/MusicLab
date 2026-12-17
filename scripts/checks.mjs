// Records which checks passed on which code, so nobody reruns them on the same commit. Results are kept
// by the commit's tree (`git rev-parse HEAD^{tree}`), so a merge or rebase that leaves the files the same
// reuses them, in the shared git folder (scripts/shared-dir.mjs): every worktree on this computer sees them.
//   npm run checks                         the standard four (typecheck, lint, unit, worker), skipping any
//                                          that already passed on this tree; the unit run goes through heavy.sh
//   node scripts/checks.mjs run <name> -- <command...>   one named check, recorded the same way
//   node scripts/checks.mjs list [<rev>]   what passed or failed on a commit (default HEAD)
//   --force                                run even if it already passed
// A result is recorded only when the worktree is clean (no uncommitted or untracked files), since only
// then does it belong to the commit. Browser suites are recorded the same way when run through `run`.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { git, sharedDir, topLevel } from "./shared-dir.mjs";

/**
 * @typedef {{ name: string, ok: boolean, commit: string, at: string, command: string, seconds: number }} CheckResult
 */

/** The standard checks every commit needs (docs/rules.md, Committing). Run from the repository root. */
export const STANDARD = [
  { name: "typecheck", command: ["pnpm", "run", "typecheck"] },
  { name: "lint", command: ["pnpm", "run", "lint"] },
  {
    name: "unit",
    command: ["scripts/heavy.sh", "pnpm", "exec", "vitest", "run", "--maxWorkers=4"],
  },
  {
    name: "worker",
    command: ["sh", "-c", "cd apps/worker && pnpm exec vitest run"],
  },
];

/** @param {string} dir @param {string} tree @returns {Record<string, CheckResult>} */
export function readResults(dir, tree) {
  const file = join(dir, `${tree}.json`);
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

/** @param {string} dir @param {string} tree @param {CheckResult} result */
export function recordResult(dir, tree, result) {
  const results = readResults(dir, tree);
  results[result.name] = result;
  writeFileSync(
    join(dir, `${tree}.json`),
    `${JSON.stringify(results, null, 2)}\n`,
  );
}

/** One line per recorded check. @param {Record<string, CheckResult>} results */
export function describeResults(results) {
  const list = Object.values(results);
  if (list.length === 0) return ["(no checks recorded)"];
  return list.map(
    (r) =>
      `${r.ok ? "passed" : "FAILED"}  ${r.name.padEnd(10)} on ${r.commit.slice(0, 8)}, ${r.at.slice(0, 16).replace("T", " ")} UTC, ${r.seconds}s  (${r.command})`,
  );
}

/** @param {string} root */
const isClean = (root) => git(root, ["status", "--porcelain"]) === "";

/**
 * Runs one check unless it already passed on this tree; records the result if the tree is clean.
 * @param {string} root
 * @param {string} dir
 * @param {{ name: string, command: string[] }} check
 * @param {boolean} force
 */
function runCheck(root, dir, check, force) {
  const tree = git(root, ["rev-parse", "HEAD^{tree}"]);
  const commit = git(root, ["rev-parse", "HEAD"]);
  const previous = readResults(dir, tree)[check.name];
  if (previous?.ok && !force) {
    console.log(
      `checks: ${check.name} already passed on this tree (${previous.commit.slice(0, 8)}, ${previous.at}); skipping. --force reruns it.`,
    );
    return true;
  }
  const clean = isClean(root);
  console.log(`\nchecks: ${check.name}: ${check.command.join(" ")}`);
  const started = Date.now();
  const [file, ...args] = check.command;
  const result = spawnSync(/** @type {string} */ (file), args, {
    cwd: root,
    stdio: "inherit",
  });
  const ok = result.status === 0;
  if (clean && isClean(root)) {
    recordResult(dir, tree, {
      name: check.name,
      ok,
      commit,
      at: new Date().toISOString(),
      command: check.command.join(" "),
      seconds: Math.round((Date.now() - started) / 1000),
    });
  } else {
    console.log(
      `checks: not recorded, because the worktree has uncommitted or untracked files (the result isn't the commit's).`,
    );
  }
  console.log(`checks: ${check.name} ${ok ? "passed" : "FAILED"}`);
  return ok;
}

/** @param {string[]} argv @param {string} cwd */
function main(argv, cwd) {
  const root = topLevel(cwd);
  const dir = sharedDir(cwd, "checks");
  const force = argv.includes("--force");
  const rest = argv.filter((a) => a !== "--force");
  const [command = "standard"] = rest;
  if (command === "list") {
    const rev = rest[1] ?? "HEAD";
    const tree = git(root, ["rev-parse", `${rev}^{tree}`]);
    console.log(
      `Checks on ${git(root, ["rev-parse", "--short", rev])} (tree ${tree.slice(0, 8)}):`,
    );
    for (const line of describeResults(readResults(dir, tree)))
      console.log(`  ${line}`);
    return 0;
  }
  if (command === "run") {
    const name = rest[1];
    const dash = rest.indexOf("--");
    const cmd = dash >= 0 ? rest.slice(dash + 1) : [];
    if (!name || name === "--" || cmd.length === 0) {
      console.error(
        "Usage: node scripts/checks.mjs run <name> -- <command...>",
      );
      return 1;
    }
    return runCheck(root, dir, { name, command: cmd }, force) ? 0 : 1;
  }
  if (command === "standard") {
    let ok = true;
    for (const check of STANDARD) ok = runCheck(root, dir, check, force) && ok;
    console.log(
      ok ? "\nchecks: all four passed." : "\nchecks: something FAILED (above).",
    );
    return ok ? 0 : 1;
  }
  console.error(`Unknown command "${command}". Use standard, run or list.`);
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(main(process.argv.slice(2), process.cwd()));
