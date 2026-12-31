// Build reliability, "Find where builds stop" (docs/plans/ai-and-money/build-reliability.md; A25 in
// docs/human-tasks.md): the before/after comparison from aggregate numbers only.
//
//   npx tsx scripts/bench/a25-compare.ts --sql --since 2026-12-08 [--now <ISO time>]
//       prints the three read-only D1 queries with their window filled in (run each once, by hand or by
//       a session Bryan allowed, with `wrangler d1 execute practice-lab-free --remote --json --command`)
//   npx tsx scripts/bench/a25-compare.ts --input <numbers.json> [--out <file.md>]
//       prints the comparison: browser and server denominators kept apart, missing days and small
//       samples flagged
//
// The input file (every part optional; a missing part is reported as missing, never as zero):
//   { "timezone": "UTC", "since": "2026-12-08", "until": "2026-12-16", "deliverySince": "2026-12-11",
//     "counters": [{ "day": "2026-12-08", "gen_started": 3, "gen_completed": 2, "gen_failed": 1,
//                    "gen_delivered": 0, "gen_delivery_failed": 0 }],
//     "d1": { "window": "…", "freeRuns": [query 1 rows], "runResults": [query 2 rows],
//             "creditHolds": [query 3 rows] },
//     "ga4": { "builds": [{ "event": "build_start", "mode": "create", "source": "free", "count": 4 }],
//              "failedByReason": [{ "reason": "busy", "count": "<5" }],
//              "delivered": [{ "mode", "source", "path", "step", "count" }],
//              "deliveryFailed": [{ "stage", "next", "step", "count" }] } }
// A count may be "<5", as the investigation allows for small cells.
import { readFileSync, writeFileSync } from "node:fs";

/** The three queries, exactly as docs/investigations/03-build-quality.md lists them (a test checks). */
export const A25_QUERIES = {
  freeRuns: `SELECT kind, model, ok, error IS NULL AS no_error, COUNT(*) AS n,
       SUM(finished_at IS NULL AND started_at < :now_ms - 900000) AS stranded,
       ROUND(AVG(finished_at - started_at) / 1000.0) AS avg_s, SUM(cost_micro) AS cost_micro
FROM free_runs WHERE started_at >= :since_ms GROUP BY kind, model, ok, no_error;`,
  runResults: `SELECT status, paid, error_code, COUNT(*) AS n, SUM(result IS NOT NULL) AS with_result,
       SUM(status = 'running' AND started_at < :now_ms - 900000) AS unresolved
FROM run_results WHERE started_at >= :since_ms GROUP BY status, paid, error_code;`,
  creditHolds: `SELECT outcome, failure_reason, COUNT(*) AS n,
       SUM(settled_at IS NULL AND created_at < :now_ms - 3600000) AS unsettled
FROM credit_holds WHERE created_at >= :since_ms GROUP BY outcome, failure_reason;`,
} as const;

/** The 7 December baseline (docs/archive/plans/ai-builds/build-reliability.md): two windows, two denominators. */
export const BASELINE = {
  browser: {
    started: 48,
    completed: 26,
    failed: 14,
    neither: 8,
    window: "30 days to 7 Dec",
  },
  server: {
    runs: 37,
    stranded: 7,
    window: "every run to 7 Dec (20 free runs, 17 holds)",
  },
  target: 0.05,
} as const;

/** Under this many in a denominator, a rate is flagged as a small sample. */
export const SMALL = 30;

export type Count = number | "<5";

export interface CounterDay {
  day: string;
  gen_started?: Count;
  gen_completed?: Count;
  gen_failed?: Count;
  gen_delivered?: Count;
  gen_delivery_failed?: Count;
}

export interface A25Input {
  timezone?: string;
  since?: string;
  until?: string;
  deliverySince?: string;
  counters?: CounterDay[];
  d1?: {
    window?: string;
    freeRuns?: {
      kind: string;
      model: string | null;
      ok: number | null;
      no_error: number;
      n: number;
      stranded: number | null;
      avg_s: number | null;
      cost_micro: number | null;
    }[];
    runResults?: {
      status: string;
      paid: number;
      error_code: string | null;
      n: number;
      with_result: number | null;
      unresolved: number | null;
    }[];
    creditHolds?: {
      outcome: string | null;
      failure_reason: string | null;
      n: number;
      unsettled: number | null;
    }[];
  };
  ga4?: {
    builds?: { event: string; mode?: string; source?: string; count: Count }[];
    failedByReason?: { reason: string; count: Count }[];
    delivered?: {
      mode?: string;
      source?: string;
      path?: string;
      step?: string;
      count: Count;
    }[];
    deliveryFailed?: {
      stage?: string;
      next?: string;
      step?: string;
      count: Count;
    }[];
  };
}

/** A sum where "<5" cells make a range. */
export interface Range {
  low: number;
  high: number;
}
export const sum = (counts: (Count | undefined)[]): Range =>
  counts.reduce<Range>(
    (r, c) =>
      c === undefined
        ? r
        : c === "<5"
          ? { low: r.low + 1, high: r.high + 4 }
          : { low: r.low + c, high: r.high + c },
    { low: 0, high: 0 },
  );
const show = (r: Range) =>
  r.low === r.high ? `${r.low}` : `${r.low}–${r.high}`;

/** Wilson 95% interval for k of n (NIST's recommended interval for a proportion). */
export function wilson(k: number, n: number): [number, number] {
  if (n === 0) return [0, 1];
  const z = 1.96;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
/** "14 of 48 = 29.2% (95% 18.3–43.2%)", with a flag for a small or uncertain denominator. */
export function rate(k: Range, n: Range, flags: string[], what: string) {
  if (n.high === 0) {
    flags.push(`${what}: no denominator (0 or missing).`);
    return "no data";
  }
  if (k.low !== k.high || n.low !== n.high)
    flags.push(`${what}: a "<5" cell makes the count a range.`);
  if (n.low < SMALL)
    flags.push(`${what}: small sample (${show(n)} < ${SMALL}).`);
  const [lo, hi] = wilson(k.low, n.low || 1);
  return `${show(k)} of ${show(n)} = ${pct(k.low / (n.low || 1))} (95% ${pct(lo)}–${pct(hi)})`;
}

/** Every day from `since` to `until`, inclusive (YYYY-MM-DD, UTC days). */
export function daysBetween(since: string, until: string) {
  const out: string[] = [];
  for (
    let t = Date.parse(`${since}T00:00:00Z`);
    t <= Date.parse(`${until}T00:00:00Z`);
    t += 86_400_000
  )
    out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export function compare(input: A25Input): string {
  const flags: string[] = [];
  const out: string[] = [
    "# A25: where builds stop, after the 7 December guards",
    "",
  ];
  out.push(
    `Window: ${input.since ?? "?"} to ${input.until ?? "?"} (full days), timezone ${input.timezone ?? "not given"}. Delivery events from ${input.deliverySince ?? "?"}.`,
  );
  if (!input.timezone)
    flags.push(
      "The reporting timezone isn't given (GA4 and the counters may differ).",
    );

  // --- Browser: Firestore daily counters (Admin → Growth) ---
  out.push(
    "",
    "## Browser (daily counters; auto-fixes included in starts)",
    "",
  );
  const counters = input.counters ?? [];
  if (!counters.length) {
    out.push("Missing: no daily counters were given.");
    flags.push("Daily counters missing: no browser failure rate.");
  } else {
    if (input.since && input.until) {
      const have = new Set(counters.map((c) => c.day));
      const missing = daysBetween(input.since, input.until).filter(
        (d) => !have.has(d),
      );
      if (missing.length)
        flags.push(`Days missing from the counters: ${missing.join(", ")}.`);
      const outside = counters.filter(
        (c) => c.day < input.since! || c.day > input.until!,
      );
      if (outside.length)
        flags.push(
          `Counter days outside the window were left out: ${outside.map((c) => c.day).join(", ")}.`,
        );
    }
    const inWindow = counters.filter(
      (c) =>
        (!input.since || c.day >= input.since) &&
        (!input.until || c.day <= input.until),
    );
    const started = sum(inWindow.map((c) => c.gen_started));
    const completed = sum(inWindow.map((c) => c.gen_completed));
    const failed = sum(inWindow.map((c) => c.gen_failed));
    const neither = {
      low: Math.max(0, started.low - completed.high - failed.high),
      high: Math.max(0, started.high - completed.low - failed.low),
    };
    const b = BASELINE.browser;
    out.push(
      "| | Baseline (" + b.window + ") | After |",
      "| --- | --- | --- |",
      `| Started | ${b.started} | ${show(started)} |`,
      `| Completed | ${b.completed} | ${show(completed)} |`,
      `| Failed | ${b.failed} (29.2%) | ${rate(failed, started, flags, "Browser failure rate")} |`,
      `| Neither (cancelled, tab closed, still open) | ${b.neither} | ${rate(neither, started, [], "Neither")} |`,
    );
    const failRate = failed.low / (started.low || 1);
    out.push(
      "",
      started.low === 0
        ? "No builds started in the window."
        : failRate < BASELINE.target
          ? `The browser failure rate is under the ${pct(BASELINE.target)} estimate.`
          : `The browser failure rate is not under the ${pct(BASELINE.target)} estimate.`,
    );
    const deliveryDays = inWindow.filter(
      (c) => !input.deliverySince || c.day >= input.deliverySince,
    );
    const dStarted = sum(deliveryDays.map((c) => c.gen_started));
    const delivered = sum(deliveryDays.map((c) => c.gen_delivered));
    const dFailed = sum(deliveryDays.map((c) => c.gen_delivery_failed));
    if (deliveryDays.some((c) => c.gen_delivered !== undefined)) {
      out.push(
        "",
        `From ${input.deliverySince ?? "the window's start"}: delivered (saved, running 2 s) ${rate(delivered, dStarted, flags, "Delivered per start")}; stopped before delivery (terminal) ${show(dFailed)}. A save failure also counts in gen_failed for the same request.`,
      );
    } else
      flags.push(
        "Delivery counters (gen_delivered, gen_delivery_failed) missing.",
      );
  }

  // --- Server: D1 (hosted runs only; own-key builds never reach it) ---
  out.push("", "## Server (D1: hosted runs only, a separate denominator)", "");
  const d1 = input.d1;
  if (!d1) {
    out.push("Missing: the three D1 queries weren't run.");
    flags.push("D1 results missing: no server stranded rate.");
  } else {
    if (d1.window) out.push(`Query window: ${d1.window}.`, "");
    const runs = d1.freeRuns ?? [];
    const runN = runs.reduce((s, r) => s + r.n, 0);
    const stranded = runs.reduce((s, r) => s + (r.stranded ?? 0), 0);
    const failedRuns = runs
      .filter((r) => r.ok === 0)
      .reduce((s, r) => s + r.n, 0);
    const holds = d1.creditHolds ?? [];
    const holdN = holds.reduce((s, r) => s + r.n, 0);
    const unsettled = holds.reduce((s, r) => s + (r.unsettled ?? 0), 0);
    const expired = holds
      .filter((r) => r.outcome === "expired")
      .reduce((s, r) => s + r.n, 0);
    const failedHolds = holds
      .filter((r) => r.outcome === "failed")
      .reduce((s, r) => s + r.n, 0);
    const noReason = holds
      .filter((r) => r.outcome === "failed" && !r.failure_reason)
      .reduce((s, r) => s + r.n, 0);
    if (noReason)
      flags.push(
        `${noReason} failed paid hold(s) have no failure_reason: only upstream (OpenRouter) failures record one, so the cause isn't visible in D1.`,
      );
    const one = (n: number): Range => ({ low: n, high: n });
    const bs = BASELINE.server;
    out.push(
      "| | Baseline (" + bs.window + ") | After |",
      "| --- | --- | --- |",
      `| Server runs (free runs + paid holds) | ${bs.runs} | ${runN + holdN} |`,
      `| Stranded or never settled | ${bs.stranded} (18.9%) | ${rate(one(stranded + unsettled + expired), one(runN + holdN), flags, "Server stranded rate")} |`,
      `| Free runs that failed | 2 (of 20, both timed out) | ${rate(one(failedRuns), one(runN), [], "Free run failures")} |`,
      `| Paid holds failed (charged nothing) | 1 (of 17) | ${rate(one(failedHolds), one(holdN), [], "Paid hold failures")} |`,
      `| Paid holds expired / unsettled | 4 / – (of 17) | ${expired} / ${unsettled} (of ${holdN}) |`,
    );
    const byKind = new Map<
      string,
      { n: number; failed: number; stranded: number }
    >();
    for (const r of runs) {
      const k = byKind.get(r.kind) ?? { n: 0, failed: 0, stranded: 0 };
      k.n += r.n;
      k.failed += r.ok === 0 ? r.n : 0;
      k.stranded += r.stranded ?? 0;
      byKind.set(r.kind, k);
    }
    if (byKind.size)
      out.push(
        "",
        "Free runs by kind: " +
          [...byKind]
            .map(
              ([kind, k]) =>
                `${kind} ${k.n} (failed ${k.failed}, stranded ${k.stranded})`,
            )
            .join("; ") +
          ".",
      );
    const rr = d1.runResults ?? [];
    if (rr.length) {
      const status = new Map<string, number>();
      for (const r of rr)
        status.set(r.status, (status.get(r.status) ?? 0) + r.n);
      const unresolved = rr.reduce((s, r) => s + (r.unresolved ?? 0), 0);
      const codes = rr
        .filter((r) => r.error_code)
        .map((r) => `${r.error_code} ${r.n}`)
        .join(", ");
      out.push(
        "",
        `Hosted runs with a run id (reconnect store): ${[...status].map(([s, n]) => `${s} ${n}`).join(", ")}; unresolved after 15 min ${unresolved}.${codes ? ` Failure codes: ${codes}.` : ""} A row stays "running" in D1 even after the app is told it stopped, so unresolved counts runs the Worker never finished.`,
      );
    } else flags.push("run_results rows missing (query 2).");
    if (!holds.length)
      flags.push(
        "credit_holds rows missing (query 3): no paid-run settlement.",
      );
  }

  // --- GA4: breakdowns only ---
  out.push("", "## Breakdowns (GA4: for shares, not totals)", "");
  const ga = input.ga4;
  if (!ga) {
    out.push("Missing: no GA4 tables.");
    flags.push(
      "GA4 tables missing: no split by mode, source, step or failure stage (A25).",
    );
  } else {
    const by = <T extends { count: Count }>(
      rows: T[] | undefined,
      key: (r: T) => string,
    ) => {
      const m = new Map<string, Count[]>();
      for (const r of rows ?? [])
        m.set(key(r), [...(m.get(key(r)) ?? []), r.count]);
      return [...m].map(([k, c]) => `${k} ${show(sum(c))}`).join(", ");
    };
    if (ga.builds?.length)
      out.push(
        `- Builds by event and mode/source: ${by(ga.builds, (r) => `${r.event} ${r.mode ?? "?"}/${r.source ?? "?"}`)}.`,
      );
    else flags.push("GA4 build_start/done/failed by mode × source missing.");
    if (ga.failedByReason?.length)
      out.push(
        `- build_failed by reason: ${by(ga.failedByReason, (r) => r.reason)}.`,
      );
    else flags.push("GA4 build_failed by reason missing.");
    if (ga.delivered?.length) {
      out.push(
        `- Delivered by step (first pass, automatic repair, manual fix kept apart): ${by(ga.delivered, (r) => r.step ?? "(no step)")}.`,
        `- Delivered by path: ${by(ga.delivered, (r) => r.path ?? "(no path)")}.`,
      );
      if (ga.delivered.some((r) => !r.step || !r.path))
        flags.push(
          "Some delivered rows have no step or path: the GA4 custom dimensions may not be registered yet.",
        );
    } else
      flags.push(
        "GA4 build_delivered breakdown missing (needs the path/step/stage/next dimensions).",
      );
    if (ga.deliveryFailed?.length)
      out.push(
        `- Delivery failures by stage: ${by(ga.deliveryFailed, (r) => `${r.stage ?? "?"}${r.next === "auto_repair" ? " (then auto-repair)" : ""}`)}.`,
      );
    else flags.push("GA4 build_delivery_failed by stage missing.");
  }

  // --- Largest loss ---
  out.push(
    "",
    "## Flags",
    "",
    ...(flags.length ? flags.map((f) => `- ${f}`) : ["- None."]),
  );
  return out.join("\n");
}

/** The queries with their window filled in, for `wrangler d1 execute --json --command`. */
export function filledQueries(sinceMs: number, nowMs: number) {
  const fill = (sql: string) =>
    sql
      .replace(/:since_ms/g, String(sinceMs))
      .replace(/:now_ms/g, String(nowMs))
      .replace(/\s+/g, " ")
      .trim();
  return {
    freeRuns: fill(A25_QUERIES.freeRuns),
    runResults: fill(A25_QUERIES.runResults),
    creditHolds: fill(A25_QUERIES.creditHolds),
  };
}

function argument(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (process.argv[1]?.endsWith("a25-compare.ts")) {
  if (process.argv.includes("--sql")) {
    const since = argument("since");
    if (!since) throw new Error("--sql needs --since YYYY-MM-DD.");
    const nowMs = Date.parse(argument("now") ?? new Date().toISOString());
    console.log(
      JSON.stringify(
        filledQueries(Date.parse(`${since}T00:00:00Z`), nowMs),
        null,
        2,
      ),
    );
  } else {
    const file = argument("input");
    if (!file) throw new Error("Use --sql or --input <numbers.json>.");
    const text = compare(JSON.parse(readFileSync(file, "utf8")) as A25Input);
    const outFile = argument("out");
    if (outFile) writeFileSync(outFile, `${text}\n`);
    console.log(text);
  }
}
