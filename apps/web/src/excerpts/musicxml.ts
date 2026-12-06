import { LIMITS_EXCERPT, type Excerpt, type ExcerptMeter } from "@practice-lab/protocol";
import { child, children, parseXml, textOf, type XmlElement } from "./xml";

/**
 * MusicXML → timed notes. Reads partwise MusicXML (what notation programs export), one line per
 * part, or per staff for parts with several (a piano's two hands). Ties are joined into one note,
 * chords and voices that start together become one event, and time-signature, key, clef and tempo
 * changes are kept. Positions are in quarter notes from the start of the piece.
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
}

/** One line you can practice: a part, or one staff of a part with several. */
export interface ParsedPart {
  id: string;
  name: string;
  measures: ParsedMeasure[];
  notes: ParsedNote[];
  tempoMarks: { start: number; bpm: number }[];
}

export interface ParsedScore {
  title: string;
  parts: ParsedPart[];
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MAJOR_KEYS = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const MINOR_KEYS = ["Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#"];
const BEAT_UNITS: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25, "32nd": 0.125 };
const EPSILON = 1e-6;
const round = (value: number) => Math.round(value * 1e6) / 1e6;

function keyName(fifths: number, mode: string | undefined) {
  const index = Math.max(-7, Math.min(7, Math.round(fifths))) + 7;
  return mode === "minor" ? `${MINOR_KEYS[index]}m` : MAJOR_KEYS[index]!;
}

function clefOf(element: XmlElement): Clef {
  const sign = textOf(element, "sign");
  const line = Number(textOf(element, "line") ?? 0);
  if (sign === "F") return "bass";
  if (sign === "C") return line === 4 ? "tenor" : "alto";
  if (sign === "percussion") return "percussion";
  return "treble";
}

function meterOf(element: XmlElement): ExcerptMeter | null {
  const beats = Number(textOf(element, "beats")?.split("+").reduce((sum, n) => sum + Number(n), 0));
  const unit = Number(textOf(element, "beat-type"));
  if (!Number.isInteger(beats) || beats < 1 || beats > 32 || ![1, 2, 4, 8, 16, 32].includes(unit)) return null;
  return { beats, unit: unit as ExcerptMeter["unit"] };
}

function tempoFrom(element: XmlElement): number | null {
  const sound = element.name === "sound" ? element : child(element, "sound");
  const marked = Number(sound?.attrs.tempo);
  if (Number.isFinite(marked) && marked > 0) return marked;
  for (const type of children(element, "direction-type")) {
    const metronome = child(type, "metronome");
    const perMinute = Number(textOf(metronome, "per-minute"));
    const unit = BEAT_UNITS[textOf(metronome, "beat-unit") ?? ""];
    if (Number.isFinite(perMinute) && perMinute > 0 && unit) return perMinute * unit * (child(metronome, "beat-unit-dot") ? 1.5 : 1);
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
}

export function parseMusicXml(source: string): ParsedScore {
  const root = parseXml(source);
  if (root.name === "score-timewise") throw new Error("This MusicXML is in the timewise layout. Export it again as standard (partwise) MusicXML.");
  if (root.name !== "score-partwise") throw new Error("This doesn't look like a MusicXML score.");

  const title = textOf(child(root, "work"), "work-title") || textOf(root, "movement-title")
    || children(root, "credit").map((c) => textOf(c, "credit-words")).find(Boolean) || "Untitled";
  const partNames = new Map(children(child(root, "part-list"), "score-part").map((p) => [p.attrs.id ?? "", textOf(p, "part-name") || textOf(p, "part-abbreviation") || p.attrs.id || "Part"]));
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
    let pieceStart = 0;
    const measures: (Omit<ParsedMeasure, "clef"> & { clefs: Map<number, Clef> })[] = [];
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
          if (k && textOf(k, "fifths") !== undefined) key = keyName(Number(textOf(k, "fifths")), textOf(k, "mode"));
          const time = child(element, "time");
          if (time) meter = meterOf(time) ?? meter;
          staves = Number(textOf(element, "staves")) || staves;
          for (const clef of children(element, "clef")) clefs.set(Number(clef.attrs.number ?? 1), clefOf(clef));
        } else if (element.name === "direction" || element.name === "sound") {
          const bpm = tempoFrom(element);
          if (bpm !== null) tempoMarks.set(round(pieceStart + pos / divisions), bpm);
        } else if (element.name === "backup") {
          pos -= Number(textOf(element, "duration")) || 0;
        } else if (element.name === "forward") {
          pos += Number(textOf(element, "duration")) || 0;
          furthest = Math.max(furthest, pos);
        } else if (element.name === "note") {
          if (child(element, "grace")) continue; // grace notes take no time
          const duration = Number(textOf(element, "duration")) || 0;
          const isChord = Boolean(child(element, "chord"));
          const start = isChord ? previousStart : pos;
          if (!isChord) { previousStart = pos; pos += duration; }
          furthest = Math.max(furthest, pos);
          const pitch = child(element, "pitch");
          if (child(element, "rest") || child(element, "cue") || !pitch) continue;
          const step = STEPS[textOf(pitch, "step") ?? ""];
          const octave = Number(textOf(pitch, "octave"));
          if (step === undefined || !Number.isFinite(octave)) continue;
          const midi = Math.round((octave + 1) * 12 + step + Number(textOf(pitch, "alter") ?? 0));
          const ties = [...children(element, "tie"), ...children(child(element, "notations"), "tied")].map((t) => t.attrs.type);
          raw.push({
            staff: Number(textOf(element, "staff") ?? 1),
            start: round(pieceStart + start / divisions),
            length: round(duration / divisions),
            midi: Math.max(0, Math.min(127, midi)),
            measure: index,
            tieStart: ties.includes("start"),
            tieStop: ties.includes("stop"),
          });
        }
      }
      const nominal = (meter.beats * 4) / meter.unit;
      const length = furthest > 0 ? round(furthest / divisions) : nominal;
      measures.push({ number: measure.attrs.number ?? String(index + 1), start: round(pieceStart), length, meter: { ...meter }, key, clefs: new Map(clefs) });
      pieceStart += length;
    }

    const staffCount = Math.max(staves, ...raw.map((n) => n.staff), 1);
    for (let staff = 1; staff <= staffCount; staff++) {
      const notes = joinNotes(raw.filter((n) => n.staff === staff));
      if (!notes.length && staffCount > 1) continue;
      const handName = staffCount === 2 ? (staff === 1 ? "right hand" : "left hand") : `staff ${staff}`;
      parts.push({
        id: staffCount > 1 ? `${id}-s${staff}` : id,
        name: staffCount > 1 ? `${name} (${handName})` : name,
        measures: measures.map(({ clefs: measureClefs, ...m }) => ({ ...m, clef: measureClefs.get(staff) ?? measureClefs.get(1) ?? "treble" })),
        notes,
        tempoMarks: [],
      });
    }
  }
  if (!parts.length) throw new Error("This score has no parts with notes in it.");
  const marks = [...tempoMarks].sort((a, b) => a[0] - b[0]).map(([start, bpm]) => ({ start, bpm: Math.round(bpm * 100) / 100 }));
  for (const part of parts) part.tempoMarks = marks;
  return { title: title.slice(0, 120), parts };
}

/** Join tied notes into one, then group notes that start together into one event (a chord). */
function joinNotes(raw: RawNote[]): ParsedNote[] {
  const sorted = [...raw].sort((a, b) => a.start - b.start || a.midi - b.midi);
  const joined: (RawNote & { open: boolean })[] = [];
  for (const note of sorted) {
    if (note.tieStop) {
      const from = joined.find((n) => n.open && n.midi === note.midi && Math.abs(n.start + n.length - note.start) < EPSILON);
      if (from) {
        from.length = round(from.length + note.length);
        from.open = note.tieStart;
        continue;
      }
    }
    joined.push({ ...note, open: note.tieStart });
  }
  const events: ParsedNote[] = [];
  for (const note of joined) {
    const last = events[events.length - 1];
    if (last && Math.abs(last.start - note.start) < EPSILON) {
      if (!last.pitches.includes(note.midi)) last.pitches.push(note.midi);
      last.length = Math.max(last.length, note.length);
    } else {
      events.push({ start: note.start, length: note.length, measure: note.measure, pitches: [note.midi] });
    }
  }
  for (const event of events) event.pitches.sort((a, b) => a - b).splice(LIMITS_EXCERPT.pitchesPerNote);
  return events;
}

/** A passage of a part: measures `from` to `to` (indexes, inclusive), rebased to start at 0. */
export function excerptFrom(part: ParsedPart, title: string, from = 0, to = part.measures.length - 1): Excerpt {
  const first = Math.max(0, Math.min(from, part.measures.length - 1));
  const last = Math.max(first, Math.min(to, part.measures.length - 1));
  if (last - first + 1 > LIMITS_EXCERPT.measures) throw new Error(`Choose at most ${LIMITS_EXCERPT.measures} measures.`);
  const base = part.measures[first]!.start;
  const end = part.measures[last]!.start + part.measures[last]!.length;
  const notes = part.notes.filter((n) => n.measure >= first && n.measure <= last);
  if (notes.length > LIMITS_EXCERPT.notes) throw new Error(`That passage has ${notes.length} notes; choose fewer measures (at most ${LIMITS_EXCERPT.notes} notes).`);
  const before = part.tempoMarks.filter((m) => m.start <= base + EPSILON).at(-1);
  return {
    title: title.slice(0, 120),
    part: part.name.slice(0, 80),
    clef: part.measures[first]!.clef,
    tempo: before?.bpm ?? part.tempoMarks.find((m) => m.start < end)?.bpm ?? null,
    tempoMarks: part.tempoMarks.filter((m) => m.start > base + EPSILON && m.start < end - EPSILON).map((m) => ({ start: round(m.start - base), bpm: m.bpm })),
    measures: part.measures.slice(first, last + 1).map((m) => ({ number: m.number.slice(0, 12), start: round(m.start - base), length: m.length, meter: m.meter, key: m.key })),
    notes: notes.map((n) => ({ start: round(n.start - base), length: Math.min(256, n.length), measure: n.measure - first, pitches: n.pitches })),
  };
}

/** Read an imported file: .musicxml / .xml text, or compressed .mxl. */
/** The largest score file read (compressed or not), and the most MusicXML text parsed. */
export const SCORE_FILE_LIMITS = { fileBytes: 20 * 1024 * 1024, textChars: 50 * 1024 * 1024 };

export async function readScoreFile(file: { name: string; size?: number; arrayBuffer(): Promise<ArrayBuffer> }): Promise<ParsedScore> {
  return parseMusicXml(await readScoreText(file));
}

/** The MusicXML text of an imported file, unzipped when it's .mxl, within the same limits. */
export async function readScoreText(file: { name: string; size?: number; arrayBuffer(): Promise<ArrayBuffer> }): Promise<string> {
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
    text = new TextDecoder().decode(bytes);
  }
  if (text.length > SCORE_FILE_LIMITS.textChars) throw new Error("This score is too large to read.");
  return text;
}
