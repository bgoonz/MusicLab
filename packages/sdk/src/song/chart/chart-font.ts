/**
 * The lettering and music glyphs of the printed chart (chart.ts): runs of glyph outlines from
 * chart-glyphs.ts, in font units (1000 to the em, y up), for text, chord symbols and music signs.
 *
 * Text is Petaluma Script; a character it lacks falls back to its letter without the accent ("Ő" → "O"),
 * a few spelled-out stand-ins ("ß" → "ss", "Ł" → "L"), or a blank the width of a letter. Chord symbols
 * use Petaluma Script's chord set: a large root, raised accidentals and extensions, the triangle, the
 * slashed circle, the circle and the minus, and a lowered slash bass.
 */
import { GLYPHS } from "./chart-glyphs";
import { splitSlash } from "../../chords/chord-symbol";

/** A glyph: advance, bounds (x0, y0, x1, y1) and path data in steps of `q` font units. */
export type GlyphEntry = [number, number, number, number, number, string];

export interface GlyphData {
  music: Record<string, GlyphEntry>;
  text: Record<string, GlyphEntry>;
  marks: string[];
  /** An accented letter: [plain letter, mark, mark x, mark y, advance]. */
  compose: Record<string, [string, number, number, number, number]>;
  /** Chord-set glyphs; a lowered slash-bass letter is [its root letter's key, y offset]. */
  chord: Record<string, GlyphEntry | [string, number]>;
  kern: Record<string, number>;
  /** Notehead stem anchors in font units: [up x, up y, down x, down y]. */
  anchors: Record<string, [number, number, number, number]>;
  /** SMuFL engraving defaults, in staff spaces. */
  engraving: Record<string, number>;
  q: number;
  capHeight: number;
  xHeight: number;
}

const DATA = GLYPHS as GlyphData;
export const Q = DATA.q;
export const ENGRAVING = DATA.engraving;
export const ANCHORS = DATA.anchors;
export const CAP_HEIGHT = DATA.capHeight;

/** One outline the file holds once: its key and SVG path data in steps of Q font units, y up. */
export interface Shape {
  key: string;
  d: string;
}

/** A glyph in a run: its shape, where its origin sits (font units, y up) and its scale. */
export interface Placed {
  shape: Shape;
  x: number;
  y: number;
  scale: number;
}

/** Glyphs laid out together, in font units of a 1000-unit em, y up from the baseline. */
export interface Run {
  glyphs: Placed[];
  width: number;
  /** Ink extent above and below the baseline (y up, so bottom is usually negative). */
  top: number;
  bottom: number;
}

const shapes = new Map<string, Shape>();
function shape(key: string, d: string): Shape {
  let s = shapes.get(key);
  if (!s) {
    s = { key, d };
    shapes.set(key, s);
  }
  return s;
}

export interface Glyph {
  shape: Shape;
  advance: number;
  box: [number, number, number, number];
}

function glyph(prefix: string, name: string, entry: GlyphEntry): Glyph {
  return {
    shape: shape(`${prefix}${name}`, entry[5]),
    advance: entry[0],
    box: [entry[1], entry[2], entry[3], entry[4]],
  };
}

/** A SMuFL music glyph from Petaluma, by name ("gClef", "noteheadBlack"). */
export function music(name: string): Glyph {
  const entry = DATA.music[name];
  if (!entry) throw new RangeError(`No music glyph "${name}"`);
  return glyph("m:", name, entry);
}

function chordGlyph(name: string): { glyph: Glyph; dy: number } {
  const entry = DATA.chord[name];
  if (!entry) throw new RangeError(`No chord glyph "${name}"`);
  if (entry.length === 2) {
    const twin = chordGlyph(entry[0]);
    return {
      glyph: twin.glyph,
      dy: twin.dy + entry[1],
    };
  }
  return { glyph: glyph("c:", name, entry), dy: 0 };
}

// ---------------------------------------------------------------------------------------------------
// Text

/** Characters the script lacks, written another way. */
const STAND_INS: Record<string, string> = {
  ß: "ss",
  ẞ: "SS",
  æ: "ae",
  Æ: "AE",
  œ: "oe",
  Œ: "OE",
  ł: "l",
  Ł: "L",
  đ: "d",
  Đ: "D",
  ð: "d",
  Ð: "D",
  þ: "th",
  Þ: "Th",
  ħ: "h",
  Ħ: "H",
  "–": "-",
  "—": "-",
  "‐": "-",
  "−": "-",
  "×": "x",
  "′": "'",
  "″": '"',
  " ": " ",
  "\t": " ",
  "\n": " ",
};

interface TextGlyph {
  advance: number;
  parts: { glyph: Glyph | Shape; x: number; y: number }[];
  box: [number, number, number, number];
}

const textCache = new Map<string, TextGlyph | null>();

/** The glyph for one character, or null when the script has nothing like it. */
function textGlyph(ch: string): TextGlyph | null {
  const hit = textCache.get(ch);
  if (hit !== undefined) return hit;
  let out: TextGlyph | null = null;
  const entry = DATA.text[ch];
  const composed = DATA.compose[ch];
  if (entry) {
    const g = glyph("t:", ch, entry);
    out = { advance: g.advance, parts: [{ glyph: g, x: 0, y: 0 }], box: g.box };
  } else if (composed) {
    const base = textGlyph(composed[0]);
    if (base) {
      const mark = shape(`k:${composed[1]}`, DATA.marks[composed[1]]!);
      out = {
        advance: composed[4],
        parts: [...base.parts, { glyph: mark, x: composed[2], y: composed[3] }],
        box: [base.box[0], base.box[1], base.box[2], DATA.capHeight + 250],
      };
    }
  } else {
    // A letter with marks the script lacks: the plain letter.
    const plain = ch.normalize("NFD")[0];
    if (plain && plain !== ch && DATA.text[plain]) out = textGlyph(plain);
  }
  textCache.set(ch, out);
  return out;
}

/** Characters with nothing to draw (no letter like them in the script), for callers to report. */
export function missingCharacters(text: string): string[] {
  const out = new Set<string>();
  for (const ch of expand(text)) if (ch !== " " && !textGlyph(ch)) out.add(ch);
  return [...out];
}

function expand(text: string): string[] {
  const out: string[] = [];
  for (const ch of text.normalize("NFC")) {
    const stand = STAND_INS[ch];
    if (stand !== undefined) out.push(...stand);
    else out.push(ch);
  }
  return out;
}

const SPACE = DATA.text[" "]?.[0] ?? 211;

/** A line of text in Petaluma Script, 1000 units to the em. `tracking` adds units after each letter. */
export function textRun(text: string, tracking = 0): Run {
  const glyphs: Placed[] = [];
  let x = 0;
  let top = 0;
  let bottom = 0;
  let previous = "";
  for (const ch of expand(text)) {
    if (ch === " ") {
      x += SPACE + tracking;
      previous = "";
      continue;
    }
    const g = textGlyph(ch);
    if (!g) {
      // Nothing like it in the script: a blank the width of a letter, so the line keeps its shape.
      x += 500 + tracking;
      previous = "";
      continue;
    }
    x += DATA.kern[previous + ch] ?? 0;
    for (const part of g.parts) {
      const s = "shape" in part.glyph ? part.glyph.shape : part.glyph;
      glyphs.push({ shape: s, x: x + part.x, y: part.y, scale: 1 });
    }
    top = Math.max(top, g.box[3]);
    bottom = Math.min(bottom, g.box[1]);
    x += g.advance + tracking;
    previous = ch;
  }
  return {
    glyphs,
    width: Math.max(0, x - (glyphs.length ? tracking : 0)),
    top,
    bottom,
  };
}

// ---------------------------------------------------------------------------------------------------
// Chord symbols

export type ChordStyle = "jazz" | "text";

const DIGIT_NAMES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
];

/** The parts of a chord symbol, in the order they are written. */
export interface ChordParts {
  root: string;
  accidental: "" | "#" | "b";
  /** "", "-" (minor), "maj", "dim", "hdim", "aug", "sus". */
  quality: string;
  /** The main number: "7", "9", "6", "6/9", "11", "13", or "". */
  number: string;
  /** Alterations and additions: "b9", "#11", "add9", "alt", "sus4"... */
  alterations: string[];
  /** Major seventh over a minor or other chord: C-△7. */
  majorSeventh: boolean;
  bass?: { root: string; accidental: "" | "#" | "b" };
  /** "N.C." or a symbol it could not read, written as it came. */
  literal?: string;
}

const ACC = (a: string | undefined): "" | "#" | "b" =>
  a === "#" || a === "♯" ? "#" : a === "b" || a === "♭" ? "b" : "";

/** Read a chord symbol such as "Bbm7b5", "C#maj9/G#", "F7(#9)", "Ebsus4", "N.C.". */
export function parseChord(symbol: string): ChordParts {
  const text = symbol.trim();
  const empty: ChordParts = {
    root: "",
    accidental: "",
    quality: "",
    number: "",
    alterations: [],
    majorSeventh: false,
  };
  if (/^(N\.?C\.?|NC|N\/C)$/i.test(text)) return { ...empty, literal: "N.C." };
  const [main, bassText] = splitSlash(text);
  const m = /^([A-G])([#b♯♭]?)(.*)$/.exec(main);
  if (!m) return { ...empty, literal: text };
  const out: ChordParts = {
    ...empty,
    root: m[1]!,
    accidental: ACC(m[2]),
  };
  if (bassText) {
    const b = /^([A-Ga-g])([#b♯♭]?)/.exec(bassText)!;
    out.bass = { root: b[1]!.toUpperCase(), accidental: ACC(b[2]) };
  }
  let rest = m[3]!.replace(/[()]/g, " ").replace(/,/g, " ").trim();
  const take = (re: RegExp) => {
    const hit = re.exec(rest);
    if (!hit) return null;
    rest = rest.slice(hit[0].length).trim();
    return hit;
  };
  if (take(/^(m7b5|m7♭5|ø7?|-7b5|min7b5|mi7b5)/)) {
    out.quality = "hdim";
    out.number = "7";
  } else if (take(/^(dim|°|o(?![a-z]))/)) {
    out.quality = "dim";
  } else if (take(/^(aug|\+)/)) {
    out.quality = "aug";
  } else if (take(/^(maj|Maj|MAJ|ma|Ma|M|Δ|△|\^)(?![a-ln-z])/)) {
    out.quality = "maj";
  } else if (take(/^(min|mi|m|-)(?!aj)/)) {
    out.quality = "-";
    // m(maj7), mMaj7, m△7, m^7
    if (take(/^(maj|Maj|ma|M|Δ|△|\^)/)) out.majorSeventh = true;
  } else if (take(/^sus/)) {
    out.quality = "sus";
  }
  const number = take(/^(6\/9|69|13|11|9|7|6|5|4|2)/);
  if (number) out.number = number[1] === "69" ? "6/9" : number[1]!;
  if (out.quality === "maj" && !out.number) {
    // "Cmaj" or "CM": a plain major triad.
    out.quality = "";
  }
  if (out.quality === "sus" && out.number && /^[24]$/.test(out.number)) {
    out.alterations.push(`sus${out.number}`);
    out.quality = "";
    out.number = "";
  } else if (out.quality === "sus") {
    out.quality = "";
    out.alterations.push("sus");
  }
  if (out.majorSeventh && !out.number) out.number = "7";
  // The rest: alterations and additions, in order.
  while (rest) {
    const hit =
      take(/^(alt)/) ??
      take(/^(add\s*[#b♯♭]?\d+)/) ??
      take(/^(sus[24]?)/) ??
      take(/^(omit\s*\d+|no\s*\d+)/) ??
      take(/^([#b♯♭+-]\s*\d+)/) ??
      take(/^(maj7|Maj7|M7|Δ7|△7)/) ??
      take(/^(\d+)/);
    if (!hit) {
      out.alterations.push(rest);
      break;
    }
    let alt = hit[1]!.replace(/\s+/g, "").replace("♯", "#").replace("♭", "b");
    if (/^[+]\d/.test(alt)) alt = `#${alt.slice(1)}`;
    if (/^-\d/.test(alt)) alt = `b${alt.slice(1)}`;
    if (/^(maj7|Maj7|M7|Δ7|△7)$/.test(alt)) {
      out.majorSeventh = true;
      continue;
    }
    if (alt.startsWith("no")) alt = `omit${alt.slice(2)}`;
    // A 7 written after sus ("Csus7") belongs to the main number.
    if (/^\d+$/.test(alt) && !out.number) {
      out.number = alt;
      continue;
    }
    out.alterations.push(alt);
  }
  // "7sus4" is usually written "7sus": the 4 is understood.
  out.alterations = out.alterations.map((a) => (a === "sus4" ? "sus" : a));
  return out;
}

const SUPER = 0.86; // the chord set's raised digits are already small; a touch smaller still reads well

/**
 * A chord symbol as glyphs, 1000 units to the root letter's em. "jazz": C△7, C-7, C7, Cø7, C°7, C+;
 * "text": Cmaj7, Cm7, C7, Cm7♭5, Cdim7, Caug. Extensions are raised; two or more alterations go in
 * brackets; a slash bass is lowered after a slash.
 */
export function chordRun(symbol: string, style: ChordStyle = "jazz"): Run {
  const parts = parseChord(symbol);
  const glyphs: Placed[] = [];
  let x = 0;
  let top = 0;
  let bottom = 0;
  const put = (g: Glyph, dy = 0, scale = 1, dx = 0) => {
    glyphs.push({ shape: g.shape, x: x + dx, y: dy, scale });
    top = Math.max(top, dy + g.box[3] * scale);
    bottom = Math.min(bottom, dy + g.box[1] * scale);
    x += g.advance * scale;
  };
  const chord = (name: string, scale = 1, dy = 0) => {
    const c = chordGlyph(name);
    put(c.glyph, c.dy * scale + dy, scale);
  };
  const text = (s: string, scale: number, dy = 0) => {
    const run = textRun(s);
    for (const g of run.glyphs)
      glyphs.push({
        shape: g.shape,
        x: x + g.x * scale,
        y: dy + g.y * scale,
        scale: scale * g.scale,
      });
    top = Math.max(top, dy + run.top * scale);
    bottom = Math.min(bottom, dy + run.bottom * scale);
    x += run.width * scale;
  };
  const superDigits = (digits: string, scale = SUPER) => {
    for (const d of digits) {
      if (/\d/.test(d)) chord(DIGIT_NAMES[+d]!, scale, 380 * (1 - scale));
      else if (d === "/") text("/", 0.5 * scale, 430);
    }
  };
  const superAccidental = (a: string, scale = SUPER) =>
    chord(a === "#" ? "uni266F" : "uni266D", scale * 0.78, 40);
  const superAlteration = (alt: string) => {
    const m = /^([#b]?)(\d+)$/.exec(alt);
    if (m) {
      if (m[1]) superAccidental(m[1]);
      superDigits(m[2]!);
      return;
    }
    if (alt === "alt") {
      chord("a", SUPER);
      chord("l", SUPER);
      chord("t", SUPER);
      return;
    }
    const add = /^add([#b]?)(\d+)$/.exec(alt);
    if (add) {
      chord("a", SUPER);
      chord("d", SUPER);
      chord("d", SUPER);
      x += 30;
      if (add[1]) superAccidental(add[1]);
      superDigits(add[2]!);
      return;
    }
    const sus = /^sus(\d?)$/.exec(alt);
    if (sus) {
      chord("S", 0.8, 400);
      chord("U", 0.8, 400);
      chord("S", 0.8, 400);
      if (sus[1]) superDigits(sus[1]);
      return;
    }
    text(alt, 0.42, 420);
  };

  if (parts.literal) {
    if (parts.literal === "N.C.") chord("N_period_C_period", 1, -380);
    else text(parts.literal, 1);
    return { glyphs, width: x, top, bottom };
  }
  chord(parts.root);
  if (parts.accidental) {
    x -= 20;
    chord(parts.accidental === "#" ? "uni266F" : "uni266D");
  }
  const q = parts.quality;
  if (style === "jazz") {
    if (q === "-") {
      x += 20;
      text("-", 0.95, 30);
      x += 10;
    } else if (q === "dim") chord("o", 1);
    else if (q === "hdim") chord("oslash", 1);
    else if (q === "aug") chord("plus", 0.95);
    if (parts.majorSeventh || q === "maj") {
      const tri = music("csymMajorSeventh");
      x += 30;
      // The triangle, raised to sit with the extensions.
      put(tri, 400, 0.72);
      x += 30;
    }
    if (q === "hdim" && parts.number === "7") superDigits("7");
    else if (parts.number) superDigits(parts.number);
  } else {
    const word =
      q === "-"
        ? "m"
        : q === "dim"
          ? "dim"
          : q === "hdim"
            ? "m"
            : q === "aug"
              ? "aug"
              : "";
    if (word) text(word, 0.82, 0);
    if (parts.majorSeventh && q === "-") {
      // Cm(maj7)
      text("(maj", 0.82, 0);
      superDigits(parts.number || "7");
      text(")", 0.82, 0);
    } else {
      if (parts.majorSeventh || q === "maj") text("maj", 0.82, 0);
      if (parts.number) superDigits(parts.number);
    }
    if (q === "hdim") {
      superAccidental("b");
      superDigits("5");
    }
  }
  const alts = parts.alterations;
  if (alts.length) {
    const sus = alts.filter((a) => a.startsWith("sus"));
    const others = alts.filter((a) => !a.startsWith("sus"));
    for (const s of sus) {
      x += 20;
      superAlteration(s);
    }
    if (others.length === 1 && !others[0]!.startsWith("add")) {
      x += 20;
      superAlteration(others[0]!);
    } else if (others.length) {
      // Two or more alterations, or an addition: in brackets, raised.
      x += 20;
      chord("parenleft", SUPER, 380 * (1 - SUPER));
      others.forEach((a, i) => {
        if (i) x += 40;
        superAlteration(a);
      });
      chord("parenright", SUPER, 380 * (1 - SUPER));
    }
  }
  if (parts.bass) {
    x += 10;
    chord("slash");
    chord(`${parts.bass.root}_sub`, 0.9);
    if (parts.bass.accidental)
      chord(parts.bass.accidental === "#" ? "uni266F_sub" : "uni266D_sub", 0.9);
  }
  return { glyphs, width: x, top, bottom };
}
