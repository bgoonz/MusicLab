// Rerun a browser suite's failures alone (20 Dec): under load a few tests time out that pass alone (the
// "rerun alone before judging" rule in docs/gotchas/testing.md, done by hand until now). checks.mjs runs the
// suite with Playwright's JSON report and last-run file, then, if only tests failed, reruns just those with
// one worker and no retries (`--last-failed`). The check passes when every one passes alone, and records
// them as flaky under load. A test that fails alone still fails the check. Pure logic here, for the tests.

/** The most failures worth rerunning one at a time; more is a real break, not load. */
export const MAX_RERUN = 30;

/** The arguments that rerun the last run's failures alone. */
export const RERUN_ARGS = ["--last-failed", "--workers=1", "--retries=0"];

/**
 * Every test in a Playwright JSON report, with a readable name and its status
 * ("expected", "unexpected", "flaky" or "skipped"), where it is, and why it skipped.
 * @returns {{ name: string, status: string, file: string, line: number, skips: string[] }[]}
 */
export function testsOf(report) {
  const out = [];
  const walk = (suite, path) => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests ?? [])
        out.push({
          name:
            `${spec.file}:${spec.line} › ${[...path, spec.title].join(" › ")}` +
            (test.projectName ? ` [${test.projectName}]` : ""),
          status: test.status,
          file: spec.file,
          line: spec.line,
          skips: (test.annotations ?? [])
            .filter((a) => a.type === "skip")
            .map((a) => String(a.description ?? "")),
        });
    for (const child of suite.suites ?? []) walk(child, [...path, child.title]);
  };
  // A file's own suite is named after the file, which the name already gives.
  for (const file of report?.suites ?? []) walk(file, []);
  return out;
}

/** A report's errors outside any test (server start, setup, a broken spec file). */
const errorsOf = (report) =>
  (report?.errors ?? []).map((e) => String(e.message ?? e.value ?? "error").split("\n")[0]);

/**
 * After the suite: pass, fail, or rerun the failures alone.
 * @param {{ ok: boolean, report: any, lastRun: { status?: string, failedTests?: string[] } | null, max?: number }} run
 * @returns {{ action: "pass" } | { action: "fail", why: string } | { action: "rerun", count: number, failed: string[] }}
 */
export function rerunPlan({ ok, report, lastRun, max = MAX_RERUN }) {
  if (ok) return { action: "pass" };
  if (!report || !lastRun) return { action: "fail", why: "the suite left no test report, so nothing to rerun" };
  const errors = errorsOf(report);
  if (errors.length) return { action: "fail", why: `errors outside the tests: ${errors[0]}` };
  if (lastRun.status !== "failed")
    return { action: "fail", why: `the suite ended ${lastRun.status ?? "without a status"}, not with failed tests` };
  const count = lastRun.failedTests?.length ?? 0;
  if (count === 0) return { action: "fail", why: "the suite failed with no failed test to rerun" };
  if (count > max)
    return { action: "fail", why: `${count} tests failed, more than ${max} to rerun alone: not just load` };
  const failed = testsOf(report)
    .filter((t) => t.status === "unexpected")
    .map((t) => t.name);
  return { action: "rerun", count, failed };
}

/**
 * After the rerun: the check passes only when every rerun test passed alone, and the rerun ran exactly the
 * tests that failed (a missing last-run file would make --last-failed run everything).
 * @param {{ ok: boolean, report: any, count: number }} rerun count: tests the first run listed as failed
 * @returns {{ ok: boolean, passedAlone: string[], failedAlone: string[], why?: string }}
 */
export function rerunVerdict({ ok, report, count }) {
  const tests = testsOf(report);
  const passedAlone = tests.filter((t) => t.status === "expected").map((t) => t.name);
  const failedAlone = tests.filter((t) => t.status !== "expected").map((t) => t.name);
  if (!report) return { ok: false, passedAlone, failedAlone, why: "the rerun left no test report" };
  const errors = errorsOf(report);
  if (errors.length) return { ok: false, passedAlone, failedAlone, why: `errors outside the tests: ${errors[0]}` };
  if (tests.length !== count)
    return { ok: false, passedAlone, failedAlone, why: `the rerun ran ${tests.length} tests, not the ${count} that failed` };
  if (failedAlone.length)
    return { ok: false, passedAlone, failedAlone, why: `${failedAlone.length} failed alone too` };
  if (!ok) return { ok: false, passedAlone, failedAlone, why: "the rerun failed" };
  return { ok: true, passedAlone, failedAlone };
}
