/**
 * Chord names, in one place for every part of the SDK that names a chord (19 December 2026):
 *
 * - `lab.theory.chordChart` / `chordTimeline(analysis)` (chord-beats.ts): chords from the app's beat analysis;
 * - `lab.theory.chordTimeline(notes)` (chord-timeline.ts): chords from transcribed notes;
 * - `lab.theory.chordsIn(notes)` (theory.ts): what a group of notes struck together is.
 *
 * Until then each had its own list of chord types and its own note names: one wrote "CM" where the others
 * wrote "C", one spelled F# in G minor as Gb, and a template that moved a chord to another key kept a
 * fourth table. Here are the chord types and their tones, how a root is spelled in a key, and how a symbol
 * is written. How each engine weighs its evidence stays with the engine: they were tuned on different
 * recordings.
 */

export interface ChordKey {
  /** Pitch class of the tonic, 0 = C. */
  tonic: number;
  mode: "major" | "minor";
  /** "G major". */
  name: string;
  /** 0–1: how far ahead of the next key it was. */
  confidence: number;
}

export interface ChordType {
  /** Everything after the root: "", "m", "7", "m7b5", "m(add9)"… */
  suffix: string;
  /** Semitones above the root, as the chord is built: root, third, fifth, seventh, then what is added. */
  tones: readonly number[];
}

/**
 * Every chord type the SDK names. The order is the order of preference when one set of notes has two
 * names: C E G A is C6 before it is Am7 over C, and C D G is Csus2 before Gsus4 over C.
 */
export const CHORD_TYPES: readonly ChordType[] = [
  { suffix: "", tones: [0, 4, 7] },
  { suffix: "m", tones: [0, 3, 7] },
  { suffix: "7", tones: [0, 4, 7, 10] },
  { suffix: "maj7", tones: [0, 4, 7, 11] },
  { suffix: "m7", tones: [0, 3, 7, 10] },
  { suffix: "6", tones: [0, 4, 7, 9] },
  { suffix: "m6", tones: [0, 3, 7, 9] },
  { suffix: "m7b5", tones: [0, 3, 6, 10] },
  { suffix: "dim", tones: [0, 3, 6] },
  { suffix: "dim7", tones: [0, 3, 6, 9] },
  { suffix: "aug", tones: [0, 4, 8] },
  { suffix: "sus4", tones: [0, 5, 7] },
  { suffix: "sus2", tones: [0, 2, 7] },
  { suffix: "7sus4", tones: [0, 5, 7, 10] },
  { suffix: "add9", tones: [0, 4, 7, 2] },
  { suffix: "m(add9)", tones: [0, 3, 7, 2] },
  { suffix: "9", tones: [0, 4, 7, 10, 2] },
  { suffix: "maj9", tones: [0, 4, 7, 11, 2] },
  { suffix: "m9", tones: [0, 3, 7, 10, 2] },
];

const BY_SUFFIX = new Map(CHORD_TYPES.map((type) => [type.suffix, type]));

/** A chord type's tones, in semitones above the root: "7" → 0 4 7 10. Throws for a type the SDK doesn't name. */
export function chordTones(suffix: string): readonly number[] {
  const type = BY_SUFFIX.get(suffix);
  if (!type) throw new RangeError(`No chord type "${suffix}"`);
  return type.tones;
}

/** A chord's second tone, in semitones above its root: 3 for minor and diminished, 4 for major, 5 and 2 for sus. */
export function thirdOf(quality: string): number {
  if (quality.includes("sus4")) return 5;
  if (quality.includes("sus2")) return 2;
  return /^(m(?!aj)|dim)/.test(quality) ? 3 : 4;
}

/** Pitch-class names when no key is known: sharps only where a flat would read oddly. */
export const ROOT_NAMES = [
  "C",
  "Db",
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

/** Flat keys spell with flats (F major, D minor, Bb…), sharp ones with sharps. */
const FLAT_KEYS_MAJOR = new Set([5, 10, 3, 8, 1]);
const FLAT_KEYS_MINOR = new Set([2, 7, 0, 5, 10]);
/** A minor key's tonic as it is written: C# and G# minor (four and five sharps), not Db and Ab minor. */
const MINOR_TONICS = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "Bb",
  "B",
];

/** A key's tonic as it is written: "Bb" for 10 major, "C#" for 1 minor. */
export function keyName(tonic: number, mode: "major" | "minor"): string {
  if (mode === "minor") return MINOR_TONICS[tonic]!;
  return (FLAT_KEYS_MAJOR.has(tonic) ? FLAT_NAMES : ROOT_NAMES)[tonic]!;
}

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURALS = [0, 2, 4, 5, 7, 9, 11];
/**
 * The scale degree (0–6) a root is written on, by its semitones above the tonic: the scale's own notes on
 * their own letters, and between them bII, bIII, #IV, bVI and bVII (in a minor key the raised 3rd, 6th and
 * 7th keep their letters: B, E and F# in G minor).
 */
const DEGREES = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
const MAJOR_STEPS = new Set([0, 2, 4, 5, 7, 9, 11]);
const MINOR_STEPS = new Set([0, 2, 3, 5, 7, 8, 10]);

/**
 * A pitch class as the key writes it: its letter from its place in the key, so E major has C#m and G#m
 * (not Dbm and Abm) and G minor has F# and Eb. `leading`: the root of a (half-)diminished chord, which leads up
 * to the next note of the key and is written below it (C#dim to Dm in C, G#dim to Am). A spelling that
 * would need E#, Cb or a double sign falls back to the plain name. With no key: ROOT_NAMES.
 */
export function spellPitch(
  pitch: number,
  key: ChordKey | null = null,
  leading = false,
): string {
  const pc = ((Math.round(pitch) % 12) + 12) % 12;
  if (!key) return ROOT_NAMES[pc]!;
  const plain = (
    (key.mode === "major" ? FLAT_KEYS_MAJOR : FLAT_KEYS_MINOR).has(key.tonic)
      ? FLAT_NAMES
      : ROOT_NAMES
  )[pc]!;
  const tonic = LETTERS.indexOf(keyName(key.tonic, key.mode)[0]!);
  const step = (pc - key.tonic + 12) % 12;
  const steps = key.mode === "major" ? MAJOR_STEPS : MINOR_STEPS;
  let degree = DEGREES[step]!;
  if (leading && !steps.has(step) && steps.has((step + 1) % 12))
    degree = (DEGREES[(step + 1) % 12]! + 6) % 7;
  const letter = (tonic + degree) % 7;
  const sign = ((pc - NATURALS[letter]! + 18) % 12) - 6;
  if (sign === 0) return LETTERS[letter]!;
  if (Math.abs(sign) > 1) return plain;
  const name = LETTERS[letter]! + (sign > 0 ? "#" : "b");
  return ["E#", "B#", "Cb", "Fb"].includes(name) ? plain : name;
}

/** A chord tone's letter, counted from the root's: the third two letters up, the fifth four, the seventh six. */
const TONE_LETTERS: Record<number, number> = {
  2: 1,
  3: 2,
  4: 2,
  5: 3,
  6: 4,
  7: 4,
  8: 4,
  9: 5,
  10: 6,
  11: 6,
};

/**
 * A slash chord's bass: a note of the chord is spelled from the root, whatever the key (D7/F# in F, E7/G# in
 * C), any other bass as the key writes it. Null when it isn't in the chord or would need a double sign.
 */
function spellChordTone(
  root: string,
  quality: string,
  step: number,
): string | null {
  if (!BY_SUFFIX.get(quality)?.tones.includes(step)) return null;
  const up = quality === "dim7" && step === 9 ? 6 : TONE_LETTERS[step];
  if (up === undefined) return null;
  const sign = root.endsWith("#") ? 1 : root.endsWith("b") ? -1 : 0;
  const from = LETTERS.indexOf(root[0]!);
  const letter = (from + up) % 7;
  const alter =
    ((NATURALS[from]! + sign + step - NATURALS[letter]! + 18) % 12) - 6;
  if (Math.abs(alter) > 1) return null;
  return LETTERS[letter]! + (alter > 0 ? "#" : alter < 0 ? "b" : "");
}

export interface SymbolOptions {
  /** The key to spell in (lab.theory.chordKey, or a chart's `key`); none: plain names. */
  key?: ChordKey | null;
  /** The bass pitch class of a slash chord, or null. */
  bass?: number | null;
  /** Semitones to move the chord by first (the player's Transpose); the key is the key after the move. */
  transpose?: number;
}

/**
 * A chord symbol from its parts: `chordSymbol(7, "m6")` → "Gm6"; `chordSymbol(6, "dim7", { key: G minor })`
 * → "F#dim7"; `chordSymbol(2, "", { bass: 6 })` → "D/F#". The one place the SDK writes a chord's name.
 */
export function chordSymbol(
  root: number,
  quality = "",
  options: SymbolOptions = {},
): string {
  const key = options.key ?? null;
  const shift = Math.round(options.transpose ?? 0);
  const bass = options.bass ?? null;
  const name = spellPitch(
    root + shift,
    key,
    quality.startsWith("dim") || quality === "m7b5",
  );
  if (bass === null) return name + quality;
  const step = (((Math.round(bass) - Math.round(root)) % 12) + 12) % 12;
  const low =
    spellChordTone(name, quality, step) ?? spellPitch(bass + shift, key);
  return `${name}${quality}/${low}`;
}

export interface NamedChord {
  root: number;
  /** A suffix from CHORD_TYPES. */
  quality: string;
  /** The bass pitch class when it isn't the root, else null. */
  bass: number | null;
}

/**
 * The chord whose tones are exactly these pitch classes, or null when no chord type is: three or more
 * different notes are a chord here, two are an interval. The lowest note (`bass`, a pitch class) is taken
 * as the root when a chord can be built on it (C E G A over C is C6, over A it is Am7); otherwise the
 * chord is written over it (C E G over E is C/E).
 */
export function chordOf(
  pitchClasses: readonly number[],
  bass?: number,
): NamedChord | null {
  const set = new Set(pitchClasses.map((pc) => ((Math.round(pc) % 12) + 12) % 12));
  if (set.size < 3) return null;
  const low = bass === undefined ? null : ((Math.round(bass) % 12) + 12) % 12;
  const fits = (root: number, type: ChordType) =>
    type.tones.length === set.size &&
    type.tones.every((t) => set.has((root + t) % 12));
  if (low !== null)
    for (const type of CHORD_TYPES)
      if (fits(low, type)) return { root: low, quality: type.suffix, bass: null };
  for (const type of CHORD_TYPES)
    for (let root = 0; root < 12; root++)
      if (set.has(root) && fits(root, type))
        return {
          root,
          quality: type.suffix,
          bass: low !== null && low !== root ? low : null,
        };
  return null;
}
