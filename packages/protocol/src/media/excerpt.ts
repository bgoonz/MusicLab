import "../zod-config";
import { z } from "zod";

/**
 * A score excerpt: a passage of one part of a piece, as timed notes. The app imports it from
 * MusicXML; tools that declare "excerpt": true receive it as `lab.excerpt`.
 *
 * Positions and lengths are in quarter notes ("quarters"), the unit the clock's BPM counts, so a
 * note starting at `start` plays `start * 60 / bpm` seconds after the excerpt begins.
 */

export const LIMITS_EXCERPT = {
  measures: 400,
  notes: 6_000,
  pitchesPerNote: 12,
  /** A measure's length, in quarter notes. */
  measureQuarters: 64,
  tempoMarks: 200,
} as const;

export const MeterSchema = z.object({
  beats: z.number().int().min(1).max(32),
  unit: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(4),
    z.literal(8),
    z.literal(16),
    z.literal(32),
  ]),
});
export type ExcerptMeter = z.infer<typeof MeterSchema>;

export const ExcerptMeasureSchema = z.object({
  /** The measure's number as printed in the piece (e.g. "12", "12a"). */
  number: z.string().max(12),
  /** Quarters from the excerpt's start. */
  start: z.number().min(0),
  /** Length in quarters (a pickup measure is shorter than its meter). */
  length: z.number().min(0).max(LIMITS_EXCERPT.measureQuarters),
  meter: MeterSchema,
  /** Key signature in effect, e.g. "G", "Bbm" (null when the piece has none). */
  key: z.string().max(4).nullable(),
});
export type ExcerptMeasure = z.infer<typeof ExcerptMeasureSchema>;

/**
 * Where one pitch of a note is played on a fretted instrument, and how (MusicXML `<technical>`, or a
 * Guitar Pro file later). Strings are numbered as guitarists number them: 1 is the highest.
 * `hammer`, `pull` and `slide` mark the note the move starts from: it goes to the next note on the
 * same string. All optional fields are left out when the file doesn't say.
 */
export const ExcerptFretSchema = z.object({
  string: z.number().int().min(1).max(12),
  /** Counted from the capo, as tab is written. */
  fret: z.number().int().min(0).max(36),
  /** Bent up by this many semitones (2 is a whole step). */
  bend: z.number().min(0.25).max(5).optional(),
  /** Hammer-on from this note to the next on the string. */
  hammer: z.literal(true).optional(),
  /** Pull-off from this note to the next on the string. */
  pull: z.literal(true).optional(),
  /** Slide from this note to the next on the string. */
  slide: z.literal(true).optional(),
  /** Vibrato on this note. */
  vibrato: z.literal(true).optional(),
  /** A dead (muted) note: written "x", played as a percussive click. */
  mute: z.literal(true).optional(),
  /** Palm muted. */
  palmMute: z.literal(true).optional(),
  /** A natural harmonic at this fret. */
  harmonic: z.literal(true).optional(),
});
export type ExcerptFret = z.infer<typeof ExcerptFretSchema>;

export const ExcerptNoteSchema = z.object({
  /** Quarters from the excerpt's start. Ties are already joined into one note. */
  start: z.number().min(0),
  length: z.number().min(0).max(256),
  /** Index into `measures` of the measure the note starts in. */
  measure: z.number().int().min(0),
  /** MIDI numbers; several for a chord. */
  pitches: z
    .array(z.number().int().min(0).max(127))
    .min(1)
    .max(LIMITS_EXCERPT.pitchesPerNote),
  /**
   * For tab: one entry per pitch, in the same order (null for a pitch the file gives no string and
   * fret). Left out when the file has no tab data for this note.
   */
  frets: z
    .array(ExcerptFretSchema.nullable())
    .max(LIMITS_EXCERPT.pitchesPerNote)
    .optional(),
  /**
   * Fingering as printed, one per pitch in the same order (null where none is marked): 1–5 from the
   * thumb on a keyboard; 1–4 from the index finger on fretted strings, 0 for an open string. Left out
   * when the note has none.
   */
  fingers: z
    .array(z.number().int().min(0).max(5).nullable())
    .max(LIMITS_EXCERPT.pitchesPerNote)
    .optional(),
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
  tempoMarks: z
    .array(
      z.object({ start: z.number().min(0), bpm: z.number().min(10).max(500) }),
    )
    .max(LIMITS_EXCERPT.tempoMarks),
  measures: z.array(ExcerptMeasureSchema).min(1).max(LIMITS_EXCERPT.measures),
  notes: z.array(ExcerptNoteSchema).max(LIMITS_EXCERPT.notes),
  /**
   * For tab parts: open strings as MIDI numbers (sounding pitch), lowest first as <lab-tab>'s
   * `tuning` takes them, so string 1 (the highest) is the last.
   */
  tuning: z.array(z.number().int().min(0).max(127)).min(1).max(12).optional(),
  /** For tab parts: the capo's fret. */
  capo: z.number().int().min(0).max(24).optional(),
  /**
   * A transposing part (G-4, 16 December 2026): semitones from the written pitches in `notes` to the
   * pitch that sounds, from the file's <transpose> (−2 for a B♭ clarinet, −9 for an E♭ alto sax, −12
   * for a guitar). Left out at concert pitch, and by hosts from before it (the 1.0 phone app).
   */
  transpose: z.number().int().min(-48).max(48).optional(),
});
export type Excerpt = z.infer<typeof ExcerptSchema>;
