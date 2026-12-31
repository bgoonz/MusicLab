/**
 * Recorded comping: a real guitarist's strums over twelve bars (from GuitarSet, CC BY 4.0; built by
 * scripts/sounds/band/build-comping.ts). Only the playing is kept: when each strum falls (the player's own time),
 * how long it rings, how many strings it takes, whether it goes down or up and how fast. The notes
 * always come from the band's own voicing of the chart's chord, so any chord, key and tempo works.
 * Pure data and maths; fetching is in samples.ts.
 */

/**
 * Which strings a strum takes: the whole chord, the low string alone (a thumbed bass note), the top
 * ones, or the two low strings (a rock player's chug).
 */
export const COMP_PARTS = ["full", "low", "high", "low-pair"] as const;
export type CompPart = (typeof COMP_PARTS)[number];

/**
 * [beat in the bar as played, length in beats, weight 0–1, spread in ms (down strums positive, up
 * strums negative), index into COMP_PARTS].
 */
export type RecordedStrumData = [
  beat: number,
  duration: number,
  weight: number,
  spread: number,
  part: number,
];

/** A comping/<name>.json file. */
export interface RecordedCompFile {
  version: 1;
  name: string;
  /** The dataset take it comes from. */
  source: string;
  bpm: number;
  /** Bars in a row, 4 beats each. */
  bars: RecordedStrumData[][];
}

export interface RecordedStrum {
  beat: number;
  duration: number;
  weight: number;
  /** Seconds from the first string to the last; negative for an up strum. */
  spread: number;
  part: CompPart;
}

export interface RecordedComp {
  name: string;
  bpm: number;
  bars: RecordedStrum[][];
}

/**
 * The recorded comping for a groove, by the instrument that comps: a guitar takes any of them; keys
 * take only the bossa (the others are strumming, far too busy for a keyboard). null for none.
 */
export function compNameFor(
  groove: string | undefined,
  instrument: string | undefined,
): string | null {
  const guitar = Boolean(instrument?.includes("guitar"));
  switch (groove) {
    case "rock":
      return guitar ? "rock" : null;
    case "funk":
      return guitar ? "funk" : null;
    case "pop":
    case "ballad":
      return guitar ? "singer-songwriter" : null;
    case "bossa":
      return "bossa";
    case "swing":
      return guitar ? "jazz" : null;
    default:
      return null;
  }
}

/** Check and unpack a comping file; null for anything that isn't one (the band then plays its rhythms). */
export function parseRecordedComp(data: unknown): RecordedComp | null {
  const file = data as Partial<RecordedCompFile> | null;
  if (
    !file ||
    file.version !== 1 ||
    !Array.isArray(file.bars) ||
    !file.bars.length
  )
    return null;
  const bars: RecordedStrum[][] = [];
  for (const bar of file.bars as unknown[]) {
    if (!Array.isArray(bar)) return null;
    const strums: RecordedStrum[] = [];
    for (const strum of bar as unknown[]) {
      if (!Array.isArray(strum)) return null;
      const [beat, duration, weight, spread, part] = strum as number[];
      const name = COMP_PARTS[part ?? 0];
      if (
        !name ||
        !Number.isFinite(beat) ||
        !Number.isFinite(duration) ||
        !Number.isFinite(weight) ||
        beat! < -0.25 ||
        beat! >= 4 ||
        !(duration! > 0)
      )
        return null;
      strums.push({
        beat: beat!,
        duration: Math.min(8, duration!),
        weight: Math.min(1, Math.max(0.05, weight!)),
        spread: Math.min(0.08, Math.max(-0.08, (Number(spread) || 0) / 1000)),
        part: name,
      });
    }
    bars.push(strums);
  }
  // A take that is mostly silence isn't comping.
  if (bars.filter((bar) => bar.length).length < bars.length / 2) return null;
  return {
    name: String(file.name ?? ""),
    bpm: Number(file.bpm) || 120,
    bars,
  };
}

/** The strums for a bar: the player's bars in order, round and round. */
export function compBar(comp: RecordedComp, bar: number): RecordedStrum[] {
  const count = comp.bars.length;
  return comp.bars[((bar % count) + count) % count]!;
}
