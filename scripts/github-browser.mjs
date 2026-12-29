// A branch's browser tests on GitHub's machines (.github/workflows/branch-browser.yml, a push of a claude/...
// branch): picks the specs its changes reach (scripts/e2e-changed.mjs), deals their tests out to a few machines by
// how long each takes, runs one machine's share, and gives one answer. How a chat uses it:
// docs/proposals/branch-tests-on-github.md.
//   node scripts/github-browser.mjs answer [<commit>]   on any computer: waits for this commit's answer, prints it
//   node scripts/github-browser.mjs sort                which spec goes where, and why
//   ... plan | run <share> <shares> | result            the workflow's own steps
// WebKit specs, and the tests in github-browser-limits.json that GitHub's machines can't judge, are left for the
// Mac and named in the answer. A share is judged the way checks.mjs judges the Mac's suite: its failures are
// rerun alone, once. It decides nothing about a release: scripts/land.mjs never reads it.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { RERUN_ARGS, rerunPlan, rerunVerdict, testsOf } from "./e2e-rerun.mjs";
import { changedFiles, specsFor } from "./e2e-changed.mjs";
import { opensWebkit } from "./e2e-workers.mjs";
import { git } from "./shared-dir.mjs";

const ROOT = join(import.meta.dirname, "..");
const SPECS = join(ROOT, "tests/e2e");

/**
 * What marks a spec as one about sound, the clock, the microphone or timing. A word in the file is enough,
 * wherever it stands. Told apart so the trial's figures can be compared; both kinds run on GitHub.
 */
const SOUND =
  /\b(?:AudioContext|AnalyserNode|createAnalyser|getChannelData|getUserMedia|currentTime|performance\.now|onBeat|looper|[Mm]icrophone)\b|\blab\.(?:sound|clock|mic)\b/;

/**
 * Where a spec belongs.
 * - "webkit": the Mac only. WebKit on Linux is not Safari's.
 * - "sound": GitHub too, since the trial of 29 December: all but the tests in github-browser-limits.json pass there.
 * - "plain": any machine.
 * @param {string} source @returns {{ group: "webkit" | "sound" | "plain", why?: string }}
 */
export function groupOf(source) {
  if (opensWebkit(source)) return { group: "webkit", why: "opens WebKit" };
  const word = SOUND.exec(source)?.[0];
  return word ? { group: "sound", why: word } : { group: "plain" };
}

/** Every spec file, sorted by name, with its group. */
export const specGroups = (dir = SPECS) =>
  readdirSync(dir)
    .filter((name) => name.endsWith(".spec.ts"))
    .sort()
    .map((name) => ({
      name,
      ...groupOf(readFileSync(join(dir, name), "utf8")),
    }));

/** Seconds there for a test that isn't in github-browser-times.json, which lists those of 12 s or more. */
export const USUAL_SECONDS = 4.6;
/** Test seconds for one machine, which runs two at a time: about five minutes, and one to set it up. */
export const SHARE_SECONDS = 600;
/** GitHub runs 20 machines at once for the account: two branches with everything to run, or many small ones. */
export const MOST_SHARES = 9;

/** How many machines this much testing gets. */
export const sharesFor = (seconds) =>
  Math.min(MOST_SHARES, Math.ceil(seconds / SHARE_SECONDS));

/**
 * Deals the tests out: the longest first, each to the share with the least so far. Every machine works out
 * the same shares from the same list, so each test runs exactly once.
 * @template {{ seconds: number }} T
 * @param {T[]} tests @param {number} shares @returns {T[][]}
 */
export function deal(tests, shares) {
  const out = Array.from({ length: shares }, () => ({
    total: 0,
    tests: /** @type {T[]} */ ([]),
  }));
  for (const test of [...tests].sort((a, b) => b.seconds - a.seconds)) {
    const least = out.reduce((a, b) => (b.total < a.total ? b : a));
    least.tests.push(test);
    least.total += test.seconds;
  }
  return out.map((share) => share.tests);
}

/** "file.spec.ts:12 › describe › title [main]" without its line and project, which times are kept under. */
export const timeKey = (name) =>
  name.replace(/^([^:]+):\d+/, "$1").replace(/ \[\w+\]$/, "");

/**
 * A test's line for Playwright's --test-list, which leaves out a describe with no title. It splits on ›, so a
 * title with one in it never matches: write a comma there.
 */
export const listLine = (name) =>
  `[main] › ${name.replace(/ \[main\]$/, "").replaceAll(" ›  › ", " › ")}`;

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};

/** The first error of each failed test in a Playwright report, by the test's name. */
function errorsByTest(report) {
  const out = new Map();
  const walk = (suite, path) => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests ?? []) {
        const error = test.results?.flatMap((r) => r.errors ?? [])[0]?.message;
        if (error)
          out.set(
            `${spec.file}:${spec.line} › ${[...path, spec.title].join(" › ")} [${test.projectName}]`,
            error.replace(/\x1b\[[0-9;]*m/g, "").trim(),
          );
      }
    for (const child of suite.suites ?? []) walk(child, [...path, child.title]);
  };
  for (const file of report?.suites ?? []) walk(file, []);
  return out;
}

/** The run page's text for one share: what failed first, each with its error. */
export function summary({
  title,
  seconds,
  ran,
  skipped,
  failed,
  flaky,
  why,
  errors,
}) {
  const lines = [
    `### ${failed.length || why ? "❌" : "✅"} ${title}`,
    "",
    `${ran} tests ran, ${skipped} skipped, ${failed.length} failed, ${flaky.length} passed only when rerun alone. ` +
      `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s.`,
  ];
  if (why) lines.push("", `**${why}**`);
  for (const [heading, names] of [
    ["Failed", failed],
    ["Passed only when rerun alone", flaky],
  ]) {
    if (!names.length) continue;
    lines.push("", `#### ${heading}`);
    for (const name of names) {
      const error = errors.get(name);
      lines.push("", `- \`${name}\``);
      if (error)
        lines.push(
          "",
          "  ```text",
          ...error
            .split("\n")
            .slice(0, 12)
            .map((l) => "  " + l),
          "  ```",
        );
    }
  }
  return lines.join("\n") + "\n";
}

const playwright = (command, args, env) =>
  spawnSync(command[0], [...command.slice(1), ...args], {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, ...env },
  }).status === 0;

const TIMES = "github-browser-times.json";
/** Tests GitHub's machines can't judge, each with why, by timeKey or as a whole spec ("a.spec.ts"). One goes in only
 * when it fails there twice and passes on the Mac, for a reason in the machine and not in the app; a whole spec, when
 * that reason holds for all it tests. */
const LIMITS = "github-browser-limits.json";
/** Faults of the site that are already on main, by timeKey: `error`, what the failure says, and `why`. The test still
 * runs. That one failure is named in the answer but doesn't fail the branch; any other error does. The fix for a fault
 * takes it off the list. */
const KNOWN_FAULTS = "github-browser-known-faults.json";
const readHere = (name) => readJson(join(import.meta.dirname, name));

/**
 * Splits a branch's specs between GitHub and the Mac. Pure.
 * @param {{ changed: string[], specs: Map<string, string> }} input specs: path → its text
 */
export function split({ changed, specs }) {
  const { specs: named, broad, unmatched } = specsFor(changed, specs);
  const reached = broad.length ? [...specs.keys()].sort() : named;
  const webkit = reached.filter((s) => opensWebkit(specs.get(s) ?? ""));
  return {
    changed: changed.length,
    broad,
    // With everything running, a file no spec names is covered as far as it can be.
    unmatched: broad.length ? [] : unmatched,
    specs: reached.filter((s) => !webkit.includes(s)),
    webkit,
  };
}

const inFolder = (use) => {
  const folder = mkdtempSync(join(tmpdir(), "practice-lab-github-"));
  try {
    return use(
      (name) => ({
        PL_E2E_JSON: join(folder, name + ".json"),
        PLAYWRIGHT_LAST_RUN_OUTPUT_FILE: join(folder, "last-run.json"),
      }),
      folder,
    );
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

/** The Chromium tests of these specs, each with its usual seconds; null when Playwright can't list them. */
function listTests(specs, files) {
  const list = files("list");
  const args = ["--list", "--project=main", ...specs];
  if (!playwright(["pnpm", "exec", "playwright", "test"], args, list))
    return null;
  const times = readHere(TIMES);
  return testsOf(readJson(list.PL_E2E_JSON)).map(({ name }) => ({
    name,
    seconds: times[timeKey(name)] ?? USUAL_SECONDS,
  }));
}

/** Why this failure is a known fault of the site, or undefined. @param {{ name: string, error: string }} failure */
export function knownFault(failure, faults) {
  const fault = faults[timeKey(failure.name)];
  return fault && failure.error.includes(fault.error) ? fault.why : undefined;
}

/** Tests for GitHub, and those only the Mac can judge, with why. */
export function setAside(tests, limits) {
  const why = (t) => {
    const key = timeKey(t.name);
    return limits[key] ?? limits[key.split(" › ")[0] ?? ""];
  };
  return {
    here: tests.filter((t) => !why(t)),
    limits: tests.filter(why).map((t) => ({ name: t.name, why: why(t) })),
  };
}

const output = (name, value) => {
  const line = `${name}=${typeof value === "string" ? value : JSON.stringify(value)}\n`;
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, line);
  else process.stdout.write(line);
};

function plan() {
  const specs = new Map(
    specGroups().map(({ name }) => [
      `tests/e2e/${name}`,
      readFileSync(join(SPECS, name), "utf8"),
    ]),
  );
  const parts = split({ changed: changedFiles(ROOT, "origin/main"), specs });
  const tests = parts.specs.length
    ? inFolder((files) => listTests(parts.specs, files))
    : [];
  if (!tests) return 1;
  const { here, limits } = setAside(tests, readHere(LIMITS));
  const shares = sharesFor(here.reduce((sum, t) => sum + t.seconds, 0));
  console.log(
    `${parts.changed} files changed since main reach ${parts.specs.length + parts.webkit.length} specs: ` +
      `${here.length} tests on ${shares} machines; ${parts.webkit.length} WebKit specs and ${limits.length} tests are the Mac's.`,
  );
  output(
    "shares",
    Array.from({ length: shares }, (_, i) => i + 1),
  );
  output("plan", { ...parts, tests: here.length, limits });
  return 0;
}

function run(share, shares) {
  const started = Date.now();
  return inFolder((files, folder) => {
    const { specs } = JSON.parse(process.env.BROWSER_PLAN ?? "{}");
    const listed = listTests(specs, files);
    if (!listed) return 1;
    const { here } = setAside(listed, readHere(LIMITS));
    const mine = deal(here, shares)[share - 1] ?? [];
    const title = `Machine ${share} of ${shares}`;
    console.log(`\n${title}: ${mine.length} of ${here.length} tests\n`);
    if (!mine.length) return 1; // fewer tests than machines, or none found: a mistake, not a pass
    const listFile = join(folder, "tests.txt");
    writeFileSync(
      listFile,
      mine.map((t) => listLine(t.name)).join("\n") + "\n",
    );
    const suite = ["node", "scripts/e2e-run.mjs"];
    const args = ["--project=main", `--test-list=${listFile}`];

    const ok = playwright(suite, args, files("suite"));
    const report = readJson(files("suite").PL_E2E_JSON);
    const found = testsOf(report);
    const plan = rerunPlan({
      ok,
      report,
      lastRun: readJson(files("suite").PLAYWRIGHT_LAST_RUN_OUTPUT_FILE),
    });
    let failed = found
      .filter((t) => t.status === "unexpected")
      .map((t) => t.name);
    /** @type {string[]} */
    let flaky = [];
    let why = plan.action === "fail" ? plan.why : undefined;
    if (plan.action === "rerun") {
      const again = playwright(suite, [...args, ...RERUN_ARGS], files("rerun"));
      const verdict = rerunVerdict({
        ok: again,
        report: readJson(files("rerun").PL_E2E_JSON),
        count: plan.count,
      });
      failed = verdict.failedAlone;
      flaky = verdict.passedAlone;
      if (!verdict.ok) why = verdict.why;
    }
    // A share that quietly ran fewer tests than it was dealt must not pass.
    if (!why && found.length !== mine.length)
      why = `${found.length} tests ran, not the ${mine.length} dealt (a title with a › in it can't be picked)`;

    const errors = errorsByTest(report);
    const text = summary({
      title,
      seconds: (Date.now() - started) / 1000,
      ran: found.filter((t) => t.status !== "skipped").length,
      skipped: found.filter((t) => t.status === "skipped").length,
      failed,
      flaky,
      why,
      errors,
    });
    console.log("\n" + text);
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
    const first = (name) =>
      (errors.get(name) ?? "").split("\n")[0].slice(0, 400);
    const failures = failed.map((name) => ({ name, error: first(name) }));
    const faults = readHere(KNOWN_FAULTS);
    const onlyKnown =
      failures.length > 0 && failures.every((f) => knownFault(f, faults));
    // One line, for the result step.
    output(`share_${share}`, {
      ran: found.filter((t) => t.status !== "skipped").length,
      skipped: found.filter((t) => t.status === "skipped").map((t) => t.name),
      failed: failures,
      flaky,
      ...(why && { why }),
    });
    // Every failure known: the machine passes, and the answer names them. `why` then only says they failed alone too.
    if (onlyKnown && FAILED_ALONE.test(why ?? "")) return 0;
    return why || failed.length ? 1 : 0;
  });
}

/** rerunVerdict's reason when the only trouble is the failures it lists. */
const FAILED_ALONE = /failed alone too$/;

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The branch's one answer. A machine that said nothing (it stopped, or ran out of time) is a failure, and what
 * wasn't run is always named.
 * @param {ReturnType<typeof split> & { tests: number, limits: { name: string, why: string }[] } | null} plan
 * @param {Record<string, string>} outputs share_N → what machine N reported, as JSON
 * @param {number} shares
 * @param {Record<string, { error: string, why: string }>} [faults]
 * @returns {{ state: "passed" | "failed" | "nothing", text: string }} "nothing": no test ran and none had to here
 */
export function verdict(plan, outputs, shares, faults = {}) {
  if (!plan)
    return {
      state: "failed",
      text: "FAILED before any test ran: the plan step stopped. Its log says why.",
    };
  const reports = Array.from({ length: shares }, (_, i) => {
    const text = outputs[`share_${i + 1}`];
    return text
      ? { share: i + 1, ...JSON.parse(text) }
      : {
          share: i + 1,
          ran: 0,
          skipped: [],
          failed: [],
          flaky: [],
          why: "it gave no report",
        };
  });
  const ran = reports.reduce((sum, r) => sum + r.ran, 0);
  const skipped = reports.flatMap((r) => r.skipped);
  const failures = reports.flatMap((r) => r.failed);
  const known = failures.filter((f) => knownFault(f, faults));
  const failed = failures.filter((f) => !known.includes(f));
  const flaky = reports.flatMap((r) => r.flaky);
  // "1 failed alone too" only repeats the failures listed under it.
  const broken = reports.filter((r) => r.why && !FAILED_ALONE.test(r.why));
  // A test that didn't run must never read as one that passed.
  const uncounted =
    !broken.length && ran + skipped.length !== plan.tests
      ? `The machines account for ${ran + skipped.length} tests, not the ${plan.tests} planned.`
      : "";
  const noneRan = plan.tests > 0 && ran === 0;
  // In the first line, so nobody reads a pass as "all passed".
  const left = [
    plan.webkit.length && plural(plan.webkit.length, "WebKit spec"),
    plan.limits.length && plural(plan.limits.length, "test"),
  ]
    .filter(Boolean)
    .join(" and ");
  const missing = [
    skipped.length && `${plural(skipped.length, "test")} skipped`,
    left && `${left} left for the Mac`,
  ]
    .filter(Boolean)
    .join(", ");
  const lines = [];
  const list = (heading, items) => {
    if (items.length)
      lines.push(
        "",
        `${heading}:`,
        ...items.slice(0, 40).map((i) => `  - ${i}`),
        // GitHub keeps 64 KB of an answer; each machine's own page has its whole list.
        ...(items.length > 40 ? [`  - and ${items.length - 40} more`] : []),
      );
  };
  const bad = failed.length || broken.length || uncounted || noneRan;
  const untested =
    !plan.tests &&
    plan.unmatched.length > 0 &&
    !plan.webkit.length &&
    !plan.limits.length;
  if (failed.length || broken.length)
    lines.push(
      `FAILED: ${plural(failed.length, "test")} failed, of ${ran} run.`,
    );
  else if (noneRan)
    lines.push(
      `FAILED: none of the ${plural(plan.tests, "planned test")} ran.`,
    );
  else if (uncounted) lines.push(`FAILED: ${uncounted}`);
  else if (untested)
    lines.push("NOT TESTED: no browser test names what changed.");
  else if (!plan.tests && !plan.webkit.length && !plan.limits.length)
    lines.push("NOTHING TO RUN: nothing here reaches a browser test.");
  else if (!plan.tests)
    lines.push("NOTHING RUN HERE: only the Mac can run what this reaches.");
  else
    lines.push(
      `PASSED: ${plural(ran - known.length, "test")} on ${plural(shares, "machine")}.${known.length ? ` ${plural(known.length, "known fault")} of the site still failed.` : ""}${missing ? ` Not everything ran: ${missing}.` : ""}`,
    );
  list(
    "Failed",
    failed.map((f) => (f.error ? `${f.name}\n      ${f.error}` : f.name)),
  );
  list(
    "Machines that didn't finish the job",
    broken.map((r) => `${r.share} of ${shares}: ${r.why}`),
  );
  list(
    "Failed, but a known fault of the site and not of this branch",
    known.map((f) => `${f.name}\n      ${knownFault(f, faults)}`),
  );
  list("Passed only when rerun alone", flaky);
  list("Skipped by the tests themselves, so not tested", skipped);
  list("No browser test names these changed files", plan.unmatched);
  if (plan.webkit.length || plan.limits.length) {
    list(
      "Not run here, left for the Mac: WebKit specs",
      plan.webkit.map((s) => s.replace("tests/e2e/", "")),
    );
    list(
      "Not run here, left for the Mac: tests GitHub's machines can't judge",
      limitLines(plan.limits),
    );
    lines.push("", "The Mac's release checks run those.");
  }
  if (plan.broad.length)
    lines.push(
      "",
      `Every spec ran, because this reaches every page: ${plan.broad.slice(0, 5).join(", ")}${plan.broad.length > 5 ? ` and ${plan.broad.length - 5} more` : ""}.`,
    );
  return {
    state: bad || untested ? "failed" : plan.tests ? "passed" : "nothing",
    text: lines.join("\n"),
  };
}

/** The tests left for the Mac, a line for each spec and reason: a whole spec would fill the answer. */
function limitLines(limits) {
  const groups = new Map();
  for (const { name, why } of limits) {
    const key = `${timeKey(name).split(" › ")[0]}\0${why}`;
    groups.set(key, [...(groups.get(key) ?? []), name]);
  }
  return [...groups].map(([key, names]) => {
    const [spec, why] = key.split("\0");
    return `${names.length === 1 ? names[0] : `${spec}, ${names.length} tests`} (${why})`;
  });
}

const LEVELS = { passed: "notice", nothing: "warning", failed: "error" };
/** What `answer` exits with, by the level GitHub gives back. Only a pass is 0; 2 is "no answer to be had". */
export const exitCode = (level) =>
  level === "notice" ? 0 : level === "warning" ? 3 : 1;

/** A workflow command: the text shows on the run's page, in `gh run view`, and to `answer`. */
export const annotation = ({ state, text }) =>
  `::${LEVELS[state]} title=Browser tests::` +
  text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");

function result() {
  const plan = process.env.BROWSER_PLAN
    ? JSON.parse(process.env.BROWSER_PLAN)
    : null;
  const outputs = JSON.parse(process.env.BROWSER_SHARES || "null") ?? {};
  const answer = verdict(
    plan,
    outputs,
    JSON.parse(process.env.SHARES_PLANNED || "[]").length,
    readHere(KNOWN_FAULTS),
  );
  console.log(annotation(answer));
  console.log(answer.text);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      "```text\n" + answer.text + "\n```\n",
    );
  return answer.state === "failed" ? 1 : 0;
}

/**
 * What a commit's check runs say. Pure.
 * @param {{ name: string, id: number, status: string, conclusion: string | null }[]} runs
 * @returns {{ state: "none" | "waiting" | "stopped" } | { state: "done", id: number }}
 */
export function stateOf(runs) {
  const ours = runs.filter((r) => r.name.startsWith("Browser tests: "));
  if (!ours.length) return { state: "none" };
  const result = ours.find((r) => r.name === "Browser tests: result");
  if (
    result?.status === "completed" &&
    ["success", "failure"].includes(result.conclusion ?? "")
  )
    return { state: "done", id: result.id };
  if (ours.some((r) => r.conclusion === "cancelled"))
    return { state: "stopped" };
  return { state: "waiting" };
}

const API = "https://api.github.com/repos/bgoonz/MusicLab/";
/** Reads GitHub through `gh` where it is signed in, else as anyone can: the repository is public. */
async function github(path) {
  const gh = spawnSync("gh", ["api", `repos/bgoonz/MusicLab/${path}`], {
    encoding: "utf8",
  });
  if (gh.status === 0) return { signedIn: true, body: JSON.parse(gh.stdout) };
  const reply = await fetch(API + path);
  if (!reply.ok) throw Error(`GitHub answered ${reply.status} for ${path}`);
  return { signedIn: false, body: await reply.json() };
}

/** Waits for a commit's answer and prints it. Exit 0 passed, 1 failed, 2 no answer to be had, 3 nothing was run. */
async function answer(rev = "HEAD") {
  let commit = rev;
  // A whole id needs nothing from this computer.
  if (!/^[0-9a-f]{40}$/.test(rev))
    try {
      commit = git(process.cwd(), [
        "rev-parse",
        "--verify",
        "--quiet",
        "--end-of-options",
        rev + "^{commit}",
      ]);
    } catch {
      console.log(
        `Browser tests on GitHub: this computer doesn't know ${rev}. Run git fetch, then ask again.`,
      );
      return 2;
    }
  const short = commit.slice(0, 8);
  const started = Date.now();
  for (let said = false; ; ) {
    const { signedIn, body } = await github(
      `commits/${commit}/check-runs?per_page=100`,
    ).catch((error) => ({
      signedIn: false,
      // A commit GitHub doesn't have answers 422.
      body: /answered 422/.test(error.message)
        ? { check_runs: [] }
        : Promise.reject(error),
    }));
    const now = stateOf((await body).check_runs);
    const minutes = (Date.now() - started) / 60_000;
    if (now.state === "done") {
      const { body: notes } = await github(`check-runs/${now.id}/annotations`);
      const note = notes.find((n) => n.title === "Browser tests");
      console.log(
        `Browser tests on GitHub, ${short}:\n${note?.message ?? "no text was left; see the run's page"}`,
      );
      return exitCode(note?.annotation_level);
    }
    if (now.state === "stopped") {
      console.log(
        `Browser tests on GitHub, ${short}: stopped, by a newer push or by hand. No answer for this commit.`,
      );
      return 2;
    }
    if (now.state === "none" && minutes >= 3) {
      console.log(
        `Browser tests on GitHub, ${short}: no run. The commit isn't pushed, its branch isn't claude/..., or it lacks .github/workflows/branch-browser.yml.`,
      );
      return 2;
    }
    if (minutes >= 60) {
      console.log(
        `Browser tests on GitHub, ${short}: still no answer after an hour.`,
      );
      return 2;
    }
    if (!said)
      console.log(
        `Browser tests on GitHub, ${short}: ${now.state === "none" ? "no run yet, looking for three minutes" : "waiting for the answer"}.`,
      );
    said = true;
    // Without a sign-in GitHub allows 60 reads an hour.
    await new Promise((resolve) =>
      setTimeout(resolve, signedIn ? 20_000 : 75_000),
    );
  }
}

async function main([command, ...rest]) {
  if (command === "sort") {
    for (const s of specGroups())
      console.log(
        `${s.group.padEnd(7)} ${s.name}${s.why ? `  (${s.why})` : ""}`,
      );
    return 0;
  }
  if (command === "plan") return plan();
  if (command === "result") return result();
  if (command === "answer") return answer(rest[0]);
  const [share, shares] = rest.map(Number);
  if (command === "run" && share >= 1 && share <= shares)
    return run(share, shares);
  console.error(
    "Use: github-browser.mjs answer [<commit>] | sort | plan | run <share> <shares> | result",
  );
  return 64;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = await main(process.argv.slice(2));
