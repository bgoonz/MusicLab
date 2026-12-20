import type { ChordKey } from "../chord-beats";

/**
 * A written-out song, shared by the score writer (score.ts), MusicXML and MIDI, and the printed chart and
 * lead sheet (chart.ts). Every position and length is in ticks from the first full bar line, 12 to a
 * quarter note, so sixteenths (3), eighths (6) and triplets (4, 2) are all whole numbers.
 */
export const TICKS = 12;

export interface Meter {
  beats: number;
  beatType: 4 | 8;
}

/** Ticks in a bar of this meter: 48 in 4/4, 36 in 3/4 and 6/8. */
export const barTicks = (meter: Meter) =>
  (meter.beats * TICKS * 4) / meter.beatType;

export interface ScoreNote {
  /** Ticks from the first full bar line; negative in the pickup. */
  start: number;
  length: number;
  midi: number;
  /**
   * How it was played, when the score was written from a recording: the second it started, how long it
   * sounded (seconds) and how hard (0 to 1). The page rounds a note to its place in the bar; these keep
   * the performance, for a MIDI file that sounds as it was played (toMidiSong).
   */
  time?: number;
  duration?: number;
  velocity?: number;
}

export type DrumName = "kick" | "snare" | "hat";

export interface ScorePart {
  name: string;
  clef: "treble" | "bass" | "percussion";
  /** In time order. Notes sharing a start and length are a chord; otherwise one at a time in a voice. */
  notes: ScoreNote[];
  /** A drum part: which drums are hit at each tick (`notes` is empty). */
  hits?: { start: number; drums: DrumName[]; time?: number }[];
}

export interface SongScore {
  title: string;
  key: ChordKey | null;
  /** Quarter notes a minute. */
  tempo: number;
  meter: Meter;
  /** Ticks in the pickup bar before the first full bar; 0 without one. */
  pickup: number;
  /** Full bars, the pickup not counted. */
  bars: number;
  parts: ScorePart[];
  /** Chord symbols at their ticks, each once where it changes. */
  chords: { start: number; text: string }[];
  /** Named sections, by the full bar (from 0) each starts on. Empty when no form was found. */
  sections: { bar: number; label: string }[];
  /** Eighths are swung: written straight, with a swing mark. */
  swing?: boolean;
  /** When a tick sounds in the recording, in seconds, to follow the player. */
  timeOf?(tick: number): number;
  /** The other way: the tick (a fraction, not rounded to the page) a second of the recording falls on. */
  tickAt?(time: number): number;
}
