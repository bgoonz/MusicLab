import type { Excerpt } from "@practice-lab/protocol";
import { createExcerpt } from "../score/excerpt";

/** The most bars a melody without bar lines (a MIDI file) is laid out in. */
const MAX_BARS = 10_000;

/**
 * A melody read from a file (ABC, MIDI, MusicXML) or written into a tool, in the same shape as
 * `lab.excerpt`, so a tool handles a built-in tune, an uploaded file and a passage the musician
 * chose in the app's picker the same way. Pure, so it's unit-tested.
 */

export type Clef = Excerpt["clef"];
export interface Meter {
  beats: number;
  unit: 1 | 2 | 4 | 8 | 16 | 32;
}

export interface MelodyNote {
  /** Quarters from the start. */
  start: number;
  /** Quarters. */
  length: number;
  /** MIDI number. */
  midi: number;
}

export interface MelodyInput {
  title: string;
  part?: string;
  clef?: Clef;
  meter: Meter;
  /** Key signature as `lab.excerpt` gives it: "G", "Bb", "Em" (null for none). */
  key: string | null;
  tempo?: number | null;
  notes: MelodyNote[];
  /**
   * Measure boundaries in quarters, when the source has bar lines (ABC, MusicXML): each measure's
   * start. Without them, measures follow the meter from 0 (after `pickup` quarters, if any).
   */
  barStarts?: number[];
  pickup?: number;
  /** Total length in quarters (defaults to the end of the last note, filled to a whole bar). */
  length?: number;
  /** Semitones from the written pitches to the sounding ones, for a transposing part (Excerpt.transpose). */
  transpose?: number;
}

const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** Quarters in a bar of this meter. */
export const barQuarters = (meter: Meter) => (meter.beats * 4) / meter.unit;

/** Build `lab.excerpt`-shaped data from a melody. Throws when there are no notes. */
export function melodyExcerpt(input: MelodyInput): Excerpt {
  const notes = [...input.notes]
    .filter((n) => n.length > EPS && n.midi >= 0 && n.midi <= 127)
    .sort((a, b) => a.start - b.start || b.midi - a.midi);
  if (!notes.length) throw new Error("This score has no notes to play.");
  // One note at a time: notes starting together keep the top one, and a note is cut where the next starts.
  const melody: MelodyNote[] = [];
  for (const note of notes) {
    const last = melody.at(-1);
    if (last && Math.abs(last.start - note.start) < EPS) continue;
    if (last && last.start + last.length > note.start + EPS)
      last.length = round(note.start - last.start);
    melody.push({ ...note, start: round(note.start), length: round(note.length) });
  }
  const bar = barQuarters(input.meter);
  const lastEnd = Math.max(...melody.map((n) => n.start + n.length));
  let starts: number[];
  if (input.barStarts?.length) {
    starts = [...new Set(input.barStarts.map(round))].sort((a, b) => a - b);
    if (starts[0]! > EPS) starts.unshift(0);
  } else {
    starts = [0];
    let at = input.pickup && input.pickup > EPS ? input.pickup : bar;
    const end = input.length ?? lastEnd;
    while (at < end - EPS) {
      // A huge gap between notes (a damaged MIDI file) would otherwise make bars until memory runs out.
      // Far above any real piece, so a long one still opens.
      if (starts.length >= MAX_BARS)
        throw new Error(
          `This score is too long: at most ${MAX_BARS.toLocaleString("en")} bars can be read.`,
        );
      starts.push(round(at));
      at += bar;
    }
  }
  const total = Math.max(
    input.length ?? 0,
    lastEnd,
    input.barStarts?.length ? 0 : starts.at(-1)! + bar,
  );
  const measures = starts.map((start, i) => {
    const next = starts[i + 1] ?? (input.barStarts?.length ? total : start + bar);
    return {
      number: String(i + 1 - (starts.length > 1 && starts[1]! < bar - EPS ? 1 : 0)),
      start,
      length: round(Math.max(0, Math.min(64, next - start))),
      meter: { ...input.meter },
      key: input.key,
    };
  });
  // A last measure the notes don't reach is left off; one cut short by the notes keeps its full length.
  while (measures.length > 1 && measures.at(-1)!.start >= lastEnd - EPS) measures.pop();
  const measureOf = (start: number) => {
    let index = 0;
    for (let i = 0; i < measures.length; i++)
      if (measures[i]!.start <= start + EPS) index = i;
    return index;
  };
  return {
    title: input.title.slice(0, 120) || "Untitled",
    part: (input.part ?? "Melody").slice(0, 80),
    clef: input.clef ?? "treble",
    tempo: input.tempo && input.tempo >= 10 && input.tempo <= 500 ? Math.round(input.tempo) : null,
    tempoMarks: [],
    measures,
    notes: melody.map((n) => ({
      start: n.start,
      length: n.length,
      measure: measureOf(n.start),
      pitches: [Math.round(n.midi)],
    })),
    ...(input.transpose && Number.isInteger(input.transpose) && Math.abs(input.transpose) <= 48
      ? { transpose: input.transpose }
      : {}),
  };
}

/** The same helpers `lab.excerpt` has (toAbc, expected, tempoMap…), for a melody. */
export function melodyPassage(input: MelodyInput) {
  return createExcerpt(melodyExcerpt(input))!;
}

/** A clef that fits a melody's range: bass when most of it sits below middle C. */
export function clefFor(midis: number[]): Clef {
  if (!midis.length) return "treble";
  const sorted = [...midis].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]! < 57 ? "bass" : "treble";
}

const MAJOR = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const MINOR = ["Abm", "Ebm", "Bbm", "Fm", "Cm", "Gm", "Dm", "Am", "Em", "Bm", "F#m", "C#m", "G#m", "D#m", "A#m"];

/** A key name ("G", "Em") from sharps (+) or flats (−) in the signature. */
export function keyFromFifths(fifths: number, minor = false): string {
  const i = Math.max(-7, Math.min(7, Math.round(fifths))) + 7;
  return (minor ? MINOR : MAJOR)[i]!;
}
