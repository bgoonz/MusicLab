/**
 * Pitch over time, and what singing and long-tone apps grade from it: how steady a note is, its
 * vibrato, and the range someone sang. Pure helpers plus a small rolling buffer fed by lab.mic.
 */

export interface TracePoint {
  /** Audio-clock time in seconds. */
  time: number;
  /** Exact (fractional) MIDI pitch, e.g. 69.12 for A4 12 cents sharp. */
  pitch: number;
  /** 0–1: how clearly pitched. */
  clarity?: number;
}

export interface Stability {
  /** The average pitch (fractional MIDI). */
  mean: number;
  /** Nearest note to the average, and how far the average is from it in cents. */
  note: number;
  offsetCents: number;
  /** Standard deviation in cents: lower is steadier. */
  deviationCents: number;
  /** The middle 80% of readings spans this many cents. */
  spreadCents: number;
  seconds: number;
}

export interface Vibrato {
  /** Cycles per second (classical singers are usually 5–7). */
  rateHz: number;
  /** Cents above and below the centre (typically 20–100). */
  extentCents: number;
}

const percentile = (sorted: number[], p: number) =>
  sorted[
    Math.min(
      sorted.length - 1,
      Math.max(0, Math.round(p * (sorted.length - 1))),
    )
  ]!;

/** Readings in time order with a usable pitch. */
function clean(points: readonly TracePoint[], minClarity = 0) {
  return points
    .filter((p) => Number.isFinite(p.pitch) && (p.clarity ?? 1) >= minClarity)
    .sort((a, b) => a.time - b.time);
}

/** How steady a held note is. Null with fewer than three readings. */
export function stability(points: readonly TracePoint[]): Stability | null {
  const usable = clean(points);
  if (usable.length < 3) return null;
  const pitches = usable.map((p) => p.pitch);
  const mean = pitches.reduce((a, b) => a + b, 0) / pitches.length;
  const deviation =
    Math.sqrt(
      pitches.reduce((sum, p) => sum + (p - mean) ** 2, 0) / pitches.length,
    ) * 100;
  const sorted = [...pitches].sort((a, b) => a - b);
  const note = Math.round(mean);
  return {
    mean,
    note,
    offsetCents: Math.round((mean - note) * 100),
    deviationCents: Math.round(deviation * 10) / 10,
    spreadCents: Math.round(
      (percentile(sorted, 0.9) - percentile(sorted, 0.1)) * 100,
    ),
    seconds: usable.at(-1)!.time - usable[0]!.time,
  };
}

/**
 * Vibrato rate and extent from a held note: crossings of the note's centre (with a little
 * hysteresis so jitter doesn't count). Null when there's under half a second, or no clear wobble.
 */
export function vibrato(
  points: readonly TracePoint[],
  options: { minExtentCents?: number } = {},
): Vibrato | null {
  const usable = clean(points);
  if (usable.length < 6) return null;
  const seconds = usable.at(-1)!.time - usable[0]!.time;
  if (seconds < 0.5) return null;
  const mean = usable.reduce((sum, p) => sum + p.pitch, 0) / usable.length;
  const cents = usable.map((p) => (p.pitch - mean) * 100);
  const sorted = [...cents].sort((a, b) => a - b);
  const extent = (percentile(sorted, 0.9) - percentile(sorted, 0.1)) / 2;
  if (extent < (options.minExtentCents ?? 8)) return null;
  const band = extent * 0.3;
  let side = 0;
  const crossings: number[] = [];
  cents.forEach((c, i) => {
    const now = c > band ? 1 : c < -band ? -1 : 0;
    if (now !== 0 && side !== 0 && now !== side)
      crossings.push(usable[i]!.time);
    if (now !== 0) side = now;
  });
  if (crossings.length < 2) return null;
  // Two crossings per cycle.
  const span = crossings.at(-1)! - crossings[0]!;
  const rateHz = (crossings.length - 1) / 2 / span;
  return {
    rateHz: Math.round(rateHz * 10) / 10,
    extentCents: Math.round(extent),
  };
}

/**
 * The lowest and highest notes held steadily (within half a semitone) for at least `minSeconds`
 * (default 0.3), as MIDI numbers. Null when nothing was held that long.
 */
export function range(
  points: readonly TracePoint[],
  options: { minSeconds?: number } = {},
): { low: number; high: number } | null {
  const minSeconds = options.minSeconds ?? 0.3;
  const usable = clean(points);
  const held: number[] = [];
  let start = 0;
  for (let i = 1; i <= usable.length; i++) {
    const same =
      i < usable.length &&
      Math.round(usable[i]!.pitch) === Math.round(usable[start]!.pitch) &&
      usable[i]!.time - usable[i - 1]!.time < 0.25;
    if (same) continue;
    if (
      usable[i - 1] &&
      usable[i - 1]!.time - usable[start]!.time >= minSeconds
    )
      held.push(Math.round(usable[start]!.pitch));
    start = i;
  }
  return held.length
    ? { low: Math.min(...held), high: Math.max(...held) }
    : null;
}

/** A rolling buffer of the last `seconds` of pitch readings. */
export function createTrace(seconds = 10) {
  let points: TracePoint[] = [];
  return {
    add(point: TracePoint) {
      points.push(point);
      const from = point.time - seconds;
      if (points[0]!.time < from) points = points.filter((p) => p.time >= from);
    },
    /** Readings from the last `last` seconds (default: all kept). */
    points(last?: number): TracePoint[] {
      if (last === undefined || !points.length) return [...points];
      const from = points.at(-1)!.time - last;
      return points.filter((p) => p.time >= from);
    },
    clear() {
      points = [];
    },
  };
}
