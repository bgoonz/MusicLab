// The speed budgets of the professional tool plan's bar ("Speed"), and the pure checks against them.
// scripts/measure-home-js.mjs and scripts/measure-ready.ts measure; this decides pass or fail.

/** Homepage JavaScript, Brotli, everything the page loads including idle loads (docs/plans/performance-next.md). */
export const HOME_JS_BUDGET_KIB = 300;

/** A daily-five page has its Play button enabled this soon after navigation, on the slowed phone profile. */
export const READY_BUDGET_MS = 2500;

const KIB = 1024;

/**
 * @param {{ file: string, bytes: number }[]} scripts each distinct script the page loaded, Brotli bytes
 * @param {number} [budgetKiB]
 */
export function judgeHomeJs(scripts, budgetKiB = HOME_JS_BUDGET_KIB) {
  const bytes = scripts.reduce((sum, script) => sum + script.bytes, 0);
  const kib = bytes / KIB;
  return {
    bytes,
    kib,
    budgetKiB,
    ok: bytes <= budgetKiB * KIB,
    /** KiB over the budget; 0 when it passes. */
    overKiB: Math.max(0, kib - budgetKiB),
    largest: [...scripts].sort((a, b) => b.bytes - a.bytes).slice(0, 5),
  };
}

/** @param {number[]} values */
export function median(values) {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Each page's median of its runs against the budget. A page that never got ready (a null run) fails.
 * @param {{ page: string, runs: (number | null)[] }[]} pages milliseconds from navigation to ready
 * @param {number} [budgetMs]
 */
export function judgeReady(pages, budgetMs = READY_BUDGET_MS) {
  const results = pages.map(({ page, runs }) => {
    const measured = runs.filter((run) => run !== null);
    const never = measured.length < runs.length || measured.length === 0;
    const middle = never ? null : median(measured);
    return {
      page,
      medianMs: middle,
      worstMs: measured.length ? Math.max(...measured) : null,
      ok: !never && middle <= budgetMs,
    };
  });
  return { budgetMs, results, ok: results.every((result) => result.ok) };
}

/**
 * Catch the idle Firestore bundle competing with the frame again, or a broken repeat-visit cache.
 * Limits based on the seven practice routes on 19 Dec. Independent of the 2.5 s product goal.
 * @param {{readyMs: number | null, transferBytes: number}[]} runs
 * @param {boolean} warm
 */
export function judgeTransfer(runs, warm) {
  const limitKiB = warm ? 32 : 820;
  return {
    limitKiB,
    ok:
      runs.length > 0 &&
      runs.every(
        (run) => run.readyMs !== null && run.transferBytes <= limitKiB * KIB,
      ),
  };
}
