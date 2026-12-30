// The hosted tests: browser tests of a feature that needs a Worker address (Song Studio's service, the feedback
// form, which gets a stand-in form id with it). The test app has none, so in the
// suite they skip themselves. checks.mjs then runs the ones that did, and only those, in a second small run
// whose app has a stand-in address (E2E_FREE_API, playwright.config.ts). There a skipped test fails the check.
// They are picked from the suite's own report: a test whose skip names E2E_FREE_API. So a new one needs no list,
// and they run whenever their spec does. Pure logic here, for the tests.
import { testsOf } from "./e2e-rerun.mjs";

/** The setting such a test names when it skips. */
export const SETTING = "E2E_FREE_API";

/** `.test` is reserved, so no real server can have this address: the tests answer it (page.route). */
export const HOSTED_API = "https://free.test";

/**
 * @typedef {{ name: string, status: string, file: string, line: number, skips: string[] }} ReportTest
 */

/**
 * The tests that skipped because the app had no Worker address, and what is wrong with that list.
 * @param {any} report the suite's Playwright JSON report
 * @param {Map<string, string>} specs every spec's text, by its path from the repository's root
 * @returns {{ tests: ReportTest[], args: string[], why?: string }}
 *   args: Playwright's arguments that run just these; why: the check must fail, and the reason
 */
export function hostedTests(report, specs) {
  const all = testsOf(report);
  const tests = all.filter(
    (t) =>
      t.status === "skipped" && t.skips.some((why) => why.includes(SETTING)),
  );
  const args = [...new Set(tests.map((t) => `${t.file}:${t.line}`))];
  // A spec that names the setting has such tests. None found means their skip's words changed, or the app had an
  // address after all: say so, or they would go quiet again.
  const ran = new Set(all.map((t) => t.file));
  const found = new Set(tests.map((t) => t.file));
  const lost = [...specs]
    .filter(([, text]) => text.includes(SETTING))
    .map(([path]) => path.replace(/^tests\/e2e\//, ""))
    .filter((file) => ran.has(file) && !found.has(file));
  return {
    tests,
    args,
    ...(lost.length && {
      why: `${lost.join(", ")} names ${SETTING}, but no test there skipped for want of it`,
    }),
  };
}

/**
 * Of the hosted tests, those the hosted run didn't really run: skipped again, or not in its report.
 * @param {any} report the hosted run's JSON report
 * @param {ReportTest[]} wanted
 */
export function notRun(report, wanted) {
  const ran = new Set(
    testsOf(report)
      .filter((t) => t.status !== "skipped")
      .map((t) => t.name),
  );
  return wanted.map((t) => t.name).filter((name) => !ran.has(name));
}
