import { Chord, Note } from "tonal";
import { splitSlash } from "./chord-symbol";
import { spellMidi } from "./spelling";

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
  // Tones in chord order starting from the root, with a slash bass first.
  const ordered = [
    ...tones.slice(tones.indexOf(root)),
    ...tones.slice(0, tones.indexOf(root)),
  ];
  const inversion =
    (((options.inversion ?? 0) % ordered.length) + ordered.length) %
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
 * Playable shapes for a chord on a fretted instrument, easiest first: every chord tone present
 * (the 5th may be left out of 4-note chords), the bass note lowest, no muted strings between
 * played ones, at most four fingers (a barre counts as one).
 */
export function guitar(
  symbol: string,
  options: GuitarOptions = {},
): GuitarShape[] {
  const tuning = (options.tuning ?? STANDARD_TUNING).map(midiOf);
  const maxFret = options.maxFret ?? 12;
  const maxSpan = options.maxSpan ?? 4;
  const rootInBass = options.rootInBass ?? true;
  const { tones, bass, fifth } = chordParts(symbol);
  const names = spellings(symbol);
  const required =
    tones.length >= 4 && fifth !== null
      ? tones.filter((t) => t !== fifth)
      : tones;
  // Four strings or fewer (ukulele, mandolin pairs): every string sounds.
  const minStrings =
    tuning.length <= 4
      ? tuning.length
      : Math.min(tuning.length, Math.max(3, required.length));
  const found = new Map<string, GuitarShape & { cost: number }>();

  for (let base = 1; base <= Math.max(1, maxFret - maxSpan + 1); base++) {
    // Choices per string: muted, open, or a chord tone within the window.
    const choices = tuning.map((open) => {
      const options: (number | null)[] = [null];
      for (const fret of [
        0,
        ...Array.from({ length: maxSpan }, (_, i) => base + i),
      ]) {
        if (
          fret <= maxFret &&
          tones.includes((open + fret) % 12) &&
          !options.includes(fret)
        )
          options.push(fret);
      }
      return options;
    });
    const walk = (index: number, frets: (number | null)[]) => {
      if (index === tuning.length) {
        consider(frets);
        return;
      }
      for (const choice of choices[index]!) walk(index + 1, [...frets, choice]);
    };
    walk(0, []);
  }

  function consider(frets: (number | null)[]) {
    const played = frets.map((fret, i) =>
      fret === null ? null : tuning[i]! + fret,
    );
    const sounding = played.filter((m): m is number => m !== null);
    if (sounding.length < minStrings) return;
    const first = frets.findIndex((f) => f !== null);
    const last =
      frets.length - 1 - [...frets].reverse().findIndex((f) => f !== null);
    if (frets.slice(first, last + 1).some((f) => f === null)) return; // no gaps
    const pcs = new Set(sounding.map((m) => m % 12));
    if (!required.every((t) => pcs.has(t))) return;
    // The lowest pitch (an open string can sound below a fretted lower string).
    if (rootInBass && Math.min(...sounding) % 12 !== bass) return;
    const fretted = frets.filter((f): f is number => f !== null && f > 0);
    const low = fretted.length ? Math.min(...fretted) : 0;
    const high = fretted.length ? Math.max(...fretted) : 0;
    const span = fretted.length ? high - low + 1 : 0;
    if (span > maxSpan) return;
    // Fingers: one per fretted note, except a barre at the lowest fret covers all of those.
    const atLow = fretted.filter((f) => f === low).length;
    const fingers = fretted.length - (atLow > 1 ? atLow - 1 : 0);
    if (fingers > 4) return;
    // Easy: narrow, low on the neck, few fingers, every string ringing, no barre. Muting low
    // strings is common (root on the 5th string); muting top strings and open strings far up the
    // neck are not.
    const mutedLow = first;
    const mutedHigh = frets.length - 1 - last;
    const openHighUp = low >= 5 ? frets.filter((f) => f === 0).length : 0;
    const cost =
      span +
      low * 0.3 +
      fingers * 0.4 -
      sounding.length * 0.6 +
      mutedLow * 0.6 +
      mutedHigh * 1.5 +
      openHighUp +
      (atLow > 1 ? 0.8 : 0);
    const key = frets.join(",");
    if (!found.has(key))
      found.set(key, {
        frets,
        notes: [...sounding]
          .sort((a, b) => a - b)
          .map((m) => spellIn(names, m)),
        position: low,
        span,
        cost,
      });
  }

  return [...found.values()]
    .sort((a, b) => a.cost - b.cost)
    .slice(0, options.limit ?? 12)
    .map(({ cost: _cost, ...shape }) => shape);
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
 * progression, not just chord to chord). For keyboard: lists of notes. For guitar: shapes.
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
  const notesOf = (v: string[] | GuitarShape) =>
    Array.isArray(v) ? v : v.notes;
  // Viterbi: cheapest total movement, preferring easy guitar shapes (they're listed easiest first).
  let costs = candidates[0]!.map((_, i) => (guitarMode ? i * 0.5 : 0));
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
          (guitarMode ? j * 0.5 : 0);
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
