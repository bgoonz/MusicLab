// The browser tests on GitHub's machines (.github/workflows/browser-trial.yml, a trial:
// docs/proposals/release-tests-on-github.md). It sorts the specs, deals their tests out to several machines
// by how long each takes, and runs one machine's share.
//   node scripts/github-browser.mjs sort            which spec belongs where, and why
//   node scripts/github-browser.mjs run <plain|sound> <share>/<shares>
// A share is judged the way checks.mjs judges the Mac's suite: its failures are rerun alone, once.
// It decides nothing about a release: scripts/land.mjs never reads it.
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
import { opensWebkit } from "./e2e-workers.mjs";

const ROOT = join(import.meta.dirname, "..");
const SPECS = join(ROOT, "tests/e2e");

/**
 * What marks a spec as one about sound, the clock, the microphone or timing. A word in the file is enough,
 * wherever it stands: the mistake it makes is keeping a harmless spec on the Mac.
 */
const SOUND =
  /\b(?:AudioContext|AnalyserNode|createAnalyser|getChannelData|getUserMedia|currentTime|performance\.now|onBeat|looper|[Mm]icrophone)\b|\blab\.(?:sound|clock|mic)\b/;

/**
 * Where a spec belongs.
 * - "webkit": the Mac only. WebKit on Linux is not Safari's.
 * - "sound": the Mac, until the trial shows a shared Linux machine keeps time well enough.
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

/** Seconds for a test that isn't in github-browser-times.json, which lists only those of 8 s or more. */
export const USUAL_SECONDS = 2.5;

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

function run(group, share, shares) {
  const started = Date.now();
  const folder = mkdtempSync(join(tmpdir(), "practice-lab-github-"));
  const files = (name) => ({
    PL_E2E_JSON: join(folder, name + ".json"),
    PLAYWRIGHT_LAST_RUN_OUTPUT_FILE: join(folder, "last-run.json"),
  });
  try {
    const specs = specGroups()
      .filter((s) => s.group === group)
      .map((s) => `tests/e2e/${s.name}`);
    const list = files("list");
    if (
      !playwright(
        ["pnpm", "exec", "playwright", "test"],
        ["--list", "--project=main", ...specs],
        list,
      )
    )
      return 1;
    const times = readJson(
      join(import.meta.dirname, "github-browser-times.json"),
    );
    const tests = testsOf(readJson(list.PL_E2E_JSON)).map(({ name }) => ({
      name,
      seconds: times[timeKey(name)] ?? USUAL_SECONDS,
    }));
    const mine = deal(tests, shares)[share - 1] ?? [];
    const title = `${group}, share ${share} of ${shares}`;
    console.log(`\n${title}: ${mine.length} of ${tests.length} tests\n`);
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
    return why || failed.length ? 1 : 0;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function main([command, group, part]) {
  if (command === "sort") {
    for (const s of specGroups())
      console.log(
        `${s.group.padEnd(7)} ${s.name}${s.why ? `  (${s.why})` : ""}`,
      );
    return 0;
  }
  const [, share, shares] =
    /^(\d+)\/(\d+)$/.exec(part ?? "")?.map(Number) ?? [];
  if (
    command === "run" &&
    (group === "plain" || group === "sound") &&
    share >= 1 &&
    share <= shares
  )
    return run(group, share, shares);
  console.error(
    "Use: github-browser.mjs sort | run <plain|sound> <share>/<shares>",
  );
  return 64;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = main(process.argv.slice(2));
