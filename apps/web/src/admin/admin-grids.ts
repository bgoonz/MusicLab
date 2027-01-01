import type { Counter } from "../services/analytics/analytics";
import type { BenchRun, BenchSetup } from "./models/bench-config";

/**
 * Rows for the admin dashboard's grids, as plain functions (tested in admin-grids.test.ts). The
 * grids themselves are in AdminGrids.tsx.
 */

export type DayCounts = Partial<Record<Counter, number>> & { day: string };

/** One line of the "Last 30 days" grid. */
export interface TotalRow {
  id: string;
  group: string;
  measure: string;
  count: number | string;
  share: string;
}

export const share = (part: number, whole: number) =>
  whole ? `${Math.round((part / whole) * 100)}%` : "–";

export function sumDays(
  days: DayCounts[],
  counters: readonly Counter[],
): Record<Counter, number> {
  const sum = {} as Record<Counter, number>;
  for (const key of counters)
    sum[key] = days.reduce((n, d) => n + (d[key] ?? 0), 0);
  return sum;
}

/** The four key/value blocks the Analytics section used to show, as one grid's rows. */
export function analyticsTotals(t: Record<Counter, number>): TotalRow[] {
  const row = (
    group: string,
    measure: string,
    count: number | string,
    part = "",
  ): TotalRow => ({
    id: `${group}:${measure}`,
    group,
    measure,
    count,
    share: part,
  });
  return [
    row("Visits", "Visits", t.visits),
    row("Visits", "Search", t.visits_search, share(t.visits_search, t.visits)),
    row("Visits", "Social", t.visits_social, share(t.visits_social, t.visits)),
    row("Visits", "Direct", t.visits_direct, share(t.visits_direct, t.visits)),
    row(
      "Visits",
      "Other sites",
      t.visits_other,
      share(t.visits_other, t.visits),
    ),
    row("Landing page", "Home", t.land_home, share(t.land_home, t.visits)),
    row(
      "Landing page",
      "Practice pages",
      t.land_practice,
      share(t.land_practice, t.visits),
    ),
    row(
      "Landing page",
      "Community",
      t.land_community,
      share(t.land_community, t.visits),
    ),
    row("Landing page", "Other", t.land_other, share(t.land_other, t.visits)),
    row(
      "Practice",
      "Tools opened",
      t.tool_opened,
      share(t.tool_opened, t.visits),
    ),
    row("Practice", "Routines started", t.routine_started),
    row(
      "Practice",
      "Sessions finished",
      t.session_completed,
      t.routine_started
        ? `${share(t.session_completed, t.routine_started)} of started`
        : "",
    ),
    row("Coming back", "First practice", t.practice_first),
    row(
      "Coming back",
      "Practiced again on days 2 to 7",
      t.practice_return_d2_7,
      share(t.practice_return_d2_7, t.practice_first),
    ),
    row(
      "Coming back",
      "Practiced again on days 8 to 28",
      t.practice_return_w2_4,
      share(t.practice_return_w2_4, t.practice_first),
    ),
    row("Failures", "Tool errors", t.tool_error),
    row("Failures", "Sound didn't start", t.sound_not_started),
    row("Failures", "Microphone couldn't open", t.mic_failed),
    row("Failures", "Microphone refused (not a failure)", t.mic_denied),
    row("AI generation", "Builds started", t.gen_started),
    row(
      "AI generation",
      "Finished",
      t.gen_completed,
      share(t.gen_completed, t.gen_started),
    ),
    row(
      "AI generation",
      "Failed",
      t.gen_failed,
      share(t.gen_failed, t.gen_started),
    ),
    // Saved and running with no errors (workshop/build/delivery.ts); counted from 10 Dec 2026, so older days
    // show 0. An automatic fix is its own start, so this is a share of starts, not of first requests.
    row(
      "AI generation",
      "Delivered (saved and running)",
      t.gen_delivered,
      share(t.gen_delivered, t.gen_started),
    ),
    row(
      "AI generation",
      "Stopped before delivery",
      t.gen_delivery_failed,
      share(t.gen_delivery_failed, t.gen_started),
    ),
    row(
      "AI generation",
      "Average time",
      t.gen_completed
        ? `${Math.round(t.gen_ms / t.gen_completed / 1000)} s`
        : "–",
    ),
    row(
      "AI generation",
      "Reported cost",
      `$${(t.gen_cost_micro_usd / 1e6).toFixed(2)}`,
    ),
    row("AI generation", "Lessons cleaned up", t.lesson_cleaned),
  ];
}

/** Counters shown per day, in column order. */
export const DAY_COLUMNS: [Counter, string][] = [
  ["visits", "Visits"],
  ["visits_search", "Search"],
  ["visits_social", "Social"],
  ["visits_direct", "Direct"],
  ["tool_opened", "Tools opened"],
  ["routine_started", "Routines"],
  ["session_completed", "Sessions"],
  ["gen_started", "Builds"],
  ["gen_completed", "Built"],
  ["gen_failed", "Failed"],
  ["gen_delivered", "Delivered"],
];

export type DayRow = { day: string } & Record<Counter, number>;

/** Every day, newest first, with missing counters as 0 so they sort as numbers. */
export function dayRows(
  days: DayCounts[],
  counters: readonly Counter[],
): DayRow[] {
  return [...days]
    .sort((a, b) => b.day.localeCompare(a.day))
    .map((d) => {
      const row = { day: d.day } as DayRow;
      for (const key of counters) row[key] = d[key] ?? 0;
      return row;
    });
}

/** One model setup's totals in a comparison run. */
export interface BenchTotal {
  setup: BenchSetup;
  ok: number;
  total: number;
  seconds: number | null;
  cost: number;
  out: number | null;
  fixed: number;
  score: number | null;
}

export function benchTotals(
  run: Pick<BenchRun, "setups" | "results">,
): BenchTotal[] {
  return run.setups.map((setup) => {
    const list = run.results.filter((r) => r.setupId === setup.id);
    const ok = list.filter((r) => r.ok);
    const scored = list.filter((r) => typeof r.score === "number");
    return {
      setup,
      ok: ok.length,
      total: list.length,
      seconds: ok.length
        ? ok.reduce((n, r) => n + r.seconds, 0) / ok.length
        : null,
      cost: list.reduce((n, r) => n + (r.usage?.cost ?? 0), 0),
      out: ok.length
        ? ok.reduce((n, r) => n + (r.usage?.completionTokens ?? 0), 0) /
          ok.length
        : null,
      fixed: ok.filter((r) => r.attempts > 1).length,
      score: scored.length
        ? scored.reduce((n, r) => n + r.score!, 0) / scored.length
        : null,
    };
  });
}

/** Shorter text for a grid cell; the whole message opens under the grid. */
export const clip = (text: string, max = 90) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;
