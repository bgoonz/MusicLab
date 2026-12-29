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
  /** What to tell the musician when it fails (the microphone's wording by default). */
  messages?: { notHeard: string; inconsistent: string };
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
    messages = { notHeard: NOT_HEARD, inconsistent: INCONSISTENT },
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
    return {
      ok: false,
      reason: "not-heard",
      message: messages.notHeard,
      ...counts,
    };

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
      message: messages.inconsistent,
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

// ---------- Output timing: how late this output plays, measured by tapping along ----------

/**
 * What the sound comes out of. A phone or laptop speaker and wired headphones are within a few tens of
 * milliseconds; Bluetooth headphones are often 150 to 250 ms late, and each pair differs.
 */
export const OUTPUT_KINDS = ["speaker", "wired", "bluetooth", "unknown"] as const;
export type OutputKind = (typeof OUTPUT_KINDS)[number];

/** Clicks to settle into the beat before the ones that count, the ones that count, and the gap (seconds). */
export const TAP_LEAD_IN = 4;
export const TAP_CLICKS = 8;
export const TAP_INTERVAL = 0.6;

/** The clicks of a tap measurement starting at `start`: every one played, and the ones that count. */
export function tapSchedule(start: number) {
  const all = Array.from(
    { length: TAP_LEAD_IN + TAP_CLICKS },
    (_, i) => start + i * TAP_INTERVAL,
  );
  return { all, scored: all.slice(TAP_LEAD_IN) };
}

/** A Bluetooth delay under this (s) isn't believable: a figure from another output, or none at all. */
const BLUETOOTH_LEAST_S = 0.06;
/** What to expect of Bluetooth headphones (s) when no figure is believable, until they are measured. */
export const BLUETOOTH_USUAL_S = 0.16;
/** A browser figure this much (s) over the phone's own, off Bluetooth, is left over from Bluetooth. */
const LEFTOVER_S = 0.06;

/**
 * The output's delay (s) from the figures reported, until it is measured. `browser`: AudioContext's
 * outputLatency; `phone`: iOS's own figure for the route in use (the iPhone app).
 *
 * WebKit on iOS does report an outputLatency, but its page keeps the copy it got when the audio session
 * last became active: AirPods connected later, or a microphone opening, don't change it, and it can be
 * next to nothing. Taken whenever it was above 0, it beat iOS's right figure, and the count-in's numbers
 * ran ahead of the clicks in AirPods (Bryan, TestFlight 1.0.2 (43)). So on Bluetooth the later of the two
 * counts (a number a little late is not seen; one ahead of its click is), and a figure no Bluetooth
 * headphones can have counts as none.
 */
export function outputDelay(figures: {
  kind: OutputKind;
  browser?: number;
  phone?: number;
}): number {
  const safe = (value: number | undefined) =>
    value !== undefined && Number.isFinite(value) && value > 0 ? value : 0;
  const browser = safe(figures.browser);
  const phone = safe(figures.phone);
  if (figures.kind === "bluetooth") {
    const later = Math.max(browser, phone);
    return later >= BLUETOOTH_LEAST_S ? later : BLUETOOTH_USUAL_S;
  }
  if (phone > 0 && browser - phone > LEFTOVER_S) return phone;
  return browser || phone;
}

const NO_TAPS =
  "Not enough taps to measure. Tap once on every click, like clapping along, and try again.";
const UNSTEADY_TAPS =
  "The taps were too uneven to measure. Listen to the first four clicks, then tap steadily on each of the rest.";

/** A stored output offset is kept to this range (ms). A steady tapper anticipates, so a little under 0 is real. */
export const OUTPUT_OFFSET_MIN_MS = -100;
export const OUTPUT_OFFSET_MAX_MS = 500;

/** An output offset made safe to store and apply, or null when it isn't a number. */
export function clampOutputOffsetMs(ms: unknown): number | null {
  return typeof ms === "number" && Number.isFinite(ms)
    ? Math.round(
        Math.max(OUTPUT_OFFSET_MIN_MS, Math.min(OUTPUT_OFFSET_MAX_MS, ms)),
      )
    : null;
}

/**
 * Work out how late this output plays from clicks and the taps made along with them, both in seconds
 * on the audio context's own clock (`currentTime`: when each click was scheduled, and when each tap's
 * handler ran). The median tap-minus-click is the offset: the output's whole delay plus the tapper's
 * own habit, which is what a tap must be corrected by to score as on time. It needs no latency figure
 * from the browser, so it works where the browser reports none (Safari).
 */
export function analyzeTapCalibration(
  clicks: readonly number[],
  taps: readonly number[],
): CalibrationResult {
  const result = analyzeCalibration(clicks, taps, {
    // A tap can come before its click (anticipation) and up to most of a beat after (Bluetooth).
    earliest: -0.15,
    latest: TAP_INTERVAL - 0.16,
    minShare: 0.6,
    maxSpreadMs: 40,
    messages: { notHeard: NO_TAPS, inconsistent: UNSTEADY_TAPS },
  });
  return result.ok
    ? { ...result, latencyMs: clampOutputOffsetMs(result.latencyMs) ?? 0 }
    : result;
}

// ---------- Strictness: how close counts as on time ----------

/** How strictly a tool judges timing. "moderate" is each tool's own window; the others scale it. */
export const STRICTNESS_LEVELS = ["lenient", "moderate", "strict"] as const;
export type Strictness = (typeof STRICTNESS_LEVELS)[number];

const STRICTNESS_SCALE: Record<Strictness, number> = {
  lenient: 1.5,
  moderate: 1,
  strict: 0.6,
};

/** What to multiply a tool's timing window by for a strictness (1 for anything unknown). */
export function strictnessScale(strictness: unknown): number {
  return STRICTNESS_SCALE[strictness as Strictness] ?? 1;
}
