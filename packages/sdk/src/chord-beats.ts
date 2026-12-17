import type { ChordAnalysis } from "@practice-lab/protocol";

/**
 * Chords from the app's beat analysis (lab.media.analyze), one decision a beat, changes on beats
 * (Task 11 of docs/plans/template-reduction.md):
 *
 * 1. The key, from the whole passage's pitch classes (Krumhansl–Kessler profiles).
 * 2. Every beat scored against chord shapes on every root: the cosine with the treble pitch classes,
 *    a bonus when the bass is on the root, a small one for chords in the key, a small price for richer
 *    chords. Quiet beats score as "no chord".
 * 3. Viterbi over the beats. A change costs least on the first beat of a bar, more on the half bar,
 *    most elsewhere. The bar's first beat is found from a first pass: the beat (of four) where most
 *    chords change.
 * 4. Each chord keeps the runner-up and a confidence, so a chart can say "C or Am7?" where unsure.
 */

export interface BeatChord {
  time: number;
  end: number;
  /** The chord symbol: "Cmaj7", "Am", "G/B". */
  text: string;
  root: number;
  quality: string;
  bass: number | null;
  /** The first beat (index into the analysis's beats) and how many beats it lasts. */
  beat: number;
  beats: number;
  /** 0–1: how clearly this chord beat the runner-up over its beats. */
  confidence: number;
  /** The runner-up's symbol, when it was close (confidence under 0.5), else null. */
  alternative: string | null;
}

export interface ChordKey {
  /** Pitch class of the tonic, 0 = C. */
  tonic: number;
  mode: "major" | "minor";
  /** "G major". */
  name: string;
  /** 0–1: how far ahead of the next key it was. */
  confidence: number;
}

const NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const FLAT_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];

const QUALITIES: { suffix: string; tones: number[]; prior: number }[] = [
  { suffix: "", tones: [0, 4, 7], prior: 0 },
  { suffix: "m", tones: [0, 3, 7], prior: 0 },
  { suffix: "7", tones: [0, 4, 7, 10], prior: 0.035 },
  { suffix: "maj7", tones: [0, 4, 7, 11], prior: 0.06 },
  { suffix: "m7", tones: [0, 3, 7, 10], prior: 0.035 },
  { suffix: "m7b5", tones: [0, 3, 6, 10], prior: 0.06 },
  { suffix: "dim", tones: [0, 3, 6], prior: 0.06 },
  { suffix: "sus4", tones: [0, 5, 7], prior: 0.08 },
  { suffix: "sus2", tones: [0, 2, 7], prior: 0.1 },
];

interface Shape {
  root: number;
  quality: number;
  vector: Float64Array;
  tones: number[];
}

const SHAPES: Shape[] = [];
for (let root = 0; root < 12; root++)
  QUALITIES.forEach(({ tones }, quality) => {
    const vector = new Float64Array(12);
    for (const interval of tones)
      vector[(root + interval) % 12] =
        interval === 0 ? 1 : interval === 7 ? 0.8 : 0.9;
    const norm = Math.hypot(...vector);
    for (let i = 0; i < 12; i++) vector[i]! /= norm;
    SHAPES.push({
      root,
      quality,
      vector,
      tones: tones.map((t) => (root + t) % 12),
    });
  });
const NONE = SHAPES.length;

/** Krumhansl–Kessler key profiles. */
const MAJOR = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MINOR = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];

function correlate(a: number[], b: number[]) {
  const ma = a.reduce((s, v) => s + v, 0) / 12;
  const mb = b.reduce((s, v) => s + v, 0) / 12;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < 12; i++) {
    num += (a[i]! - ma) * (b[i]! - mb);
    da += (a[i]! - ma) ** 2;
    db += (b[i]! - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** The most likely key of the analysis, or null when there's nothing to go on. */
export function estimateKey(analysis: ChordAnalysis): ChordKey | null {
  const total = new Array<number>(12).fill(0);
  analysis.chroma.forEach((c, i) => {
    const e = analysis.energy[i] ?? 0;
    const b = analysis.bass[i]!;
    for (let p = 0; p < 12; p++) total[p]! += e * (c[p]! + 0.5 * b[p]!);
  });
  if (!total.some((v) => v > 0)) return null;
  const scores: { tonic: number; mode: "major" | "minor"; r: number }[] = [];
  for (let tonic = 0; tonic < 12; tonic++)
    for (const mode of ["major", "minor"] as const) {
      const profile = mode === "major" ? MAJOR : MINOR;
      const rotated = profile.map((_, i) => profile[(i - tonic + 12) % 12]!);
      scores.push({ tonic, mode, r: correlate(total, rotated) });
    }
  scores.sort((a, b) => b.r - a.r);
  const [best, next] = scores as [(typeof scores)[0], (typeof scores)[0]];
  return {
    tonic: best.tonic,
    mode: best.mode,
    name: `${keyName(best.tonic, best.mode)} ${best.mode}`,
    confidence: Math.max(0, Math.min(1, (best.r - next.r) * 5)),
  };
}

/** Flat keys spell with flats (F major, D minor, Bb…), sharp ones with sharps. */
const FLAT_KEYS_MAJOR = new Set([5, 10, 3, 8, 1]);
const FLAT_KEYS_MINOR = new Set([2, 7, 0, 5, 10]);
function keyName(tonic: number, mode: "major" | "minor") {
  const flats =
    mode === "major" ? FLAT_KEYS_MAJOR.has(tonic) : FLAT_KEYS_MINOR.has(tonic);
  return (flats ? FLAT_NAMES : NAMES)[tonic]!;
}

/** Pitch classes of the key's scale (minor adds the raised 7th, for V and V7). */
function scaleOf(key: ChordKey): Set<number> {
  const steps =
    key.mode === "major" ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10, 11];
  return new Set(steps.map((s) => (key.tonic + s) % 12));
}

const BASS_ROOT = 0.12;
const IN_KEY = 0.03;
const CHANGE_BAR = 0.12;
const CHANGE_HALF = 0.3;
const CHANGE_BEAT = 0.6;

/** Every beat's score for every shape, and for "no chord" last. */
function emissions(
  analysis: ChordAnalysis,
  key: ChordKey | null,
): Float64Array[] {
  const scale = key ? scaleOf(key) : null;
  const inKey = SHAPES.map(
    (shape) => !!scale && shape.tones.every((t) => scale.has(t)),
  );
  return analysis.chroma.map((raw, i) => {
    // Compressed a little, so one loud sung or picked note doesn't outweigh the chord under it.
    const chroma = raw.map((v) => v ** 0.7);
    const scores = new Float64Array(SHAPES.length + 1);
    const energy = analysis.energy[i] ?? 0;
    const bass = analysis.bass[i]!;
    const norm = Math.hypot(...chroma);
    scores[NONE] = energy < 0.06 || !norm ? 2 : 0.55;
    if (!norm || energy < 0.06) return scores;
    let bassTop = 0;
    for (let p = 0; p < 12; p++) bassTop = Math.max(bassTop, bass[p]!);
    SHAPES.forEach((shape, s) => {
      let dot = 0;
      for (let p = 0; p < 12; p++) dot += shape.vector[p]! * chroma[p]!;
      let score = dot / norm - QUALITIES[shape.quality]!.prior;
      if (bassTop > 0) {
        score += BASS_ROOT * bass[shape.root]!;
        // A low note outside the chord argues against it a little.
        let outside = 0;
        for (let p = 0; p < 12; p++)
          if (!shape.tones.includes(p)) outside = Math.max(outside, bass[p]!);
        score -= 0.05 * outside;
      }
      if (inKey[s]) score += IN_KEY;
      scores[s] = score;
    });
    return scores;
  });
}

/** Viterbi through the beats; `cost(i)` is the price of changing chord at beat i. */
function decode(scores: Float64Array[], cost: (i: number) => number): number[] {
  const states = SHAPES.length + 1;
  let prev = Float64Array.from(scores[0]!);
  const back: Int16Array[] = [];
  for (let i = 1; i < scores.length; i++) {
    let best = 0;
    for (let s = 1; s < states; s++) if (prev[s]! > prev[best]!) best = s;
    const change = cost(i);
    const next = new Float64Array(states);
    const from = new Int16Array(states);
    for (let s = 0; s < states; s++) {
      const stay = prev[s]!;
      const move = prev[best]! - change;
      if (stay >= move) {
        next[s] = stay + scores[i]![s]!;
        from[s] = s;
      } else {
        next[s] = move + scores[i]![s]!;
        from[s] = best;
      }
    }
    back.push(from);
    prev = next;
  }
  let state = 0;
  for (let s = 1; s < states; s++) if (prev[s]! > prev[state]!) state = s;
  const path = [state];
  for (let i = back.length - 1; i >= 0; i--)
    path.push((state = back[i]![state]!));
  return path.reverse();
}

/** Which beat of four starts a bar (0–3): where the first pass changes chord most often. */
function barPhase(path: number[], analysis: ChordAnalysis): number {
  const votes = [0, 0, 0, 0];
  for (let i = 1; i < path.length; i++)
    if (path[i] !== path[i - 1] && path[i] !== NONE) votes[i % 4]! += 1;
  // Ties: the beat after the music starts.
  const first = analysis.energy.findIndex((e) => e >= 0.06);
  let phase = Math.max(0, first) % 4;
  for (let p = 0; p < 4; p++) if (votes[p]! > votes[phase]!) phase = p;
  return phase;
}

export interface BeatDecoding {
  chords: BeatChord[];
  key: ChordKey | null;
  /** The beat (index) that starts the first full bar. */
  phase: number;
}

/** Chords from a beat analysis; see the file comment. */
export function decodeBeats(analysis: ChordAnalysis): BeatDecoding {
  const n = analysis.beats.length;
  if (!n) return { chords: [], key: null, phase: 0 };
  const key = estimateKey(analysis);
  const scores = emissions(analysis, key);
  const first = decode(scores, () => CHANGE_HALF);
  const phase = barPhase(first, analysis);
  const path = decode(scores, (i) => {
    const position = (((i - phase) % 4) + 4) % 4;
    return position === 0
      ? CHANGE_BAR
      : position === 2
        ? CHANGE_HALF
        : CHANGE_BEAT;
  });
  const endOf = (i: number) =>
    analysis.beats[i + 1] ?? analysis.end ?? analysis.beats[i]! + 0.5;
  const chords: BeatChord[] = [];
  let start = 0;
  for (let i = 1; i <= n; i++) {
    if (i < n && path[i] === path[start]) continue;
    const state = path[start]!;
    if (state !== NONE)
      chords.push(named(state, start, i, scores, analysis, key, endOf(i - 1)));
    start = i;
  }
  return { chords, key: tonicKey(key, chords), phase };
}

/**
 * A major key and its relative minor share their chords, so the profiles alone often can't tell C major
 * from A minor. The tonic chord decides: the one heard longer, and first or last.
 */
function tonicKey(key: ChordKey | null, chords: BeatChord[]): ChordKey | null {
  if (!key || !chords.length) return key;
  const relative: ChordKey =
    key.mode === "major"
      ? { ...key, tonic: (key.tonic + 9) % 12, mode: "minor" }
      : { ...key, tonic: (key.tonic + 3) % 12, mode: "major" };
  const weight = (k: ChordKey) => {
    const minor = k.mode === "minor";
    const isTonic = (c: BeatChord) =>
      c.root === k.tonic &&
      QUALITIES.find((q) => q.suffix === c.quality)?.tones[1] ===
        (minor ? 3 : 4);
    let w = 0;
    for (const c of chords) if (isTonic(c)) w += c.beats;
    const total = chords.reduce((sum, c) => sum + c.beats, 0);
    if (isTonic(chords[0]!)) w += total * 0.1;
    if (isTonic(chords.at(-1)!)) w += total * 0.15;
    return w;
  };
  const pick = weight(relative) > weight(key) * 1.2 ? relative : key;
  return { ...pick, name: `${keyName(pick.tonic, pick.mode)} ${pick.mode}` };
}

function symbol(
  state: number,
  key: ChordKey | null,
  bass: number | null = null,
) {
  const shape = SHAPES[state]!;
  const names =
    key &&
    (key.mode === "major" ? FLAT_KEYS_MAJOR : FLAT_KEYS_MINOR).has(key.tonic)
      ? FLAT_NAMES
      : NAMES;
  return (
    names[shape.root]! +
    QUALITIES[shape.quality]!.suffix +
    (bass === null ? "" : "/" + names[bass]!)
  );
}

function named(
  state: number,
  from: number,
  to: number,
  scores: Float64Array[],
  analysis: ChordAnalysis,
  key: ChordKey | null,
  end: number,
): BeatChord {
  const shape = SHAPES[state]!;
  // The runner-up: the other shape with the best total over these beats (a different root or quality).
  const totals = new Float64Array(SHAPES.length);
  const bassTotals = new Float64Array(12);
  for (let i = from; i < to; i++) {
    for (let s = 0; s < SHAPES.length; s++) totals[s]! += scores[i]![s]!;
    const e = analysis.energy[i] ?? 0;
    for (let p = 0; p < 12; p++) bassTotals[p]! += analysis.bass[i]![p]! * e;
  }
  // Only a real alternative counts: another root, or another third (Am for C, not C7 or Cmaj7).
  const family = (s: number) => QUALITIES[SHAPES[s]!.quality]!.tones[1];
  let runner = -1;
  for (let s = 0; s < SHAPES.length; s++)
    if (
      (SHAPES[s]!.root !== shape.root || family(s) !== family(state)) &&
      (runner < 0 || totals[s]! > totals[runner]!)
    )
      runner = s;
  const beats = to - from;
  const margin = (totals[state]! - (runner >= 0 ? totals[runner]! : 0)) / beats;
  const confidence = Math.max(0, Math.min(1, margin / 0.08));
  // An inversion: the bass clearly on another chord tone (the third or fifth).
  let low = 0;
  for (let p = 1; p < 12; p++) if (bassTotals[p]! > bassTotals[low]!) low = p;
  const sum = bassTotals.reduce((a, b) => a + b, 0);
  const slash =
    low !== shape.root &&
    shape.tones.includes(low) &&
    sum > 0 &&
    bassTotals[low]! / sum > 0.35 &&
    bassTotals[low]! > 2 * bassTotals[shape.root]!
      ? low
      : null;
  return {
    time: analysis.beats[from]!,
    end: Math.round(end * 1000) / 1000,
    text: symbol(state, key, slash),
    root: shape.root,
    quality: QUALITIES[shape.quality]!.suffix,
    bass: slash,
    beat: from,
    beats,
    confidence: Math.round(confidence * 100) / 100,
    alternative: confidence < 0.5 && runner >= 0 ? symbol(runner, key) : null,
  };
}

// ---------- the chart ----------

/** The analysis as if played `semitones` higher (the player's Transpose): every pitch class moves. */
function transposed(analysis: ChordAnalysis, semitones: number): ChordAnalysis {
  const shift = ((Math.round(semitones) % 12) + 12) % 12;
  if (!shift) return analysis;
  const turn = (v: number[]) => v.map((_, p) => v[(p - shift + 12) % 12]!);
  return {
    ...analysis,
    chroma: analysis.chroma.map(turn),
    bass: analysis.bass.map(turn),
  };
}

export interface ChartBar {
  /** When the bar starts, seconds in the file. */
  time: number;
  /** The bar's first beat: an index into the analysis's beats. */
  beat: number;
  /** One chord, or two when it changes on the half bar ("-" carries the previous one on). */
  chords: { text: string; alternative: string | null }[];
}

export interface ChordChart {
  key: ChordKey | null;
  /** Beats a minute, rounded. */
  tempo: number;
  beatsPerBar: 4;
  bars: ChartBar[];
  /** The chart as text, four bars a line: "| C | G | Am | F G |". */
  text: string;
}

/**
 * A chord chart from a beat analysis: bars of four beats from the first bar line, a chord a bar or two
 * a bar (on the half bar), the key and tempo, and the text for Copy chart or another tool.
 * `transpose` names it all that many semitones higher (as the media player's Transpose sounds).
 */
export function chordChart(
  input: ChordAnalysis,
  options: { transpose?: number } = {},
): ChordChart {
  const analysis = transposed(input, options.transpose ?? 0);
  const { chords, key, phase } = decodeBeats(analysis);
  const n = analysis.beats.length;
  const atBeat: (BeatChord | null)[] = new Array(n).fill(null);
  for (const chord of chords)
    for (let i = chord.beat; i < chord.beat + chord.beats; i++)
      atBeat[i] = chord;
  // Bars from the first bar line before the music, through the last chord.
  const firstChord = chords[0]?.beat ?? 0;
  const lastBeat = chords.length
    ? chords.at(-1)!.beat + chords.at(-1)!.beats - 1
    : -1;
  let start = phase;
  while (start - 4 >= 0 && start > firstChord) start -= 4;
  while (start + 4 <= firstChord) start += 4;
  if (start > firstChord) start -= 4;
  const bars: ChartBar[] = [];
  const pick = (from: number, to: number) => {
    // The chord heard longest in these beats (the earlier one on a tie).
    const counts = new Map<BeatChord, number>();
    for (let i = Math.max(0, from); i < Math.min(n, to); i++) {
      const c = atBeat[i];
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    let best: BeatChord | null = null;
    for (const [c, count] of counts)
      if (!best || count > counts.get(best)!) best = c;
    return best;
  };
  for (let b = start; b <= lastBeat; b += 4) {
    const first = pick(b, b + 2);
    const second = pick(b + 2, b + 4);
    const whole = pick(b, b + 4);
    const time = analysis.beats[Math.max(0, b)] ?? analysis.beats[0]!;
    const entry = (c: BeatChord | null) => ({
      text: c ? c.text : "N.C.",
      alternative: c?.alternative ?? null,
    });
    // A bar at either end with under two beats of music is a pickup or a ringing end, not a bar of its own.
    let heard = 0;
    for (let i = Math.max(0, b); i < Math.min(n, b + 4); i++)
      if (atBeat[i]) heard++;
    if ((b === start || b + 4 > lastBeat) && heard < 2) continue;
    if (first && second && first.text !== second.text)
      bars.push({ time, beat: b, chords: [entry(first), entry(second)] });
    else bars.push({ time, beat: b, chords: [entry(whole)] });
  }
  const tempo = Math.round(analysis.tempo);
  const lines: string[] = [];
  for (let i = 0; i < bars.length; i += 4)
    lines.push(
      "| " +
        bars
          .slice(i, i + 4)
          .map((bar) => bar.chords.map((c) => c.text).join(" "))
          .join(" | ") +
        " |",
    );
  return { key, tempo, beatsPerBar: 4, bars, text: lines.join("\n") };
}
