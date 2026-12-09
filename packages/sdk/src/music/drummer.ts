import type { Pattern } from "../patterns";
import type { Feel } from "./feel";

/**
 * A drummer on top of a one-bar groove: time-keeping cymbals that breathe (louder on the beat, softer
 * off it), the odd ghost note, fills at the ends of 4- and 8-bar phrases and a crash where a phrase
 * starts. Pure given `next` (a random source).
 */

export interface DrumHit {
  beat: number;
  drum: string;
  velocity: number;
}

const CYMBALS = new Set(["hat", "ride", "shaker", "pedal-hat", "tambourine"]);
const EPS = 1e-6;
const T = 1 / 3;

type Fill = [beat: number, drum: string, velocity: number][];

/** Fills by kind: [one beat, two beats], placed at the end of the bar. */
const FILLS: Record<Exclude<Feel["fills"], "none">, [Fill, Fill]> = {
  rock: [
    [
      [3, "snare", 0.55],
      [3.25, "snare", 0.6],
      [3.5, "snare", 0.72],
      [3.75, "snare", 0.85],
    ],
    [
      [2, "snare", 0.6],
      [2.25, "snare", 0.55],
      [2.5, "tom-high", 0.7],
      [2.75, "tom-high", 0.65],
      [3, "tom-mid", 0.75],
      [3.25, "tom-mid", 0.7],
      [3.5, "tom-low", 0.85],
      [3.75, "tom-low", 0.8],
      [2, "kick", 0.7],
      [3, "kick", 0.6],
    ],
  ],
  jazz: [
    [
      [3, "snare", 0.45],
      [3 + T, "snare", 0.3],
      [3 + 2 * T, "snare", 0.6],
    ],
    [
      [2, "snare", 0.5],
      [2 + 2 * T, "snare", 0.45],
      [3, "tom-mid", 0.6],
      [3 + 2 * T, "kick", 0.55],
      [3 + 2 * T, "snare", 0.65],
    ],
  ],
  funk: [
    [
      [3, "snare", 0.75],
      [3.25, "snare", 0.3],
      [3.5, "snare", 0.8],
      [3.75, "snare", 0.9],
    ],
    [
      [2.5, "snare", 0.7],
      [2.75, "snare", 0.3],
      [3, "tom-high", 0.75],
      [3.25, "tom-mid", 0.7],
      [3.5, "snare", 0.85],
      [3.75, "tom-low", 0.85],
    ],
  ],
  latin: [
    [
      [3, "tom-high", 0.6],
      [3.5, "tom-high", 0.55],
      [3.75, "tom-mid", 0.7],
    ],
    [
      [2, "tom-high", 0.6],
      [2.5, "tom-high", 0.55],
      [3, "tom-mid", 0.7],
      [3.5, "tom-low", 0.75],
      [3.75, "tom-low", 0.7],
    ],
  ],
};

export interface DrumBarOptions {
  beats: number;
  /** The bar number from the start (phrases are counted from it). */
  bar: number;
  feel: Feel;
  next: () => number;
  /** Crash on this bar's downbeat (the top of a chart, a new section). */
  crash?: boolean;
  /** No fill in this bar (e.g. the last bar before the band stops). */
  noFill?: boolean;
}

export function drumBar(groove: Pattern, options: DrumBarOptions): DrumHit[] {
  const { beats, bar, feel, next } = options;
  let hits: DrumHit[] = groove
    .slice(0, beats)
    .events.filter((e) => e.drum)
    .map((e) => ({ beat: e.beat, drum: e.drum!, velocity: e.velocity ?? 0.8 }));

  // Time-keepers: on the beat a little louder, off-beats softer; jazz ride leans on 2 and 4.
  hits = hits.map((hit) => {
    if (!CYMBALS.has(hit.drum)) return hit;
    const onBeat = Math.abs(hit.beat - Math.round(hit.beat)) < EPS;
    let v = hit.velocity * (onBeat ? 1 : 0.72);
    if (hit.drum === "ride" && onBeat && Math.round(hit.beat) % 2 === 1)
      v = Math.min(1, v * 1.15);
    return { ...hit, velocity: v };
  });

  const fills = feel.fills;
  const phraseEnd = (bar + 1) % 4 === 0;
  const longEnd = (bar + 1) % 8 === 0;
  if (fills !== "none" && beats === 4 && phraseEnd && !options.noFill) {
    const fill = FILLS[fills][longEnd ? 1 : 0];
    const from = Math.min(...fill.map(([b]) => b));
    // The fill takes over the snare, toms and kick from where it starts; the cymbals keep time
    // (the ride in jazz), except that rock and funk drummers drop the hats for a two-beat fill.
    hits = hits.filter(
      (hit) =>
        hit.beat < from - EPS ||
        (CYMBALS.has(hit.drum) &&
          (fills === "jazz" || fills === "latin" || !longEnd)),
    );
    hits.push(
      ...fill.map(([beat, drum, velocity]) => ({ beat, drum, velocity })),
    );
  } else if ((fills === "funk" || fills === "rock") && beats === 4) {
    // The odd ghost note on the snare, off the beat, where nothing else is.
    for (const beat of [1.75, 2.25, 3.75]) {
      if (
        next() < (fills === "funk" ? 0.35 : 0.15) &&
        !hits.some((h) => h.drum === "snare" && Math.abs(h.beat - beat) < EPS)
      ) {
        hits.push({ beat, drum: "snare", velocity: 0.22 });
      }
    }
  } else if (fills === "jazz" && next() < 0.35) {
    // Jazz drummers comp too: a soft snare on the last triplet of a beat.
    const beat = Math.floor(next() * beats) + 2 * T;
    hits.push({ beat, drum: "snare", velocity: 0.28 });
  }

  if (options.crash && groove.events.length) {
    hits = hits.filter(
      (hit) =>
        !(
          Math.abs(hit.beat) < EPS &&
          CYMBALS.has(hit.drum) &&
          hit.drum !== "pedal-hat"
        ),
    );
    hits.push({ beat: 0, drum: "crash", velocity: 0.55 });
    if (!hits.some((h) => h.drum === "kick" && Math.abs(h.beat) < EPS))
      hits.push({ beat: 0, drum: "kick", velocity: 0.8 });
  }
  return hits.sort((a, b) => a.beat - b.beat);
}
