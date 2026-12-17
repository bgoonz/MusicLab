// Reuse only matching checks on a clean, unchanged commit. History can affect tests.
//   npm run checks                         the standard four (typecheck, lint, unit, worker), skipping any
//                                          that already passed on this commit. The rest run side by side, all
//                                          inside one heavy.sh lock (taken here: don't wrap this in heavy.sh)
//   node scripts/checks.mjs run <name> -- <command...>   one named check, recorded the same way
//   npm run checks -- release    standard checks then an unfiltered browser suite on one clean commit
//   node scripts/checks.mjs list [<rev>]   what passed or failed on a commit (default HEAD)
//   --force                                run even if it already passed
// A result is recorded only when the worktree is clean (no uncommitted or untracked files), since only
// then does it belong to the commit. Browser suites are recorded the same way when run through `run`.
import { spawn, spawnSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { git, sharedDir, topLevel } from "./shared-dir.mjs";

/**
 * @typedef {{ name: string, key?: string, ok: boolean, commit: string, at: string, command: string, seconds: number }} CheckResult
 */

/** The standard checks every commit needs (docs/rules.md, Committing). Run from the repository root. */
export const STANDARD = [
  { name: "typecheck", command: ["pnpm", "run", "typecheck"] },
  { name: "lint", command: ["pnpm", "run", "lint"] },
  // No heavy.sh of its own: the standard run already holds the lock for all four.
  {
    name: "unit",
    command: ["pnpm", "exec", "vitest", "run", "--maxWorkers=4"],
  },
  {
    name: "worker",
    command: ["sh", "-c", "cd apps/worker && pnpm exec vitest run"],
  },
];

const hash = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

// Separate files avoid lost updates from another process. Older tree-only records
// have no input identity, so they are intentionally never read.
/** @returns {Record<string, CheckResult>} */
export function readResults(dir, commit) {
  const folder = join(dir, "v2", commit);
  const results = {};
  let files;
  try {
    files = readdirSync(folder);
  } catch {
    return results;
  }
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    try {
      const row = JSON.parse(readFileSync(join(folder, file), "utf8"));
      if (
        file === hash(row.name) + ".json" &&
        typeof row.ok === "boolean" &&
        typeof row.name === "string" &&
        typeof row.at === "string" &&
        typeof row.commit === "string"
      )
        results[row.name] = row;
    } catch {
      /* A damaged result is a miss. */
    }
  }
  return results;
}

/** @param {string} dir @param {string} commit @param {CheckResult} result */
export function recordResult(dir, commit, result) {
  const folder = join(dir, "v2", commit);
  mkdirSync(folder, { recursive: true });
  const tmp = join(folder, randomUUID() + ".tmp");
  writeFileSync(tmp, JSON.stringify(result) + "\n", { mode: 0o600 });
  renameSync(tmp, join(folder, hash(result.name) + ".json"));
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
const isClean = (root) =>
  git(root, [
    "status",
    "--porcelain",
    "--untracked-files=normal",
    "--ignore-submodules=none",
  ]) === "";
const BROWSER = { name: "browser-full", command: ["pnpm", "run", "test:e2e"] };

// Package versions come from the installed tools, not just the lockfile.
function identity(root, check) {
  const versions = ["typescript", "vitest", "eslint", "@playwright/test"].map(
    (name) => {
      try {
        return JSON.parse(
          readFileSync(
            join(root, "node_modules", name, "package.json"),
            "utf8",
          ),
        ).version;
      } catch {
        return null;
      }
    },
  );
  return hash([
    check.command,
    process.version,
    process.platform,
    process.arch,
    versions,
    process.env.CI,
    process.env.NODE_ENV,
    process.env.TZ,
    process.env.NODE_OPTIONS,
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.env.VITEST_MAX_WORKERS,
  ]);
}

function runOne(root, check, standard) {
  const [file, ...args] = check.command;
  return new Promise((resolve) => {
    const output = [];
    const child = spawn(file, args, {
      cwd: root,
      env: {
        ...process.env,
        PL_CHECK_PIN: undefined,
        PL_CHECK_LOCK: undefined,
      },
      stdio: standard ? ["ignore", "pipe", "pipe"] : "inherit",
    });
    child.stdout?.on("data", (chunk) => output.push(chunk));
    child.stderr?.on("data", (chunk) => output.push(chunk));
    child.on("error", (error) => console.error(error.message));
    child.on("close", (code) => {
      if (standard) {
        console.log("\nchecks: " + check.name);
        process.stdout.write(Buffer.concat(output));
      }
      resolve(code === 0);
    });
  });
}

/** @param {string[]} argv @param {string} cwd @returns {Promise<number>} */
async function main(argv, cwd) {
  const root = topLevel(cwd);
  const dir = sharedDir(cwd, "checks");
  const split = argv.indexOf("--");
  const opts = split < 0 ? argv : argv.slice(0, split);
  const force = opts.includes("--force");
  const rest = opts.filter((a) => a !== "--force");
  const [command = "standard"] = rest;
  if (command === "list") {
    const commit = git(root, [
      "rev-parse",
      "--verify",
      "--end-of-options",
      (rest[1] ?? "HEAD") + "^{commit}",
    ]);
    console.log("Checks on " + commit.slice(0, 8) + ":");
    for (const line of describeResults(readResults(dir, commit)))
      console.log("  " + line);
    return 0;
  }
  const commit = git(root, ["rev-parse", "HEAD"]);
  const clean = isClean(root);
  const pinned = process.env.PL_CHECK_PIN;
  if (pinned && (pinned !== commit || !clean)) {
    console.error(
      "checks: checkout changed while waiting. Run again on the intended commit.",
    );
    return 1;
  }
  if (command === "release") {
    if (!clean || rest.length !== 1 || split !== -1) {
      console.error(
        "checks: release requires a clean checkout and no filters.",
      );
      return 1;
    }
    console.log("Checking release candidate", commit);
    for (const stage of ["standard", "browser"]) {
      const child = spawnSync(
        process.execPath,
        [import.meta.filename, stage, ...(force ? ["--force"] : [])],
        {
          cwd: root,
          stdio: "inherit",
          env: { ...process.env, PL_CHECK_PIN: commit },
        },
      );
      if (child.status !== 0) return 1;
    }
    return isClean(root) && git(root, ["rev-parse", "HEAD"]) === commit ? 0 : 1;
  }
  const browser = command === "browser";
  if (browser && (!clean || rest.length !== 1 || split !== -1)) return 1;
  const standard = command === "standard";
  const name = rest[1];
  if (
    !standard &&
    !browser &&
    (command !== "run" ||
      !/^[a-zA-Z0-9][\w.-]*$/.test(name ?? "") ||
      name === BROWSER.name ||
      STANDARD.some((c) => c.name === name) ||
      split < 0 ||
      !argv[split + 1])
  ) {
    console.error(
      "Use run <custom-name> -- <command...>. Standard check names are reserved.",
    );
    return 1;
  }
  const checks = standard
    ? STANDARD
    : browser
      ? [BROWSER]
      : [{ name, command: argv.slice(split + 1) }];
  const again = (file, args, env = process.env) =>
    spawnSync(
      file,
      [...args, process.execPath, import.meta.filename, ...argv],
      {
        cwd: root,
        stdio: "inherit",
        env: clean ? { ...env, PL_CHECK_PIN: commit } : env,
      },
    ).status ?? 1;
  // Wait outside the heavy slots. The OS drops the lock even on interruption.
  // Re-read all evidence under the lock, including after waiting for heavy.sh.
  const group = hash([
    commit,
    standard ? "standard" : "custom:" + checks[0].name,
  ]);
  if (
    clean &&
    process.platform === "darwin" &&
    process.env.PL_CHECK_LOCK !== group
  ) {
    return again("lockf", ["-k", "-t", "7200", join(dir, group + ".lock")], {
      ...process.env,
      PL_CHECK_LOCK: group,
    });
  }
  const results = clean ? readResults(dir, commit) : {};
  const todo = checks.filter((check) => {
    const prior = results[check.name];
    if (
      !force &&
      !browser &&
      prior?.ok === true &&
      prior.commit === commit &&
      prior.key === identity(root, check)
    ) {
      console.log(
        "checks: " +
          check.name +
          " already passed on " +
          commit.slice(0, 8) +
          ", skipping.",
      );
      return false;
    }
    return true;
  });
  if (!todo.length)
    return isClean(root) && git(root, ["rev-parse", "HEAD"]) === commit ? 0 : 1;
  if (standard && process.env.PRACTICE_LAB_HEAVY_HELD !== "1")
    return again(join(root, "scripts/heavy.sh"), []);
  if (!clean) console.log("checks: local edits, no cache reads or writes.");
  const outcomes = await Promise.all(
    todo.map(async (check) => {
      const started = Date.now();
      const key = identity(root, check);
      const record = (ok, seconds) =>
        recordResult(dir, commit, {
          name: check.name,
          command: standard || browser ? check.command.join(" ") : "custom",
          commit,
          key,
          ok,
          at: new Date().toISOString(),
          seconds,
        });
      // Invalidate an earlier pass even if a forced recheck is interrupted.
      if (clean) record(false, 0);
      const ok = await runOne(root, check, standard);
      const seconds = Math.round((Date.now() - started) / 1000);
      if (
        clean &&
        (!isClean(root) ||
          git(root, ["rev-parse", "HEAD"]) !== commit ||
          identity(root, check) !== key)
      ) {
        console.error(
          "checks: inputs changed during " +
            check.name +
            ", rerun on a stable checkout.",
        );
        return false;
      }
      if (clean) record(ok, seconds);
      console.log(
        "checks:",
        check.name,
        ok ? "passed" : "FAILED",
        seconds + "s",
      );
      return ok;
    }),
  );
  return outcomes.every(Boolean) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(await main(process.argv.slice(2), process.cwd()));
