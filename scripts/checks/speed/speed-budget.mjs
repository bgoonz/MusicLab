// The speed budgets of the professional tool plan's bar ("Speed"), and the pure checks against them.
// scripts/checks/speed/measure-home-js.mjs and scripts/checks/speed/measure-ready.ts measure; this decides pass or fail.

/** 212 KiB on 29 December 2026; the goal was 300. Homepage JavaScript, Brotli, everything the page loads including idle loads (docs/plans/code/performance-next.md). */
export const HOME_JS_BUDGET_KIB = 225;

/** The goal is 2.5 s; the slowest entry took 2.3 on 29 December 2026. A daily-five page has its Play button enabled this soon after navigation, on the slowed phone profile. */
export const READY_BUDGET_MS = 2400;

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
 * What a page may download before its tool can be played, a little over the largest of the seven practice entries on
 * 29 December 2026 (309, 591 and 12 KiB). Bytes are the same on a busy Mac, so the release checks hold to these.
 */
export const TRANSFER_BUDGET_KIB = {
  /** A first visit whose page starts the tool before the app (apps/web/head-start.js). */
  first: 330,
  /** A first visit in a browser that can't hand a running tool over: Safari. */
  safari: 620,
  /** A repeat visit with everything cached. */
  warm: 32,
};

/**
 * @param {{readyMs: number | null, transferBytes: number}[]} runs
 * @param {keyof typeof TRANSFER_BUDGET_KIB} visit
 */
export function judgeTransfer(runs, visit) {
  const limitKiB = TRANSFER_BUDGET_KIB[visit];
  return {
    limitKiB,
    ok:
      runs.length > 0 &&
      runs.every(
        (run) => run.readyMs !== null && run.transferBytes <= limitKiB * KIB,
      ),
  };
}
