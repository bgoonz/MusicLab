import type { ChordAnalysis, TranscribedNote } from "@practice-lab/protocol";
import { decodeBeats, type BeatChord } from "./chord-beats";
import {
  ROOT_NAMES,
  chordSymbol,
  chordTones,
  type ChordKey,
} from "../chords/chord-names";

/**
 * A practice chart from Basic Pitch notes: chords over time, with gaps for rests and melody.
 *
 * 1. Every 0.1 s, a pitch-class profile: how strongly each of the 12 pitch classes rings (so a
 *    staggered strum counts together and a passing note counts less), and the bass note.
 * 2. Each profile is compared (cosine) with chord templates: triads, sevenths, sixths, sus,
 *    add9, diminished and augmented, on every root (the types and their names are chord-names.ts's,
 *    shared with the SDK's other chord namers). A bass on the root earns a small bonus;
 *    richer chords pay a small price so a passing note doesn't turn C into Cmaj7.
 * 3. Viterbi smoothing picks the best path through time, paying for every change of chord,
 *    so a chord holds through a decaying strum and a quick passing note.
 * 4. Each chord's bass decides slash chords: C/E (an inversion), C/B (a bass walk).
 */

export interface ChordTimelineItem {
  time: number;
  end: number;
  /** The chord symbol: "Cmaj7", "Am", "G7/B". */
  text: string;
  /** Root pitch class, 0 = C. */
  root: number;
  /** Everything after the root: "", "m", "7", "maj7", "m7b5", "sus4", … */
  quality: string;
  /** The bass pitch class when it isn't the root (a slash chord), else null. */
  bass: number | null;
}

/** Pitch-class names when no key is known (chord-names.ts's): kept under this name for tools that used it. */
export const CHORD_ROOT_NAMES = ROOT_NAMES;

/**
 * The shapes a moment is scored against, and how much less likely each is than a triad. The types and
 * their tones are chord-names.ts's; the list and the weights are this engine's own.
 */
const PRIORS: [suffix: string, prior: number][] = [
  ["", 0],
  ["m", 0],
  ["7", 0.03],
  ["maj7", 0.03],
  ["m7", 0.03],
  ["m7b5", 0.04],
  ["dim", 0.04],
  ["dim7", 0.06],
  ["aug", 0.05],
  ["sus2", 0.04],
  ["sus4", 0.03],
  ["7sus4", 0.05],
  ["6", 0.05],
  ["m6", 0.05],
  ["add9", 0.05],
];
const QUALITIES = PRIORS.map(([suffix, prior]) => ({
  suffix,
  tones: chordTones(suffix),
  prior,
}));

interface Template {
  root: number;
  quality: number;
  vector: Float32Array;
  tones: Set<number>;
}

const TEMPLATES: Template[] = [];
for (let root = 0; root < 12; root++) {
  QUALITIES.forEach(({ tones }, quality) => {
    const vector = new Float32Array(12);
    // A fifth is often quiet or left out of a voicing; the other tones define the chord.
    for (const interval of tones)
      vector[(root + interval) % 12] = interval === 7 ? 0.7 : 1;
    const norm = Math.hypot(...vector);
    for (let i = 0; i < 12; i++) vector[i]! /= norm;
    TEMPLATES.push({
      root,
      quality,
      vector,
      tones: new Set(tones.map((interval) => (root + interval) % 12)),
    });
  });
}

const STEP = 0.1;
/** What a frame scores as "no chord": below this, a template doesn't fit well enough to name. */
const NO_CHORD = 0.78;
/** The price of changing chord between two frames. */
const CHANGE = 0.35;
/** A bass on the root makes that reading likelier (Am rather than C6, Dm7 rather than F6). */
const ROOT_IN_BASS = 0.06;

interface Frame {
  profile: Float32Array;
  upper: Float32Array;
  bass: number | null;
  voices: number;
}

function frames(notes: readonly TranscribedNote[]): Frame[] {
  const kept = notes.filter(
    (note) => note.duration >= 0.09 && note.velocity >= 0.12,
  );
  if (!kept.length) return [];
  const last = Math.max(...kept.map((note) => note.time + note.duration));
  const count = Math.ceil(last / STEP);
  const out: Frame[] = Array.from({ length: count }, () => ({
    profile: new Float32Array(12),
    upper: new Float32Array(12),
    bass: null,
    voices: 0,
  }));
  const lows: number[] = new Array(count).fill(Infinity);
  const sounding: { midi: number; weight: number }[][] = Array.from(
    { length: count },
    () => [],
  );
  for (const { midi, time, duration, velocity } of kept) {
    const end = time + duration;
    for (
      let i = Math.max(0, Math.floor(time / STEP));
      i < Math.min(count, Math.ceil(end / STEP));
      i++
    ) {
      const overlap = Math.min(end, (i + 1) * STEP) - Math.max(time, i * STEP);
      // A note decays: weigh it less the longer it has rung, so the next strum takes over.
      const age = Math.max(0, i * STEP - time);
      const weight = velocity * (overlap / STEP) * Math.exp(-0.35 * age);
      const frame = out[i]!;
      frame.profile[midi % 12] = Math.max(frame.profile[midi % 12]!, weight);
      sounding[i]!.push({ midi, weight });
      if (weight >= 0.12 && midi < lows[i]!) lows[i] = midi;
    }
  }
  out.forEach((frame, i) => {
    const peak = Math.max(...frame.profile);
    frame.voices = frame.profile.filter(
      (w) => w >= Math.max(0.08, peak * 0.2),
    ).length;
    if (!Number.isFinite(lows[i]!)) return;
    frame.bass = lows[i]! % 12;
    // What rings above the bass note itself (a B an octave up still counts; the bass B doesn't).
    for (const { midi, weight } of sounding[i]!)
      if (midi !== lows[i])
        frame.upper[midi % 12] = Math.max(frame.upper[midi % 12]!, weight);
  });
  return out;
}

/** How well each template fits a frame (cosine plus the bass bonus, minus the prior). */
function emissions(frame: Frame): Float32Array {
  const scores = new Float32Array(TEMPLATES.length + 1);
  const norm = Math.hypot(...frame.profile);
  scores[TEMPLATES.length] = NO_CHORD;
  if (!norm || frame.voices < 2) {
    // Silence or one line of melody: no chord here.
    for (let t = 0; t < TEMPLATES.length; t++) scores[t] = 0;
    return scores;
  }
  TEMPLATES.forEach((template, t) => {
    let dot = 0;
    for (let i = 0; i < 12; i++) dot += template.vector[i]! * frame.profile[i]!;
    let score = dot / norm - QUALITIES[template.quality]!.prior;
    if (frame.bass === template.root) score += ROOT_IN_BASS;
    // Two notes alone (a dyad) are weak evidence for any chord.
    if (frame.voices === 2) score *= 0.9;
    scores[t] = score;
  });
  return scores;
}

/** The best path of chords (index into TEMPLATES, or TEMPLATES.length for none) through the frames. */
function viterbi(frames: Frame[]): number[] {
  const states = TEMPLATES.length + 1;
  let score = emissions(frames[0]!);
  const back: Int16Array[] = [];
  for (let i = 1; i < frames.length; i++) {
    const emit = emissions(frames[i]!);
    let best = 0;
    for (let s = 1; s < states; s++) if (score[s]! > score[best]!) best = s;
    const next = new Float32Array(states);
    const from = new Int16Array(states);
    for (let s = 0; s < states; s++) {
      const stay = score[s]!;
      const move = score[best]! - CHANGE;
      if (stay >= move) {
        next[s] = stay + emit[s]!;
        from[s] = s;
      } else {
        next[s] = move + emit[s]!;
        from[s] = best;
      }
    }
    back.push(from);
    score = next;
  }
  let state = 0;
  for (let s = 1; s < states; s++) if (score[s]! > score[state]!) state = s;
  const path = [state];
  for (let i = back.length - 1; i >= 0; i--)
    path.push((state = back[i]![state]!));
  return path.reverse();
}

/**
 * Chords over time: `[{ time, end, text, root, quality, bass }]`. From lab.media.analyze's beat
 * analysis (the dependable way: a chord a beat, changes on beats, each with `confidence`, the
 * `alternative` where unsure, and its `beat` and `beats`), or from Basic Pitch notes (lab.media.transcribe).
 */
export function chordTimeline(input: ChordAnalysis): BeatChord[];
export function chordTimeline(
  input: readonly TranscribedNote[],
  options?: TimelineOptions,
): ChordTimelineItem[];
export function chordTimeline(
  input: readonly TranscribedNote[] | ChordAnalysis,
  options?: TimelineOptions,
): ChordTimelineItem[];
export function chordTimeline(
  input: readonly TranscribedNote[] | ChordAnalysis,
  options: TimelineOptions = {},
): ChordTimelineItem[] {
  if (!Array.isArray(input)) {
    const analysis = input as ChordAnalysis;
    return Array.isArray(analysis?.beats) ? decodeBeats(analysis).chords : [];
  }
  return fromNotes(input, options.key ?? null);
}

export interface TimelineOptions {
  /** With notes: the key to spell the chords in (lab.theory.chordKey); none gives the plain names. */
  key?: ChordKey | null;
}

function fromNotes(
  notes: readonly TranscribedNote[],
  key: ChordKey | null,
): ChordTimelineItem[] {
  const all = frames(notes);
  if (!all.length) return [];
  const path = viterbi(all);
  const chart: ChordTimelineItem[] = [];
  let start = 0;
  for (let i = 1; i <= path.length; i++) {
    if (i < path.length && path[i] === path[start]) continue;
    const state = path[start]!;
    if (state < TEMPLATES.length && (i - start) * STEP > 0.3)
      chart.push(
        named(
          TEMPLATES[state]!,
          all.slice(start, i),
          start * STEP,
          i * STEP,
          key,
        ),
      );
    start = i;
  }
  // A bass walk under one chord (C, C/B) splits it; neighbours that read the same join up.
  const joined: ChordTimelineItem[] = [];
  for (const item of chart) {
    const last = joined.at(-1);
    if (
      last &&
      last.text === item.text &&
      Math.abs(last.end - item.time) < 1e-6
    )
      last.end = item.end;
    else joined.push(item);
  }
  return joined;
}

/** Name a chord, reading its bass from the frames it covers. */
function named(
  template: Template,
  span: Frame[],
  time: number,
  end: number,
  key: ChordKey | null,
): ChordTimelineItem {
  const parts = splitByBass(span);
  const bass = parts.bass;
  let quality = QUALITIES[template.quality]!.suffix;
  let slash: number | null =
    bass !== null && bass !== template.root ? bass : null;
  if (slash !== null && !template.tones.has(slash)) {
    // A bass outside the chord only counts when it's held (a walk or pedal), not a stray low note.
    if (parts.share < 0.6) slash = null;
  }
  if (slash !== null) {
    // A seventh or sixth heard only in the bass is the bass walking, not part of the chord: C/B, not Cmaj7/B.
    const interval = (slash - template.root + 12) % 12;
    if (interval === 11 && quality === "maj7" && parts.above[slash]! < 0.15)
      quality = "";
    else if (
      interval === 10 &&
      (quality === "7" || quality === "m7") &&
      parts.above[slash]! < 0.15
    )
      quality = quality === "7" ? "" : "m";
    else if (
      interval === 9 &&
      (quality === "6" || quality === "m6") &&
      parts.above[slash]! < 0.15
    )
      quality = quality === "6" ? "" : "m";
  }
  const text = chordSymbol(template.root, quality, { key, bass: slash });
  return {
    time: Math.round(time * 10) / 10,
    end: Math.round(end * 10) / 10,
    text,
    root: template.root,
    quality,
    bass: slash,
  };
}

/** The bass most of the span sits on, its share of the span, and how strongly each pitch class rings above it. */
function splitByBass(span: Frame[]) {
  const counts = new Map<number, number>();
  for (const frame of span)
    if (frame.bass !== null)
      counts.set(frame.bass, (counts.get(frame.bass) ?? 0) + 1);
  let bass: number | null = null;
  let most = 0;
  for (const [pc, count] of counts)
    if (count > most) {
      bass = pc;
      most = count;
    }
  const above = new Float32Array(12);
  for (const frame of span)
    for (let pc = 0; pc < 12; pc++)
      above[pc] = Math.max(above[pc]!, frame.upper[pc]!);
  return { bass, share: span.length ? most / span.length : 0, above };
}
