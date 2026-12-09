import { Key, Note } from "tonal";
import { spellMidi } from "./spelling";

/**
 * Note names in the systems musicians read: letters, German, fixed do, movable do, scale degrees and
 * pitch-class integers, with scientific or Helmholtz octaves. Pure, so it's unit-tested;
 * lab.theory.noteLabel and lab.tuning (names) use it.
 */

export type NamingSystem =
  | "letter"
  | "german"
  | "solfege"
  | "solfege-ti"
  | "ut"
  | "movable-do"
  | "movable-do-la"
  | "chromatic-do"
  | "degree"
  | "degree-name"
  | "integer";

export const NAMING_SYSTEMS: readonly {
  readonly id: NamingSystem;
  readonly label: string;
  readonly example: string;
}[] = Object.freeze(
  [
    { id: "letter", label: "Letters (C D E)", example: "C D E F♯ B♭" },
    { id: "german", label: "German (H for B)", example: "C D E Fis B H" },
    {
      id: "solfege",
      label: "Fixed do (Do Re Mi … Si)",
      example: "Do Re Mi Fa♯ Si",
    },
    { id: "solfege-ti", label: "Fixed do (… Ti)", example: "Do Re Mi Fa♯ Ti" },
    { id: "ut", label: "Ut (Ut Re Mi)", example: "Ut Re Mi Fa Sol La Si" },
    {
      id: "movable-do",
      label: "Movable do (Do = the key)",
      example: "In G: G = Do, D = Sol",
    },
    {
      id: "movable-do-la",
      label: "Movable do, minor on La",
      example: "In A minor: A = La, C = Do",
    },
    {
      id: "chromatic-do",
      label: "Movable do, chromatic syllables",
      example: "In C: C♯ = Di, D♭ = Ra",
    },
    {
      id: "degree",
      label: "Scale degrees (1–7)",
      example: "In G: G = 1, F = ♭7",
    },
    {
      id: "degree-name",
      label: "Scale degree names (tonic, supertonic…)",
      example: "In C: G = dominant, B = leading tone",
    },
    {
      id: "integer",
      label: "Pitch-class numbers (C = 0, t, e)",
      example: "C = 0, B♭ = t, B = e",
    },
  ].map((s) =>
    Object.freeze(s as { id: NamingSystem; label: string; example: string }),
  ),
);

export interface NoteLabelOptions {
  /** Default "letter". */
  names?: NamingSystem;
  /** "G", "Eb", "Em", "c" (lowercase = minor), "C minor". Default "C" (major). */
  key?: string;
  /** Default "scientific" when the note has an octave (MIDI numbers always do), else "none". */
  octave?: "scientific" | "helmholtz" | "none";
  /** The scientific number middle C gets: 4 (default, C4), 3 (Yamaha, C3) or 5 (C5). */
  middleC?: 3 | 4 | 5;
}

const SYSTEM_IDS = new Set<string>(NAMING_SYSTEMS.map((s) => s.id));
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const MAJOR = ["1P", "2M", "3M", "4P", "5P", "6M", "7M"];
const MINOR = ["1P", "2M", "3m", "4P", "5P", "6m", "7m"];
const RELATIVE = new Set<NamingSystem>([
  "movable-do",
  "movable-do-la",
  "chromatic-do",
  "degree",
  "degree-name",
]);
const SYLLABLE = new Set<NamingSystem>([
  "solfege",
  "solfege-ti",
  "ut",
  "movable-do",
  "movable-do-la",
  "chromatic-do",
]);

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** ♯ ♭ 𝄪 𝄫 (and x) to the # and b tonal reads. */
export function asciiAccidentals(text: string): string {
  return text
    .replace(/𝄪/g, "##")
    .replace(/𝄫/g, "bb")
    .replace(/♯/g, "#")
    .replace(/♭/g, "b")
    .replace(/♮/g, "");
}

/** Accidental symbols for an alteration: 1 → ♯, 2 → 𝄪, −1 → ♭, −2 → 𝄫, 3 → 𝄪♯. */
export function accidentalSymbol(alt: number): string {
  if (alt >= 0) return "𝄪".repeat(Math.floor(alt / 2)) + "♯".repeat(alt % 2);
  const n = -alt;
  return "𝄫".repeat(Math.floor(n / 2)) + "♭".repeat(n % 2);
}

/** A pitch class in tonal's ASCII spelling: ("F", 1) → "F#". */
export function spell(letter: string, alt: number): string {
  return letter + (alt >= 0 ? "#".repeat(alt) : "b".repeat(-alt));
}

export interface ParsedKey {
  /** Spelled tonic, e.g. "Eb". */
  tonic: string;
  minor: boolean;
  /** "Eb major", "C minor". */
  name: string;
}

/** "G", "Eb", "Em", "c" (lowercase = minor), "C minor", "F# min", "Bb major" → { tonic, minor, name }. */
export function parseKey(key: string = "C"): ParsedKey {
  const text = asciiAccidentals(String(key)).trim();
  const match = /^([A-Ga-g])(#{1,2}|b{1,2}|x)?\s*(.*)$/.exec(text);
  if (!match)
    throw new RangeError(
      `Unknown key "${key}": write a tonic and, for minor, m or minor ("G", "Eb", "Em", "C minor")`,
    );
  const [, letter, acc = "", rest = ""] = match;
  const mode = rest.trim();
  let minor: boolean;
  if (mode === "") minor = letter === letter!.toLowerCase();
  else if (mode === "M" || /^(major|maj)$/i.test(mode)) minor = false;
  else if (mode === "m" || mode === "-" || /^(minor|min)$/i.test(mode))
    minor = true;
  else
    throw new RangeError(
      `Unknown key "${key}": write a tonic and, for minor, m or minor ("G", "Eb", "Em", "C minor")`,
    );
  const tonic = letter!.toUpperCase() + (acc === "x" ? "##" : acc);
  return { tonic, minor, name: `${tonic} ${minor ? "minor" : "major"}` };
}

/** The key's seven notes: major, or natural minor. */
export function keyScale(key: ParsedKey): string[] {
  return (key.minor ? MINOR : MAJOR).map((i) => Note.transpose(key.tonic, i));
}

/** The major scale on the key's tonic (what ♭ and ♯ degree prefixes are measured from). */
export function majorScale(tonic: string): string[] {
  return MAJOR.map((i) => Note.transpose(tonic, i));
}

/** A spelled pitch class moved by `alt` semitones without changing its letter: ("Bb", 1) → "B". */
export function alter(pc: string, alt: number): string {
  const n = Note.get(pc);
  return spell(n.letter, n.alt + alt);
}

/** Whether the key's signature has flats (F major, D minor …). */
export function isFlatKey(key: ParsedKey): boolean {
  const major = key.minor ? Note.transpose(key.tonic, "3m") : key.tonic;
  return Key.majorKey(major).alteration < 0;
}

interface Spelled {
  letter: string;
  alt: number;
  /** Written octave, when known. */
  oct?: number;
  chroma: number;
}

/**
 * A MIDI note spelled as the key spells it: the key's scale (and, in minor, the raised 6th and 7th),
 * other notes with sharps, or flats in a flat key (or always sharps with `sharps`).
 */
export function spellInKey(
  midi: number,
  key: ParsedKey,
  sharps = false,
): Spelled {
  const chroma = mod12(midi);
  const candidates = keyScale(key);
  if (key.minor)
    candidates.push(alter(candidates[5]!, 1), alter(candidates[6]!, 1));
  let name = candidates.find((pc) => Note.chroma(pc) === chroma);
  name = name
    ? spellMidi(name, midi)
    : sharps || !isFlatKey(key)
      ? Note.fromMidiSharps(midi)
      : Note.fromMidi(midi);
  const n = Note.get(name);
  return { letter: n.letter, alt: n.alt, oct: n.oct, chroma };
}

function parseNote(
  note: string | number,
  key: ParsedKey,
  sharps = false,
): Spelled {
  if (typeof note === "number") {
    if (!Number.isInteger(note))
      throw new RangeError(`noteLabel: ${note} isn't a MIDI note number`);
    return spellInKey(note, key, sharps);
  }
  const n = Note.get(asciiAccidentals(String(note)).trim());
  if (n.empty)
    throw new RangeError(
      `noteLabel: "${note}" isn't a note name (try "F#4", "Bb" or a MIDI number)`,
    );
  return { letter: n.letter, alt: n.alt, oct: n.oct, chroma: n.chroma };
}

/** Scale step (0–6) above the tonic and alteration against the given scale (same letter). */
function degreeIn(note: Spelled, tonic: string, scale: readonly string[]) {
  const step =
    (LETTERS.indexOf(note.letter as (typeof LETTERS)[number]) -
      LETTERS.indexOf(Note.get(tonic).letter as (typeof LETTERS)[number]) +
      7) %
    7;
  return { step, alt: note.alt - Note.get(scale[step]!).alt };
}

const FIXED = {
  solfege: ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"],
  "solfege-ti": ["Do", "Re", "Mi", "Fa", "Sol", "La", "Ti"],
  ut: ["Ut", "Re", "Mi", "Fa", "Sol", "La", "Si"],
};
const DO = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Ti"];
const RAISED: (string | null)[] = ["Di", "Ri", null, "Fi", "Si", "Li", null];
const LOWERED: (string | null)[] = [null, "Ra", "Me", null, "Se", "Le", "Te"];
/** One syllable per semitone above Do (raised forms), as lab.tuning's movable do has always named them. */
const MOVABLE_MAJOR = [
  "Do",
  "Di",
  "Re",
  "Ri",
  "Mi",
  "Fa",
  "Fi",
  "Sol",
  "Si",
  "La",
  "Li",
  "Ti",
];
/** Do-based minor: the minor key's 3rd, 6th and 7th are Me, Le and Te. */
const MOVABLE_MINOR = [
  "Do",
  "Di",
  "Re",
  "Me",
  "Mi",
  "Fa",
  "Fi",
  "Sol",
  "Le",
  "La",
  "Te",
  "Ti",
];
const DEGREE_NAMES = [
  "tonic",
  "supertonic",
  "mediant",
  "subdominant",
  "dominant",
  "submediant",
];

function german(letter: string, alt: number): string {
  if (alt > 0) return (letter === "B" ? "H" : letter) + "is".repeat(alt);
  if (alt === 0) return letter === "B" ? "H" : letter;
  if (letter === "B") return alt === -1 ? "B" : "H" + "es".repeat(-alt);
  if (letter === "E" || letter === "A")
    return (
      letter +
      "s" +
      (letter === "A" && alt === -2 ? "as" : "es".repeat(-alt - 1))
    );
  return letter + "es".repeat(-alt);
}

function degreeName(step: number, alt: number, minor: boolean): string {
  if (step === 6) {
    // Semitones above the tonic: 11 is the leading tone, 10 the subtonic, whatever the key.
    const semis = (minor ? 10 : 11) + alt;
    if (semis === 11) return "leading tone";
    if (semis === 10) return "subtonic";
    if (semis > 11) return `${"raised ".repeat(semis - 11)}leading tone`;
    return `${"lowered ".repeat(10 - semis)}subtonic`;
  }
  const base = DEGREE_NAMES[step]!;
  if (alt === 0) return base;
  return `${(alt > 0 ? "raised " : "lowered ").repeat(Math.abs(alt))}${base}`;
}

function helmholtz(label: string, oct: number): string {
  if (oct <= 2) return label + ",".repeat(2 - oct);
  const primes = oct - 3;
  const marks = ["", "′", "″", "‴", "⁗"];
  return (
    label.toLowerCase() +
    (primes < marks.length ? marks[primes] : "′".repeat(primes))
  );
}

/**
 * A note's name in any naming system: noteLabel("F#4") → "F♯4", noteLabel("Bb3", { names: "german" })
 * → "B3", noteLabel(61, { names: "movable-do", key: "A" }) → "Mi", noteLabel("C4", { octave: "helmholtz" }) → "c′".
 * Strings keep their spelling; MIDI numbers are spelled as the key spells them.
 */
export function noteLabel(
  note: string | number,
  options: NoteLabelOptions = {},
): string {
  const names = options.names ?? "letter";
  if (!SYSTEM_IDS.has(names))
    throw new RangeError(
      `noteLabel: names must be one of ${[...SYSTEM_IDS].join(", ")}`,
    );
  const middleC = options.middleC ?? 4;
  if (middleC !== 3 && middleC !== 4 && middleC !== 5)
    throw new RangeError("noteLabel: middleC must be 3, 4 or 5");
  if (
    options.octave !== undefined &&
    !["scientific", "helmholtz", "none"].includes(options.octave)
  ) {
    throw new RangeError(
      'noteLabel: octave must be "scientific", "helmholtz" or "none"',
    );
  }
  const key = parseKey(options.key ?? "C");
  const n = parseNote(note, key, names === "chromatic-do");

  let label: string;
  switch (names) {
    case "letter":
      label = n.letter + accidentalSymbol(n.alt);
      break;
    case "german":
      label = german(n.letter, n.alt);
      break;
    case "solfege":
    case "solfege-ti":
    case "ut":
      label =
        FIXED[names][LETTERS.indexOf(n.letter as (typeof LETTERS)[number])]! +
        accidentalSymbol(n.alt);
      break;
    case "movable-do":
    case "movable-do-la": {
      // One syllable per pitch, spelling ignored. Minor: Do-based (Me, Le, Te), or La-based from the relative major.
      const laBased = names === "movable-do-la" && key.minor;
      const tonic = laBased ? Note.transpose(key.tonic, "3m") : key.tonic;
      const table = key.minor && !laBased ? MOVABLE_MINOR : MOVABLE_MAJOR;
      label = table[mod12(n.chroma - Note.chroma(tonic)!)]!;
      break;
    }
    case "chromatic-do": {
      const { step, alt } = degreeIn(n, key.tonic, majorScale(key.tonic));
      const special =
        alt === 1 ? RAISED[step] : alt === -1 ? LOWERED[step] : null;
      label = special ?? DO[step]! + accidentalSymbol(alt);
      break;
    }
    case "degree": {
      const { step, alt } = degreeIn(n, key.tonic, keyScale(key));
      label = accidentalSymbol(alt) + String(step + 1);
      break;
    }
    case "degree-name": {
      const { step, alt } = degreeIn(n, key.tonic, keyScale(key));
      label = degreeName(step, alt, key.minor);
      break;
    }
    case "integer": {
      const pc = n.chroma;
      label = pc === 10 ? "t" : pc === 11 ? "e" : String(pc);
      break;
    }
  }

  if (
    names === "integer" ||
    names === "degree" ||
    names === "degree-name" ||
    n.oct === undefined
  )
    return label;
  const relative = RELATIVE.has(names);
  const octave = options.octave ?? (relative ? "none" : "scientific");
  if (octave === "none" || (relative && octave !== "scientific")) return label;
  if (octave === "helmholtz" && !SYLLABLE.has(names))
    return helmholtz(label, n.oct);
  return label + String(n.oct + middleC - 4);
}

const OCTAVE_NAMES = [
  "subcontra",
  "contra",
  "great",
  "small",
  "one-line",
  "two-line",
  "three-line",
  "four-line",
  "five-line",
];

/** The octave's name, scientific octave 0–8 (middle C = C4 = one-line): octaveName("A2") → "great". */
export function octaveName(note: string | number): string {
  let oct: number | undefined;
  if (typeof note === "number") {
    if (!Number.isInteger(note))
      throw new RangeError(`octaveName: ${note} isn't a MIDI note number`);
    oct = Note.get(Note.fromMidi(note)).oct;
  } else {
    const n = Note.get(asciiAccidentals(String(note)).trim());
    if (n.empty || n.oct === undefined)
      throw new RangeError(
        `octaveName: "${note}" needs a note with an octave, e.g. "C4"`,
      );
    oct = n.oct;
  }
  const name = oct === undefined ? undefined : OCTAVE_NAMES[oct];
  if (!name) throw new RangeError(`octaveName: octave ${oct} is outside 0–8`);
  return name;
}
