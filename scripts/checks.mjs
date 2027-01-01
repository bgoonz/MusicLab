// Reuse only matching checks on a clean, unchanged commit. History can affect tests.
//   npm run checks                         the standard four (typecheck, lint, unit, worker), skipping any
//                                          that already passed on this commit. The rest run side by side, all
//                                          inside one heavy.sh lock (taken here: don't wrap this in heavy.sh)
//   node scripts/checks.mjs run <name> -- <command...>   one named check, recorded the same way
//   npm run checks -- release    standard checks, then the browser specs the changes since the last full
//                                browser pass can reach (`browser-affected`), or the whole suite
//                                (`browser-full`) when that map can't be trusted (scripts/checks/release-select.mjs),
//                                after the first-visit checks (`speed`, `first-visit`)
//   npm run checks -- release --full    standard checks then the whole browser suite, whatever the map says
//   node scripts/checks.mjs plan [--base <rev>] [--full]   print the release's browser plan, run nothing
//   node scripts/checks.mjs list [<rev>]   what passed or failed on a commit (default HEAD)
//   --force                                run even if it already passed
// A browser run that fails reruns only its failed tests, one worker at a time (scripts/checks/browser/e2e-rerun.mjs): it
// passes when each passes alone, and the result and the log list them as flaky under load.
// Tests that skipped only because the test app has no Worker address (the hosted Song Studio and feedback tests) then run by
// themselves with a stand-in one, and there a skip fails the check (scripts/checks/browser/e2e-hosted.mjs).
// A result is recorded only when the worktree is clean (no uncommitted or untracked files), since only
// then does it belong to the commit. Browser suites are recorded the same way when run through `run`.
import { spawn, spawnSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { git, sharedDir, topLevel } from "./machine/shared-dir.mjs";
import { describePlan, releasePlan } from "./checks/release-select.mjs";
import { RERUN_ARGS, rerunPlan, rerunVerdict } from "./checks/browser/e2e-rerun.mjs";
import { HOSTED_API, SETTING, hostedTests, notRun } from "./checks/browser/e2e-hosted.mjs";
import { readSpecs } from "./checks/spec-files.mjs";
import { LIGHT_RUNS, parseWorkers, waitForRoom } from "./checks/browser/e2e-workers.mjs";
import { acquireLock, describeLock, releaseLock } from "./release/deploy-guard.mjs";
import { lockCommand } from "./machine/lockf.mjs";
import { shellScript, useReleaseTools } from "./machine/windows.mjs";

/**
 * @typedef {{ name: string, key?: string, ok: boolean, commit: string, at: string, command: string, seconds: number, baseline?: string, specs?: string[], flaky?: string[] }} CheckResult
 *   baseline and specs: a browser-affected run's last full pass and the specs it ran
 *   flaky: browser tests that failed in the suite and passed alone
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
      `${r.ok ? "passed" : "FAILED"}  ${r.name.padEnd(10)} on ${r.commit.slice(0, 8)}, ${r.at.slice(0, 16).replace("T", " ")} UTC, ${r.seconds}s  (${r.command})` +
      (r.flaky?.length ? `, ${r.flaky.length} flaky under load: ${r.flaky.join("; ")}` : ""),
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
export const BROWSER = { name: "browser-full", command: ["pnpm", "run", "test:e2e"] };
/**
 * A first visit, on the built and pre-rendered site: what it downloads, and that the app takes a running tool over
 * with nothing lost (first-visit.spec.ts, the tests marked @release, in three browsers). The ordinary suite runs
 * on the dev server, whose pages never start a tool early.
 */
export const FIRST_VISIT = [
  { name: "speed", command: ["pnpm", "run", "speed:check"] },
  { name: "first-visit", command: ["pnpm", "run", "test:first-visit"] },
];
/** Only the specs scripts/checks/release-select.mjs picks; never counts as a full pass. */
const AFFECTED = "browser-affected";
/** The browser-affected stage's exit code when the plan now asks for the full suite. */
const WANTS_FULL = 3;

// Package versions come from the installed tools, not just the lockfile.
export function identity(root, check) {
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

function runOne(root, check, standard, extraEnv = {}, extraArgs = []) {
  const [file, ...args] = check.command;
  return new Promise((resolve) => {
    const output = [];
    const child = spawn(file, [...args, ...extraArgs], {
      cwd: root,
      env: {
        ...process.env,
        PL_CHECK_PIN: undefined,
        PL_CHECK_LOCK: undefined,
        ...extraEnv,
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

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};

/**
 * A browser suite, then its failures alone (scripts/checks/browser/e2e-rerun.mjs). Playwright writes its JSON report and
 * last-run file to a folder of this run's own.
 * @returns {Promise<{ ok: boolean, flaky?: string[] }>}
 */
export async function runBrowser(root, check) {
  const lock = join(sharedDir(root), "release-suite.lock");
  await takeSuiteLock(lock, root, check.name);
  try {
    // From here no other browser suite starts (heavy.sh reads the lock), so the wait can only get shorter.
    // PW_WORKERS gives the count, so there is nothing to wait for.
    const light = parseWorkers(process.env.PW_WORKERS) ? 0 : (await waitForRoom()).light;
    return await browserStages(root, check, light);
  } finally {
    releaseLock(lock, process.pid);
  }
}

/**
 * One release browser run at a time on this Mac (21 Dec): two or three suites at once pushed the load to
 * 20-115, and the timeouts that followed cost more than the wait. A run waits here for the one before it
 * (its suite and its rerun alone); a lock whose process is gone is taken over.
 */
async function takeSuiteLock(lock, root, name) {
  const info = {
    pid: process.pid,
    who: name,
    commit: git(root, ["rev-parse", "HEAD"]),
    startedAt: new Date().toISOString(),
    cwd: root,
  };
  let said = false;
  for (;;) {
    const got = acquireLock(lock, info);
    if (got.ok) return;
    if (!said) {
      console.log(`checks: another release browser run is going (${describeLock(got.holder)}); waiting for it.`);
      said = true;
    }
    await new Promise((resolve) => setTimeout(resolve, 10_000));
  }
}

/**
 * The suite, then the hosted tests it skipped, each with its failures rerun alone. Takes no release lock itself.
 * @returns {Promise<{ ok: boolean, flaky?: string[] }>}
 */
export async function browserStages(root, check, light) {
  // Empty, not unset: whatever apps/web/.env.local holds, a release's suite has no Worker address.
  const suite = await suiteThenRerun(root, check, light, { [SETTING]: "" });
  if (!suite.ok) return { ok: false };
  const { tests, args, why } = hostedTests(suite.report, readSpecs(root));
  if (why) {
    console.log(`\nchecks: ${check.name} FAILED: ${why} (scripts/checks/browser/e2e-hosted.mjs).`);
    return { ok: false };
  }
  if (!tests.length) return { ok: true, flaky: suite.flaky };
  const name = `${check.name}, hosted tests`;
  console.log(`\nchecks: ${name}: running the ${tests.length} that need a Worker address, with a stand-in one.`);
  const started = Date.now();
  const hosted = await suiteThenRerun(root, { name, command: [...BROWSER.command, ...args] }, light, {
    [SETTING]: HOSTED_API,
  });
  const missed = hosted.ok ? notRun(hosted.report, tests) : [];
  if (missed.length)
    console.log(
      `\nchecks: ${name} FAILED: ${missed.length} skipped or did not run. Here every one must run:\n  ` +
        missed.join("\n  "),
    );
  const ok = hosted.ok && !missed.length;
  console.log(`checks: ${name} ${ok ? "passed" : "FAILED"} ${Math.round((Date.now() - started) / 1000)}s`);
  return { ok, flaky: [...(suite.flaky ?? []), ...(hosted.flaky ?? [])] };
}

/** One run, then its failures alone. report: the run's own, before any rerun. */
async function suiteThenRerun(root, check, light, env) {
  const folder = mkdtempSync(join(tmpdir(), "practice-lab-e2e-"));
  const files = (name) => ({
    ...env,
    // heavy.sh holds other browser suites back during a release; this is the release.
    PRACTICE_LAB_RELEASE_SUITE: "1",
    [LIGHT_RUNS]: light ? String(light) : undefined,
    PL_E2E_JSON: join(folder, name + ".json"),
    PLAYWRIGHT_LAST_RUN_OUTPUT_FILE: join(folder, "last-run.json"),
  });
  try {
    const ok = await runOne(root, check, false, files("suite"));
    const report = readJson(files("suite").PL_E2E_JSON);
    const plan = rerunPlan({
      ok,
      report,
      lastRun: readJson(files("suite").PLAYWRIGHT_LAST_RUN_OUTPUT_FILE),
    });
    if (plan.action === "pass") return { ok: true, report };
    if (plan.action === "fail") {
      console.log(`\nchecks: ${check.name} failed; no rerun alone: ${plan.why}.`);
      return { ok: false };
    }
    console.log(
      `\nchecks: ${check.name}: ${plan.count} failed. Rerunning them alone, one worker:\n  ` +
        plan.failed.join("\n  "),
    );
    const rerunOk = await runOne(root, check, false, files("rerun"), RERUN_ARGS);
    const verdict = rerunVerdict({
      ok: rerunOk,
      report: readJson(files("rerun").PL_E2E_JSON),
      count: plan.count,
    });
    if (!verdict.ok) {
      console.log(
        `\nchecks: ${check.name} FAILED: ${verdict.why}.` +
          (verdict.failedAlone.length ? "\n  " + verdict.failedAlone.join("\n  ") : ""),
      );
      return { ok: false };
    }
    console.log(
      `\nchecks: ${check.name}: all ${plan.count} passed alone. Flaky under load:\n  ` +
        verdict.passedAlone.join("\n  "),
    );
    return { ok: true, flaky: verdict.passedAlone, report };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** @param {string[]} argv @param {string} cwd @returns {Promise<number>} */
async function main(argv, cwd) {
  const root = topLevel(cwd);
  useReleaseTools(root);
  const dir = sharedDir(cwd, "checks");
  const split = argv.indexOf("--");
  const opts = split < 0 ? argv : argv.slice(0, split);
  const force = opts.includes("--force");
  const full = opts.includes("--full");
  const rest = opts.filter((a) => a !== "--force" && a !== "--full");
  const [command = "standard"] = rest;
  if (command === "plan") {
    const baseAt = rest.indexOf("--base");
    const plan = releasePlan({
      root,
      dir,
      key: identity(root, BROWSER),
      full,
      base: baseAt >= 0 ? rest[baseAt + 1] : undefined,
    });
    if (opts.includes("--json"))
      console.log(
        JSON.stringify({ ...plan, why: Object.fromEntries(plan.why) }),
      );
    else for (const line of describePlan(plan)) console.log(line);
    if (!isClean(root))
      console.log(
        "(Local edits: the plan compares commits, so it leaves them out.)",
      );
    return 0;
  }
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
    const stage = (/** @type {string} */ name) =>
      spawnSync(
        process.execPath,
        [import.meta.filename, name, ...(force ? ["--force"] : [])],
        {
          cwd: root,
          stdio: "inherit",
          env: { ...process.env, PL_CHECK_PIN: commit },
        },
      ).status;
    if (stage("standard") !== 0) return 1;
    // Decided after the standard checks, so the browser stage sees the same plan a moment later.
    const plan = releasePlan({ root, dir, key: identity(root, BROWSER), full });
    console.log("\n" + describePlan(plan).join("\n") + "\n");
    // First visits (docs/plans/code/performance-next.md), when the change can reach a page at all.
    if (plan.mode === "full" || plan.specs.length)
      for (const { name, command } of FIRST_VISIT) {
        const { status } = spawnSync(
          process.execPath,
          [
            import.meta.filename,
            "run",
            name,
            ...(force ? ["--force"] : []),
            "--",
            ...command,
          ],
          {
            cwd: root,
            stdio: "inherit",
            env: { ...process.env, PL_CHECK_PIN: commit },
          },
        );
        if (status !== 0) return 1;
      }
    if (plan.mode === "affected") {
      const affected = stage(AFFECTED);
      if (affected === WANTS_FULL) {
        if (stage("browser") !== 0) return 1;
      } else if (affected !== 0) return 1;
    } else if (stage("browser") !== 0) return 1;
    return isClean(root) && git(root, ["rev-parse", "HEAD"]) === commit ? 0 : 1;
  }
  const affectedRun = command === AFFECTED;
  const browser = command === "browser" || affectedRun;
  if (browser && (!clean || rest.length !== 1 || split !== -1 || full))
    return 1;
  /** @type {ReturnType<typeof releasePlan> | null} */
  let plan = null;
  if (affectedRun) {
    // Never takes a spec list from outside: the plan is worked out again here, on the pinned commit.
    plan = releasePlan({ root, dir, key: identity(root, BROWSER) });
    if (plan.mode !== "affected") {
      console.error(
        "checks: the browser plan now asks for the full suite:\n  " +
          plan.reasons.join("\n  "),
      );
      return WANTS_FULL;
    }
  }
  const standard = command === "standard";
  const name = rest[1];
  if (
    !standard &&
    !browser &&
    (command !== "run" ||
      !/^[a-zA-Z0-9][\w.-]*$/.test(name ?? "") ||
      name === BROWSER.name ||
      name === AFFECTED ||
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
    : plan
      ? [{ name: AFFECTED, command: [...BROWSER.command, ...plan.specs] }]
      : browser
        ? [BROWSER]
        : [{ name, command: argv.slice(split + 1) }];
  const again = ([file, ...args], env = process.env) =>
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
    (process.platform === "darwin" || process.platform === "win32") &&
    process.env.PL_CHECK_LOCK !== group
  ) {
    return again(
      lockCommand(["-k", "-t", "7200", join(dir, group + ".lock")]),
      { ...process.env, PL_CHECK_LOCK: group },
    );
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
    return again(shellScript(join(root, "scripts/heavy.sh")));
  if (!clean) console.log("checks: local edits, no cache reads or writes.");
  const outcomes = await Promise.all(
    todo.map(async (check) => {
      const started = Date.now();
      // An affected run's key is the browser suite's own (the test tools, not its spec list), so the next
      // release can count from it (release-select.mjs) and land can tell it passed.
      const keyed = plan ? BROWSER : check;
      const key = identity(root, keyed);
      const record = (ok, seconds, flaky) =>
        recordResult(dir, commit, {
          name: check.name,
          command: plan
            ? `${BROWSER.command.join(" ")} <${plan.specs.length} specs affected since ${(plan.baseline?.from ?? plan.baseline?.commit)?.slice(0, 8)}>`
            : standard || browser
              ? check.command.join(" ")
              : "custom",
          commit,
          key,
          ok,
          at: new Date().toISOString(),
          seconds,
          ...(plan && {
            baseline: plan.baseline?.from ?? plan.baseline?.commit,
            specs: plan.specs,
          }),
          ...(flaky?.length && { flaky }),
        });
      // Invalidate an earlier pass even if a forced recheck is interrupted.
      if (clean) record(false, 0);
      // No spec reaches the change (notes, scripts, unit tests): nothing to run, and the record says so.
      const { ok, flaky } =
        plan?.specs.length === 0
          ? { ok: true }
          : browser
            ? await runBrowser(root, check)
            : { ok: await runOne(root, check, standard) };
      const seconds = Math.round((Date.now() - started) / 1000);
      if (
        clean &&
        (!isClean(root) ||
          git(root, ["rev-parse", "HEAD"]) !== commit ||
          identity(root, keyed) !== key)
      ) {
        console.error(
          "checks: inputs changed during " +
            check.name +
            ", rerun on a stable checkout.",
        );
        return false;
      }
      if (clean) record(ok, seconds, flaky);
      // One line per flake, kept across runs, to spot a test that keeps failing under load.
      if (clean && ok && flaky?.length)
        appendFileSync(
          join(dir, "flaky.log"),
          flaky.map((t) => `${new Date().toISOString()} ${commit.slice(0, 8)} ${check.name} ${t}\n`).join(""),
        );
      console.log(
        "checks:",
        check.name,
        ok ? "passed" : "FAILED",
        seconds + "s",
        flaky?.length ? `(${flaky.length} flaky under load, passed alone)` : "",
      );
      return ok;
    }),
  );
  return outcomes.every(Boolean) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(await main(process.argv.slice(2), process.cwd()));
