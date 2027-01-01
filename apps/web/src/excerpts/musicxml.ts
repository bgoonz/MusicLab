import {
  LIMITS_EXCERPT,
  type Excerpt,
  type ExcerptFret,
  type ExcerptMeter,
} from "@practice-lab/protocol";
import { fileText as decodeText } from "@practice-lab/sdk/text";
import { child, children, parseXml, textOf, type XmlElement } from "./xml";
import {
  asWritten,
  EPSILON,
  groupChords,
  keyName,
  round,
} from "./score-events";

/**
 * MusicXML → timed notes. Reads partwise MusicXML (what notation programs export), one line per
 * part, or per staff for parts with several (a piano's two hands). Ties are joined into one note,
 * chords and voices that start together become one event, and time-signature, key, clef and tempo
 * changes are kept. Positions are in quarter notes from the start of the piece. Fingering and tab
 * data (string, fret, bends, hammer-ons, pull-offs and slides from `<technical>`, and the strings'
 * tuning and capo from `<staff-details>`) are kept when the file has them.
 */

type Clef = Excerpt["clef"];

export interface ParsedMeasure {
  number: string;
  start: number;
  length: number;
  meter: ExcerptMeter;
  key: string | null;
  clef: Clef;
}

export interface ParsedNote {
  start: number;
  length: number;
  measure: number;
  pitches: number[];
  /** One per pitch, when the file says where on the strings (see ExcerptNote.frets). */
  frets?: (ExcerptFret | null)[];
  /** One per pitch, when the file marks fingering (see ExcerptNote.fingers). */
  fingers?: (number | null)[];
}

/** One line you can practice: a part, or one staff of a part with several. */
export interface ParsedPart {
  id: string;
  name: string;
  measures: ParsedMeasure[];
  notes: ParsedNote[];
  tempoMarks: { start: number; bpm: number }[];
  /** Open strings (MIDI, lowest first) and capo, when the part is written for tab. */
  tuning?: number[];
  capo?: number;
  /** Semitones from written to sounding pitch, for a transposing part (see Excerpt.transpose). */
  transpose?: number;
  /** What the file has that the passage leaves out, in words for the musician ("2 grace notes"). */
  skipped?: string[];
}

export interface ParsedScore {
  title: string;
  parts: ParsedPart[];
}

const STEPS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const BEAT_UNITS: Record<string, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  "16th": 0.25,
  "32nd": 0.125,
};

function clefOf(element: XmlElement): Clef {
  const sign = textOf(element, "sign");
  const line = Number(textOf(element, "line") ?? 0);
  if (sign === "F") return "bass";
  if (sign === "C") return line === 4 ? "tenor" : "alto";
  if (sign === "percussion") return "percussion";
  return "treble";
}

function meterOf(element: XmlElement): ExcerptMeter | null {
  // 3/8 + 2/8 is written as two pairs: added up in the smaller unit.
  const units = children(element, "beat-type").map((e) => Number(e.text));
  const unit = Math.max(...units);
  const beats = children(element, "beats").reduce(
    (all, pair, i) =>
      all +
      pair.text.split("+").reduce((sum, n) => sum + Number(n), 0) *
        (unit / (units[i] ?? NaN)),
    0,
  );
  if (
    !Number.isInteger(beats) ||
    beats < 1 ||
    beats > 32 ||
    ![1, 2, 4, 8, 16, 32].includes(unit)
  )
    return null;
  return { beats, unit: unit as ExcerptMeter["unit"] };
}

/** Quarter notes a minute a passage can be played at (ExcerptSchema); a mark outside is a slip in the file. */
const playable = (bpm: number) => bpm >= 10 && bpm <= 500;

function tempoFrom(element: XmlElement): number | null {
  const sound = element.name === "sound" ? element : child(element, "sound");
  const marked = Number(sound?.attrs.tempo);
  if (playable(marked)) return marked;
  for (const type of children(element, "direction-type")) {
    const metronome = child(type, "metronome");
    const perMinute = Number(textOf(metronome, "per-minute"));
    const unit = BEAT_UNITS[textOf(metronome, "beat-unit") ?? ""];
    if (!unit) continue;
    const bpm =
      perMinute * unit * (child(metronome, "beat-unit-dot") ? 1.5 : 1);
    if (playable(bpm)) return bpm;
  }
  return null;
}

interface RawNote {
  staff: number;
  start: number;
  length: number;
  midi: number;
  measure: number;
  tieStart: boolean;
  tieStop: boolean;
  fret: ExcerptFret | null;
  finger: number | null;
}

const intIn = (text: string | undefined, min: number, max: number) => {
  const value = Number(text?.trim());
  return text !== undefined &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
    ? value
    : undefined;
};

const technicalOf = (note: XmlElement) =>
  children(note, "notations").flatMap((n) => children(n, "technical"));

/** The fingering number marked on a note (the first, if it shows a finger change), or null. */
function fingerOf(note: XmlElement): number | null {
  const fingering = technicalOf(note)
    .map((t) => child(t, "fingering"))
    .find(Boolean);
  return intIn(fingering?.text, 0, 5) ?? null;
}

/** String, fret and technique of one note, from its `<notations>` (null when it has no string and fret). */
function fretOf(note: XmlElement): ExcerptFret | null {
  const notations = children(note, "notations");
  const technical = technicalOf(note);
  const first = (name: string) =>
    technical.map((t) => child(t, name)).find(Boolean);
  const string = intIn(first("string")?.text, 1, 12);
  const fret = intIn(first("fret")?.text, 0, 36);
  if (string === undefined || fret === undefined) return null;
  const result: ExcerptFret = { string, fret };
  const bend = first("bend");
  const alter = Number(textOf(bend, "bend-alter"));
  if (bend && !child(bend, "release") && Number.isFinite(alter) && alter > 0)
    result.bend = Math.round(Math.min(5, Math.max(0.25, alter)) * 4) / 4;
  const starts = (elements: (XmlElement | undefined)[]) =>
    elements.some((e) => e?.attrs.type === "start");
  if (starts(technical.flatMap((t) => children(t, "hammer-on"))))
    result.hammer = true;
  if (starts(technical.flatMap((t) => children(t, "pull-off"))))
    result.pull = true;
  if (
    starts(
      notations.flatMap((n) => [
        ...children(n, "slide"),
        ...children(n, "glissando"),
      ]),
    )
  )
    result.slide = true;
  return result;
}

/** Open strings (MIDI, lowest first) and capo from `<staff-details>`. */
/**
 * Semitones from written to sounding pitch in a <transpose> (its chromatic steps and octave change), or
 * null when it doesn't say (G-4: a B♭ clarinet's part is written a whole step above how it sounds).
 */
function transposeOf(element: XmlElement): number | null {
  const chromatic = Number(textOf(element, "chromatic"));
  if (
    textOf(element, "chromatic") === undefined ||
    !Number.isInteger(chromatic)
  )
    return null;
  const octaves = Number(textOf(element, "octave-change") ?? 0);
  const semitones = chromatic + 12 * (Number.isInteger(octaves) ? octaves : 0);
  return Math.max(-48, Math.min(48, semitones));
}

interface Strings {
  tuning?: number[];
  capo?: number;
  /** How many lines its staff has, where the file says. */
  lines?: number;
}

const GUITAR = [40, 45, 50, 55, 59, 64];
/** Below this, four or five strings are a bass: a ukulele, a mandolin or a banjo doesn't go as low. */
const BASS_BELOW = 48;

/** The strings a tab is read for. One that doesn't say is a guitar's or a bass's, unless its lines and notes say other. */
function tabStrings(
  strings: Strings | undefined,
  notes: readonly { pitches: number[] }[],
): readonly number[] {
  if (strings?.tuning) return strings.tuning;
  const low = Math.min(...notes.flatMap((note) => note.pitches));
  return (strings?.lines ?? 6) >= 6 || low < BASS_BELOW ? GUITAR : [];
}

function stringsOf(details: XmlElement): Strings {
  const lines = intIn(textOf(details, "staff-lines"), 1, 12);
  const tuned = children(details, "staff-tuning")
    .map((t) => {
      const step = STEPS[textOf(t, "tuning-step") ?? ""];
      const octave = Number(textOf(t, "tuning-octave"));
      const line = Number(t.attrs.line);
      if (
        step === undefined ||
        !Number.isFinite(octave) ||
        !Number.isInteger(line)
      )
        return null;
      return {
        line,
        midi: Math.round(
          (octave + 1) * 12 + step + Number(textOf(t, "tuning-alter") ?? 0),
        ),
      };
    })
    .filter(
      (t): t is { line: number; midi: number } =>
        t !== null && t.midi >= 0 && t.midi <= 127,
    );
  const result: Strings = lines ? { lines } : {};
  // Line 1 is the lowest line of the staff: the lowest string.
  if (tuned.length && (!lines || tuned.length === lines) && tuned.length <= 12)
    result.tuning = tuned.sort((a, b) => a.line - b.line).map((t) => t.midi);
  const capo = intIn(textOf(details, "capo"), 0, 24);
  if (capo !== undefined) result.capo = capo;
  return result;
}

/** `untitled` names a score that has no title of its own (its file's name, where there is one). */
export function parseMusicXml(
  source: string,
  untitled = "Untitled",
): ParsedScore {
  const root = parseXml(source);
  if (root.name === "score-timewise")
    throw new Error(
      "This MusicXML is in the timewise layout. Export it again as standard (partwise) MusicXML.",
    );
  if (root.name !== "score-partwise")
    throw new Error("This doesn't look like a MusicXML score.");

  const title =
    textOf(child(root, "work"), "work-title") ||
    textOf(root, "movement-title") ||
    children(root, "credit")
      .map((c) => textOf(c, "credit-words"))
      .find(Boolean) ||
    untitled;
  const partNames = new Map(
    children(child(root, "part-list"), "score-part").map((p) => [
      p.attrs.id ?? "",
      textOf(p, "part-name") ||
        textOf(p, "part-abbreviation") ||
        p.attrs.id ||
        "Part",
    ]),
  );
  const tempoMarks = new Map<number, number>();
  const parts: ParsedPart[] = [];

  for (const part of children(root, "part")) {
    const id = part.attrs.id ?? `P${parts.length + 1}`;
    const name = partNames.get(id) ?? id;
    let divisions = 1;
    let meter: ExcerptMeter = { beats: 4, unit: 4 };
    let key: string | null = null;
    let staves = 1;
    const clefs = new Map<number, Clef>([[1, "treble"]]);
    const strings = new Map<number, { tuning?: number[]; capo?: number }>();
    // The part's transposition per staff (0: every staff), the first the file gives.
    const transposes = new Map<number, number>();
    // The octaves each staff's clef adds with a small 8 (guitar and tenor: -1), the first the file gives.
    // The file gives those notes as they sound; they are kept as written, on the plain clef.
    const clefOctaves = new Map<number, number>();
    const tabStaves = new Set<number>();
    let graceNotes = 0;
    let repeats = false;
    let endings = false;
    let pieceStart = 0;
    const measures: (Omit<ParsedMeasure, "clef"> & {
      clefs: Map<number, Clef>;
    })[] = [];
    const raw: RawNote[] = [];

    for (const measure of children(part, "measure")) {
      const index = measures.length;
      let pos = 0;
      let furthest = 0;
      let previousStart = 0;
      // Attributes at the very start of a measure apply to it.
      for (const element of measure.children) {
        if (element.name === "attributes") {
          divisions = Number(textOf(element, "divisions")) || divisions;
          const k = child(element, "key");
          if (k && textOf(k, "fifths") !== undefined)
            key = keyName(Number(textOf(k, "fifths")), textOf(k, "mode"));
          const time = child(element, "time");
          if (time) meter = meterOf(time) ?? meter;
          staves = Number(textOf(element, "staves")) || staves;
          for (const clef of children(element, "clef")) {
            const staff = Number(clef.attrs.number ?? 1);
            clefs.set(staff, clefOf(clef));
            if (textOf(clef, "sign") === "TAB") tabStaves.add(staff);
            if (!clefOctaves.has(staff))
              clefOctaves.set(
                staff,
                intIn(textOf(clef, "clef-octave-change"), -2, 2) ?? 0,
              );
          }
          for (const transpose of children(element, "transpose")) {
            const staff = Number(transpose.attrs.number ?? 0);
            const semitones = transposeOf(transpose);
            if (semitones !== null && !transposes.has(staff))
              transposes.set(staff, semitones);
          }
          for (const details of children(element, "staff-details")) {
            const staff = Number(details.attrs.number ?? 1);
            strings.set(staff, {
              ...strings.get(staff),
              ...stringsOf(details),
            });
          }
        } else if (element.name === "direction" || element.name === "sound") {
          const bpm = tempoFrom(element);
          if (bpm !== null)
            tempoMarks.set(round(pieceStart + pos / divisions), bpm);
        } else if (element.name === "barline") {
          if (child(element, "repeat")) repeats = true;
          // Only a second ending is written out after the first.
          if (/[2-9]/.test(child(element, "ending")?.attrs.number ?? ""))
            endings = true;
        } else if (element.name === "backup") {
          pos -= Number(textOf(element, "duration")) || 0;
        } else if (element.name === "forward") {
          pos += Number(textOf(element, "duration")) || 0;
          furthest = Math.max(furthest, pos);
        } else if (element.name === "note") {
          if (child(element, "grace")) {
            graceNotes++; // they take no time
            continue;
          }
          const duration = Number(textOf(element, "duration")) || 0;
          const isChord = Boolean(child(element, "chord"));
          const start = isChord ? previousStart : pos;
          if (!isChord) {
            previousStart = pos;
            pos += duration;
          }
          furthest = Math.max(furthest, pos);
          const pitch = child(element, "pitch");
          if (child(element, "rest") || child(element, "cue") || !pitch)
            continue;
          const step = STEPS[textOf(pitch, "step") ?? ""];
          const octave = Number(textOf(pitch, "octave"));
          if (step === undefined || !Number.isFinite(octave)) continue;
          const staff = Number(textOf(element, "staff") ?? 1);
          const midi =
            Math.round(
              (octave + 1) * 12 + step + Number(textOf(pitch, "alter") ?? 0),
            ) -
            12 * (clefOctaves.get(staff) ?? 0);
          const ties = [
            ...children(element, "tie"),
            ...children(child(element, "notations"), "tied"),
          ].map((t) => t.attrs.type);
          raw.push({
            staff,
            start: round(pieceStart + start / divisions),
            length: round(duration / divisions),
            midi: Math.max(0, Math.min(127, midi)),
            measure: index,
            tieStart: ties.includes("start"),
            tieStop: ties.includes("stop"),
            fret: fretOf(element),
            finger: fingerOf(element),
          });
        }
      }
      const nominal = (meter.beats * 4) / meter.unit;
      const length = furthest > 0 ? round(furthest / divisions) : nominal;
      measures.push({
        number: measure.attrs.number ?? String(index + 1),
        start: round(pieceStart),
        length,
        meter: { ...meter },
        key,
        clefs: new Map(clefs),
      });
      pieceStart += length;
    }

    const skipped = [
      ...(graceNotes
        ? [`${graceNotes} grace note${graceNotes === 1 ? "" : "s"}`]
        : []),
      ...(repeats ? ["repeats (each bar comes once)"] : []),
      ...(endings ? ["the choice of endings (all of them are there)"] : []),
    ];
    const staffCount = Math.max(staves, ...raw.map((n) => n.staff), 1);
    for (let staff = 1; staff <= staffCount; staff++) {
      const inFile = joinNotes(raw.filter((n) => n.staff === staff));
      if (!inFile.length && staffCount > 1) continue;
      const handName =
        staffCount !== 2
          ? `staff ${staff}`
          : tabStaves.size
            ? tabStaves.has(staff)
              ? "tab"
              : "notation"
            : staff === 1
              ? "right hand"
              : "left hand";
      const tab = strings.get(staff);
      const given = Math.max(
        -48,
        Math.min(
          48,
          (transposes.get(staff) ?? transposes.get(0) ?? 0) +
            12 * (clefOctaves.get(staff) ?? 0),
        ),
      );
      // A TAB clef has no small 8: a guitar's tab says how it sounds, and is read an octave up like its notation.
      const { notes, transpose = given } =
        tabStaves.has(staff) && !given
          ? asWritten(inFile, tabStrings(tab, inFile))
          : { notes: inFile };
      parts.push({
        id: staffCount > 1 ? `${id}-s${staff}` : id,
        name: staffCount > 1 ? `${name} (${handName})` : name,
        measures: measures.map(({ clefs: measureClefs, ...m }) => ({
          ...m,
          clef: measureClefs.get(staff) ?? measureClefs.get(1) ?? "treble",
        })),
        notes,
        tempoMarks: [],
        ...(tab?.tuning ? { tuning: tab.tuning } : {}),
        ...(tab?.capo !== undefined ? { capo: tab.capo } : {}),
        ...(transpose ? { transpose } : {}),
        ...(skipped.length ? { skipped } : {}),
      });
    }
  }
  if (!parts.length)
    throw new Error("This score has no parts with notes in it.");
  const marks = [...tempoMarks]
    .sort((a, b) => a[0] - b[0])
    .map(([start, bpm]) => ({ start, bpm: Math.round(bpm * 100) / 100 }));
  for (const part of parts) part.tempoMarks = marks;
  return { title: title.slice(0, 120), parts };
}

/** Join tied notes into one, then group notes that start together into one event (a chord). */
function joinNotes(raw: RawNote[]): ParsedNote[] {
  const sorted = [...raw].sort((a, b) => a.start - b.start || a.midi - b.midi);
  const joined: (RawNote & { open: boolean })[] = [];
  for (const note of sorted) {
    if (note.tieStop) {
      const from = joined.find(
        (n) =>
          n.open &&
          n.midi === note.midi &&
          Math.abs(n.start + n.length - note.start) < EPSILON,
      );
      if (from) {
        from.length = round(from.length + note.length);
        from.open = note.tieStart;
        // A hammer-on or slide can start from the tied end of a note.
        if (from.fret && note.fret) {
          for (const move of ["hammer", "pull", "slide"] as const)
            if (note.fret[move]) from.fret[move] = true;
        }
        continue;
      }
    }
    joined.push({ ...note, open: note.tieStart });
  }
  return groupChords(
    joined.map((n) => ({
      start: n.start,
      length: n.length,
      measure: n.measure,
      midi: n.midi,
      fret: n.fret,
      finger: n.finger,
    })),
  );
}

/** A passage of a part: measures `from` to `to` (indexes, inclusive), rebased to start at 0. */
export function excerptFrom(
  part: ParsedPart,
  title: string,
  from = 0,
  to = part.measures.length - 1,
): Excerpt {
  const first = Math.max(0, Math.min(from, part.measures.length - 1));
  const last = Math.max(first, Math.min(to, part.measures.length - 1));
  if (last - first + 1 > LIMITS_EXCERPT.measures)
    throw new Error(`Choose at most ${LIMITS_EXCERPT.measures} measures.`);
  const long = part.measures
    .slice(first, last + 1)
    .find((m) => m.length > LIMITS_EXCERPT.measureQuarters);
  if (long)
    throw new Error(`Bar ${long.number} is too long to use as a passage.`);
  const base = part.measures[first]!.start;
  const end = part.measures[last]!.start + part.measures[last]!.length;
  const notes = part.notes.filter(
    (n) => n.measure >= first && n.measure <= last,
  );
  if (notes.length > LIMITS_EXCERPT.notes)
    throw new Error(
      `That passage has ${notes.length} notes; choose fewer measures (at most ${LIMITS_EXCERPT.notes} notes).`,
    );
  // Passages kept before the reader looked at this too.
  const marks = part.tempoMarks.filter((m) => playable(m.bpm));
  const before = marks.filter((m) => m.start <= base + EPSILON).at(-1);
  return {
    title: title.slice(0, 120),
    part: part.name.slice(0, 80),
    clef: part.measures[first]!.clef,
    tempo: before?.bpm ?? marks.find((m) => m.start < end)?.bpm ?? null,
    tempoMarks: marks
      .filter((m) => m.start > base + EPSILON && m.start < end - EPSILON)
      .slice(0, LIMITS_EXCERPT.tempoMarks)
      .map((m) => ({ start: round(m.start - base), bpm: m.bpm })),
    measures: part.measures.slice(first, last + 1).map((m) => ({
      number: m.number.slice(0, 12),
      start: round(m.start - base),
      length: m.length,
      meter: m.meter,
      key: m.key,
    })),
    notes: notes.map((n) => ({
      start: round(n.start - base),
      length: Math.min(256, n.length),
      measure: n.measure - first,
      pitches: n.pitches,
      ...(n.frets ? { frets: n.frets } : {}),
      ...(n.fingers ? { fingers: n.fingers } : {}),
    })),
    ...(part.tuning ? { tuning: part.tuning } : {}),
    ...(part.capo !== undefined ? { capo: part.capo } : {}),
    ...(part.transpose ? { transpose: part.transpose } : {}),
  };
}

/** The largest score file read (compressed or not), and the most MusicXML or tab text parsed. */
export const SCORE_FILE_LIMITS = {
  fileBytes: 20 * 1024 * 1024,
  textChars: 50 * 1024 * 1024,
};

/** Read an imported file: MusicXML (.musicxml, .xml, .mxl), Guitar Pro or text tab (see read-score.ts). */
export { readScoreFile } from "./read-score";

/** A file's text, whatever its encoding. */
export { decodeText };

/** The MusicXML text of an imported file, unzipped when it's .mxl, within the same limits. */
export async function readScoreText(file: {
  name: string;
  size?: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}): Promise<string> {
  const tooBig = "This score file is too large (at most 20 MB).";
  if ((file.size ?? 0) > SCORE_FILE_LIMITS.fileBytes) throw new Error(tooBig);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length > SCORE_FILE_LIMITS.fileBytes) throw new Error(tooBig);
  const zipped = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"
  let text: string;
  if (zipped || /\.mxl$/i.test(file.name)) {
    const { musicXmlFromMxl } = await import("@practice-lab/sdk/zip");
    text = await musicXmlFromMxl(bytes);
  } else {
    text = decodeText(bytes);
  }
  if (text.length > SCORE_FILE_LIMITS.textChars)
    throw new Error("This score is too large to read.");
  return text;
}
