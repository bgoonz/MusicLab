/**
 * Microphone latency calibration math. The app plays short clicks through the speakers at known
 * times and listens for them; the delay between when a click was due to be heard and when the
 * microphone heard it is the latency the browser didn't already account for. Pure functions only.
 */

export type CalibrationFailure = "not-heard" | "inconsistent";

export type CalibrationResult =
  | {
      ok: true;
      /** Measured extra latency in ms, to subtract from microphone times. */
      latencyMs: number;
      /** How much the clicks varied (median absolute deviation, ms). */
      spreadMs: number;
      /** Clicks heard, and clicks played. */
      heard: number;
      clicks: number;
    }
  | {
      ok: false;
      reason: CalibrationFailure;
      /** Plain-language explanation to show the musician. */
      message: string;
      heard: number;
      clicks: number;
    };

export interface CalibrationOptions {
  /** Earliest and latest plausible delay in seconds (residual latency can be slightly negative). */
  earliest?: number;
  latest?: number;
  /** Fraction of clicks that must be heard consistently (default 0.6). */
  minShare?: number;
  /** Largest spread (ms) for a trustworthy result (default 12). */
  maxSpreadMs?: number;
}

/** Gaps between calibration clicks, irregular so a steady outside sound can't line up with them. */
export const CALIBRATION_GAPS = [
  0.62, 0.81, 0.57, 0.93, 0.69, 0.77, 0.6, 0.88, 0.72, 0.66,
] as const;

/** When to play `count` calibration clicks, starting at `start` (seconds). */
export function calibrationSchedule(start: number, count = 8): number[] {
  const times = [start];
  for (let i = 1; i < count; i++)
    times.push(
      times[i - 1]! + CALIBRATION_GAPS[(i - 1) % CALIBRATION_GAPS.length]!,
    );
  return times;
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

const NOT_HEARD =
  "The microphone didn't hear the clicks. Turn the speakers up (headphones won't work: the microphone has to hear the speakers) and try again.";
const INCONSISTENT =
  "The clicks were hard to pick out. Try again in a quieter room, with the speakers a little louder and nothing else playing.";

/**
 * Work out latency from when clicks were due to be heard and when the microphone heard attacks
 * (both in seconds on the same clock). For each click it takes the first attack in the plausible
 * window, then the median delay, rejecting outliers; it fails clearly when too few clicks were
 * heard or the delays disagree.
 */
export function analyzeCalibration(
  clicks: readonly number[],
  onsets: readonly number[],
  options: CalibrationOptions = {},
): CalibrationResult {
  const {
    earliest = -0.08,
    latest = 0.4,
    minShare = 0.6,
    maxSpreadMs = 12,
  } = options;
  const sortedOnsets = [...onsets]
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const delays: number[] = [];
  for (let i = 0; i < clicks.length; i++) {
    const click = clicks[i]!;
    // Never look past the next click, so one sound can't count for two clicks.
    const until = Math.min(
      click + latest,
      (clicks[i + 1] ?? Infinity) + earliest,
    );
    const onset = sortedOnsets.find(
      (time) => time >= click + earliest && time <= until,
    );
    if (onset !== undefined) delays.push(onset - click);
  }
  const needed = Math.max(3, Math.ceil(clicks.length * minShare));
  const counts = { heard: delays.length, clicks: clicks.length };
  if (delays.length < needed)
    return { ok: false, reason: "not-heard", message: NOT_HEARD, ...counts };

  // Keep delays near the median; the median absolute deviation says how much they agree.
  const middle = median(delays);
  const deviation = median(delays.map((d) => Math.abs(d - middle)));
  const tolerance = Math.max(0.005, 3 * deviation);
  const kept = delays.filter((d) => Math.abs(d - middle) <= tolerance);
  const spreadMs = median(kept.map((d) => Math.abs(d - median(kept)))) * 1000;
  if (kept.length < needed || spreadMs > maxSpreadMs) {
    return {
      ok: false,
      reason: "inconsistent",
      message: INCONSISTENT,
      heard: kept.length,
      clicks: clicks.length,
    };
  }
  return {
    ok: true,
    latencyMs: Math.round(median(kept) * 1000),
    spreadMs: Math.round(spreadMs * 10) / 10,
    heard: kept.length,
    clicks: clicks.length,
  };
}

/** Limits for a stored latency, in ms. */
export const LATENCY_LIMIT_MS = 500;

/** A latency value made safe to store and apply. */
export function clampLatencyMs(ms: unknown): number {
  return typeof ms === "number" && Number.isFinite(ms)
    ? Math.round(Math.max(-LATENCY_LIMIT_MS, Math.min(LATENCY_LIMIT_MS, ms)))
    : 0;
}
