import "./zod-config";
import { z } from "zod";

/**
 * Notes heard in a recording (lab.takes.transcribe, lab.looper.transcribe): the app runs Spotify's
 * Basic Pitch model on the audio it holds and gives the tool only the notes, never the sound. It
 * hears several notes at once, so it can check chords and transcribe a take.
 */
export const TRANSCRIBE_LIMITS = {
  /** Seconds of audio one request may cover. */
  maxSeconds: 90,
  /** Notes in one answer. */
  maxNotes: 3000,
} as const;

export const TranscribedNoteSchema = z.object({
  /** MIDI note number. */
  midi: z.number().int().min(0).max(127),
  /** Seconds from the start of the music (a take's count-in is skipped). */
  time: z.number().min(0).max(86_400),
  duration: z.number().min(0).max(86_400),
  /** How loud, 0–1. */
  velocity: z.number().min(0).max(1),
});
export type TranscribedNote = z.infer<typeof TranscribedNoteSchema>;

export const TranscriptionSchema = z.object({
  notes: z.array(TranscribedNoteSchema).max(TRANSCRIBE_LIMITS.maxNotes),
  /** Seconds of audio heard (after `from`/`to`). */
  seconds: z.number().min(0).max(86_400),
  /** True when the notes were cut at maxNotes. */
  truncated: z.boolean(),
});
export type Transcription = z.infer<typeof TranscriptionSchema>;

/** A part of a recording to transcribe, in seconds of its music. */
export const TranscribeRangeSchema = z
  .object({
    from: z.number().min(0).max(86_400).optional(),
    to: z.number().min(0).max(86_400).optional(),
  })
  .refine(
    ({ from, to }) => from === undefined || to === undefined || to > from,
    { message: "to must be after from" },
  );
