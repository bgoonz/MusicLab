import { Chord, Interval, Key, Note, Scale } from "tonal";
import {
  accidentalSymbol,
  asciiAccidentals,
  keyScale,
  type NamingSystem,
  noteLabel,
  parseKey,
} from "./note-names";
import { splitSlash } from "../chords/chord-symbol";
import { numeral as spellNumeral } from "./numerals";

/**
 * One-line hints after a wrong answer in a theory quiz: given the right answer and the pick, say what
 * separates them ("A half step wider: major 3rd, not minor 3rd."). Rule-based and pure, so every pair a
 * quiz can produce is covered (hints.test.ts walks them all). Each function returns "" when the two are
 * the same answer. Answers with several parts (root, quality and inversion; tonic and scale type) get a
 * sentence for each part that is wrong.
 */

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const SOLFEGE = [
  "do",
  "ra",
  "re",
  "me",
  "mi",
  "fa",
  "fi",
  "sol",
  "le",
  "la",
  "te",
  "ti",
];
const LETTERS = "CDEFGAB";
const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];

const mod = (n: number, m: number) => ((n % m) + m) % m;
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** "F#" → "F♯", "Bbb" → "B𝄫": how a hint writes a note. */
export const prettyNote = (name: string) => {
  const n = Note.get(asciiAccidentals(name));
  if (n.empty) return name;
  return (
    n.letter +
    accidentalSymbol(n.alt) +
    (n.oct === undefined ? "" : String(n.oct))
  );
};
export interface HintOptions {
  /** How notes are named, as lab.theory.noteLabel's `names`. Default "letter". */
  names?: NamingSystem;
}
/** A note in the names the musician reads: "Bb" → "B♭", in German "B", in fixed do "Si♭". */
const named = (note: string, { names = "letter" }: HintOptions) =>
  names === "letter" ? prettyNote(note) : noteLabel(note, { names });
const list = (items: readonly string[]) =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const article = (word: string) =>
  /^(a|e|i|o|u|8|11|18)/i.test(word) ? `an ${word}` : `a ${word}`;
const ordinal = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;

/** "a half step", "a whole step", "3 half steps", "an octave and a whole step". */
export function stepSize(semitones: number): string {
  const n = Math.abs(semitones);
  if (n === 0) return "no distance";
  if (n === 1) return "a half step";
  if (n === 2) return "a whole step";
  if (n < 12) return `${n} half steps`;
  if (n === 12) return "an octave";
  if (n % 12 === 0) return `${n / 12} octaves`;
  const octaves = Math.floor(n / 12);
  return `${octaves === 1 ? "an octave" : `${octaves} octaves`} and ${stepSize(n % 12)}`;
}

// ---------- Intervals ----------

const QUALITY_WORDS: Record<string, string> = {
  dd: "doubly diminished",
  d: "diminished",
  m: "minor",
  P: "perfect",
  M: "major",
  A: "augmented",
  AA: "doubly augmented",
};
const PLAIN_NAMES = [
  "unison",
  "minor 2nd",
  "major 2nd",
  "minor 3rd",
  "major 3rd",
  "perfect 4th",
  "tritone",
  "perfect 5th",
  "minor 6th",
  "major 6th",
  "minor 7th",
  "major 7th",
  "octave",
  "minor 9th",
  "major 9th",
  "minor 10th",
  "major 10th",
  "perfect 11th",
  "augmented 11th",
  "perfect 12th",
  "minor 13th",
  "major 13th",
  "minor 14th",
  "major 14th",
  "two octaves",
];

interface ParsedInterval {
  semitones: number;
  /** Letter-name count (3 for a 3rd), when the interval is spelled. */
  num?: number;
  name: string;
}

function spelledName(num: number, q: string): string {
  if (num === 1 && q === "P") return "unison";
  if (num === 8 && q === "P") return "octave";
  return `${QUALITY_WORDS[q] ?? q} ${num === 8 ? "octave" : ordinal(num)}`;
}

/** 7, "P5", "5P", "perfect 5th", "tritone", "major 3rd + 1 octave" → semitones, letter count and name. */
export function parseInterval(value: number | string): ParsedInterval {
  if (typeof value === "number") {
    const n = Math.abs(value);
    return { semitones: n, name: PLAIN_NAMES[n] ?? `${n} half steps` };
  }
  const text = value.trim();
  // A spelled name ("minor 3rd", "augmented 2nd") keeps its letter count, so two names for the same
  // sound can be told apart; only the names with no spelling ("tritone", "octave") are plain.
  const words =
    /^(doubly diminished|doubly augmented|diminished|minor|perfect|major|augmented) (\d+)(?:st|nd|rd|th)$/i.exec(
      text,
    );
  const plain = words ? -1 : PLAIN_NAMES.indexOf(text.toLowerCase());
  if (plain >= 0) return { semitones: plain, name: PLAIN_NAMES[plain]! };
  const compound = /^(.+?) \+ (\d+) octaves?$/.exec(text);
  if (compound) {
    const base = parseInterval(compound[1]!);
    return parseInterval(base.semitones + 12 * Number(compound[2]));
  }
  const short = words
    ? `${Object.entries(QUALITY_WORDS).find(([, w]) => w === words[1]!.toLowerCase())![0]}${words[2]}`
    : text;
  const iv = Interval.get(short);
  if (iv.empty || iv.semitones === undefined)
    throw new RangeError(`Unknown interval "${value}"`);
  const num = Math.abs(iv.num);
  return {
    semitones: Math.abs(iv.semitones),
    num,
    name: spelledName(num, iv.q),
  };
}

/**
 * Two intervals: semitones (ear quizzes), "M3"/"3M", or names ("minor 3rd", "tritone").
 * interval("M3", "m3") → "A half step wider: major 3rd, not minor 3rd."
 * interval("A4", "d5") → "Same sound, spelled differently: augmented 4th spans 4 letter names, not 5."
 */
export function interval(
  right: number | string,
  pick: number | string,
): string {
  const r = parseInterval(right);
  const p = parseInterval(pick);
  const letters =
    r.num !== undefined && p.num !== undefined && r.num !== p.num
      ? ` It spans ${plural(r.num, "letter name")}, not ${p.num}.`
      : "";
  const diff = r.semitones - p.semitones;
  if (diff === 0) {
    if (!letters) return "";
    return `Same sound, spelled differently: ${r.name} spans ${plural(r.num!, "letter name")}, not ${p.num}.`;
  }
  return `${cap(stepSize(diff))} ${diff > 0 ? "wider" : "narrower"}: ${r.name}, not ${p.name}.${letters}`;
}

// ---------- Chords ----------

const CHORD_NAMES: Record<string, string> = {
  "": "major",
  M: "major",
  m: "minor",
  dim: "diminished",
  aug: "augmented",
  maj7: "major 7th",
  "7": "dominant 7th",
  m7: "minor 7th",
  m7b5: "half-diminished",
  dim7: "diminished 7th",
  mMaj7: "minor-major 7th",
  sus2: "sus2",
  sus4: "sus4",
  "6": "major 6th",
  m6: "minor 6th",
  "7sus4": "7sus4",
  "7#5": "augmented 7th",
  "maj7#5": "augmented major 7th",
  "9": "dominant 9th",
  maj9: "major 9th",
  m9: "minor 9th",
};

/** The name a hint uses for a chord-type suffix: "m7b5" → "half-diminished". */
export function chordTypeName(suffix: string): string {
  if (suffix in CHORD_NAMES) return CHORD_NAMES[suffix]!;
  const type = Chord.get(`C${suffix}`);
  if (type.empty) throw new RangeError(`Unknown chord type "${suffix}"`);
  return type.type || suffix;
}

interface Tone {
  /** tonal interval above the root, "5A". */
  interval: string;
  num: number;
  semitones: number;
  name: string;
}
function chordTones(suffix: string): Tone[] {
  const chord = Chord.get(`C${suffix === "" ? "M" : suffix}`);
  if (chord.empty) throw new RangeError(`Unknown chord type "${suffix}"`);
  return chord.intervals.map((i) => {
    const iv = Interval.get(i);
    return {
      interval: i,
      num: iv.num,
      semitones: iv.semitones!,
      name: iv.num === 1 ? "root" : spelledName(iv.num, iv.q),
    };
  });
}

/**
 * Two chord types (suffixes: "", "m", "7", "m7b5", "sus4" …): which chord tones differ.
 * quality("", "m") → "Only the 3rd differs: major has a major 3rd, minor a minor 3rd."
 */
export function quality(right: string, pick: string): string {
  const R = chordTypeName(right);
  const P = chordTypeName(pick);
  const r = chordTones(right);
  const p = chordTones(pick);
  const same = (a: Tone, b: Tone) =>
    a.num === b.num && a.semitones === b.semitones;
  const rOnly = r.filter((t) => !p.some((u) => same(t, u)));
  const pOnly = p.filter((t) => !r.some((u) => same(t, u)));
  if (!rOnly.length && !pOnly.length) return "";
  const names = (tones: Tone[]) => list(tones.map((t) => article(t.name)));
  if (
    rOnly.length === 1 &&
    pOnly.length === 1 &&
    rOnly[0]!.num === pOnly[0]!.num
  )
    return `Only the ${ordinal(rOnly[0]!.num)} differs: ${R} has ${article(rOnly[0]!.name)}, ${P} ${article(pOnly[0]!.name)}.`;
  if (!pOnly.length) return `${cap(R)} adds ${names(rOnly)} to ${P}.`;
  if (!rOnly.length)
    return `${cap(R)} has no ${list(pOnly.map((t) => t.name))}; ${P} does.`;
  return `${cap(R)} has ${names(rOnly)} where ${P} has ${names(pOnly)}.`;
}

export interface ChordAnswer {
  /** Spelled root: "C", "F#", "Bb". */
  root: string;
  /** tonal chord-type suffix: "", "m", "7", "m7b5" … */
  quality: string;
  /** 0 root position, 1 first inversion, 2 second, 3 third. */
  inversion?: number;
}

const INVERSIONS = [
  "root position",
  "1st inversion",
  "2nd inversion",
  "3rd inversion",
];

/** "Dm7", "G7/B", "C" or { root, quality, inversion } → a chord answer. */
export function parseChord(value: string | ChordAnswer): ChordAnswer {
  // An object's root may be written with ♯/♭ too: read it as a symbol's would be (bug hunt U).
  if (typeof value !== "string")
    return {
      inversion: 0,
      ...value,
      root: asciiAccidentals(String(value.root ?? "").trim()),
    };
  // Only a note name after the last "/" is a bass: "C6/9" is one chord, not C6 over "9".
  const [main, bass] = splitSlash(asciiAccidentals(value.trim()));
  const [tonic, suffix] = Chord.tokenize(main);
  if (!tonic) throw new RangeError(`Unknown chord "${value}"`);
  const q = suffix === "M" || suffix === "maj" ? "" : (suffix ?? "");
  let inversion = 0;
  if (bass) {
    const bassChroma = Note.chroma(bass);
    const index = chordTones(q).findIndex(
      (t) => mod(Note.chroma(tonic)! + t.semitones, 12) === bassChroma,
    );
    if (index < 0)
      throw new RangeError(`"${value}": ${bass} isn't in the chord`);
    inversion = index;
  }
  return { root: tonic, quality: q, inversion };
}

function bassOf(chord: ChordAnswer): { tone: Tone; note: string } {
  const tones = chordTones(chord.quality);
  const tone = tones[chord.inversion ?? 0] ?? tones[0]!;
  // Spelled as the chord is: an augmented 5th above E is B♯, not C.
  return {
    tone,
    note: Note.pitchClass(Note.transpose(chord.root, tone.interval)),
  };
}

/**
 * Two chords, each a symbol ("Dm7", "G7/B") or { root, quality, inversion }: a sentence for each part
 * that's wrong. chord("E7", "Em7") → "Only the 3rd differs: dominant 7th has a major 3rd, minor 7th a minor 3rd."
 */
export function chord(
  right: string | ChordAnswer,
  pick: string | ChordAnswer,
  options: HintOptions = {},
): string {
  const r = parseChord(right);
  const p = parseChord(pick);
  const parts: string[] = [];
  if (Note.get(r.root).pc !== Note.get(p.root).pc)
    parts.push(
      Note.chroma(r.root) === Note.chroma(p.root)
        ? `The root is spelled ${named(r.root, options)}, not ${named(p.root, options)}.`
        : `The root is ${named(r.root, options)}, not ${named(p.root, options)}${r.inversion && r.quality === p.quality ? ": stack the notes in 3rds and the lowest is the root" : ""}.`,
    );
  const q = quality(r.quality, p.quality);
  if (q) parts.push(q);
  const ri = r.inversion ?? 0;
  const pi = p.inversion ?? 0;
  if (ri !== pi) {
    const bass = bassOf(r);
    const toneName = ({ tone, note }: ReturnType<typeof bassOf>) =>
      `the ${tone.num === 1 ? "root" : ordinal(tone.num)} (${named(note, options)})`;
    // Past the 3rd inversion (C9/D) there is no name for it: say what the other has in the bass.
    parts.push(
      INVERSIONS[ri]
        ? `${cap(toneName(bass))} is in the bass: ${INVERSIONS[ri]}, not ${INVERSIONS[pi] ?? `${ordinal(pi)} inversion`}.`
        : `${cap(toneName(bass))} is in the bass, not ${toneName(bassOf(p))}.`,
    );
  }
  return parts.join(" ");
}

// ---------- Scales ----------

const SCALE_NAMES: Record<string, string> = {
  minor: "natural minor",
  aeolian: "natural minor",
  ionian: "major",
  augmented: "hexatonic",
  diminished: "whole-half octatonic",
  "half-whole diminished": "half-whole octatonic",
};

interface Degree {
  num: number;
  semitones: number;
  label: string;
}
function degreeLabel(num: number, semitones: number): string {
  const simple = mod(num - 1, 7);
  const alt = semitones - MAJOR_STEPS[simple]! - 12 * Math.floor((num - 1) / 7);
  return `${accidentalSymbol(alt)}${num}`;
}
function scaleDegrees(type: string): Degree[] {
  const intervals = scaleIntervals(type);
  return intervals.map((i) => {
    const iv = Interval.get(i);
    return {
      num: iv.num,
      semitones: iv.semitones!,
      label: degreeLabel(iv.num, iv.semitones!),
    };
  });
}
function scaleIntervals(type: string): string[] {
  // Scale.get needs a tonic; C keeps tonal's own interval spelling.
  const scale = Scale.get(`C ${type}`);
  if (scale.empty) throw new RangeError(`Unknown scale "${type}"`);
  return scale.intervals;
}

/** "D dorian", "dorian", "Eb major" → { tonic?, type }. */
export function parseScale(value: string): { tonic?: string; type: string } {
  const text = asciiAccidentals(value.trim());
  const match = /^([A-G](?:##|bb|#|b)?)\s+(.+)$/.exec(text);
  if (match && !Scale.get(`C ${match[2]}`).empty)
    return { tonic: match[1], type: match[2]!.toLowerCase() };
  return { type: text.toLowerCase() };
}

/** The name a hint uses for a scale type: "minor" → "natural minor". */
export const scaleTypeName = (type: string) => SCALE_NAMES[type] ?? type;

/**
 * Two scales, "D dorian" or just "dorian" (tonal's scale names): the tonic, then the degrees that differ.
 * scale("dorian", "minor") → "Only the 6th differs: dorian has 6, natural minor ♭6."
 */
export function scale(
  right: string,
  pick: string,
  options: HintOptions = {},
): string {
  const r = parseScale(right);
  const p = parseScale(pick);
  const parts: string[] = [];
  if (r.tonic && p.tonic && r.tonic !== p.tonic)
    parts.push(
      `The tonic, the note it starts and ends on, is ${named(r.tonic, options)}, not ${named(p.tonic, options)}.`,
    );
  const R = scaleTypeName(r.type);
  const P = scaleTypeName(p.type);
  const rd = scaleDegrees(r.type);
  const pd = scaleDegrees(p.type);
  const rOnly = rd.filter((d) => !pd.some((e) => e.semitones === d.semitones));
  const pOnly = pd.filter((d) => !rd.some((e) => e.semitones === d.semitones));
  const labels = (ds: Degree[]) => list(ds.map((d) => d.label));
  if (rOnly.length || pOnly.length) {
    if (
      rOnly.length === 1 &&
      pOnly.length === 1 &&
      rOnly[0]!.num === pOnly[0]!.num
    )
      parts.push(
        `Only the ${ordinal(rOnly[0]!.num)} differs: ${R} has ${rOnly[0]!.label}, ${P} ${pOnly[0]!.label}.`,
      );
    else if (!pOnly.length)
      parts.push(`${cap(R)} adds ${labels(rOnly)} to ${P}.`);
    else if (!rOnly.length)
      parts.push(`${cap(R)} leaves out ${labels(pOnly)} of ${P}.`);
    else if (rOnly.length + pOnly.length <= 6)
      parts.push(
        `${cap(R)} has ${labels(rOnly)} where ${P} has ${labels(pOnly)}.`,
      );
    else
      parts.push(
        `${cap(R)} is ${rd.map((d) => d.label).join(" ")}; ${P} is ${pd.map((d) => d.label).join(" ")}.`,
      );
  } else if (r.type !== p.type && !parts.length) {
    // Same notes under another name (e.g. aeolian and minor): nothing to tell apart.
    return "";
  }
  return parts.join(" ");
}

// ---------- Keys and key signatures ----------

/** A key's signature as a number: sharps positive, flats negative. "Eb" → −3, "e" → 1. */
export function signatureCount(key: string): number {
  const k = parseKey(key);
  const result = k.minor ? Key.minorKey(k.tonic) : Key.majorKey(k.tonic);
  return result.alteration;
}

/** −3 → "3 flats", 0 → "no sharps or flats". */
export function signatureText(count: number): string {
  if (count === 0) return "no sharps or flats";
  return plural(Math.abs(count), count > 0 ? "sharp" : "flat");
}

/** The signs in order: −3 → ["B♭", "E♭", "A♭"]. */
export function signatureSigns(count: number): string[] {
  const order = count > 0 ? SHARP_ORDER : FLAT_ORDER;
  return order
    .slice(0, Math.abs(count))
    .map((l) => `${l}${count > 0 ? "♯" : "♭"}`);
}

const MAJOR_BY_COUNT = (count: number) =>
  [
    "Cb",
    "Gb",
    "Db",
    "Ab",
    "Eb",
    "Bb",
    "F",
    "C",
    "G",
    "D",
    "A",
    "E",
    "B",
    "F#",
    "C#",
  ][count + 7]!;

const keyLabel = (key: string, options: HintOptions = {}) => {
  const k = parseKey(key);
  return `${named(k.tonic, options)} ${k.minor ? "minor" : "major"}`;
};

/**
 * Two keys ("Eb", "c", "C minor", "Am"): their signatures and how they're related.
 * key("Eb", "Bb") → "E♭ major has 3 flats; B♭ major has 2 flats, one step away on the circle of 5ths."
 * With `names`, in the note names the musician reads (chord and scale take it too).
 */
export function key(
  right: string,
  pick: string,
  options: HintOptions = {},
): string {
  const r = parseKey(right);
  const p = parseKey(pick);
  if (r.tonic === p.tonic && r.minor === p.minor) return "";
  const R = keyLabel(right, options);
  const P = keyLabel(pick, options);
  const rn = signatureCount(right);
  const pn = signatureCount(pick);
  if (rn === pn)
    return `${R} and ${P} share ${signatureText(rn)}: ${R} is the relative ${r.minor ? "minor" : "major"}.`;
  let relation = "";
  if (r.tonic === p.tonic) relation = ": same tonic, other mode";
  else if (Note.chroma(r.tonic) === Note.chroma(p.tonic) && r.minor === p.minor)
    relation = ": same sound, spelled the other way";
  else if (Math.abs(rn - pn) === 1)
    relation = ", one step away on the circle of 5ths";
  return `${R} has ${signatureText(rn)}; ${P} has ${signatureText(pn)}${relation}.`;
}

/**
 * Two signatures as numbers (sharps positive, flats negative): the signs and the major key of each.
 * signature(-3, -2) → "3 flats (B♭ E♭ A♭) is E♭ major; 2 flats is B♭ major."
 */
export function signature(right: number, pick: number): string {
  if (right === pick) return "";
  const signs = signatureSigns(right);
  return `${cap(signatureText(right))}${signs.length ? ` (${signs.join(" ")})` : ""} is ${prettyNote(MAJOR_BY_COUNT(right))} major; ${signatureText(pick)} is ${prettyNote(MAJOR_BY_COUNT(pick))} major.`;
}

// ---------- Roman numerals ----------

const pcsOf = (notes: readonly string[]) =>
  [...new Set(notes.map((n) => Note.chroma(n)))]
    .sort((a, b) => a! - b!)
    .join(",");

/**
 * Two Roman numerals in a key: root, quality, then bass.
 * numeral("V", "IV", "C") → "V is G major (G B D); IV is F major (F A C)."
 */
export function numeral(right: string, pick: string, key: string): string {
  const r = spellNumeral(right, key);
  const p = spellNumeral(pick, key);
  if (r.symbol === p.symbol) return "";
  const isSixth = (q: string) => q.includes("+6");
  const SIXTHS: Record<string, string> = {
    It: "an Italian",
    Fr: "a French",
    Ger: "a German",
    Sw: "a Swiss",
  };
  const qualityWord = (q: string) =>
    isSixth(q)
      ? `${SIXTHS[q.replace("+6", "")] ?? "an"} augmented 6th`
      : chordTypeName(q);
  const describe = (n: typeof r) =>
    `${n.symbol} is ${isSixth(n.quality) ? qualityWord(n.quality) : `${prettyNote(n.root)} ${qualityWord(n.quality)}`} (${n.notes.map(prettyNote).join(" ")})`;
  if (
    pcsOf(r.notes) === pcsOf(p.notes) &&
    Note.chroma(r.bass) === Note.chroma(p.bass)
  )
    return r.notes.join() === p.notes.join()
      ? `Two names for the same chord: ${r.symbol} and ${p.symbol} are both ${describe(r).slice(`${r.symbol} is `.length)}.`
      : `Same sound, spelled differently: ${describe(r)}; ${describe(p)}.`;
  if (r.root !== p.root || isSixth(r.quality) || isSixth(p.quality))
    return `${describe(r)}; ${describe(p)}.`;
  const parts: string[] = [];
  if (r.quality !== p.quality)
    parts.push(
      `Both are built on ${prettyNote(r.root)}: ${r.symbol} is ${qualityWord(r.quality)}, ${p.symbol} ${qualityWord(p.quality)}.`,
    );
  if (r.inversion !== p.inversion || r.bass !== p.bass) {
    const toneName = (n: typeof r) =>
      n.inversion === 0 ? "root" : ["", "3rd", "5th", "7th"][n.inversion]!;
    parts.push(
      `${r.symbol} has the ${toneName(r)} (${prettyNote(r.bass)}) in the bass, ${p.symbol} the ${toneName(p)} (${prettyNote(p.bass)}).`,
    );
  }
  return parts.join(" ");
}

// ---------- Scale degrees and progressions ----------

/** "♭3", "b3", "#4", "5" → semitones above the tonic. */
function degreeSemitones(value: string): number {
  const match = /^(bb|b|##|#|x)?(\d+)$/.exec(asciiAccidentals(value.trim()));
  if (!match) throw new RangeError(`Unknown scale degree "${value}"`);
  const alt = { bb: -2, b: -1, "": 0, "#": 1, "##": 2, x: 2 }[match[1] ?? ""]!;
  const num = Number(match[2]);
  return MAJOR_STEPS[mod(num - 1, 7)]! + 12 * Math.floor((num - 1) / 7) + alt;
}
const prettyDegree = (value: string) =>
  asciiAccidentals(value.trim())
    .replace(/^bb/, "𝄫")
    .replace(/^b/, "♭")
    .replace(/^##|^x/, "𝄪")
    .replace(/^#/, "♯");

// A raised degree takes its sharp syllable (♯1 is di, not ra) and ♭5 is se, not fi.
const SHARP_SOLFEGE: Record<number, string> = {
  1: "di",
  3: "ri",
  6: "fi",
  8: "si",
  10: "li",
};
function syllable(degree: string, semitones: number): string {
  const text = asciiAccidentals(degree.trim());
  const within = mod(semitones, 12);
  if (/^#\d/.test(text) && SHARP_SOLFEGE[within]) return SHARP_SOLFEGE[within];
  if (/^b\d/.test(text) && within === 6) return "se";
  return SOLFEGE[within]!;
}
/** Where a degree leans because of how it is spelled: a raised one up to the next degree, ♭5 down to 4. */
function spelledLean(degree: string): string | undefined {
  const match = /^(#|b)(\d+)$/.exec(asciiAccidentals(degree.trim()));
  if (!match) return undefined;
  const num = mod(Number(match[2]) - 1, 7) + 1;
  if (match[1] === "#") return `leans up to ${(num % 7) + 1}`;
  return num === 5 ? "leans down to 4" : undefined;
}

// Where each degree leans, by semitones above the tonic. Without a mode, only what holds in both.
const TENDENCY: Record<"major" | "minor" | "any", Record<number, string>> = {
  major: {
    0: "is home",
    2: "leans down to 1",
    4: "is a stable note",
    5: "leans down to 3",
    7: "is a stable note",
    9: "leans down to 5",
    11: "leans up to 1",
  },
  minor: {
    0: "is home",
    2: "leans down to 1",
    3: "is a stable note",
    5: "leans down to ♭3",
    7: "is a stable note",
    8: "leans down to 5",
    10: "leans down to ♭6",
    11: "leans up to 1",
  },
  any: {
    0: "is home",
    1: "leans down to 1",
    6: "leans up to 5",
    7: "is a stable note",
    8: "leans down to 5",
    11: "leans up to 1",
  },
};
const SCALE_STEPS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

/**
 * Two scale degrees ("♭3", "b3", "5"): how far apart (as played, above the tonic), their syllables, and
 * where the right one leans in `mode` (or that it's outside the key).
 * degree("♭3", "3", { mode: "minor" }) → "♭3 (me) is a half step lower than 3 (mi); ♭3 is a stable note."
 */
export function degree(
  right: string,
  pick: string,
  options: { mode?: "major" | "minor" } = {},
): string {
  const r = degreeSemitones(right);
  const p = degreeSemitones(pick);
  if (r === p) return "";
  const R = prettyDegree(right);
  const P = prettyDegree(pick);
  const base = `${R} (${syllable(right, r)}) is ${stepSize(r - p)} ${r > p ? "higher" : "lower"} than ${P} (${syllable(pick, p)})`;
  const mode = options.mode;
  const within = mod(r, 12);
  const leans = spelledLean(right) ?? TENDENCY[mode ?? "any"][within];
  if (leans) return `${base}; ${R} ${leans}.`;
  if (mode && !SCALE_STEPS[mode].includes(within))
    return `${base}; ${R} is outside the ${mode} scale.`;
  return `${base}.`;
}

/**
 * Two chord progressions as numeral lists: same chords reordered, the chords that differ, or a rotation.
 * progression(["I","vi","IV","V"], ["I","V","vi","IV"]) → "Same chords in another order: I–vi–IV–V, not I–V–vi–IV."
 */
export function progression(
  rightChords: readonly string[],
  pickChords: readonly string[],
): string {
  const show = (c: string) => c.replace(/^b/, "♭").replace(/^#/, "♯");
  const right = rightChords.map(show);
  const pick = pickChords.map(show);
  const R = right.join("–");
  const P = pick.join("–");
  if (R === P) return "";
  if (right.length === pick.length) {
    for (let i = 1; i < pick.length; i++)
      if ([...pick.slice(i), ...pick.slice(0, i)].join("–") === R)
        return `The same loop started on another chord: ${R}, not ${P}.`;
    if ([...right].sort().join() === [...pick].sort().join())
      return `Same chords in another order: ${R}, not ${P}.`;
    const diffs = right
      .map((c, i) => [i, c, pick[i]] as const)
      .filter(([, c, d]) => c !== d);
    if (diffs.length <= 2)
      return `${diffs
        .map(([i, c, d]) => `Chord ${i + 1} is ${c}, not ${d}`)
        .join("; ")}.`;
  }
  const rOnly = [...new Set(right.filter((c) => !pick.includes(c)))];
  const pOnly = [...new Set(pick.filter((c) => !right.includes(c)))];
  if (rOnly.length && pOnly.length)
    return `It uses ${list(rOnly)}, not ${list(pOnly)}: ${R}.`;
  return `It's ${R}, not ${P}.`;
}

// ---------- Notes ----------

interface ParsedNote {
  letter: number;
  alt: number;
  chroma: number;
  oct?: number;
  name: string;
}
function parseNote(value: string | number): ParsedNote {
  const text =
    typeof value === "number"
      ? Note.fromMidiSharps(value)
      : asciiAccidentals(value.trim());
  const n = Note.get(text);
  if (n.empty) throw new RangeError(`Unknown note "${value}"`);
  return {
    letter: LETTERS.indexOf(n.letter),
    alt: n.alt,
    chroma: n.chroma,
    oct: n.oct,
    name: prettyNote(n.name),
  };
}

/**
 * Two notes, names ("C#", "Eb4") or MIDI numbers: same letter, same key, letters apart, or an octave off.
 * note("E", "D") → "E is one letter name above D, a whole step higher."
 * note("C#", "Db") → "Same pitch, other name: C♯, not D♭."
 */
export function note(right: string | number, pick: string | number): string {
  const r = parseNote(right);
  const p = parseNote(pick);
  const withOctaves = r.oct !== undefined && p.oct !== undefined;
  if (withOctaves) {
    const rMidi = Note.midi(
      typeof right === "number"
        ? Note.fromMidiSharps(right)
        : asciiAccidentals(String(right)),
    )!;
    const pMidi = Note.midi(
      typeof pick === "number"
        ? Note.fromMidiSharps(pick)
        : asciiAccidentals(String(pick)),
    )!;
    const diff = rMidi - pMidi;
    const rStep = r.letter + 7 * r.oct!;
    const pStep = p.letter + 7 * p.oct!;
    if (diff === 0) {
      if (r.name === p.name) return "";
      return `Same pitch, other name: ${r.name}, not ${p.name}.`;
    }
    if (r.letter === p.letter && r.alt === p.alt)
      return `Right letter, wrong octave: ${r.name} is ${stepSize(diff)} ${diff > 0 ? "higher" : "lower"} than ${p.name}.`;
    const steps = rStep - pStep;
    if (steps === 0)
      return `Same line or space, other accidental: ${r.name} is ${stepSize(diff)} ${diff > 0 ? "higher" : "lower"} than ${p.name}.`;
    return `${r.name} is ${Math.abs(steps) === 1 ? "one staff step" : plural(Math.abs(steps), "staff step")} ${steps > 0 ? "above" : "below"} ${p.name}, ${stepSize(diff)} ${diff > 0 ? "higher" : "lower"}.`;
  }
  if (r.letter === p.letter && r.alt === p.alt) return "";
  if (r.chroma === p.chroma)
    return `Same pitch, other name: ${r.name}, not ${p.name}.`;
  // Without octaves, measure the nearer way round.
  let diff = mod(r.chroma - p.chroma, 12);
  if (diff > 6) diff -= 12;
  if (r.letter === p.letter)
    return `Same letter, other accidental: ${r.name} is ${stepSize(diff)} ${diff > 0 ? "higher" : "lower"} than ${p.name}.`;
  let steps = mod(r.letter - p.letter, 7);
  if (steps > 3) steps -= 7;
  // A tritone (or a letter step that crosses it) can read either way: follow the letters.
  if (Math.sign(diff) !== Math.sign(steps))
    diff = diff > 0 ? diff - 12 : diff + 12;
  const word = [
    "",
    "one letter name",
    "two letter names",
    "three letter names",
  ][Math.abs(steps)]!;
  return `${r.name} is ${word} ${steps > 0 ? "above" : "below"} ${p.name}, ${stepSize(diff)} ${diff > 0 ? "higher" : "lower"}.`;
}

/**
 * Two keys on a keyboard (MIDI numbers, or names): how many keys apart, and which way.
 * keyboard(62, 60) → "D is 2 keys to the right of C (a whole step higher)."
 */
export function keyboard(
  right: string | number,
  pick: string | number,
): string {
  const rMidi =
    typeof right === "number" ? right : Note.midi(asciiAccidentals(right));
  const pMidi =
    typeof pick === "number" ? pick : Note.midi(asciiAccidentals(pick));
  const name = (v: string | number) =>
    prettyNote(
      Note.pitchClass(
        typeof v === "number" ? Note.fromMidiSharps(v) : asciiAccidentals(v),
      ),
    );
  if (rMidi !== null && pMidi !== null) {
    const diff = rMidi - pMidi;
    if (diff === 0) return "";
    if (diff % 12 === 0)
      return `Right key, wrong octave: ${name(right)} is ${stepSize(diff)} ${diff > 0 ? "higher" : "lower"}, to the ${diff > 0 ? "right" : "left"}.`;
    return `${name(right)} is ${plural(Math.abs(diff), "key")} to the ${diff > 0 ? "right" : "left"} of ${name(pick)} (${stepSize(diff)} ${diff > 0 ? "higher" : "lower"}), counting black keys.`;
  }
  // Pitch classes only: the nearer way.
  const rc = Note.chroma(asciiAccidentals(String(right)))!;
  const pc = Note.chroma(asciiAccidentals(String(pick)))!;
  let diff = mod(rc - pc, 12);
  if (diff === 0) return "";
  if (diff > 6) diff -= 12;
  return `${name(right)} is ${plural(Math.abs(diff), "key")} to the ${diff > 0 ? "right" : "left"} of ${name(pick)}, counting black keys.`;
}

export interface FretPosition {
  /** String index into `tuning`. */
  string: number;
  fret: number;
}

/**
 * Two places on a fretboard: same string (frets apart), same note on another string, or another string.
 * `tuning`: open-string MIDI numbers, lowest first; `names`: how to call each string ("low E string").
 */
export function fretboard(
  right: FretPosition,
  pick: FretPosition,
  options: { tuning?: readonly number[]; names?: readonly string[] } = {},
): string {
  const tuning = options.tuning ?? [40, 45, 50, 55, 59, 64];
  const stringName = (i: number) =>
    options.names?.[i] ?? `${ordinal(tuning.length - i)} string`;
  const rMidi = tuning[right.string]! + right.fret;
  const pMidi = tuning[pick.string]! + pick.fret;
  const rName = prettyNote(Note.pitchClass(Note.fromMidiSharps(rMidi)));
  const pName = prettyNote(Note.pitchClass(Note.fromMidiSharps(pMidi)));
  if (right.string === pick.string) {
    const diff = right.fret - pick.fret;
    if (!diff) return "";
    return `${cap(plural(Math.abs(diff), "fret"))} ${diff > 0 ? "higher" : "lower"}: ${rName} is fret ${right.fret}, ${pName} fret ${pick.fret}.`;
  }
  if (rMidi === pMidi)
    return `Same pitch on the ${stringName(pick.string)}; this one is on the ${stringName(right.string)}, fret ${right.fret}.`;
  if (mod(rMidi - pMidi, 12) === 0)
    return `${pName} is the right note, but on the ${stringName(right.string)} it's fret ${right.fret}.`;
  return `That's ${pName} on the ${stringName(pick.string)}; ${rName} is on the ${stringName(right.string)}, fret ${right.fret}.`;
}

/**
 * Two lists of spelled notes (a chord or scale written out): the notes that differ, by position.
 * spelling(["F#","A","C","D"], ["Gb","A","C","D"]) → "Same sound, spelled differently: F♯, not G♭."
 */
export function spelling(
  right: readonly string[],
  pick: readonly string[],
): string {
  const r = right.map((n) => asciiAccidentals(n.trim()));
  const p = pick.map((n) => asciiAccidentals(n.trim()));
  if (r.join(" ") === p.join(" ")) return "";
  if (r.length === p.length) {
    const diffs = r
      .map((n, i) => [n, p[i]!] as const)
      .filter(([a, b]) => Note.get(a).pc !== Note.get(b).pc);
    if (diffs.length && diffs.length <= 3) {
      const pairs = diffs
        .map(([a, b]) => `${prettyNote(a)}, not ${prettyNote(b)}`)
        .join("; ");
      return diffs.every(([a, b]) => Note.chroma(a) === Note.chroma(b))
        ? `Same sound, spelled differently: ${pairs}.`
        : `${diffs.length === 1 ? "One note differs" : `${diffs.length} notes differ`}: ${pairs}.`;
    }
  }
  return `It's ${r.map(prettyNote).join(" ")}, not ${p.map(prettyNote).join(" ")}.`;
}

export type Accidental = "sharp" | "flat" | "natural" | "none";
const SIGN: Record<Exclude<Accidental, "none">, number> = {
  sharp: 1,
  flat: -1,
  natural: 0,
};
const WORD: Record<Accidental, string> = {
  sharp: "A sharp",
  flat: "A flat",
  natural: "A natural",
  none: "No sign",
};

/**
 * Which sign to write in front of a note in a key: what the pick would sound as, and why the right one.
 * accidental("natural", "none", { note: "F", key: "G" }) → "No sign gives F♯ from the key signature; you want F."
 */
export function accidental(
  right: Accidental,
  pick: Accidental,
  options: { note: string; key: string },
): string {
  if (right === pick) return "";
  const n = Note.get(asciiAccidentals(options.note));
  if (n.empty) throw new RangeError(`Unknown note "${options.note}"`);
  const count = signatureCount(options.key);
  const order = count > 0 ? SHARP_ORDER : FLAT_ORDER;
  const inKey = order.slice(0, Math.abs(count)).includes(n.letter)
    ? Math.sign(count)
    : 0;
  const gives = (a: Accidental) => {
    const alt = a === "none" ? inKey : SIGN[a];
    return n.letter + accidentalSymbol(alt);
  };
  const want = prettyNote(
    n.letter + (n.alt >= 0 ? "#".repeat(n.alt) : "b".repeat(-n.alt)),
  );
  if (gives(pick) === want)
    return right === "none"
      ? `The key signature already gives ${want}: no sign needed.`
      : `${WORD[right]} spells it more clearly here: ${want}.`;
  const from = pick === "none" ? " from the key signature" : "";
  return `${WORD[pick]} gives ${gives(pick)}${from}; you want ${want}.`;
}

/**
 * Note names in the key: which degree each is.
 * noteInKey("E", "D", "C") → "E is the 3rd of C major; D is the 2nd."
 * noteInKey("F#", "F", "G") → "F♯ is the 7th of G major; F is a half step too low."
 */
export function noteInKey(right: string, pick: string, inKey: string): string {
  if (
    Note.get(asciiAccidentals(right)).pc === Note.get(asciiAccidentals(pick)).pc
  )
    return "";
  const k = parseKey(inKey);
  const tonicLetter = LETTERS.indexOf(k.tonic[0]!);
  const num = (n: string) =>
    mod(
      LETTERS.indexOf(asciiAccidentals(n)[0]!.toUpperCase()) - tonicLetter,
      7,
    ) + 1;
  const answer = `${prettyNote(right)} is the ${ordinal(num(right))} of ${keyLabel(inKey)}`;
  const r = Note.get(asciiAccidentals(right));
  const p = Note.get(asciiAccidentals(pick));
  // The same letter with another sign: the degree is right, the note isn't.
  if (r.letter === p.letter)
    return `${answer}; ${prettyNote(pick)} is ${stepSize(p.alt - r.alt)} too ${p.alt < r.alt ? "low" : "high"}.`;
  const scale = keyScale(k);
  // Minor's raised 6th and 7th belong to it too.
  if (k.minor)
    scale.push(Note.transpose(k.tonic, "6M"), Note.transpose(k.tonic, "7M"));
  if (!scale.includes(p.pc))
    return `${answer}; ${prettyNote(pick)} isn't in the key.`;
  return `${answer}; ${prettyNote(pick)} is the ${ordinal(num(pick))}.`;
}

/** Everything above, for lab.theory.hint. */
export const hint = {
  interval,
  quality,
  chord,
  scale,
  key,
  signature,
  numeral,
  degree,
  progression,
  note,
  keyboard,
  fretboard,
  spelling,
  accidental,
  noteInKey,
};
