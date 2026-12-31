import { LIMITS_EXCERPT, type ExcerptFret } from "@practice-lab/protocol";
import type { ParsedNote } from "./musicxml";

/** Helpers the score readers (MusicXML, Guitar Pro, text tab) share. */

export const EPSILON = 1e-6;
export const round = (value: number) => Math.round(value * 1e6) / 1e6;

const MAJOR_KEYS = [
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
];
const MINOR_KEYS = [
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
  "G#",
  "D#",
  "A#",
];

/** A key signature's name from its sharps (positive) or flats (negative), e.g. "G", "Bbm". */
export function keyName(fifths: number, mode: string | undefined) {
  const index = Math.max(-7, Math.min(7, Math.round(fifths))) + 7;
  return mode === "minor" ? `${MINOR_KEYS[index]}m` : MAJOR_KEYS[index]!;
}

/** One sounding pitch, already timed (ties joined). */
export interface TimedPitch {
  start: number;
  length: number;
  measure: number;
  midi: number;
  fret: ExcerptFret | null;
  finger: number | null;
}

/** A cello's strings (and a mandocello's): in fifths, and no lower than its C. A bass in fifths starts below it. */
const isCello = (tuning: readonly number[]) =>
  Math.min(...tuning) >= 36 &&
  tuning.length <= 5 &&
  tuning.every((midi, i) => i === 0 || midi - tuning[i - 1]! === 7);

/**
 * A tab gives sounding pitches, but guitars and basses are read an octave up. Their notes as written, with what
 * brings them back to how they sound; other strings (a ukulele, a violin, a cello) are written where they sound.
 */
export function asWritten(
  notes: ParsedNote[],
  tuning: readonly number[],
): { notes: ParsedNote[]; transpose?: number } {
  const highest = Math.max(...notes.flatMap((note) => note.pitches));
  if (
    !tuning.length ||
    Math.min(...tuning) > 45 ||
    isCello(tuning) ||
    highest > 127 - 12
  )
    return { notes };
  return {
    notes: notes.map((note) => ({
      ...note,
      pitches: note.pitches.map((pitch) => pitch + 12),
    })),
    transpose: -12,
  };
}

/**
 * Group pitches that start together into one event (a chord): pitches sorted ascending, the longest
 * length, and `frets` / `fingers` aligned to the pitches (left out when no pitch has one).
 */
export function groupChords(pitches: TimedPitch[]): ParsedNote[] {
  const sorted = [...pitches].sort(
    (a, b) => a.start - b.start || a.midi - b.midi,
  );
  const events: (ParsedNote & {
    fretOf: Map<number, ExcerptFret>;
    fingerOf: Map<number, number>;
  })[] = [];
  for (const note of sorted) {
    const last = events[events.length - 1];
    if (last && Math.abs(last.start - note.start) < EPSILON) {
      if (!last.pitches.includes(note.midi)) last.pitches.push(note.midi);
      last.length = Math.max(last.length, note.length);
    } else {
      events.push({
        start: note.start,
        length: note.length,
        measure: note.measure,
        pitches: [note.midi],
        fretOf: new Map(),
        fingerOf: new Map(),
      });
    }
    const event = events.at(-1)!;
    if (note.fret && !event.fretOf.has(note.midi))
      event.fretOf.set(note.midi, { ...note.fret });
    if (note.finger !== null && !event.fingerOf.has(note.midi))
      event.fingerOf.set(note.midi, note.finger);
  }
  return events.map(({ fretOf: frets, fingerOf: fingers, ...event }) => {
    event.pitches.sort((a, b) => a - b).splice(LIMITS_EXCERPT.pitchesPerNote);
    return {
      ...event,
      ...(frets.size
        ? { frets: event.pitches.map((midi) => frets.get(midi) ?? null) }
        : {}),
      ...(fingers.size
        ? { fingers: event.pitches.map((midi) => fingers.get(midi) ?? null) }
        : {}),
    };
  });
}
