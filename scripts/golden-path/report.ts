/** The after-deploy check's words: what passed, what failed, and one line for the session's log file. */
import type { BrowserName, PageResult } from "./check";

export interface BrowserRun {
  browser: BrowserName;
  /** Why this browser was not run (not installed); no results then. */
  skipped?: string;
  results: PageResult[];
}

export interface Run {
  site: string;
  /** Commits the live markers name. */
  app: string;
  sandbox: string;
  when: string;
  /** Why not every page was checked, while the run is going or after it was stopped. */
  unfinished?: string;
  browsers: BrowserRun[];
}

export function passed(run: Run): boolean {
  const checked = run.browsers.filter((b) => !b.skipped);
  return (
    !run.unfinished &&
    checked.length > 0 &&
    checked.every((b) => b.results.length > 0 && b.results.every((r) => r.ok))
  );
}

export function resultLine(result: PageResult): string {
  const ready =
    result.readyMs === null ? "never ready" : `ready ${result.readyMs} ms`;
  const note = result.retried
    ? `  [passed on the second try; first: ${result.note}]`
    : result.note
      ? `  [${result.note}]`
      : "";
  return `${result.ok ? "ok  " : "FAIL"}  ${result.name.padEnd(20)} ${ready.padEnd(14)} ${result.detail}${note}`;
}

/** "Golden path 2026-12-11 21:40 UTC: 21/21 passed (chromium, webkit, firefox), app abc1234, sandbox def5678." */
export function summary(run: Run): string {
  const checked = run.browsers.filter((b) => !b.skipped);
  const all = checked.flatMap((b) =>
    b.results.map((r) => ({ ...r, browser: b.browser })),
  );
  const failed = all.filter((r) => !r.ok);
  const skipped = run.browsers.filter((b) => b.skipped).map((b) => b.browser);
  const counted = `${all.length - failed.length}/${all.length} passed`;
  const list = (results: typeof all) =>
    results.map((r) => `${r.name} in ${r.browser}`).join(", ");
  const retried = all.filter((r) => r.ok && r.retried);
  const unchecked = all.filter((r) => r.ok && r.unchecked);
  return (
    `Golden path ${run.when}: ${counted} (${checked.map((b) => b.browser).join(", ") || "no browser"}), app ${run.app}, sandbox ${run.sandbox}.` +
    (failed.length ? ` FAILED: ${list(failed)}.` : "") +
    (retried.length ? ` Only on the second try: ${list(retried)}.` : "") +
    (unchecked.length ? ` Play not checked: ${list(unchecked)}.` : "") +
    (skipped.length ? ` Not run: ${skipped.join(", ")}.` : "") +
    (run.unfinished ? ` NOT FINISHED: ${run.unfinished}.` : "")
  );
}

export function markdown(run: Run): string {
  const sections = run.browsers.map((b) =>
    b.skipped
      ? `## ${b.browser}\n\nNot run: ${b.skipped}\n`
      : `## ${b.browser}\n\n\`\`\`\n${b.results.map(resultLine).join("\n")}\n\`\`\`\n`,
  );
  return [
    `# Golden path: ${run.site}`,
    `${run.when}, app ${run.app}, sandbox ${run.sandbox}. ${run.unfinished ? "NOT FINISHED." : passed(run) ? "Passed." : "FAILED."}`,
    ...sections,
    summary(run),
    "",
  ].join("\n\n");
}
