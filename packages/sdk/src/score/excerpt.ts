import type {
  Excerpt,
  ExcerptFret,
  ExcerptMeasure,
  ExcerptNote,
} from "@practice-lab/protocol";
import { Note } from "tonal";
import { formatLength } from "./notation";
import { speller } from "../song/chart/chart-music";
import { positionText } from "../ui/elements/notation/tab-model";
import type { TempoMark } from "../timing/position";

/**
 * `lab.excerpt`: a passage the musician imported (MusicXML) and chose for this tool, as timed
 * notes, plus helpers to show it (ABC for <lab-score>), score it (expected notes for
 * lab.score.match) and play it at its marked tempos. Pure, so it's unit-tested.
 */

const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];
const MAJOR_FIFTHS: Record<string, number> = {
  Cb: -7,
  Gb: -6,
  Db: -5,
  Ab: -4,
  Eb: -3,
  Bb: -2,
  F: -1,
  C: 0,
  G: 1,
  D: 2,
  A: 3,
  E: 4,
  B: 5,
  "F#": 6,
  "C#": 7,
};
const LETTERS = "CDEFGAB";
const ACCIDENTALS: Record<string, string> = {
  "-2": "__",
  "-1": "_",
  "0": "",
  "1": "^",
  "2": "^^",
};
/** Times come from the file rounded to 6 decimals: a gap smaller than this is rounding, not a rest. */
const GAP = 1e-3;

/** Fifths of a key name like "G", "Bb", "F#m". */
export function keyFifths(key: string | null): number {
  if (!key) return 0;
  const minor = key.endsWith("m");
  const tonic = minor ? key.slice(0, -1) : key;
  // G#m, D#m and A#m have no major key of the same name in the table (5, 6 and 7 sharps).
  const fifths =
    MAJOR_FIFTHS[tonic] ??
    (minor
      ? ({ "G#": 8, "D#": 9, "A#": 10 } as Record<string, number>)[tonic]
      : undefined);
  if (fifths === undefined) return 0;
  return minor ? fifths - 3 : fifths;
}

/** How a key writes each pitch: C sharp in D minor, C flat in G flat major (the printed lead sheet's rules). */
function spellerFor(key: string | null) {
  const tonic = key?.endsWith("m") ? Note.chroma(key.slice(0, -1)) : null;
  return speller(keyFifths(key), tonic ?? null);
}

/** The accidental the key signature gives each letter: "^", "_" or "". */
function signature(fifths: number): Record<string, string> {
  const result: Record<string, string> = {
    A: "",
    B: "",
    C: "",
    D: "",
    E: "",
    F: "",
    G: "",
  };
  if (fifths > 0)
    for (const letter of SHARP_ORDER.slice(0, fifths)) result[letter] = "^";
  if (fifths < 0)
    for (const letter of FLAT_ORDER.slice(0, -fifths)) result[letter] = "_";
  return result;
}

function abcOctave(letter: string, octave: number) {
  if (octave >= 5) return letter.toLowerCase() + "'".repeat(octave - 5);
  return letter + ",".repeat(Math.max(0, 4 - octave));
}

/** Note lengths in sixteenths that read as single notes (whole … sixty-fourth, with dots). */
const PIECES = [16, 12, 8, 6, 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
function splitLength(sixteenths: number): number[] {
  const parts: number[] = [];
  let left = Math.round(sixteenths * 1000) / 1000;
  while (left >= 0.25 - 1e-6) {
    const piece = PIECES.find((p) => p <= left + 1e-6)!;
    parts.push(piece);
    left = Math.round((left - piece) * 1000) / 1000;
  }
  return parts.length ? parts : [Math.max(0.25, sixteenths)];
}
const isPiece = (sixteenths: number) =>
  PIECES.some((p) => Math.abs(p - sixteenths) < 1e-3);
/** Notes in the time of others: triplets, quintuplets, septuplets. */
const TUPLETS = [
  { notes: 3, time: 2 },
  { notes: 5, time: 4 },
  { notes: 7, time: 4 },
];
/**
 * The tuplet a length belongs to (2/3, 4/3, 8/3 of a sixteenth… a triplet's): not a single note as written, but
 * one inside a "(3:2" tuplet, where notes play at 2/3 of their written length.
 */
const tupletOf = (sixteenths: number) =>
  isPiece(sixteenths)
    ? undefined
    : TUPLETS.find((t) => isPiece((sixteenths * t.notes) / t.time));
/** Whether plain notes, tied, make up the length exactly. */
const isPlain = (sixteenths: number) =>
  Math.abs(sixteenths * 4 - Math.round(sixteenths * 4)) < 4e-3;
/**
 * Where to cut a length starting `at` sixteenths into its bar that is neither: a note held into a triplet (or out
 * of one) changes on a beat. Null when no beat in it helps.
 */
function cutAt(at: number, sixteenths: number): number | null {
  if (isPlain(sixteenths) || tupletOf(sixteenths)) return null;
  const writes = (length: number) => isPlain(length) || tupletOf(length);
  for (
    let beat = Math.ceil((at + sixteenths) / 4) * 4 - 4;
    beat > at + 1e-3;
    beat -= 4
  ) {
    const before = beat - at;
    if (writes(before) && writes(sixteenths - before)) return before;
  }
  return null;
}
const lengthText = (sixteenths: number) => {
  if (sixteenths === 1) return "";
  if (Number.isInteger(sixteenths)) return String(sixteenths);
  const denominator = sixteenths % 0.5 === 0 ? 2 : 4;
  return `${sixteenths * denominator}/${denominator}`;
};

export interface AbcOptions {
  /** Every note on one line, no pitches: for rhythm drills. */
  rhythmOnly?: boolean;
  /** Only measures `from` to `to` (indexes, inclusive). */
  from?: number;
  to?: number;
  /** Override the clef. */
  clef?: string;
}

/**
 * ABC notation for the excerpt (or some of its measures): one ABC note or chord per excerpt note,
 * so <lab-score>'s note indexes match `notes` indexes (notes crossing a bar line are tied).
 */
export function excerptToAbc(
  excerpt: Excerpt,
  options: AbcOptions = {},
): string {
  const from = Math.max(0, options.from ?? 0);
  const to = Math.min(
    excerpt.measures.length - 1,
    options.to ?? excerpt.measures.length - 1,
  );
  const measures = excerpt.measures.slice(from, to + 1);
  const first = measures[0]!;
  const clef =
    options.clef ?? (excerpt.clef === "percussion" ? "perc" : excerpt.clef);
  const fifthsOf = (m: ExcerptMeasure) =>
    options.rhythmOnly ? 0 : keyFifths(m.key);
  const keyText = (m: ExcerptMeasure) =>
    options.rhythmOnly || !m.key ? "C" : m.key;
  const lines = [
    "X:1",
    `M:${first.meter.beats}/${first.meter.unit}`,
    "L:1/16",
    `K:${keyText(first)} clef=${options.rhythmOnly ? "treble" : clef}`,
  ];

  const notes = excerpt.notes.filter(
    (n) => n.measure >= from && n.measure <= to,
  );
  const bars: string[] = [];
  let carry: { pitches: number[]; length: number } | null = null;
  measures.forEach((measure, i) => {
    const index = from + i;
    const tokens: string[] = [];
    const previous = measures[i - 1];
    if (
      previous &&
      (previous.meter.beats !== measure.meter.beats ||
        previous.meter.unit !== measure.meter.unit)
    )
      tokens.push(`[M:${measure.meter.beats}/${measure.meter.unit}]`);
    if (previous && previous.key !== measure.key && !options.rhythmOnly)
      tokens.push(`[K:${keyText(measure)}]`);
    const keySig = signature(fifthsOf(measure));
    const inBar: Record<string, string> = {};
    const spelled = spellerFor(measure.key);
    const spell = (midi: number) => {
      if (options.rhythmOnly) return "B";
      const { letter: step, alter, octave } = spelled(midi);
      const accidental = ACCIDENTALS[alter]!;
      const letter = LETTERS[step]!;
      const where = `${letter}${octave}`;
      const current = inBar[where] ?? keySig[letter]!;
      let mark = "";
      if (accidental !== current) mark = accidental || "=";
      inBar[where] = accidental;
      return mark + abcOctave(letter, octave);
    };
    const body = (pitches: number[]) => {
      const unique = options.rhythmOnly ? [pitches[0]!] : pitches;
      return unique.length > 1
        ? `[${unique.map(spell).join("")}]`
        : spell(unique[0]!);
    };
    // A tuplet's notes gather here, written longer (a triplet's at 3/2), until they fill a whole beat
    // (bug hunt S; the same "(3:2:n" form lab.notation writes).
    let tuplet: string[] = [];
    let tupletLength = 0;
    let tupletKind = TUPLETS[0]!;
    const endTuplet = () => {
      if (tuplet.length)
        tokens.push(
          `(${tupletKind.notes}:${tupletKind.time}:${tuplet.length} ${tuplet.join(" ")}`,
        );
      tuplet = [];
      tupletLength = 0;
    };
    let at = 0; // sixteenths written of this bar
    const write = (
      pitches: number[],
      sixteenths: number,
      tieAfter: boolean,
      isRest: boolean,
    ) => {
      const cut = cutAt(at, sixteenths);
      if (cut !== null) {
        write(pitches, cut, true, isRest);
        write(pitches, sixteenths - cut, tieAfter, isRest);
        return;
      }
      at += sixteenths;
      const kind = tupletOf(sixteenths);
      if (kind) {
        if (kind !== tupletKind) endTuplet();
        tupletKind = kind;
        const longer = (sixteenths * kind.notes) / kind.time;
        const written = lengthText(
          PIECES.find((p) => Math.abs(p - longer) < 1e-3)!,
        );
        tuplet.push(
          isRest
            ? `z${written}`
            : `${body(pitches)}${written}${tieAfter ? "-" : ""}`,
        );
        tupletLength += sixteenths;
        if (Math.abs(tupletLength / 4 - Math.round(tupletLength / 4)) < 1e-3)
          endTuplet();
        return;
      }
      endTuplet();
      const pieces = splitLength(sixteenths);
      pieces.forEach((piece, k) => {
        const last = k === pieces.length - 1;
        if (isRest) tokens.push(`z${lengthText(piece)}`);
        else
          tokens.push(
            `${body(pitches)}${lengthText(piece)}${!last || tieAfter ? "-" : ""}`,
          );
      });
    };
    const end = measure.start + measure.length;
    let cursor = measure.start;
    if (carry) {
      const length = Math.min(carry.length, measure.length);
      write(carry.pitches, length * 4, carry.length > length + 1e-6, false);
      cursor += length;
      carry =
        carry.length > length + 1e-6
          ? { pitches: carry.pitches, length: carry.length - length }
          : null;
    }
    const inMeasure = notes.filter((n) => n.measure === index);
    inMeasure.forEach((note, k) => {
      if (note.start > cursor + GAP)
        write([], (note.start - cursor) * 4, false, true);
      const next = inMeasure[k + 1];
      const until = Math.min(
        note.start + note.length,
        next ? next.start : Infinity,
      );
      const inside = Math.min(until, end) - note.start;
      // Held over the bar line only up to the next note, in whichever bar that is (another voice may move under it).
      const following = notes[notes.indexOf(note) + 1];
      const held =
        Math.min(note.start + note.length, following?.start ?? Infinity) - end;
      const beyond = !next && held > GAP ? held : 0;
      write(note.pitches, inside * 4, beyond > 0, false);
      carry = beyond > 0 ? { pitches: note.pitches, length: beyond } : null;
      cursor = Math.max(cursor, note.start + inside);
    });
    if (cursor < end - GAP) write([], (end - cursor) * 4, false, true);
    endTuplet();
    bars.push(tokens.join(" "));
  });
  return `${lines.join("\n")}\n${bars.join(" | ")} |]`;
}

/**
 * Expected notes for lab.score.match: { time, pitch, bar, id }. `id` is the note's index in the whole passage's
 * `notes`, whatever `from` is, and `bar` counts from `from`. toAbc({ from }) numbers its notes from 0, so to mark a
 * score drawn that way take the first note's `id` off each.
 */
export function excerptExpected(
  excerpt: Excerpt,
  options: {
    start: number;
    bpm: number;
    from?: number;
    to?: number;
    pass?: number;
  },
) {
  const from = options.from ?? 0;
  const to = options.to ?? excerpt.measures.length - 1;
  const base = excerpt.measures[from]?.start ?? 0;
  const perQuarter = 60 / options.bpm;
  return excerpt.notes.flatMap((note: ExcerptNote, id) =>
    note.measure < from || note.measure > to
      ? []
      : [
          {
            time: options.start + (note.start - base) * perQuarter,
            pitch: note.pitches[note.pitches.length - 1]!,
            bar: note.measure - from,
            id,
            ...(options.pass !== undefined ? { pass: options.pass } : {}),
          },
        ],
  );
}

/**
 * The marked tempos and time signatures as a tempo map for lab.clock.setTempoMap (bars from 0, beats
 * in the meter's unit). When the meter changes, every change is a mark (the first bar's included), so
 * the clock counts each bar in its own meter.
 */
export function excerptTempoMap(excerpt: Excerpt): TempoMark[] {
  const marks: TempoMark[] = excerpt.tempo
    ? [{ bar: 0, beat: 0, bpm: excerpt.tempo }]
    : [];
  for (const mark of excerpt.tempoMarks) {
    const bar = excerpt.measures.findLastIndex(
      (m) => m.start <= mark.start + 1e-6,
    );
    const measure = excerpt.measures[Math.max(0, bar)]!;
    const beat = Math.floor(
      ((mark.start - measure.start) * measure.meter.unit) / 4 + 1e-6,
    );
    marks.push({
      bar: Math.max(0, bar),
      beat,
      bpm: Math.max(20, Math.min(400, mark.bpm)),
    });
  }
  const same = (
    a: { beats: number; unit: number },
    b: { beats: number; unit: number },
  ) => a.beats === b.beats && a.unit === b.unit;
  const changes = excerpt.measures.flatMap((measure, bar) =>
    bar === 0 || !same(measure.meter, excerpt.measures[bar - 1]!.meter)
      ? [bar]
      : [],
  );
  if (changes.length > 1) {
    for (const bar of changes) {
      const { beats, unit } = excerpt.measures[bar]!.meter;
      const onBar = marks.find(
        (mark) => mark.bar === bar && (mark.beat ?? 0) === 0,
      );
      if (onBar) onBar.meter = { beats, unit };
      else marks.push({ bar, beat: 0, meter: { beats, unit } });
    }
    marks.sort((a, b) => a.bar - b.bar || (a.beat ?? 0) - (b.beat ?? 0));
  }
  return marks;
}

/** One tab position as <lab-tab> text: "5@3", with its techniques ("5@3h", "7@2b", "7@2b1v", "x@4"). */
export function fretText(fret: ExcerptFret) {
  return positionText({ ...fret, midi: 0 });
}

export interface ExcerptTab {
  /** For <lab-tab notes>: the file's strings and frets, with bar lines, rests and notes held over a bar line. */
  notes: string;
  /** For <lab-tab tuning>: open strings lowest first ("E2 A2 D3 G3 B3 E4"); "guitar" when the file doesn't say. */
  tuning: string;
  capo: number;
  /** For each excerpt note, its index in <lab-tab>'s `.notes` (which counts rests too). */
  indexes: number[];
}

/**
 * The excerpt as <lab-tab> text, using the strings and frets the file gives (a note the file gives
 * none for is written by pitch, and <lab-tab> places it). Null when the excerpt has no tab data.
 */
export function excerptToTab(
  excerpt: Excerpt,
  options: { from?: number; to?: number } = {},
): ExcerptTab | null {
  if (!excerpt.notes.some((n) => n.frets?.some(Boolean))) return null;
  const from = Math.max(0, options.from ?? 0);
  const to = Math.min(
    excerpt.measures.length - 1,
    options.to ?? excerpt.measures.length - 1,
  );
  const words: string[] = [];
  const indexes: number[] = excerpt.notes.map(() => -1);
  let index = 0;
  const length = (quarters: number) => {
    // Plain lengths exactly, triplets as they are: rounded to a sixteenth, their bar would run ahead.
    const plain = Math.round(quarters * 16) / 16;
    const value = Math.min(
      16,
      Math.abs(plain - quarters) < GAP
        ? plain
        : Math.round(quarters * 1e6) / 1e6,
    );
    return value === 1 ? "" : `:${formatLength(value)}`;
  };
  /** Where the last note written ends: past its bar's end, the next bar begins with "-", not a rest. */
  let ringing = 0;
  for (let m = from; m <= to; m++) {
    const measure = excerpt.measures[m]!;
    const end = measure.start + measure.length;
    let cursor = measure.start;
    if (m > from) words.push("|");
    const inMeasure = excerpt.notes
      .map((note, i) => ({ note, i }))
      .filter(({ note }) => note.measure === m);
    const held = Math.min(ringing, inMeasure[0]?.note.start ?? end, end);
    if (held > cursor + GAP) {
      words.push(`-${length(held - cursor)}`);
      index++;
      cursor = held;
    }
    inMeasure.forEach(({ note, i }, k) => {
      if (note.start > cursor + GAP) {
        words.push(`z${length(note.start - cursor)}`);
        index++;
      }
      const next = inMeasure[k + 1]?.note;
      const until = Math.min(
        note.start + note.length,
        next ? next.start : Infinity,
        end,
      );
      const positions = note.pitches.map((midi, p) => {
        const fret = note.frets?.[p];
        return fret
          ? fretText(fret)
          : Note.fromMidiSharps(midi + (excerpt.transpose ?? 0));
      });
      words.push(
        positions.join("+") + length(Math.max(until - note.start, 1 / 64)),
      );
      indexes[i] = index++;
      cursor = Math.max(cursor, until);
      ringing = note.start + note.length;
    });
    if (cursor < end - GAP) {
      words.push(`z${length(end - cursor)}`);
      index++;
    }
  }
  const tuning =
    excerpt.tuning?.map((midi) => Note.fromMidiSharps(midi)).join(" ") ??
    "guitar";
  return { notes: words.join(" "), tuning, capo: excerpt.capo ?? 0, indexes };
}

export function createExcerpt(data: Excerpt | null | undefined) {
  if (!data) return null;
  const excerpt = data;
  return Object.freeze({
    ...excerpt,
    /** The meter at the start, e.g. { beats: 3, unit: 4 }. */
    meter: excerpt.measures[0]!.meter,
    /** The key at the start, e.g. "G" or "Em" (null when the piece doesn't say). */
    key: excerpt.measures[0]!.key,
    /** Number of measures. */
    bars: excerpt.measures.length,
    /** Length in quarter notes. */
    length: excerpt.measures.at(-1)!.start + excerpt.measures.at(-1)!.length,
    toAbc: (options?: AbcOptions) => excerptToAbc(excerpt, options),
    expected: (options: {
      start: number;
      bpm: number;
      from?: number;
      to?: number;
      pass?: number;
    }) => excerptExpected(excerpt, options),
    tempoMap: () => excerptTempoMap(excerpt),
    /** True when the file says which string and fret to play (MusicXML tab, `notes[i].frets`). */
    hasTab: excerpt.notes.some((n) => n.frets?.some(Boolean)),
    toTab: (options?: { from?: number; to?: number }) =>
      excerptToTab(excerpt, options),
  });
}

export type LabExcerpt = NonNullable<ReturnType<typeof createExcerpt>>;
