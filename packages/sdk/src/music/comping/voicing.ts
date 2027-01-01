import { Chord, Interval, Note } from "tonal";
import { splitSlash } from "../../chords/chord-symbol";
import type { VoicingStyle } from "../feel";

/**
 * Comping voicings the way players voice chords: rootless jazz voicings (the bass has the root),
 * shells, triads and close voicings with inversions, open (drop-2) ballad voicings, power chords and
 * quartal (fourths) voicings. Each chord picks the shape nearest the previous one, so the voices move
 * smoothly instead of jumping in root position. Pure.
 */

interface Degrees {
  root: number;
  third: number | null;
  fifth: number | null;
  seventh: number | null;
  sixth: boolean;
  /** Extensions written in the symbol, as semitones above the root mod 12 (b9 = 1, #11 = 6, 13 = 9…). */
  tensions: number[];
  /** The chord's own pitch classes (mod-12 semitones above the root), in chord order. */
  tones: number[];
  dominant: boolean;
  minor: boolean;
}

function degrees(symbol: string): Degrees | null {
  const chord = Chord.get(splitSlash(symbol)[0]!);
  if (chord.empty || !chord.tonic) return null;
  const root = Note.chroma(chord.tonic);
  const semis = chord.intervals.map((i) => Interval.semitones(i) ?? 0);
  const mod = semis.map((s) => ((s % 12) + 12) % 12);
  const has = (s: number) => semis.includes(s);
  // An 11th chord leaves its third out: the 11th stands there, as in a sus chord.
  const third = has(4)
    ? 4
    : has(3)
      ? 3
      : has(5) || has(17)
        ? 5
        : has(2)
          ? 2
          : null;
  const fifth = has(7) ? 7 : has(6) ? 6 : has(8) ? 8 : null;
  const seventh = has(11)
    ? 11
    : has(10)
      ? 10
      : has(9) && third === 3 && fifth === 6 && chord.intervals.includes("7d")
        ? 9
        : null;
  const sixth = has(9) && seventh !== 9;
  const tensions = semis.filter((s) => s > 12).map((s) => s % 12);
  return {
    root,
    third,
    fifth,
    seventh,
    sixth,
    tensions,
    tones: [...new Set(mod)],
    dominant: third === 4 && seventh === 10,
    minor: third === 3,
  };
}

/** The pitch classes (semitones above the root) a style voices, in the order they stack from the bottom. */
export function voicingDegrees(symbol: string, style: VoicingStyle): number[] {
  const d = degrees(symbol);
  if (!d) return [];
  const t = (n: number) => d.tensions.includes(n);
  const ninth = t(1) ? 1 : t(3) && d.dominant ? 3 : 2;
  // A dominant's fifth gives way to the 13th, but not over a flat ninth: a V7b9 (the V of a minor key) keeps
  // its fifth, since a natural 13th there is the major key's third.
  const fifthOr13 =
    d.fifth !== null && d.fifth !== 7
      ? d.fifth
      : t(8)
        ? 8
        : t(1) && !t(9)
          ? 7
          : 9;
  switch (style) {
    case "power":
      return d.fifth === 7 ? [0, 7, 12] : d.tones.slice(0, 3);
    case "shell": {
      if (d.third === null) return [0, d.fifth ?? 7, 12];
      if (d.seventh !== null)
        return [
          d.third,
          d.seventh,
          d.dominant ? ninth + 12 : (d.fifth ?? 7) + 12,
        ];
      return [d.third, d.fifth ?? 7, d.sixth ? 9 : 12];
    }
    case "rootless": {
      // A power chord has no third to choose: it stays a power chord.
      if (d.third === null) return [0, d.fifth ?? 7, 12];
      // Sus chords: the fourth or second stands where the third would be.
      if (d.third === 2) return [2, d.fifth ?? 7, d.seventh ?? 12];
      if (d.third === 5)
        return [5, t(9) ? 9 : (d.fifth ?? 7), d.seventh ?? 12, t(1) ? 1 : 2];
      // Diminished: the seventh the symbol names, and none for a plain triad (Cdim isn't Cm7b5).
      if (d.third === 3 && d.fifth === 6) {
        if (d.seventh === null) return [3, 6, 12];
        return d.seventh === 11 ? [3, 6, 11, 2] : [3, 6, d.seventh, 12];
      }
      if (d.dominant) return [4, fifthOr13, 10, ninth];
      if (d.seventh === 11) return [d.third, d.fifth ?? 7, 11, 2];
      if (d.seventh === 10) return [3, d.fifth ?? 7, 10, 2];
      if (d.sixth) return [d.third, 7, 9, 2];
      // A plain triad: add the ninth (and the sixth on major), colours a jazz pianist adds anyway.
      if (d.fifth !== null && d.fifth !== 7) return [d.third, d.fifth, 12, 2];
      return d.minor ? [3, 7, 12, 2] : [4, 7, 9, 2];
    }
    case "quartal": {
      if (d.third === 3 && d.fifth === 6)
        return voicingDegrees(symbol, "rootless");
      if (d.third === null) return [0, d.fifth ?? 7, 12];
      // Sus chords are fourths already: D G C is Csus2, G C F is Csus4.
      if (d.third === 2) return [2, 7, 12];
      if (d.third === 5 && d.seventh !== 10) return [7, 12, 17];
      if (d.third === 4 && d.fifth === 8 && !d.dominant) return [4, 8, 12, 14];
      if (d.dominant || d.third === 5)
        // b7 3 13 9, the 13th and 9th altered when the symbol says so (G7b9: F B D Ab).
        return [10, (d.third === 5 ? 5 : 4) + 12, fifthOr13 + 12, ninth + 24];
      if (d.minor) return [2, 7, 12, 17];
      return [4, 9, 14, 19];
    }
    case "open":
    case "triads":
    case "close": {
      // Chord tones up to four: drop the fifth, then the root, from bigger chords.
      let tones = [...d.tones];
      // A flat ninth beside its root is a cluster; the bass has the root.
      if (t(1) && tones.length > 4) tones = tones.filter((s) => s !== 0);
      if (tones.length > 4 && d.fifth === 7)
        tones = tones.filter((s) => s !== 7);
      if (tones.length > 4) tones = tones.filter((s) => s !== 0);
      return tones.slice(0, 4);
    }
  }
}

const SMALL = 2;

/** Too muddy: a second below E3, or a third below C3 (low-interval limits). */
function muddy(notes: number[]) {
  for (let i = 1; i < notes.length; i++) {
    const gap = notes[i]! - notes[i - 1]!;
    if (gap <= SMALL && notes[i - 1]! < 52) return true;
    if (gap <= 4 && notes[i - 1]! < 48) return true;
  }
  return false;
}

/** Stack pitch classes upward from `bottom` (a MIDI note with the first class). */
function stack(classes: number[], bottom: number): number[] {
  const notes = [bottom];
  for (const pc of classes.slice(1)) {
    let midi = notes.at(-1)! + 1;
    while (((midi % 12) + 12) % 12 !== ((pc % 12) + 12) % 12) midi++;
    notes.push(midi);
  }
  return notes;
}

/** Every voicing of the style's tones in `range` (rotations for close shapes, drop-2 for open ones). */
export function voicingCandidates(
  symbol: string,
  style: VoicingStyle,
  range: [number, number],
): number[][] {
  const d = degrees(symbol);
  if (!d) return [];
  const steps = voicingDegrees(symbol, style);
  if (!steps.length) return [];
  const [low, high] = range;
  const fixed = style === "power" || style === "quartal";
  const orders: number[][] = fixed
    ? [steps]
    : steps.map((_, i) => [...steps.slice(i), ...steps.slice(0, i)]);
  const out: number[][] = [];
  const seen = new Set<string>();
  for (const order of orders) {
    const classes = order.map((s) => d.root + s);
    for (let bottom = low - 12; bottom <= high; bottom++) {
      if ((((bottom - classes[0]!) % 12) + 12) % 12 !== 0) continue;
      let notes = fixed
        ? order.map((s) => bottom + s - order[0]!)
        : stack(classes, bottom);
      if (style === "open" && notes.length >= 4) {
        // Drop-2: the second voice from the top goes down an octave.
        const dropped = notes[notes.length - 2]! - 12;
        notes = [
          dropped,
          ...notes.filter((_, i) => i !== notes.length - 2),
        ].sort((a, b) => a - b);
      } else if (style === "open" && notes.length === 3) {
        notes = [notes[0]!, notes[2]!, notes[1]! + 12];
      }
      if (notes[0]! < low || notes.at(-1)! > high || muddy(notes)) continue;
      const key = notes.join();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(notes);
      }
    }
  }
  return out;
}

/** How far voices move between two voicings (each note to the nearest note of the other, both ways). */
function motion(a: number[], b: number[]) {
  const near = (list: number[], m: number) =>
    Math.min(...list.map((x) => Math.abs(x - m)));
  return (
    (b.reduce((s, m) => s + near(a, m), 0) +
      a.reduce((s, m) => s + near(b, m), 0)) /
    2
  );
}

export interface VoiceOptions {
  style?: VoicingStyle;
  /** Lowest and highest MIDI notes (default C3–G5, 48–79). */
  range?: [number, number];
  /** The previous voicing (MIDI notes), to move from smoothly. */
  previous?: readonly number[] | null;
}

/**
 * A voicing for one chord as MIDI notes, low to high: voiceFor("G7", { style: "rootless", previous })
 * → [53, 57, 59, 64] (F A B E). Falls back to a close voicing, then to the chord's notes from C4, so it
 * always returns something for a known chord; [] for an unknown one. Pure.
 */
export function voiceFor(symbol: string, options: VoiceOptions = {}): number[] {
  const style = options.style ?? "triads";
  const range = options.range ?? [48, 79];
  let candidates = voicingCandidates(symbol, style, range);
  if (!candidates.length && style !== "close")
    candidates = voicingCandidates(symbol, "close", [
      Math.min(range[0], 48),
      Math.max(range[1], 84),
    ]);
  if (!candidates.length) {
    const d = degrees(symbol);
    return d
      ? stack(
          d.tones.map((s) => d.root + s),
          60 + d.root,
        )
      : [];
  }
  const center = (range[0] + range[1]) / 2;
  const mean = (notes: number[]) =>
    notes.reduce((a, b) => a + b, 0) / notes.length;
  const previous = options.previous?.length ? [...options.previous] : null;
  const cost = (notes: number[]) =>
    (previous ? motion(previous, notes) : 0) +
    Math.abs(mean(notes) - center) * (previous ? 0.35 : 1);
  return candidates.reduce((best, c) => (cost(c) < cost(best) ? c : best));
}

/** Voicings for a whole progression, each moving smoothly from the last. Pure. */
export function voiceProgression(
  symbols: readonly string[],
  options: Omit<VoiceOptions, "previous"> = {},
): number[][] {
  let previous: number[] | null = null;
  return symbols.map(
    (symbol) => (previous = voiceFor(symbol, { ...options, previous })),
  );
}
