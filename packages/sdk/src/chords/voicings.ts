import { Chord, Note } from "tonal";
import { CHORD_SHAPES } from "./chord-shapes";
import { splitSlash } from "./chord-symbol";
import { chordTones, shapeKey, type ChordTones } from "./chord-tones";
import { grip, GUITAR_SCALE, shapeRank, UKULELE_SCALE } from "./fretting";
import { spellMidi } from "../theory/spelling";

/**
 * Instrument voicings: keyboard inversions within a range, guitar chord shapes, and choosing the
 * voicing nearest the previous one so changes move smoothly. Pure functions, unit-tested.
 */

export const STANDARD_TUNING = ["E2", "A2", "D3", "G3", "B3", "E4"] as const;

const midiOf = (note: string | number) => {
  const midi = typeof note === "number" ? note : Note.midi(note);
  if (midi === null || midi === undefined)
    throw new RangeError(`Unknown note "${note}"`);
  return midi;
};
const chroma = (pc: string) => Note.chroma(pc);

/** How a chord symbol spells each pitch class (0–11): "A" → 1 is "C#"; a slash bass as written. */
function spellings(symbol: string): Map<number, string> {
  const [main, slash] = splitSlash(symbol);
  const names = new Map<number, string>();
  for (const pc of Chord.get(main!).notes) names.set(chroma(pc), pc);
  const bass = slash ? Note.get(slash).pc : "";
  if (bass) names.set(chroma(bass), bass);
  return names;
}
const spellIn = (names: Map<number, string>, midi: number) => {
  const pc = names.get(((midi % 12) + 12) % 12);
  return pc ? spellMidi(pc, midi) : Note.fromMidi(midi);
};

/** Pitch classes (0–11) of a chord symbol and its bass (the root, or the slash bass). */
export function chordParts(symbol: string): {
  root: number;
  bass: number;
  tones: number[];
  fifth: number | null;
} {
  const [main, slash] = splitSlash(symbol);
  const chord = Chord.get(main!);
  if (chord.empty || !chord.tonic)
    throw new RangeError(`Unknown chord "${symbol}"`);
  const tones = [...new Set(chord.notes.map(chroma))];
  const root = chroma(chord.tonic);
  const fifthIndex = chord.intervals.findIndex((i) => i === "5P");
  return {
    root,
    bass: slash ? chroma(slash) : root,
    tones,
    fifth: fifthIndex >= 0 ? chroma(chord.notes[fifthIndex]!) : null,
  };
}

export interface KeyboardOptions {
  /** 0 = root position, 1 = first inversion, … (default 0). */
  inversion?: number;
  /** Octave of the lowest note (default 4). */
  octave?: number;
  /** Lowest and highest allowed notes (default ["C3", "C6"]); the voicing moves by octaves to fit. */
  range?: [string | number, string | number];
}

/** One close-position keyboard voicing: keyboard("Cmaj7", { inversion: 1 }) → ["E4","G4","B4","C5"]. */
export function keyboard(
  symbol: string,
  options: KeyboardOptions = {},
): string[] {
  const { tones, root, bass } = chordParts(symbol);
  // Tones in chord order starting from the root, with a slash bass first: with no inversion asked for, a
  // bass that is a note of the chord is the inversion (C/E is E G C, close).
  const ordered = [
    ...tones.slice(tones.indexOf(root)),
    ...tones.slice(0, tones.indexOf(root)),
  ];
  const inversion =
    (((options.inversion ?? Math.max(0, ordered.indexOf(bass))) %
      ordered.length) +
      ordered.length) %
    ordered.length;
  const rotated = [...ordered.slice(inversion), ...ordered.slice(0, inversion)];
  const pcs =
    bass !== root ? [bass, ...rotated.filter((pc) => pc !== bass)] : rotated;
  let previous = (options.octave ?? 4) * 12 + 12 + pcs[0]! - 1;
  const notes = pcs.map((pc) => {
    let midi = previous + 1;
    while (((midi % 12) + 12) % 12 !== pc) midi++;
    previous = midi;
    return midi;
  });
  const [low, high] = (options.range ?? ["C3", "C6"]).map(midiOf) as [
    number,
    number,
  ];
  let shift = 0;
  while (notes[0]! + shift < low) shift += 12;
  while (notes.at(-1)! + shift > high && notes[0]! + shift - 12 >= low)
    shift -= 12;
  const names = spellings(symbol);
  return notes.map((midi) => spellIn(names, midi + shift));
}

/** Every inversion of a chord that fits the range, lowest first. */
export function keyboardVoicings(
  symbol: string,
  options: Omit<KeyboardOptions, "inversion"> = {},
): string[][] {
  const count = chordParts(symbol).tones.length;
  const [low, high] = (options.range ?? ["C3", "C6"]).map(midiOf) as [
    number,
    number,
  ];
  const all: string[][] = [];
  for (
    let octave = Math.floor(low / 12) - 1;
    octave <= Math.floor(high / 12);
    octave++
  ) {
    for (let inversion = 0; inversion < count; inversion++) {
      const voicing = keyboard(symbol, { inversion, octave, range: [0, 127] });
      const midis = voicing.map(midiOf);
      if (
        midis[0]! >= low &&
        midis.at(-1)! <= high &&
        !all.some((v) => v.join() === voicing.join())
      )
        all.push(voicing);
    }
  }
  return all.sort((a, b) => midiOf(a[0]!) - midiOf(b[0]!));
}

export interface GuitarShape {
  /** One entry per string, lowest string first: a fret number (0 = open) or null (not played). */
  frets: (number | null)[];
  /** The finger for each string: 1 = index … 4 = little finger, 0 = open, null = not played. */
  fingers: (number | null)[];
  /** The notes that sound, lowest pitch first. */
  notes: string[];
  /** Lowest fretted fret (0 for an all-open shape). */
  position: number;
  /** Frets between the lowest and highest fretted notes, plus one. */
  span: number;
}

export interface GuitarOptions {
  /** Open-string notes, lowest first (default standard tuning). Works for any fretted instrument. */
  tuning?: readonly string[];
  /** Highest fret to use (default 12). */
  maxFret?: number;
  /** Widest stretch in frets (default 4). */
  maxSpan?: number;
  /** Require the root (or slash bass) as the lowest note (default true). */
  rootInBass?: boolean;
  /** At most this many shapes (default 12). */
  limit?: number;
}

/**
 * Shapes a hand can hold for a chord on a fretted instrument, the usual one first. Standard guitar and
 * ukulele chords come from shapes people play (chord-shapes.ts), also when every string is tuned up or
 * down alike. Other tunings, and chords that list lacks, are worked out here.
 */
export function guitar(
  symbol: string,
  options: GuitarOptions = {},
): GuitarShape[] {
  const tuning = (options.tuning ?? STANDARD_TUNING).map(midiOf);
  const rootInBass = options.rootInBass ?? true;
  let chord = chordTones(symbol);
  if (!chord) throw new RangeError(`Unknown chord "${symbol}"`);
  // Without the bass note lowest, a slash bass that isn't a chord note is left to the bass player.
  if (!rootInBass && !chord.tones.includes(chord.bass))
    chord = chordTones(splitSlash(symbol)[0])!;
  const limits: Limits = {
    tuning,
    maxFret: options.maxFret ?? 12,
    maxSpan: options.maxSpan ?? 4,
    rootInBass,
  };
  const known = knownShapes(chord, limits);
  const names = spellings(symbol);
  return (known.length ? known : workedOut(chord, limits))
    .slice(0, options.limit ?? 12)
    .map(({ frets, fingers }) => {
      const { low, span } = reach(frets);
      return {
        frets,
        fingers,
        notes: sounding(frets, tuning)
          .sort((a, b) => a - b)
          .map((m) => spellIn(names, m)),
        position: low,
        span,
      };
    });
}

interface Limits {
  tuning: number[];
  maxFret: number;
  maxSpan: number;
  rootInBass: boolean;
}
type Frets = (number | null)[];
type Held = Pick<GuitarShape, "frets" | "fingers">;

/** The notes that sound, by string. */
const sounding = (frets: Frets, tuning: number[]) =>
  frets.flatMap((fret, i) => (fret === null ? [] : [tuning[i]! + fret]));

/** The lowest and highest fretted frets, and how many frets they cover (0 when nothing is fretted). */
function reach(frets: Frets) {
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  if (!fretted.length) return { low: 0, high: 0, span: 0 };
  const low = Math.min(...fretted);
  const high = Math.max(...fretted);
  return { low, high, span: high - low + 1 };
}

const KNOWN_TUNINGS = {
  guitar: STANDARD_TUNING.map(midiOf),
  ukulele: ["G4", "C4", "E4", "A4"].map(midiOf),
};

/** The shapes people play for a chord, or none for another tuning or a chord the list lacks. */
function knownShapes(chord: ChordTones, limits: Limits): Held[] {
  const { tuning, maxFret, maxSpan, rootInBass } = limits;
  for (const instrument of ["guitar", "ukulele"] as const) {
    const usual = KNOWN_TUNINGS[instrument];
    // Every string tuned up or down alike plays the same shapes, named for another root.
    const shift = tuning[0]! - usual[0]!;
    if (
      tuning.length !== usual.length ||
      tuning.some((m, i) => m - usual[i]! !== shift)
    )
      continue;
    const shapes =
      CHORD_SHAPES[instrument][shapeKey(chord)]?.split("|")[
        (((chord.root - shift) % 12) + 12) % 12
      ];
    return (shapes ? shapes.split(" ") : [])
      .map((text) => {
        const [shape, hand] = text.split(":");
        const frets = [...shape!].map((c) =>
          c === "x" ? null : parseInt(c, 36),
        );
        return {
          frets,
          fingers: frets.map((f, i) => (f === null ? null : Number(hand![i]))),
        };
      })
      .filter(({ frets }) => {
        const { high, span } = reach(frets);
        return (
          high <= maxFret &&
          span <= maxSpan &&
          (!rootInBass ||
            Math.min(...sounding(frets, tuning)) % 12 === chord.bass)
        );
      });
  }
  return [];
}

/** String length in mm, from how low the instrument goes: bass, guitar and banjo, or ukulele and mandolin. */
function scaleOf(tuning: number[]) {
  const lowest = Math.min(...tuning);
  return lowest < 36 ? 860 : lowest < 55 ? GUITAR_SCALE : UKULELE_SCALE;
}

/**
 * Shapes for a chord worked out from the tuning: every note that makes the chord, the bass note lowest,
 * no muted strings between played ones, and a grip one hand can hold (fretting.ts). The first pass also
 * wants what players want: no two strings in unison, open strings only beside the first four frets, and
 * four strings or more. Only when that finds nothing are those let go.
 */
function workedOut(chord: ChordTones, limits: Limits): Held[] {
  const { tuning, maxFret, maxSpan, rootInBass } = limits;
  const { bass, tones } = chord;
  const scale = scaleOf(tuning);
  const strings = tuning.length;
  // A re-entrant tuning (a ukulele's high G) doubles notes by design.
  const ascending = tuning.every((m, i) => !i || m > tuning[i - 1]!);
  const candidates = new Map<string, Frets>();

  for (let base = 1; base <= Math.max(1, maxFret - maxSpan + 1); base++) {
    // Choices per string: muted, open, or a chord tone within the window.
    const choices = tuning.map((open) => {
      const frets: Frets = [null];
      for (const fret of [
        0,
        ...Array.from({ length: maxSpan }, (_, i) => base + i),
      ])
        if (
          fret <= maxFret &&
          (tones.includes((open + fret) % 12) || (open + fret) % 12 === bass)
        )
          frets.push(fret);
      return frets;
    });
    const walk = (frets: Frets) => {
      if (frets.length === strings) {
        const key = frets.join();
        if (!candidates.has(key) && complete(frets)) candidates.set(key, frets);
        return;
      }
      const ended = frets.length > 0 && frets.at(-1) === null;
      const started = frets.some((f) => f !== null);
      for (const choice of choices[frets.length]!) {
        // Once the top strings are muted, nothing plays above them.
        if (choice !== null && ended && started) continue;
        walk([...frets, choice]);
      }
    };
    walk([]);
  }

  function complete(frets: Frets) {
    const midis = sounding(frets, tuning);
    // Four strings or fewer (ukulele, mandolin pairs): every string sounds.
    if (midis.length < Math.min(strings <= 4 ? strings : 3, strings))
      return false;
    const pcs = new Set(midis.map((m) => m % 12));
    const lowest = Math.min(...midis);
    if (rootInBass && lowest % 12 !== bass) return false;
    // A bass that isn't a chord note belongs at the bottom only.
    if (
      !tones.includes(bass) &&
      midis.some((m) => m !== lowest && m % 12 === bass)
    )
      return false;
    return (
      chord.needed.every((pc) => pcs.has(pc)) ||
      (strings <= 4 && chord.fourStrings.every((pc) => pcs.has(pc)))
    );
  }

  const held = [...candidates.values()].flatMap((frets) => {
    const hold = grip(frets, scale);
    if (!hold) return [];
    const midis = sounding(frets, tuning);
    const usual =
      (!ascending || new Set(midis).size === midis.length) &&
      (!frets.includes(0) || reach(frets).high <= 4) &&
      midis.length >= Math.min(4, strings, tones.length + 1);
    return [
      {
        frets,
        fingers: hold.fingers,
        usual,
        rank: shapeRank(frets, hold.effort),
      },
    ];
  });
  const usual = held.filter((shape) => shape.usual);
  return (usual.length ? usual : held).sort((a, b) => a.rank - b.rank);
}

/**
 * How far the voices move from one voicing to the next, in semitones: each note's distance to the
 * nearest note of the other chord, both ways, halved. Works when the chords have different
 * numbers of notes (a 6-string shape to a 4-string one).
 */
export function movement(
  from: readonly (string | number)[],
  to: readonly (string | number)[],
): number {
  const a = from.map(midiOf);
  const b = to.map(midiOf);
  if (!a.length || !b.length) return 0;
  const nearestIn = (list: number[], m: number) =>
    Math.min(...list.map((x) => Math.abs(x - m)));
  const total =
    b.reduce((sum, m) => sum + nearestIn(a, m), 0) +
    a.reduce((sum, m) => sum + nearestIn(b, m), 0);
  return Math.round(total / 2);
}

/** The candidate voicing nearest the previous one. */
export function nearest<T extends readonly (string | number)[]>(
  previous: readonly (string | number)[],
  candidates: readonly T[],
): T {
  if (!candidates.length)
    throw new RangeError("nearest needs at least one candidate");
  return candidates.reduce((best, candidate) =>
    movement(previous, candidate) < movement(previous, best) ? candidate : best,
  );
}

/**
 * Voicings for a whole progression that move as little as possible (best over the whole
 * progression, not just chord to chord). For keyboard: lists of notes. For guitar: shapes, also
 * weighing how far the hand travels and how usual each shape is.
 */
export function voiceLead(
  chords: readonly string[],
  options: {
    instrument?: "keyboard";
    range?: [string | number, string | number];
  },
): string[][];
export function voiceLead(
  chords: readonly string[],
  options: { instrument: "guitar" } & GuitarOptions,
): GuitarShape[];
export function voiceLead(
  chords: readonly string[],
  options: {
    instrument?: "keyboard" | "guitar";
    range?: [string | number, string | number];
  } & GuitarOptions = {},
): (string[] | GuitarShape)[] {
  const guitarMode = options.instrument === "guitar";
  const candidates = chords.map((symbol) =>
    guitarMode
      ? guitar(symbol, { ...options, limit: options.limit ?? 8 })
      : keyboardVoicings(symbol, { range: options.range }),
  );
  candidates.forEach((list, i) => {
    if (!list.length)
      throw new RangeError(`No voicing found for "${chords[i]}"`);
  });
  if (!candidates.length) return [];
  // A guitar's top four notes carry the voices; the strings under them double the bass.
  const notesOf = (v: string[] | GuitarShape) =>
    Array.isArray(v) ? v : v.notes.slice(-4);
  // On a guitar the hand moves too, not only the notes: how far along the neck, and how far down the list
  // of usual shapes it has to look.
  const unusual = (index: number) => (guitarMode ? index * 2 : 0);
  const travel = (a: string[] | GuitarShape, b: string[] | GuitarShape) =>
    Array.isArray(a) || Array.isArray(b)
      ? 0
      : Math.abs(Math.max(1, a.position) - Math.max(1, b.position));
  // Viterbi: the cheapest way through the whole progression.
  let costs = candidates[0]!.map((_, i) => unusual(i));
  const back: number[][] = [];
  for (let c = 1; c < candidates.length; c++) {
    const row: number[] = [];
    const nextCosts = candidates[c]!.map((candidate, j) => {
      let best = Infinity;
      let from = 0;
      candidates[c - 1]!.forEach((previous, i) => {
        const cost =
          costs[i]! +
          movement(notesOf(previous), notesOf(candidate)) +
          travel(previous, candidate) +
          unusual(j);
        if (cost < best) {
          best = cost;
          from = i;
        }
      });
      row.push(from);
      return best;
    });
    back.push(row);
    costs = nextCosts;
  }
  let index = costs.indexOf(Math.min(...costs));
  const path = [index];
  for (let c = back.length - 1; c >= 0; c--) {
    index = back[c]![index]!;
    path.unshift(index);
  }
  return path.map((i, c) => candidates[c]![i]!) as (string[] | GuitarShape)[];
}
