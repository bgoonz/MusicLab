import { AbcNotation, Key, Mode, Note } from "tonal";
import { TAB_PADDING } from "./tab-padding";

type Abcjs = typeof import("abcjs");
let abcjs: Promise<Abcjs> | null = null;

/** abcjs is large, so it loads on first use. */
function load(): Promise<Abcjs> {
  abcjs ??= import("abcjs").then(
    (module) => ((module as { default?: Abcjs }).default ?? module) as Abcjs,
  );
  return abcjs;
}

/**
 * Clefs: "treble-8" is the guitar's treble clef an octave down; "percussion" is the neutral drum clef.
 * The C clefs sit on line 1 (soprano), 2 (mezzo-soprano), 3 (alto), 4 (tenor) or 5 ("baritone-c");
 * "baritone" is the F clef on line 3, "sub-bass" the F clef on line 5 and "french-violin" the G clef
 * on line 1. "grand" is the piano's grand staff: treble over bass, joined by a brace.
 */
export const CLEFS = [
  "treble",
  "bass",
  "alto",
  "tenor",
  "treble-8",
  "percussion",
  "soprano",
  "mezzo-soprano",
  "baritone",
  "baritone-c",
  "sub-bass",
  "french-violin",
  "grand",
] as const;
export type Clef = (typeof CLEFS)[number];
/** Clefs drawn on one staff: every clef but "grand". */
export type SingleClef = Exclude<Clef, "grand">;

/** abcjs's names for the clefs whose ABC name differs from ours. */
const ABC_CLEFS: Partial<Record<Clef, string>> = {
  percussion: "perc",
  soprano: "alto1",
  "mezzo-soprano": "alto2",
  "baritone-c": "alto5",
  baritone: "bass3",
  "sub-bass": "bass5",
  "french-violin": "treble1",
};

/** The ABC name for a clef on one staff (abcjs calls the percussion clef "perc", the soprano clef "alto1"…). */
export function abcClef(clef: string | null | undefined = "treble"): string {
  const name = (clef || "treble") as Clef;
  if (!(CLEFS as readonly string[]).includes(name))
    throw new RangeError(
      `Unknown clef "${name}". Use one of: ${CLEFS.join(", ")}`,
    );
  if (name === "grand")
    throw new RangeError(
      'The grand staff is two staves: pass clef "grand" to lab.notation.staff, notesToAbc or <lab-staff>, which split the notes between them.',
    );
  return ABC_CLEFS[name] ?? name;
}

/** The written note on each clef's top line (used to place taps and letter keys on a staff). */
export function clefTopLine(clef: string | null | undefined): string {
  switch (clef) {
    case "bass":
      return "A3";
    case "alto":
      return "G4";
    case "tenor":
      return "E4";
    case "soprano":
      return "D5";
    case "mezzo-soprano":
      return "B4";
    case "baritone":
    case "baritone-c":
      return "C4";
    case "sub-bass":
      return "F3";
    case "french-violin":
      return "A5";
    default:
      return "F5"; // treble, treble-8 (drawn where treble is) and percussion
  }
}

/** Open strings, low to high, in sounding pitch (as <lab-fretboard tuning> takes them). */
export const TAB_TUNINGS = {
  guitar: ["E2", "A2", "D3", "G3", "B3", "E4"],
  bass: ["E1", "A1", "D2", "G2"],
} as const;
export type Tab = keyof typeof TAB_TUNINGS;

/**
 * abcjs's tablature option: guitar or bass tab under the staff, each note on the highest string
 * that can play it. The tuning is in sounding pitch, lowest string first ("D2 A2 D3 G3 B3 E4" for
 * drop D, "B0 E1 A1 D2 G2" for five-string bass); the music is written an octave above where it
 * sounds, as guitar and bass music is. A capo raises every string.
 */

export function tablature(
  tab: string,
  options: { tuning?: string | readonly string[] | null; capo?: number } = {},
) {
  if (!(tab in TAB_TUNINGS))
    throw new RangeError(
      `Unknown tab "${tab}". Use one of: ${Object.keys(TAB_TUNINGS).join(", ")}`,
    );
  const given =
    typeof options.tuning === "string"
      ? options.tuning.split(/\s+/).filter(Boolean)
      : options.tuning;
  const tuning = given?.length ? given : TAB_TUNINGS[tab as Tab];
  const written = tuning.map((note) => {
    const midi = Note.midi(note);
    if (midi === null)
      throw new RangeError(`Unknown note "${note}" in the tuning`);
    return midi + 12;
  });
  return [
    {
      // No label: the TAB sign says what it is, and abcjs lets a label spill below a short staff.
      instrument: "guitar",
      tuning: written.map((midi) => noteToAbc(Note.fromMidiSharps(midi))),
      // Room for 19 frets above the top string (abcjs's own default stops at A5).
      highestNote: noteToAbc(
        Note.fromMidiSharps(Math.max(...written) + 19 + (options.capo ?? 0)),
      ),
      capo: options.capo ?? 0,
    },
  ];
}

export interface StaffOptions {
  /** One of CLEFS. "grand" splits the notes between a treble and a bass staff at `split`. */
  clef?: Clef;
  /** On the grand staff: notes at or above this go on the treble staff, the rest on the bass staff. Default "C4". */
  split?: string;
  /**
   * Text under each note, chord or rest in order (bar lines don't count): a Roman numeral, a figure, a
   * scale degree. null, "" or "-" leaves one without. Start a label with "^" to put it above the staff.
   */
  labels?: readonly (string | null | undefined)[];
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
  return AbcNotation.scientificToAbcNotation(
    parsed.oct === undefined ? `${parsed.pc}4` : parsed.name,
  );
}

const MODES: Record<string, string> = {
  m: "aeolian",
  min: "aeolian",
  minor: "aeolian",
  aeo: "aeolian",
  aeolian: "aeolian",
  maj: "ionian",
  major: "ionian",
  ion: "ionian",
  ionian: "ionian",
  dor: "dorian",
  dorian: "dorian",
  phr: "phrygian",
  phrygian: "phrygian",
  lyd: "lydian",
  lydian: "lydian",
  mix: "mixolydian",
  mixolydian: "mixolydian",
  loc: "locrian",
  locrian: "locrian",
};

/**
 * The accidental a key signature gives each letter: { F: "#" } in G major, { B: "b", E: "b" } in
 * Bb. Takes what ABC's K: field takes: "G", "Bb", "Em", "F#m", "D dor", "Amix". A key it can't
 * read ("none", "HP") gives no accidentals.
 */
export function keySignature(
  key: string | null | undefined,
): Record<string, string> {
  const match = /^([A-G][#b]?)\s*([a-z]*)/i.exec((key ?? "C").trim());
  const signature: Record<string, string> = {};
  if (!match || !/^[A-G]/.test(match[1]!)) return signature;
  const tonic = match[1]!;
  const mode = MODES[match[2]!.toLowerCase() || "maj"];
  if (!mode) return signature;
  const scale: readonly string[] =
    mode === "ionian"
      ? Key.majorKey(tonic).scale
      : mode === "aeolian"
        ? Key.minorKey(tonic).natural.scale
        : Mode.notes(mode, tonic);
  for (const name of scale) signature[name[0]!] = name.slice(1);
  return signature;
}

const ABC_ACCIDENTAL: Record<string, string> = {
  "": "=",
  "#": "^",
  "##": "^^",
  b: "_",
  bb: "__",
};

/**
 * Spells notes in ABC against a key signature the way a person writes music, so each sounds as
 * named: a note the key already gives its accidental gets no sign (F#4 in G is "F"), a note the key
 * would change gets one (F4 in G is "=F"), and a sign lasts until the bar line, so a later note in
 * the bar is spelled against it. Call `bar()` at each bar line.
 */
export function keySpeller(key: string | null | undefined) {
  const signature = keySignature(key);
  let inBar = new Map<string, string>();
  return {
    note(pitch: string): string {
      const note = Note.get(pitch);
      if (note.empty) throw new RangeError(`Unknown note "${pitch}"`);
      const place = `${note.letter}${note.oct ?? 4}`;
      const current = inBar.get(place) ?? signature[note.letter] ?? "";
      const sign = ABC_ACCIDENTAL[note.acc];
      if (sign === undefined) return noteToAbc(pitch);
      inBar.set(place, note.acc);
      return (
        (note.acc === current ? "" : sign) +
        AbcNotation.scientificToAbcNotation(place)
      );
    },
    bar() {
      inBar = new Map();
    },
  };
}

/** A length from "2", "1/2", "3/2" or "0.5" (in beats, or units of `length`); null if it isn't one. */
export function parseLength(text: string): number | null {
  const fraction = /^(\d+)\/(\d+)$/.exec(text);
  const value = fraction
    ? Number(fraction[1]) / Number(fraction[2])
    : Number(text);
  return Number.isFinite(value) && value > 0 && value <= 16 ? value : null;
}

/** A length as text: 2 → "2", 0.5 → "1/2", 0.75 → "3/4". */
export function formatLength(value: number) {
  if (Number.isInteger(value)) return String(value);
  for (const denominator of [2, 4, 8, 16]) {
    const numerator = value * denominator;
    if (Math.abs(numerator - Math.round(numerator)) < 1e-9)
      return `${Math.round(numerator)}/${denominator}`;
  }
  return String(value);
}

/** An ABC length suffix: 1 → "", 2 → "2", 1/2 → "/2", 3/2 → "3/2". */
export function abcLength(value: number) {
  if (value === 1) return "";
  const written = formatLength(value);
  return written.startsWith("1/") ? written.slice(1) : written;
}

/** Split "E4:2" into the note and its length (2); "E4" is 1. */
function withLength(item: string): [string, number] {
  const at = item.indexOf(":");
  if (at < 0) return [item, 1];
  const value = parseLength(item.slice(at + 1));
  if (value === null)
    throw new RangeError(
      `Unknown length in "${item}": use a number of beats like 2 or 1/2`,
    );
  return [item.slice(0, at), value];
}

/** True for a length ABC writes as a plain note: a whole number of 1/16s (abcjs draws nothing shorter). */
const plainLength = (value: number) =>
  Math.abs(value * 16 - Math.round(value * 16)) < 1e-9;
/** True for a triplet length (1/3, 2/3, 1/6…): one that is plain once written at 3/2 inside a "(3" group. */
const tripletLength = (value: number) =>
  !plainLength(value) && plainLength((value * 3) / 2);

/**
 * Build an ABC tune from notes. Each item is a note ("E4"), a chord (["C4","E4","G4"]),
 * a rest (null or "z") or a bar line ("|"). A length can follow a colon, in units of `length`
 * (quarter notes by default): "E4:2" is a half note, "z:1/2" an eighth rest, ["C4","E4:2"] a
 * half-note chord.
 */
export function notesToAbc(
  items: (string | string[] | null)[],
  options: StaffOptions = {},
): string {
  const grand = options.clef === "grand";
  const split = grand ? Note.midi(options.split ?? "C4") : null;
  if (grand && split === null)
    throw new RangeError(
      `Unknown split note "${options.split}": use a note like "C4"`,
    );
  // Each event: the pitches (null for a rest), its length and its label; bar lines as null.
  const events: ({
    pitches: string[] | null;
    length: number;
    label: string;
  } | null)[] = [];
  let labelIndex = 0;
  for (const item of items) {
    if (item === "|") {
      events.push(null);
      continue;
    }
    const label = abcLabel(options.labels?.[labelIndex++]);
    if (item === null) {
      events.push({ pitches: null, length: 1, label });
    } else if (Array.isArray(item)) {
      const [last, length] = withLength(item.at(-1) ?? "");
      events.push({ pitches: [...item.slice(0, -1), last], length, label });
    } else {
      const [note, length] = withLength(item);
      events.push({ pitches: note === "z" ? null : [note], length, label });
    }
  }
  const header = (clef: string) =>
    [
      "X:1",
      options.title ? `T:${options.title}` : null,
      `M:${options.meter ?? "none"}`,
      `L:${options.length ?? "1/4"}`,
      ...(clef === "grand" ? ["%%staves {RH LH}"] : []),
      `K:${options.key ?? "C"}${clef === "grand" ? "" : ` clef=${abcClef(clef)}`}`,
    ].filter(Boolean);
  if (!grand)
    return `${header(options.clef ?? "treble").join("\n")}\n${voiceAbc(events, options.key, () => true, "")}`;
  // The grand staff: each staff gets the notes on its side of the split, spelled against the key on
  // its own (a sign lasts to the bar line on its own staff), and an invisible rest where the other
  // hand has the only notes. Labels go under the bass staff, or above the treble one with "^".
  const high = (pitch: string) => (Note.midi(pitch) ?? 60) >= split!;
  const treble = voiceAbc(events, options.key, high, "^");
  const bass = voiceAbc(events, options.key, (pitch) => !high(pitch), "_");
  return `${header("grand").join("\n")}\nV:RH clef=treble\n${treble}\nV:LH clef=bass\n${bass}`;
}

/** A label as an ABC annotation ("_I" under the note, "^I" over it), or "" for none. */
function abcLabel(label: string | null | undefined): string {
  const text = (label ?? "").replace(/["\\]/g, "").trim();
  if (!text || text === "-" || text === "^" || text === "_") return "";
  return text.startsWith("^")
    ? `"^${text.slice(1)}"`
    : `"_${text.startsWith("_") ? text.slice(1) : text}"`;
}

/**
 * One staff's music: the pitches `keep` says belong on it, spelled against the key. On a grand staff
 * (`side` "^" or "_"), an event with no pitches here becomes an invisible rest, and only labels for
 * this side are written.
 */
function voiceAbc(
  events: readonly ({
    pitches: string[] | null;
    length: number;
    label: string;
  } | null)[],
  key: string | undefined,
  keep: (pitch: string) => boolean,
  side: "" | "^" | "_",
): string {
  // Spelled against the key, so each note sounds as written: F4 in G gets a natural sign.
  const spell = keySpeller(key ?? "C");
  const written = events.map((event): [string, number] | null => {
    if (event === null) {
      spell.bar();
      return null;
    }
    const label =
      !side || event.label.startsWith(`"${side}`) ? event.label : "";
    if (event.pitches === null) return [`${label}z`, event.length];
    const here = event.pitches.filter(keep);
    if (!here.length) return [`${label}${side ? "x" : "z"}`, event.length];
    const notes = here.map((note) => spell.note(note));
    return [
      label + (notes.length === 1 ? notes[0] : `[${notes.join("")}]`),
      event.length,
    ];
  });
  return joinAbc(written);
}

/**
 * Notes, chords and rests (ABC without a length) with their lengths, bar lines as null, joined into ABC.
 * Notes in thirds of a beat are written in a tuplet: "(3:2:n" plays the next n notes at 2/3 of their written
 * length, so a 1/3-beat note is written as 1/2 inside it.
 */
export function joinAbc(entries: readonly ([string, number] | null)[]): string {
  const tokens: string[] = [];
  let triplet: string[] = [];
  const endTriplet = () => {
    if (triplet.length)
      tokens.push(`(3:2:${triplet.length} ${triplet.join(" ")}`);
    triplet = [];
  };
  for (const entry of entries) {
    if (entry === null) {
      endTriplet();
      tokens.push("|");
    } else if (tripletLength(entry[1])) {
      triplet.push(entry[0] + abcLength((entry[1] * 3) / 2));
    } else {
      endTriplet();
      tokens.push(entry[0] + abcLength(entry[1]));
    }
  }
  endTriplet();
  return tokens.join(" ");
}

export const notation = {
  clefs: CLEFS,
  clefTopLine,
  noteToAbc,
  notesToAbc,
  keySignature,

  /** Render ABC notation into an element (or CSS selector). Resolves when drawn. */
  async render(
    target: HTMLElement | string,
    abc: string,
    options: Record<string, unknown> = {},
  ) {
    const element =
      typeof target === "string"
        ? document.querySelector<HTMLElement>(target)
        : target;
    if (!element)
      throw new Error(`notation.render: no element matches ${String(target)}`);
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

  tablature,

  /** Render notes straight to a staff: notation.staff("#staff", ["C4", "E4", "G4"], { clef: "treble", tab: "guitar" }). */
  async staff(
    target: HTMLElement | string,
    items: (string | string[] | null)[],
    options: StaffOptions & {
      scale?: number;
      tab?: Tab;
      tuning?: string | readonly string[];
      capo?: number;
    } = {},
  ) {
    if (options.clef === "grand" && options.tab)
      throw new RangeError(
        "Tab goes under a single staff, not the grand staff.",
      );
    return notation.render(target, notesToAbc(items, options), {
      ...(options.scale ? { scale: options.scale } : {}),
      ...(options.tab
        ? {
            tablature: tablature(options.tab, options),
            paddingbottom: TAB_PADDING,
          }
        : {}),
    });
  },
};

export type Notation = typeof notation;
