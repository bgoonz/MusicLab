/**
 * The chords the chord bench plays, built from the band's recorded guitar and piano notes.
 *
 * A chord is its notes' samples added together: a guitar-shaped voicing strummed (15 ms between
 * strings), or a piano voicing struck together (the root in the left hand, the chord close above it in
 * the right). A note between two sampled ones is the nearest sample played faster or slower, as the
 * SDK's sampler does (Web Audio's playbackRate).
 */
import {
  loadNote,
  RATE,
  recordedNotes,
  type RecordedNote,
} from "../tuner/samples";

/** 1.45 s: enough ring to judge, and short enough for one of Basic Pitch's two-second windows. */
export const CLIP_SECONDS = 1.45;
/** When the first note sounds in the clip. */
export const STRUM_AT = 0.05;
const STRUM_GAP = 0.015;
/** The clip's level: the RMS of its ringing part, about what a recorded chord is. */
export const LEVEL = 0.1;

export const INSTRUMENTS = [
  "nylon-guitar",
  "steel-guitar",
  "electric-guitar",
  "piano",
] as const;
export type Instrument = (typeof INSTRUMENTS)[number];

export const ROOTS = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;

/** Triads and sevenths, by the symbol lab.theory.chordTimeline uses after the root. */
export const QUALITIES = [
  { suffix: "", name: "major", tones: [0, 4, 7] },
  { suffix: "m", name: "minor", tones: [0, 3, 7] },
  { suffix: "dim", name: "diminished", tones: [0, 3, 6] },
  { suffix: "aug", name: "augmented", tones: [0, 4, 8] },
  { suffix: "maj7", name: "major 7", tones: [0, 4, 7, 11] },
  { suffix: "7", name: "dominant 7", tones: [0, 4, 7, 10] },
  { suffix: "m7", name: "minor 7", tones: [0, 3, 7, 10] },
  { suffix: "m7b5", name: "half-diminished", tones: [0, 3, 6, 10] },
  { suffix: "dim7", name: "diminished 7", tones: [0, 3, 6, 9] },
] as const;
export type Quality = (typeof QUALITIES)[number];

export interface Chord {
  /** 0 = C. */
  root: number;
  quality: Quality;
  /** "Ebm7b5". */
  name: string;
  /** The pitch classes a right reading names. */
  classes: number[];
}

export function chord(root: number, quality: Quality): Chord {
  return {
    root,
    quality,
    name: `${ROOTS[root]}${quality.suffix}`,
    classes: quality.tones.map((t) => (root + t) % 12).sort((a, b) => a - b),
  };
}

/** The MIDI notes, lowest first, as a guitarist or a pianist would voice the chord. */
export function voicing(c: Chord, instrument: Instrument): number[] {
  const tones: readonly number[] = c.quality.tones;
  const third = tones[1]!;
  const fifth = tones[2]!;
  if (instrument === "piano")
    return [48 + c.root, ...tones.map((t) => 60 + c.root + t)];
  // A barre chord from the low E or A string (E2 to D#3): 1 5 (1 or 7) 3 5 1.
  const low = 40 + ((c.root + 12 - 4) % 12);
  return [
    low,
    low + fifth,
    low + (tones[3] ?? 12),
    low + 12 + third,
    low + 12 + fifth,
    low + 24,
  ];
}

/** Each instrument's sampled notes (the loud layer where there are layers, one take). */
let library: Map<string, Map<number, RecordedNote>> | undefined;
function samplesOf(instrument: Instrument) {
  library ??= recordedNotes()
    .filter(
      (note) =>
        (INSTRUMENTS as readonly string[]).includes(note.instrument) &&
        note.layer !== "soft",
    )
    .reduce((all, note) => {
      const list = all.get(note.instrument) ?? new Map<number, RecordedNote>();
      if (!list.has(note.named)) list.set(note.named, note);
      return all.set(note.instrument, list);
    }, new Map<string, Map<number, RecordedNote>>());
  return library.get(instrument)!;
}

const decoded = new Map<string, Float32Array>();
function samples(file: string) {
  let buffer = decoded.get(file);
  if (!buffer) decoded.set(file, (buffer = loadNote(file)));
  return buffer;
}

/** The sample `ratio` times as fast, as Web Audio's playbackRate plays it (linear interpolation). */
export function repitch(input: Float32Array, ratio: number) {
  if (ratio === 1) return input;
  const out = new Float32Array(Math.floor((input.length - 1) / ratio));
  for (let i = 0; i < out.length; i++) {
    const at = i * ratio;
    const k = Math.floor(at);
    out[i] = input[k]! + (input[k + 1]! - input[k]!) * (at - k);
  }
  return out;
}

/** The chord as 48 kHz mono samples, CLIP_SECONDS long, at LEVEL. */
export function renderChord(c: Chord, instrument: Instrument): Float32Array {
  const out = new Float32Array(Math.round(CLIP_SECONDS * RATE));
  const sampled = samplesOf(instrument);
  const at = [...sampled.keys()];
  voicing(c, instrument).forEach((midi, index) => {
    const nearest = at.reduce((best, n) =>
      Math.abs(n - midi) < Math.abs(best - midi) ? n : best,
    );
    const note = repitch(
      samples(sampled.get(nearest)!.file),
      2 ** ((midi - nearest) / 12),
    );
    const start = Math.round(
      (STRUM_AT + (instrument === "piano" ? 0 : index * STRUM_GAP)) * RATE,
    );
    for (let i = 0; i < note.length && start + i < out.length; i++)
      out[start + i]! += note[i]!;
  });
  let sum = 0;
  let count = 0;
  for (let i = Math.round(0.1 * RATE); i < Math.round(1.1 * RATE); i++, count++)
    sum += out[i]! * out[i]!;
  const scale = LEVEL / Math.sqrt(sum / count || 1);
  return out.map((v) => v * scale);
}
