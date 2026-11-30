import { scoreTiming } from "./analysis";

/** One thing the player was meant to play. A bare number is just its time. */
export interface ExpectedEvent {
  /** Audio-clock time in seconds (the `time` from a clock callback). */
  time: number;
  /** Bar number, for the per-bar summary. */
  bar?: number;
  /** What it was, e.g. "C4" or "beat 3", passed through to the result. */
  label?: string;
}

export interface PerformanceOptions {
  /** How far off (seconds) a played event may be and still count for an expected one. Default 0.15. */
  window?: number;
  /** Within this many seconds an event counts as on time. Default 0.03 (30 ms). */
  onTime?: number;
  /**
   * Seconds to subtract from every played time first: the delay between playing and the app
   * hearing it (Bluetooth headphones, a slow audio interface). Default 0.
   */
  latency?: number;
}

export type Verdict = "on time" | "early" | "late" | "missed";

export interface PerformanceEvent {
  expected: number;
  /** The matched played time (after latency), or null when missed. */
  played: number | null;
  /** played - expected in seconds; negative = early. Null when missed. */
  error: number | null;
  verdict: Verdict;
  bar?: number;
  label?: string;
}

export interface BarSummary {
  bar: number;
  events: number;
  onTime: number;
  early: number;
  late: number;
  missed: number;
  /** Mean signed error of the bar's hits in seconds, or null with no hits. */
  meanError: number | null;
}

export interface PerformanceResult {
  events: PerformanceEvent[];
  /** Played times (after latency) that matched nothing. */
  extra: number[];
  bars: BarSummary[];
  summary: {
    events: number;
    hits: number;
    onTime: number;
    early: number;
    late: number;
    missed: number;
    extra: number;
    /** Mean signed error of hits (s): negative = rushing, positive = dragging. */
    meanError: number | null;
    meanAbsError: number | null;
    /** Standard deviation of the hits' errors (s): how steady the playing was. */
    spread: number | null;
    /** Share of expected events played on time, 0–1. */
    accuracy: number;
  };
}

const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null);

/**
 * Compare what the player played with what was expected: which events were early, late, on time
 * or missed, what was extra, and a summary per bar. Built on lab.score.timing's matching
 * (closest pairs first, each used once).
 */
export function scorePerformance(
  expected: readonly (number | ExpectedEvent)[],
  played: readonly (number | { time: number })[],
  options: PerformanceOptions = {},
): PerformanceResult {
  const window = Math.max(0, options.window ?? 0.15);
  const onTime = Math.max(0, Math.min(window, options.onTime ?? 0.03));
  const latency = options.latency ?? 0;
  const targets = expected.map((event) => (typeof event === "number" ? { time: event } : event)).filter((event) => Number.isFinite(event.time));
  const times = played.map((event) => (typeof event === "number" ? event : event.time)).filter(Number.isFinite).map((time) => time - latency);

  const matched = scoreTiming(targets.map((t) => t.time), times, window);
  // scoreTiming reports times, not indexes; equal expected times are matched in order.
  const hitsByTime = new Map<number, number[]>();
  for (const hit of matched.hits) {
    const list = hitsByTime.get(hit.expected) ?? [];
    list.push(hit.played);
    hitsByTime.set(hit.expected, list);
  }

  const events: PerformanceEvent[] = targets
    .map((target) => ({ target }))
    .sort((a, b) => a.target.time - b.target.time)
    .map(({ target }) => {
      const playedTime = hitsByTime.get(target.time)?.shift();
      const base = { expected: target.time, ...(target.bar !== undefined ? { bar: target.bar } : {}), ...(target.label !== undefined ? { label: target.label } : {}) };
      if (playedTime === undefined) return { ...base, played: null, error: null, verdict: "missed" as const };
      const error = playedTime - target.time;
      const verdict: Verdict = Math.abs(error) <= onTime ? "on time" : error < 0 ? "early" : "late";
      return { ...base, played: playedTime, error, verdict };
    });

  const count = (list: PerformanceEvent[], verdict: Verdict) => list.filter((event) => event.verdict === verdict).length;
  const errors = (list: PerformanceEvent[]) => list.flatMap((event) => (event.error === null ? [] : [event.error]));

  const barNumbers = [...new Set(events.flatMap((event) => (event.bar === undefined ? [] : [event.bar])))].sort((a, b) => a - b);
  const bars: BarSummary[] = barNumbers.map((bar) => {
    const inBar = events.filter((event) => event.bar === bar);
    return {
      bar,
      events: inBar.length,
      onTime: count(inBar, "on time"),
      early: count(inBar, "early"),
      late: count(inBar, "late"),
      missed: count(inBar, "missed"),
      meanError: mean(errors(inBar)),
    };
  });

  const allErrors = errors(events);
  const meanError = mean(allErrors);
  const spread = meanError === null ? null : Math.sqrt(mean(allErrors.map((e) => (e - meanError) ** 2)) ?? 0);
  return {
    events,
    extra: matched.extra,
    bars,
    summary: {
      events: events.length,
      hits: allErrors.length,
      onTime: count(events, "on time"),
      early: count(events, "early"),
      late: count(events, "late"),
      missed: count(events, "missed"),
      extra: matched.extra.length,
      meanError,
      meanAbsError: mean(allErrors.map(Math.abs)),
      spread,
      accuracy: events.length ? count(events, "on time") / events.length : 0,
    },
  };
}
