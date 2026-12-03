import { AbcNotation, Note } from "tonal";

type Abcjs = typeof import("abcjs");
let abcjs: Promise<Abcjs> | null = null;

/** abcjs is large, so it loads on first use. */
function load(): Promise<Abcjs> {
  abcjs ??= import("abcjs").then((module) => ((module as { default?: Abcjs }).default ?? module) as Abcjs);
  return abcjs;
}

/** Clefs: "treble-8" is the guitar's treble clef an octave down; "percussion" is the neutral drum clef. */
export const CLEFS = ["treble", "bass", "alto", "tenor", "treble-8", "percussion"] as const;
export type Clef = (typeof CLEFS)[number];

/** The ABC name for a clef (abcjs calls the percussion clef "perc"). */
export function abcClef(clef: string | null | undefined = "treble"): string {
  const name = clef || "treble";
  if (!(CLEFS as readonly string[]).includes(name)) throw new RangeError(`Unknown clef "${name}". Use one of: ${CLEFS.join(", ")}`);
  return name === "percussion" ? "perc" : name;
}

export interface StaffOptions {
  clef?: Clef;
  /** Key signature, e.g. "G", "Bb", "Em". Default "C". */
  key?: string;
  /** Time signature, e.g. "4/4". Omitted by default. */
  meter?: string;
  /** Default note length, as an ABC length: "1/4" quarter (default), "1/8", "1/2", "1". */
  length?: string;
  title?: string;
}

/** ABC notation for one note in scientific pitch ("C#4" → "^C"). */
export function noteToAbc(note: string): string {
  const parsed = Note.get(note);
  if (parsed.empty) throw new RangeError(`Unknown note "${note}"`);
  return AbcNotation.scientificToAbcNotation(parsed.oct === undefined ? `${parsed.pc}4` : parsed.name);
}

/** A length from "2", "1/2", "3/2" or "0.5" (in beats, or units of `length`); null if it isn't one. */
export function parseLength(text: string): number | null {
  const fraction = /^(\d+)\/(\d+)$/.exec(text);
  const value = fraction ? Number(fraction[1]) / Number(fraction[2]) : Number(text);
  return Number.isFinite(value) && value > 0 && value <= 16 ? value : null;
}

/** A length as text: 2 → "2", 0.5 → "1/2", 0.75 → "3/4". */
export function formatLength(value: number) {
  if (Number.isInteger(value)) return String(value);
  for (const denominator of [2, 4, 8, 16]) {
    const numerator = value * denominator;
    if (Math.abs(numerator - Math.round(numerator)) < 1e-9) return `${Math.round(numerator)}/${denominator}`;
  }
  return String(value);
}

/** An ABC length suffix: 1 → "", 2 → "2", 1/2 → "/2", 3/2 → "3/2". */
export function abcLength(value: number) {
  if (value === 1) return "";
  const written = formatLength(value);
  return written.startsWith("1/") ? written.slice(1) : written;
}

/** Split "E4:2" into the note and its ABC length suffix ("2"); "E4" has none. */
function withLength(item: string): [string, string] {
  const at = item.indexOf(":");
  if (at < 0) return [item, ""];
  const value = parseLength(item.slice(at + 1));
  if (value === null) throw new RangeError(`Unknown length in "${item}": use a number of beats like 2 or 1/2`);
  return [item.slice(0, at), abcLength(value)];
}

/**
 * Build an ABC tune from notes. Each item is a note ("E4"), a chord (["C4","E4","G4"]),
 * a rest (null or "z") or a bar line ("|"). A length can follow a colon, in units of `length`
 * (quarter notes by default): "E4:2" is a half note, "z:1/2" an eighth rest, ["C4","E4:2"] a
 * half-note chord.
 */
export function notesToAbc(items: (string | string[] | null)[], options: StaffOptions = {}): string {
  const body = items.map((item) => {
    if (item === null) return "z";
    if (item === "|") return "|";
    if (Array.isArray(item)) {
      const [last, length] = withLength(item.at(-1) ?? "");
      return `[${[...item.slice(0, -1), last].map(noteToAbc).join("")}]${length}`;
    }
    const [note, length] = withLength(item);
    return (note === "z" ? "z" : noteToAbc(note)) + length;
  }).join(" ");
  const header = [
    "X:1",
    options.title ? `T:${options.title}` : null,
    `M:${options.meter ?? "none"}`,
    `L:${options.length ?? "1/4"}`,
    `K:${options.key ?? "C"} clef=${abcClef(options.clef)}`,
  ].filter(Boolean);
  return `${header.join("\n")}\n${body}`;
}

export const notation = {
  clefs: CLEFS,
  noteToAbc,
  notesToAbc,

  /** Render ABC notation into an element (or CSS selector). Resolves when drawn. */
  async render(target: HTMLElement | string, abc: string, options: Record<string, unknown> = {}) {
    const element = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
    if (!element) throw new Error(`notation.render: no element matches ${String(target)}`);
    const library = await load();
    return library.renderAbc(element, abc, {
      responsive: "resize",
      add_classes: true,
      foregroundColor: "currentColor",
      paddingtop: 4,
      paddingbottom: 4,
      paddingleft: 4,
      paddingright: 4,
      ...options,
    });
  },

  /** Render notes straight to a staff: notation.staff("#staff", ["C4", "E4", "G4"], { clef: "treble" }). */
  async staff(target: HTMLElement | string, items: (string | string[] | null)[], options: StaffOptions & { scale?: number } = {}) {
    return notation.render(target, notesToAbc(items, options), options.scale ? { scale: options.scale } : {});
  },
};

export type Notation = typeof notation;
