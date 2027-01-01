import type { DrumHit } from "./drummer";

/**
 * Recorded drum grooves: a real drummer's bars (from the Groove MIDI Dataset, CC BY 4.0; built by
 * scripts/sounds/band/build-grooves.ts) played through the kit instead of a programmed pattern. Each hit keeps the
 * drummer's own timing and loudness, so the band gets a human groove, ghost notes and fills for free.
 * The chords, key and tempo are untouched: drums carry no pitch and the bars are stored in beats.
 * Pure data and maths; fetching is in samples.ts.
 */

/** The drums a recorded groove can name, by index in each hit. */
export const RECORDED_DRUMS = [
  "kick",
  "snare",
  "rim",
  "hat",
  "openhat",
  "pedal-hat",
  "ride",
  "ride-bell",
  "crash",
  "tom-high",
  "tom-mid",
  "tom-low",
] as const;

/** [beat in the bar (as played, a little off the grid), index into `drums`, velocity 0–1]. */
export type RecordedHit = [beat: number, drum: number, velocity: number];

/** A grooves/<name>.json file. */
export interface RecordedGrooveFile {
  version: 1;
  groove: string;
  /** The dataset take it comes from. */
  source: string;
  /** The tempo it was played at. */
  bpm: number;
  /** The drummer's swing, as lab.band counts it (0 straight, 1 triplets), on the feel's swing step. */
  swing: number;
  drums: string[];
  /** Bars in a row, 4 beats each. */
  bars: RecordedHit[][];
  fills: { short: RecordedHit[][]; long: RecordedHit[][] };
}

export interface RecordedGroove {
  groove: string;
  bpm: number;
  swing: number;
  bars: DrumHit[][];
  fills: { short: DrumHit[][]; long: DrumHit[][] };
}

/** The file name of a groove: "12/8 blues" → "12-8-blues". */
export const grooveSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Check and unpack a groove file; null for anything that isn't one (the band then plays its pattern). */
export function parseRecordedGroove(data: unknown): RecordedGroove | null {
  const file = data as Partial<RecordedGrooveFile> | null;
  if (
    !file ||
    file.version !== 1 ||
    !Array.isArray(file.drums) ||
    !Array.isArray(file.bars) ||
    !file.bars.length
  )
    return null;
  const names = file.drums;
  const bar = (hits: unknown): DrumHit[] | null => {
    if (!Array.isArray(hits)) return null;
    const out: DrumHit[] = [];
    for (const hit of hits as unknown[]) {
      if (!Array.isArray(hit)) return null;
      const [beat, drum, velocity] = hit as number[];
      const name = names[drum as number];
      if (
        typeof name !== "string" ||
        !(RECORDED_DRUMS as readonly string[]).includes(name) ||
        !Number.isFinite(beat) ||
        !Number.isFinite(velocity) ||
        beat! < -0.25 ||
        beat! >= 4
      )
        return null;
      out.push({
        beat: beat!,
        drum: name,
        velocity: Math.min(1, Math.max(0.05, velocity!)),
      });
    }
    return out;
  };
  const list = (bars: unknown) => {
    if (!Array.isArray(bars)) return [];
    const out = bars.map(bar);
    return out.every(Boolean) ? (out as DrumHit[][]) : null;
  };
  const bars = list(file.bars);
  const short = list(file.fills?.short);
  const long = list(file.fills?.long);
  if (!bars?.length || bars.some((b) => !b.length) || !short || !long)
    return null;
  const swing = Number(file.swing);
  return {
    groove: String(file.groove ?? ""),
    bpm: Number(file.bpm) || 120,
    swing: Number.isFinite(swing) ? Math.min(1, Math.max(0, swing)) : 0,
    bars,
    fills: { short, long },
  };
}

const CYMBALS = new Set(["hat", "openhat", "ride", "ride-bell"]);

export interface RecordedBarOptions {
  /** The bar number from the start (phrases of four and eight bars are counted from it). */
  bar: number;
  next: () => number;
  /** Crash on this bar's downbeat (the top of a chart, a new section). */
  crash?: boolean;
  /** No fill in this bar. */
  noFill?: boolean;
}

/** Whether the drummer fills in this bar: always at the end of eight bars, about half the time after four. */
export function recordedFillAt(
  groove: RecordedGroove,
  bar: number,
): "long" | "short" | null {
  const { short, long } = groove.fills;
  if ((bar + 1) % 8 === 0)
    return long.length ? "long" : short.length ? "short" : null;
  // Decided by the bar number alone, so the bar after a fill knows to crash without any state.
  if ((bar + 1) % 4 === 0 && short.length && ((bar + 1) / 4) % 4 !== 3)
    return "short";
  return null;
}

/**
 * One bar of a recorded groove: the drummer's bars in order, round and round, with one of their fills
 * at the end of a phrase and a crash on the bar after it. Pure given `next`.
 */
export function recordedBar(
  groove: RecordedGroove,
  options: RecordedBarOptions,
): DrumHit[] {
  const { bar, next } = options;
  const fill = options.noFill ? null : recordedFillAt(groove, bar);
  let hits: DrumHit[];
  if (fill) {
    const fills = groove.fills[fill];
    hits = fills[Math.floor(next() * fills.length) % fills.length]!;
  } else {
    hits =
      groove.bars[
        ((bar % groove.bars.length) + groove.bars.length) % groove.bars.length
      ]!;
  }
  hits = hits.map((hit) => ({ ...hit }));
  const afterFill = bar > 0 && recordedFillAt(groove, bar - 1) !== null;
  if (options.crash || afterFill) {
    hits = hits.filter(
      (hit) => !(Math.abs(hit.beat) < 0.12 && CYMBALS.has(hit.drum)),
    );
    hits.push({ beat: 0, drum: "crash", velocity: options.crash ? 0.58 : 0.5 });
    if (!hits.some((h) => h.drum === "kick" && Math.abs(h.beat) < 0.12))
      hits.push({ beat: 0, drum: "kick", velocity: 0.8 });
  }
  return hits.sort((a, b) => a.beat - b.beat);
}
