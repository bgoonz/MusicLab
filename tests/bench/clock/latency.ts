/**
 * Scores the latency bench (tests/e2e/tool-page/mic-and-sound/listening-latency.spec.ts, docs/features/tools/listening-bench.md):
 * whether, on an output that plays L seconds late, an on-time tap reads as on time and a beat light
 * lands on the heard click. Pure, so it is unit-tested without a browser
 * (tests/bench/latency-analysis.test.ts).
 *
 * Every time here is in seconds on the audio clock (the playing context's `currentTime`): a beat's
 * time is when the tool scheduled it, a tap's time is what the tool computed for it
 * (`lab.clock.inputTime()` at the tap), a flash's `firedAt` is the audio clock when its `ui()`
 * callback ran. Errors are reported in milliseconds, positive = late.
 */

// ---------- The feature's stated tolerance ----------
// These are what the timing feature claims (lab.timing, packages/sdk/src/timing/timing.ts), so the bench
// asserts them; everything else it only reports.

/**
 * A measurement with exact taps must land within 10 ms of the output's true delay: a tool's "good"
 * window is about ±30 to ±50 ms, so 10 ms leaves most of it for the player.
 */
export const MEASURE_EXACT_LIMIT_MS = 10;
/**
 * With a steady person's ±15 ms uniform scatter the median of 8 taps moves by a few ms, so 20 ms:
 * twice the exact-tap limit, still under half the tightest "good" window.
 */
export const MEASURE_JITTER_LIMIT_MS = 20;
/** Human scatter the jittered measurement adds to each tap: uniform within ± this, seeded. */
export const STEADY_PERSON_JITTER_MS = 15;

/**
 * After measuring, an on-time tap must read as on time: median |error| 10 ms (the exact-tap
 * measurement limit, since the offset is the only correction) and 95th percentile 20 ms.
 */
export const TAP_MEDIAN_LIMIT_MS = 10;
export const TAP_P95_LIMIT_MS = 20;

/**
 * After measuring, beat lights land on the heard click: median |error| 20 ms, 95th 35 ms. A light can
 * only change on a screen refresh (one 60 Hz frame is 16.7 ms), and Tone.Draw fires up to 8 ms early
 * (its `anticipation`), so a perfect scheduler is already spread over about -8 to +9 ms, plus the
 * audio clock's own step in between.
 */
export const VISUAL_MEDIAN_LIMIT_MS = 20;
export const VISUAL_P95_LIMIT_MS = 35;

/**
 * Lights must not drift away from the sound: at most 2 ms per minute (a 10-minute practice then
 * moves the lights by 20 ms at most, about one frame). The slope of a short run is uncertain: each
 * flash is quantised to a frame, so over 12 s the least-squares slope's standard error is tens of
 * ms per minute. So the bench allows 2 ms/min plus three standard errors of the fitted slope
 * (`DRIFT_SIGMAS`): a 12 s run can only catch a gross drift, and as LISTEN_SECONDS grows the
 * allowance shrinks (as the run length to the power 1.5) toward the 2 ms/min itself.
 */
export const DRIFT_LIMIT_MS_PER_MIN = 2;
export const DRIFT_SIGMAS = 3;

/**
 * Before measuring, with L = 200 ms, the tap error must be at least 100 ms: proof the bench can see
 * the fault the feature fixes (unless the browser itself reports a delay near L).
 */
export const BEFORE_FAULT_MIN_MS = 100;

// ---------- Small statistics ----------

/** The value at quantile `q` (nearest rank below, as the clock bench's analyse.ts does). */
export function quantile(values: readonly number[], q: number) {
  if (!values.length) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
}

/** The median (the mean of the middle two for an even count). */
export function median(values: readonly number[]) {
  if (!values.length) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const mean = (values: readonly number[]) =>
  values.length
    ? values.reduce((sum, v) => sum + v, 0) / values.length
    : Number.NaN;

/** Least-squares slope of y over x, and its standard error (NaN with under three points). */
export function slope(xs: readonly number[], ys: readonly number[]) {
  const n = xs.length;
  if (n < 2) return { slope: Number.NaN, se: Number.NaN };
  const mx = mean(xs);
  const my = mean(ys);
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i]! - mx) ** 2;
    sxy += (xs[i]! - mx) * (ys[i]! - my);
  }
  if (!sxx) return { slope: 0, se: Number.NaN };
  const b = sxy / sxx;
  if (n < 3) return { slope: b, se: Number.NaN };
  let sse = 0;
  for (let i = 0; i < n; i++) sse += (ys[i]! - (my + b * (xs[i]! - mx))) ** 2;
  return { slope: b, se: Math.sqrt(sse / (n - 2) / sxx) };
}

// ---------- Taps ----------

export interface TapScore {
  /** Beats offered, and beats that found a tap within the window. */
  beats: number;
  matched: number;
  /** Signed error of each matched beat in ms (tap minus beat), in beat order. */
  errorsMs: number[];
  /** Signed median and mean, ms. */
  medianMs: number;
  meanMs: number;
  /** Median and 95th percentile of |error|, ms. */
  medianAbsMs: number;
  p95AbsMs: number;
  maxAbsMs: number;
}

/**
 * Each beat takes the nearest unused tap within `windowMs` (beats in time order, as lab.score.drift
 * pairs them); the error is the tap's computed time minus the beat's time.
 */
export function scoreTaps(
  beats: readonly number[],
  tapTimes: readonly number[],
  { windowMs = 200 }: { windowMs?: number } = {},
): TapScore {
  const sorted = [...beats].sort((a, b) => a - b);
  const taken = new Set<number>();
  const errorsMs: number[] = [];
  for (const beat of sorted) {
    let best = -1;
    for (let i = 0; i < tapTimes.length; i++) {
      if (taken.has(i)) continue;
      const off = Math.abs(tapTimes[i]! - beat) * 1000;
      if (
        off <= windowMs &&
        (best < 0 || off < Math.abs(tapTimes[best]! - beat) * 1000)
      )
        best = i;
    }
    if (best < 0) continue;
    taken.add(best);
    errorsMs.push((tapTimes[best]! - beat) * 1000);
  }
  const abs = errorsMs.map(Math.abs);
  return {
    beats: sorted.length,
    matched: errorsMs.length,
    errorsMs,
    medianMs: median(errorsMs),
    meanMs: mean(errorsMs),
    medianAbsMs: median(abs),
    p95AbsMs: quantile(abs, 0.95),
    maxAbsMs: abs.length ? Math.max(...abs) : Number.NaN,
  };
}

export interface Verdict {
  pass: boolean;
  /** What failed, in words, with the measured value and its limit. */
  failures: string[];
}

const check = (
  failures: string[],
  what: string,
  value: number,
  limit: number,
) => {
  if (!(Math.abs(value) <= limit))
    failures.push(
      `${what} ${Number.isFinite(value) ? value.toFixed(1) : "none"} ms over the ${limit} ms limit`,
    );
};

/** After measuring: median and 95th |tap error| inside the tolerance, and most beats tapped. */
export function tapVerdict(
  score: TapScore,
  limits: { medianAbsMs: number; p95AbsMs: number } = {
    medianAbsMs: TAP_MEDIAN_LIMIT_MS,
    p95AbsMs: TAP_P95_LIMIT_MS,
  },
): Verdict {
  const failures: string[] = [];
  if (score.matched < Math.max(3, score.beats * 0.9))
    failures.push(
      `only ${score.matched} of ${score.beats} beats matched a tap`,
    );
  check(failures, "median |tap error|", score.medianAbsMs, limits.medianAbsMs);
  check(failures, "95th |tap error|", score.p95AbsMs, limits.p95AbsMs);
  return { pass: !failures.length, failures };
}

// ---------- Beat lights ----------

export interface Flash {
  /** The beat's scheduled audio time. */
  beatTime: number;
  /** The audio clock when the beat's ui() callback ran. */
  firedAt: number;
}

export interface VisualScore {
  count: number;
  /** firedAt − (beatTime + offset) of each flash, ms, in beat order. */
  errorsMs: number[];
  medianMs: number;
  medianAbsMs: number;
  p95AbsMs: number;
  maxAbsMs: number;
  /** Least-squares slope of the error over beat time, in ms per minute, and its standard error. */
  driftMsPerMinute: number;
  driftSeMsPerMinute: number;
  /** Seconds from the first to the last flash scored. */
  spanSeconds: number;
}

/** Each flash against the moment its click is heard: beat time plus the output's offset (seconds). */
export function scoreVisualSync(
  flashes: readonly Flash[],
  offsetSeconds: number,
): VisualScore {
  const sorted = [...flashes].sort((a, b) => a.beatTime - b.beatTime);
  const errorsMs = sorted.map(
    (f) => (f.firedAt - (f.beatTime + offsetSeconds)) * 1000,
  );
  const abs = errorsMs.map(Math.abs);
  const fit = slope(
    sorted.map((f) => f.beatTime / 60),
    errorsMs,
  );
  return {
    count: sorted.length,
    errorsMs,
    medianMs: median(errorsMs),
    medianAbsMs: median(abs),
    p95AbsMs: quantile(abs, 0.95),
    maxAbsMs: abs.length ? Math.max(...abs) : Number.NaN,
    driftMsPerMinute: fit.slope,
    driftSeMsPerMinute: fit.se,
    spanSeconds: sorted.length
      ? sorted[sorted.length - 1]!.beatTime - sorted[0]!.beatTime
      : 0,
  };
}

export interface VisualLimits {
  medianAbsMs: number;
  p95AbsMs: number;
  driftMsPerMinute: number;
  /** Standard errors of the fitted slope added to the drift limit (see DRIFT_SIGMAS). */
  driftSigmas: number;
}

export const VISUAL_LIMITS: VisualLimits = {
  medianAbsMs: VISUAL_MEDIAN_LIMIT_MS,
  p95AbsMs: VISUAL_P95_LIMIT_MS,
  driftMsPerMinute: DRIFT_LIMIT_MS_PER_MIN,
  driftSigmas: DRIFT_SIGMAS,
};

/** The drift a run of this length may show: the per-minute limit plus its slope's uncertainty. */
export function driftAllowance(score: VisualScore, limits = VISUAL_LIMITS) {
  const se = Number.isFinite(score.driftSeMsPerMinute)
    ? score.driftSeMsPerMinute
    : 0;
  return limits.driftMsPerMinute + limits.driftSigmas * se;
}

/** Whether the beat lights land on the heard click, within the limits. */
export function visualSyncVerdict(
  score: VisualScore,
  limits: VisualLimits = VISUAL_LIMITS,
): Verdict {
  const failures: string[] = [];
  if (score.count < 3) failures.push(`only ${score.count} flashes`);
  check(
    failures,
    "median |visual error|",
    score.medianAbsMs,
    limits.medianAbsMs,
  );
  check(failures, "95th |visual error|", score.p95AbsMs, limits.p95AbsMs);
  const allowed = driftAllowance(score, limits);
  if (!(Math.abs(score.driftMsPerMinute) <= allowed))
    failures.push(
      `drift ${score.driftMsPerMinute.toFixed(2)} ms/min over the ${allowed.toFixed(2)} ms/min allowed (${limits.driftMsPerMinute} + ${limits.driftSigmas} × ${score.driftSeMsPerMinute.toFixed(2)} SE)`,
    );
  return { pass: !failures.length, failures };
}

// ---------- The simulated listener ----------

/**
 * A steady person's scatter: a deterministic pseudo-random offset in ±`spreadMs` for tap `index`
 * (mulberry32 on the seed and index), so every run taps the same way.
 */
export function seededJitterMs(seed: number, index: number, spreadMs: number) {
  let t = (seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
  t = (t + 0x6d2b79f5) >>> 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  const unit = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  return (unit * 2 - 1) * spreadMs;
}

/** How late the bench's own taps went out after their targets (ms): its dispatch jitter. */
export function dispatchJitter(
  taps: readonly { target: number; dispatched: number }[],
) {
  const late = taps.map((t) => (t.dispatched - t.target) * 1000);
  return {
    count: late.length,
    medianMs: median(late),
    p95Ms: quantile(late, 0.95),
    maxMs: late.length ? Math.max(...late) : Number.NaN,
  };
}
