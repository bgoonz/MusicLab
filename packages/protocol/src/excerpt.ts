import "./zod-config";
import { z } from "zod";

/**
 * A score excerpt: a passage of one part of a piece, as timed notes. The app imports it from
 * MusicXML; tools that declare "excerpt": true receive it as `lab.excerpt`.
 *
 * Positions and lengths are in quarter notes ("quarters"), the unit the clock's BPM counts, so a
 * note starting at `start` plays `start * 60 / bpm` seconds after the excerpt begins.
 */

export const LIMITS_EXCERPT = { measures: 400, notes: 6_000, pitchesPerNote: 12 } as const;

export const MeterSchema = z.object({
  beats: z.number().int().min(1).max(32),
  unit: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8), z.literal(16), z.literal(32)]),
});
export type ExcerptMeter = z.infer<typeof MeterSchema>;

export const ExcerptMeasureSchema = z.object({
  /** The measure's number as printed in the piece (e.g. "12", "12a"). */
  number: z.string().max(12),
  /** Quarters from the excerpt's start. */
  start: z.number().min(0),
  /** Length in quarters (a pickup measure is shorter than its meter). */
  length: z.number().min(0).max(64),
  meter: MeterSchema,
  /** Key signature in effect, e.g. "G", "Bbm" (null when the piece has none). */
  key: z.string().max(4).nullable(),
});
export type ExcerptMeasure = z.infer<typeof ExcerptMeasureSchema>;

export const ExcerptNoteSchema = z.object({
  /** Quarters from the excerpt's start. Ties are already joined into one note. */
  start: z.number().min(0),
  length: z.number().min(0).max(256),
  /** Index into `measures` of the measure the note starts in. */
  measure: z.number().int().min(0),
  /** MIDI numbers; several for a chord. */
  pitches: z.array(z.number().int().min(0).max(127)).min(1).max(LIMITS_EXCERPT.pitchesPerNote),
});
export type ExcerptNote = z.infer<typeof ExcerptNoteSchema>;

export const ExcerptSchema = z.object({
  title: z.string().max(120),
  /** The part (instrument) it was taken from. */
  part: z.string().max(80),
  clef: z.enum(["treble", "bass", "alto", "tenor", "percussion"]),
  /** Quarter-note BPM marked at the start of the excerpt, or null when the piece doesn't say. */
  tempo: z.number().min(10).max(500).nullable(),
  /** Tempo changes inside the excerpt (quarter-note BPM). */
  tempoMarks: z.array(z.object({ start: z.number().min(0), bpm: z.number().min(10).max(500) })).max(200),
  measures: z.array(ExcerptMeasureSchema).min(1).max(LIMITS_EXCERPT.measures),
  notes: z.array(ExcerptNoteSchema).max(LIMITS_EXCERPT.notes),
});
export type Excerpt = z.infer<typeof ExcerptSchema>;
