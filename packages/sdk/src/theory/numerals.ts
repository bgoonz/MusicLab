import { Note } from "tonal";
import {
  accidentalSymbol,
  alter,
  asciiAccidentals,
  keyScale,
  majorScale,
  parseKey,
  type ParsedKey,
} from "./note-names";

/**
 * Roman numerals: spell a numeral in a key (numeral), name the numeral of some notes (analyze), and
 * list the numerals of a key (numerals), for harmony drills like musictheory.net's. Pure, unit-tested.
 * Output symbols use ♭ ♯ ° ø; input also takes b # o.
 */

export type NumeralKind =
  "diatonic" | "secondary" | "borrowed" | "neapolitan" | "augmented-sixth";

export interface Numeral {
  /** The symbol, written the canonical way: "V65/V", "vii°7", "♭VII", "Ger65". */
  symbol: string;
  /** "C major", "C minor". */
  key: string;
  /** Spelled pitch classes. For augmented sixths, root = bass (the ♭6). */
  root: string;
  bass: string;
  /** tonal chord-type suffix: "", "m", "dim", "aug", "7", "maj7", "m7", "m7b5", "dim7", "mMaj7", … or "It+6", "Fr+6", "Ger+6", "Sw+6". */
  quality: string;
  /** Chord symbol with slash bass, "G7/B"; for augmented sixths the label, "Ger+6". */
  chord: string;
  /** Spelled pitch classes, bass first, then upward in close position. */
  notes: string[];
  /** The same with octaves: bass in `options.octave` (default 3), each note the first above the previous. */
  pitches: string[];
  /** 0 root position, 1 first, 2 second, 3 third. */
  inversion: number;
  /** "", "6", "64", "7", "65", "43" or "42". */
  figure: string;
  kind: NumeralKind;
}

type Marker = "" | "o" | "ø" | "+";
interface Target {
  acc: number;
  degree: number;
  upper: boolean;
  target?: Target;
}
type Parsed =
  | {
      type: "roman";
      acc: number;
      degree: number;
      upper: boolean;
      marker: Marker;
      maj: boolean;
      figure: string;
      target?: Target;
    }
  | { type: "neapolitan"; figure: string }
  | { type: "aug6"; aug: "It" | "Fr" | "Ger" | "Sw" };

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const ROMAN_RE = "(bb|b|##|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)";
const FIGURES: Record<string, string> = {
  "": "",
  "5": "",
  "53": "",
  "6": "6",
  "63": "6",
  "64": "64",
  "7": "7",
  "65": "65",
  "43": "43",
  "42": "42",
  "2": "42",
};
const SEVENTH_FIGURES = ["7", "65", "43", "42"];
const TRIAD_FIGURES = ["", "6", "64"];
/** Figure and the tones above the bass (♭6), from the tonic: It 1 ♯4, Fr 1 2 ♯4, Ger 1 ♭3 ♯4, Sw 1 ♯2 ♯4. */
const AUG6 = {
  It: { figure: "6", middle: [] as [string, number][] },
  Fr: { figure: "43", middle: [["2M", 0]] as [string, number][] },
  Ger: { figure: "65", middle: [["3M", -1]] as [string, number][] },
  Sw: { figure: "43", middle: [["2M", 1]] as [string, number][] },
};

function unreadable(symbol: string, why = ""): RangeError {
  return new RangeError(
    `numeral: can't read "${symbol}"${why ? `: ${why}` : ""}. Try "V7", "ii65", "viio7/V", "bVII", "N6" or "Ger65".`,
  );
}

function accValue(acc: string | undefined): number {
  if (!acc) return 0;
  return acc.startsWith("#") ? acc.length : -acc.length;
}

function parseTarget(text: string, symbol: string): Target {
  const [head, ...rest] = text.split("/");
  const m = new RegExp(`^${ROMAN_RE}$`).exec(head!);
  if (!m)
    throw unreadable(
      symbol,
      `"${head}" isn't a key to tonicize (write a numeral like V, ii or bVI)`,
    );
  const roman = m[2]!;
  const target: Target = {
    acc: accValue(m[1]),
    degree: ROMAN.indexOf(roman.toUpperCase()),
    upper: roman === roman.toUpperCase(),
  };
  if (rest.length) target.target = parseTarget(rest.join("/"), symbol);
  return target;
}

function parse(symbol: string): Parsed {
  let text = asciiAccidentals(String(symbol))
    .trim()
    .replace(/\s+/g, "")
    .replace(/°/g, "o")
    .replace(/Ø/g, "ø");
  // Stacked figures written with slashes: 6/5 → 65 (before the secondary slash is read).
  text = text.replace(/(\d)\/(\d)/g, "$1$2");
  const aug = /^(It|Ital|Fr|Ger|Gr|Sw|Swiss)\+?(6|43|65|64|42)?$/i.exec(text);
  if (aug) {
    const name = aug[1]!.toLowerCase();
    return {
      type: "aug6",
      aug: name.startsWith("it")
        ? "It"
        : name === "fr"
          ? "Fr"
          : name.startsWith("g")
            ? "Ger"
            : "Sw",
    };
  }
  const nea = /^N(\d*)$/.exec(text);
  if (nea) {
    const figure = FIGURES[nea[1]!];
    if (figure === undefined || !TRIAD_FIGURES.includes(figure))
      throw unreadable(symbol, "the Neapolitan is a triad: N, N6 or N64");
    return { type: "neapolitan", figure };
  }
  const [head, ...rest] = text.split("/");
  const m = new RegExp(`^${ROMAN_RE}(o|ø|\\+)?(M|maj|Maj)?(\\d*)$`).exec(head!);
  if (!m) throw unreadable(symbol);
  const roman = m[2]!;
  const marker = (m[3] ?? "") as Marker;
  const maj = Boolean(m[4]);
  let figure = FIGURES[m[5]!];
  if (figure === undefined)
    throw unreadable(
      symbol,
      `"${m[5]}" isn't a figure (use 6, 64, 7, 65, 43 or 42)`,
    );
  if ((marker === "ø" || maj) && figure === "") figure = "7";
  if ((marker === "ø" || maj) && !SEVENTH_FIGURES.includes(figure))
    throw unreadable(
      symbol,
      `${marker === "ø" ? "ø" : "M"} marks a seventh chord (7, 65, 43 or 42)`,
    );
  const parsed: Parsed = {
    type: "roman",
    acc: accValue(m[1]),
    degree: ROMAN.indexOf(roman.toUpperCase()),
    upper: roman === roman.toUpperCase(),
    marker,
    maj,
    figure,
  };
  if (rest.length) parsed.target = parseTarget(rest.join("/"), symbol);
  return parsed;
}

function romanText(acc: number, degree: number, upper: boolean) {
  const r = ROMAN[degree]!;
  return (
    accidentalSymbol(acc).replace(/𝄫/g, "♭♭").replace(/𝄪/g, "♯♯") +
    (upper ? r : r.toLowerCase())
  );
}

function targetText(t: Target): string {
  return (
    romanText(t.acc, t.degree, t.upper) +
    (t.target ? `/${targetText(t.target)}` : "")
  );
}

function canonical(p: Parsed): string {
  if (p.type === "aug6") return p.aug + AUG6[p.aug].figure;
  if (p.type === "neapolitan") return `N${p.figure}`;
  const marker = p.marker === "o" ? "°" : p.marker;
  return (
    romanText(p.acc, p.degree, p.upper) +
    marker +
    (p.maj ? "M" : "") +
    p.figure +
    (p.target ? `/${targetText(p.target)}` : "")
  );
}

/** The notes a minor key treats as its own: natural minor plus the raised 7th (harmonic minor). */
function collection(key: ParsedKey): Set<number> {
  const scale = keyScale(key);
  const pcs = scale.map((pc) => Note.chroma(pc)!);
  if (key.minor) pcs.push(Note.chroma(alter(scale[6]!, 1))!);
  return new Set(pcs);
}

function degreeRoot(
  key: ParsedKey,
  degree: number,
  acc: number,
  upper: boolean,
  marker: Marker,
): string {
  // ♭ and ♯ prefixes are measured from the major scale on the tonic (♭VII in C and in c is B♭).
  if (acc !== 0) return alter(majorScale(key.tonic)[degree]!, acc);
  const scale = keyScale(key);
  let root = scale[degree]!;
  // In minor, vii (lowercase) sits on the raised leading tone, and vi° on the raised 6th.
  if (
    key.minor &&
    !upper &&
    (degree === 6 || (degree === 5 && (marker === "o" || marker === "ø")))
  )
    root = alter(root, 1);
  return root;
}

function targetKey(key: ParsedKey, t: Target): ParsedKey {
  const home = t.target ? targetKey(key, t.target) : key;
  const tonic = degreeRoot(home, t.degree, t.acc, t.upper, "");
  return {
    tonic,
    minor: !t.upper,
    name: `${tonic} ${t.upper ? "major" : "minor"}`,
  };
}

const TRIADS = {
  major: ["1P", "3M", "5P"],
  minor: ["1P", "3m", "5P"],
  dim: ["1P", "3m", "5d"],
  aug: ["1P", "3M", "5A"],
} as const;
const QUALITY: Record<string, string> = {
  major: "",
  minor: "m",
  dim: "dim",
  aug: "aug",
  major7M: "maj7",
  major7m: "7",
  minor7m: "m7",
  minor7M: "mMaj7",
  dim7m: "m7b5",
  dim7d: "dim7",
  aug7M: "maj7#5",
  aug7m: "7#5",
};

function interval(from: string, to: string): string {
  // Size of the seventh above the root: 7M, 7m or 7d.
  const semis = (((Note.chroma(to)! - Note.chroma(from)!) % 12) + 12) % 12;
  return semis === 11
    ? "7M"
    : semis === 10
      ? "7m"
      : semis === 9
        ? "7d"
        : `7?${semis}`;
}

function voice(tones: string[], inversion: number, octave: number) {
  const notes = [...tones.slice(inversion), ...tones.slice(0, inversion)];
  const pitches: string[] = [];
  let previous = -Infinity;
  notes.forEach((pc, i) => {
    let oct = i === 0 ? octave : octave - 1;
    while (Note.midi(`${pc}${oct}`)! <= previous) oct++;
    previous = Note.midi(`${pc}${oct}`)!;
    pitches.push(`${pc}${oct}`);
  });
  return { notes, pitches };
}

function build(
  p: Parsed,
  key: ParsedKey,
  octave: number,
  secondary: boolean,
): Omit<Numeral, "symbol" | "key"> {
  if (p.type === "aug6") {
    const bass = alter(majorScale(key.tonic)[5]!, -1);
    const sharp4 = alter(Note.transpose(key.tonic, "4P"), 1);
    const upper = AUG6[p.aug].middle.map(([i, alt]) =>
      alter(Note.transpose(key.tonic, i), alt),
    );
    const { notes, pitches } = voice(
      [bass, key.tonic, ...upper, sharp4],
      0,
      octave,
    );
    const label = `${p.aug}+6`;
    return {
      root: bass,
      bass,
      quality: label,
      chord: label,
      notes,
      pitches,
      inversion: 0,
      figure: AUG6[p.aug].figure,
      kind: "augmented-sixth",
    };
  }
  if (p.type === "neapolitan") {
    const root = alter(majorScale(key.tonic)[1]!, -1);
    const tones = TRIADS.major.map((i) => Note.transpose(root, i));
    const inversion = TRIAD_FIGURES.indexOf(p.figure);
    const { notes, pitches } = voice(tones, inversion, octave);
    return {
      root,
      bass: notes[0]!,
      quality: "",
      chord: root + (inversion ? `/${notes[0]}` : ""),
      notes,
      pitches,
      inversion,
      figure: p.figure,
      kind: "neapolitan",
    };
  }
  if (p.target) {
    const inner = build(
      { ...p, target: undefined },
      targetKey(key, p.target),
      octave,
      true,
    );
    return { ...inner, kind: "secondary" };
  }
  const root = degreeRoot(key, p.degree, p.acc, p.upper, p.marker);
  const triad =
    p.marker === "o" || p.marker === "ø"
      ? "dim"
      : p.marker === "+"
        ? "aug"
        : p.upper
          ? "major"
          : "minor";
  const tones: string[] = TRIADS[triad].map((i) => Note.transpose(root, i));
  const own = collection(key);
  const seventh = SEVENTH_FIGURES.includes(p.figure);
  let quality = QUALITY[triad]!;
  if (seventh) {
    let size: string;
    if (p.marker === "o") size = "7d";
    else if (p.marker === "ø") size = "7m";
    else if (p.maj) size = "7M";
    else if (
      triad === "major" &&
      ((p.degree === 4 && p.acc === 0) || secondary || p.acc !== 0)
    )
      size = "7m";
    // V+7 is the augmented dominant 7th, in major as in minor, and of another chord (V+7/V) too.
    else if (triad === "aug" && p.degree === 4 && p.acc === 0) size = "7m";
    else if (tones.every((t) => own.has(Note.chroma(t)!))) {
      // The key's own seventh. (Harmonic minor only raises the 7th degree, which is never the seventh
      // of V or vii°, so natural minor's scale serves for those too.)
      size = interval(root, keyScale(key)[(p.degree + 6) % 7]!);
    } else size = triad === "aug" ? "7M" : "7m"; // A chord from outside the key: its usual seventh.
    quality = QUALITY[triad + size] ?? "";
    if (!quality)
      throw new RangeError(
        `numeral: a ${triad} triad with that seventh has no chord name`,
      );
    tones.push(Note.transpose(root, size));
  }
  const inversion = (seventh ? SEVENTH_FIGURES : TRIAD_FIGURES).indexOf(
    p.figure,
  );
  const { notes, pitches } = voice(tones, inversion, octave);
  const kind: NumeralKind =
    p.acc !== 0 || !tones.every((t) => own.has(Note.chroma(t)!))
      ? "borrowed"
      : "diatonic";
  return {
    root,
    bass: notes[0]!,
    quality,
    chord: root + quality + (inversion ? `/${notes[0]}` : ""),
    notes,
    pitches,
    inversion,
    figure: p.figure,
    kind,
  };
}

/**
 * A Roman numeral spelled in a key: numeral("V65/V", "C") → { root: "D", bass: "F#", chord: "D7/F#",
 * notes: ["F#","A","C","D"], pitches: ["F#3","A3","C4","D4"], inversion: 1, figure: "65", kind: "secondary", … }.
 * `key`: "C" (major), "c", "Cm" or "C minor" (minor). Throws RangeError for a symbol it can't read.
 */
export function numeral(
  symbol: string,
  key: string,
  options: { octave?: number } = {},
): Numeral {
  const octave = options.octave ?? 3;
  if (!Number.isInteger(octave))
    throw new RangeError("numeral: octave must be a whole number");
  const k = parseKey(key);
  const p = parse(symbol);
  return { symbol: canonical(p), key: k.name, ...build(p, k, octave, false) };
}

/* ---------------------------------------------------------------- analysis */

const MAJOR_TRIADS = ["I", "ii", "iii", "IV", "V", "vi", "vii°"];
const MAJOR_SEVENTHS = ["IM7", "ii7", "iii7", "IVM7", "V7", "vi7", "viiø7"];
/** Natural minor's chords, then harmonic minor's (the raised 7th): V, vii°, III+ and their sevenths. */
const MINOR_TRIADS = [
  "i",
  "ii°",
  "III",
  "iv",
  "v",
  "V",
  "VI",
  "VII",
  "vii°",
  "III+",
];
const MINOR_SEVENTHS = [
  "i7",
  "iiø7",
  "IIIM7",
  "iv7",
  "v7",
  "V7",
  "VIM7",
  "VII7",
  "vii°7",
  "iM7",
  "III+M7",
];
const MAJOR_TARGETS = ["ii", "iii", "IV", "V", "vi"];
const MINOR_TARGETS = ["III", "iv", "V", "VI", "VII"];
const MAJOR_BORROWED = [
  "i",
  "ii°",
  "♭III",
  "iv",
  "v",
  "♭VI",
  "♭VII",
  "iiø7",
  "iv7",
  "vii°7",
  "♭VII7",
];
const MINOR_BORROWED = ["I", "ii", "IV", "ii7", "IV7", "viiø7"];

/** Put a figure into a symbol: ("vii°7", "65") → "vii°65", ("V", "6") → "V6". */
function withFigure(base: string, figure: string): string {
  return base.replace(/(M?)(7)?$/, (_, m: string) => `${m}${figure}`);
}

interface Candidate {
  symbol: string;
  numeral: Numeral;
  seventh: boolean;
  inverted: boolean;
}

const cache = new Map<string, Candidate[]>();

function candidates(key: string): Candidate[] {
  const k = parseKey(key);
  const cached = cache.get(k.name);
  if (cached) return cached;
  const symbols: { symbol: string; seventh: boolean; inverted: boolean }[] = [];
  const add = (base: string, seventh: boolean, suffix = "") => {
    (seventh ? SEVENTH_FIGURES : TRIAD_FIGURES).forEach((f, i) =>
      symbols.push({
        symbol: withFigure(base, f) + suffix,
        seventh,
        inverted: i > 0,
      }),
    );
  };
  for (const t of k.minor ? MINOR_TRIADS : MAJOR_TRIADS) add(t, false);
  for (const t of k.minor ? MINOR_SEVENTHS : MAJOR_SEVENTHS) add(t, true);
  for (const target of k.minor ? MINOR_TARGETS : MAJOR_TARGETS) {
    add("V", false, `/${target}`);
    add("V7", true, `/${target}`);
    add("vii°", false, `/${target}`);
    add("vii°7", true, `/${target}`);
    add("viiø7", true, `/${target}`);
  }
  for (const b of k.minor ? MINOR_BORROWED : MAJOR_BORROWED)
    add(b, /7$/.test(b));
  symbols.push(
    { symbol: "N", seventh: false, inverted: false },
    { symbol: "N6", seventh: false, inverted: true },
  );
  for (const a of ["It6", "Fr43", "Ger65", "Sw43"])
    symbols.push({ symbol: a, seventh: false, inverted: false });
  // Keep the first numeral for each spelled chord, so every listed numeral is one analyze returns.
  const seen = new Set<string>();
  const list: Candidate[] = [];
  for (const s of symbols) {
    const n = numeral(s.symbol, key);
    const id = `${n.bass}|${[...new Set(n.notes)].sort().join(" ")}`;
    if (seen.has(id)) continue;
    seen.add(id);
    list.push({ ...s, numeral: n });
  }
  cache.set(k.name, list);
  return list;
}

/**
 * The numeral for some notes in a key, or null: analyze(["F#3","A3","C4","D4"], "C") →
 * { numeral: "V65/V", chord: "D7/F#", inversion: 1, kind: "secondary" }. Notes lowest first, as names
 * (spelling compared, so Ger+6 isn't A♭7) or MIDI numbers (pitch classes compared). Doubled notes are fine.
 */
export function analyze(
  notes: readonly (string | number)[],
  key: string,
): {
  numeral: string;
  chord: string;
  inversion: number;
  kind: NumeralKind;
} | null {
  if (!notes.length) return null;
  const list = candidates(key);
  const spelled = notes.every((n) => typeof n === "string");
  if (spelled) {
    const parsed = notes.map((n) =>
      Note.get(asciiAccidentals(String(n)).trim()),
    );
    if (parsed.some((n) => n.empty))
      throw new RangeError(
        `analyze: can't read the notes ${JSON.stringify(notes)}`,
      );
    const withOct = parsed.every((n) => n.oct !== undefined);
    const bass = withOct
      ? parsed.reduce((a, b) => (b.midi! < a.midi! ? b : a)).pc
      : parsed[0]!.pc;
    const set = [...new Set(parsed.map((n) => n.pc))].sort().join(" ");
    const hit = list.find(
      (c) =>
        c.numeral.bass === bass &&
        [...new Set(c.numeral.notes)].sort().join(" ") === set,
    );
    return hit ? result(hit) : null;
  }
  const chromas = notes.map((n) => {
    const c =
      typeof n === "number"
        ? Number.isInteger(n)
          ? ((n % 12) + 12) % 12
          : undefined
        : Note.chroma(asciiAccidentals(n));
    if (c === undefined || Number.isNaN(c))
      throw new RangeError(`analyze: can't read the note ${JSON.stringify(n)}`);
    return c;
  });
  const numbers = notes.filter((n): n is number => typeof n === "number");
  const bass =
    numbers.length === notes.length
      ? ((Math.min(...numbers) % 12) + 12) % 12
      : chromas[0]!;
  const set = [...new Set(chromas)].sort((a, b) => a - b).join(" ");
  const hit = list.find(
    (c) =>
      Note.chroma(c.numeral.bass) === bass &&
      [...new Set(c.numeral.notes.map((pc) => Note.chroma(pc)!))]
        .sort((a, b) => a - b)
        .join(" ") === set,
  );
  return hit ? result(hit) : null;
}

function result(c: Candidate) {
  return {
    numeral: c.symbol,
    chord: c.numeral.chord,
    inversion: c.numeral.inversion,
    kind: c.numeral.kind,
  };
}

/**
 * Every numeral analyze can return in a key, in its order (diatonic, secondary, borrowed, Neapolitan,
 * augmented sixths): for quizzes. `sevenths: false` leaves out seventh chords, `inversions: false`
 * inverted Roman numerals (N6 stays), `kinds` keeps only those kinds.
 */
export function numerals(
  key: string,
  options: {
    sevenths?: boolean;
    inversions?: boolean;
    kinds?: readonly NumeralKind[];
  } = {},
): string[] {
  return candidates(key)
    .filter((c) => options.sevenths !== false || !c.seventh)
    .filter(
      (c) => options.inversions !== false || !c.inverted || c.symbol === "N6",
    )
    .filter((c) => !options.kinds || options.kinds.includes(c.numeral.kind))
    .map((c) => c.symbol);
}
