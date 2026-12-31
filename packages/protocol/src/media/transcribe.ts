import "../zod-config";
import { z } from "zod";
import { DRUM_HITS_MAX, DrumHitSchema, STEM_SOURCES } from "./stems";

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
  /** With `lines`: seconds one request may cover (a whole song), and notes in one answer. */
  songSeconds: 360,
  songNotes: 12_000,
} as const;

export const TranscribedNoteSchema = z.object({
  /** MIDI note number. */
  midi: z.number().int().min(0).max(127),
  /** Seconds from the start of the music (a take's count-in is skipped). */
  time: z.number().min(0).max(86_400),
  duration: z.number().min(0).max(86_400),
  /** How loud, 0–1. */
  velocity: z.number().min(0).max(1),
  /**
   * How loud the note was in its own part of a separated song (lab.media only): 1 as loud as the whole
   * recording usually is. For playing the notes back; the page is written from `velocity`. Added
   * 30 December 2026; a song that isn't separated, and older apps, leave it out.
   */
  loudness: z.number().min(0).max(16).optional(),
});
export type TranscribedNote = z.infer<typeof TranscribedNoteSchema>;

const SongNotesSchema = z
  .array(TranscribedNoteSchema)
  .max(TRANSCRIBE_LIMITS.songNotes);

/**
 * The instruments lab.media.transcribe's `instruments` takes: MuScriptor's instrument groups
 * (services/transcription/README.md). Only an app whose init says `mediaParts` answers them, and today that is
 * a development build on a developer's computer: MuScriptor's weights are CC BY-NC 4.0 and permission is asked,
 * not given (20 December 2026).
 */
export const MEDIA_PART_INSTRUMENTS = [
  "acoustic_piano",
  "electric_piano",
  "chromatic_percussion",
  "organ",
  "acoustic_guitar",
  "clean_electric_guitar",
  "distorted_electric_guitar",
  "acoustic_bass",
  "electric_bass",
  "violin",
  "viola",
  "cello",
  "contrabass",
  "orchestral_harp",
  "timpani",
  "string_ensemble",
  "synth_strings",
  "voice",
  "orchestra_hit",
  "trumpet",
  "trombone",
  "tuba",
  "french_horn",
  "brass_section",
  "soprano_and_alto_sax",
  "tenor_sax",
  "baritone_sax",
  "oboe",
  "english_horn",
  "bassoon",
  "clarinet",
  "flutes",
  "synth_lead",
  "synth_pad",
  "drums",
] as const;
export type MediaPartInstrument = (typeof MEDIA_PART_INSTRUMENTS)[number];

/** One instrument's notes, as the model labelled them (`instrument` may name one it wasn't told of). */
export const TranscribedPartSchema = z.object({
  instrument: z.string().min(1).max(40),
  /**
   * Other instruments asked for whose notes are in this list too: the model that wrote it doesn't say which of
   * them plays (a separated song's keys, or its strings and winds). Added 31 December 2026.
   */
  with: z.array(z.string().min(1).max(40)).max(24).optional(),
  notes: SongNotesSchema,
});
export type TranscribedPart = z.infer<typeof TranscribedPartSchema>;

/** The parts of a separated song a note model can be chosen for (Song Studio's settings). */
export const MEDIA_MODEL_PARTS = [
  "keys",
  "guitar",
  "lead",
  "bass",
  "voice",
  "drums",
] as const;
export type MediaModelPart = (typeof MEDIA_MODEL_PARTS)[number];
const ModelIdSchema = z.string().regex(/^[a-z0-9-]{1,32}$/);
/**
 * The models offered for one part, the one Auto uses first. Only from an app whose init says `mediaModels`: today a
 * development build with services/transcription/local_server.py --trial (30 December 2026).
 */
export const MediaPartModelsSchema = z.object({
  part: z.enum(MEDIA_MODEL_PARTS),
  options: z
    .array(
      z.object({
        id: ModelIdSchema,
        name: z.string().min(1).max(40),
        about: z.string().max(120),
      }),
    )
    .min(1)
    .max(8),
});
export type MediaPartModels = z.infer<typeof MediaPartModelsSchema>;
export const MediaModelsSchema = z
  .array(MediaPartModelsSchema)
  .max(MEDIA_MODEL_PARTS.length);
/** The parts not left on Auto, each with its model's id. */
export const MediaModelChoiceSchema = z.partialRecord(
  z.enum(MEDIA_MODEL_PARTS),
  ModelIdSchema,
);
export type MediaModelChoice = z.infer<typeof MediaModelChoiceSchema>;

export const TranscriptionSchema = z.object({
  notes: SongNotesSchema,
  /**
   * Asked for with `lines`: the same sound decoded one note at a time, which holds long notes and hears
   * repeated ones better than picking a line out of `notes`. `solo` takes it as one instrument alone,
   * `melody` and `bass` as the top and bottom of a band. Hosts from before it leave it out.
   */
  lines: z
    .object({
      solo: SongNotesSchema,
      melody: SongNotesSchema,
      bass: SongNotesSchema,
      /**
       * Everything heard, as `notes`, but only the notes whose attack is sure: fewer of them, and few
       * that were never played (a ringing string the model starts again). For writing every struck note
       * of one instrument's chords. Added 20 December 2026; older apps leave it out.
       */
      struck: SongNotesSchema.optional(),
    })
    .optional(),
  /** Seconds of audio heard (after `from`/`to`). */
  seconds: z.number().min(0).max(86_400),
  /** True when the notes were cut at maxNotes. */
  truncated: z.boolean(),
  /**
   * With `stem`: how loud that part is against the whole recording (1 as loud, 0.01 forty decibels
   * under it). A part under about 0.03 holds nothing: a song with no singer has an empty `vocals`.
   * Added 19 December 2026; older apps leave it out.
   */
  level: z.number().min(0).max(16).optional(),
  /**
   * Asked for with `instruments` (an app whose init says `mediaParts`): each instrument's notes on their own,
   * in the order named, and the drums' hits. `notes` then holds every pitched note together. Added
   * 20 December 2026; every other app leaves these out.
   */
  parts: z.array(TranscribedPartSchema).max(48).optional(),
  drums: z.array(DrumHitSchema).max(DRUM_HITS_MAX).optional(),
  /** With `models`: the parts whose chosen model failed, so another wrote them, and that model's name. */
  fellBack: z
    .array(
      z.object({
        part: z.enum(MEDIA_MODEL_PARTS),
        wanted: z.string().max(40),
      }),
    )
    .max(MEDIA_MODEL_PARTS.length)
    .optional(),
  /** The beats and bar lines the same model found, seconds in the file (none when it found none). */
  grid: z
    .object({
      beats: z.array(z.number().min(0).max(86_400)).max(4000),
      downbeats: z.array(z.number().min(0).max(86_400)).max(4000),
      meter: z.number().int().min(1).max(16).nullable(),
    })
    .optional(),
});
export type Transcription = z.infer<typeof TranscriptionSchema>;

/** A part of a recording to transcribe, in seconds of its music. */
export const TranscribeRangeSchema = z
  .object({
    from: z.number().min(0).max(86_400).optional(),
    to: z.number().min(0).max(86_400).optional(),
    /** Listen to one stem of a separated song instead of the whole mix (lab.media only). */
    stem: z.enum(STEM_SOURCES).optional(),
    /** Also answer `lines`, and hear up to a whole song at once (lab.media only). */
    lines: z.boolean().optional(),
    /**
     * The instruments in the recording: answer each one's notes apart (`parts`), up to a whole song at once.
     * Only where the app's init says `mediaParts` (lab.media only).
     */
    instruments: z.array(z.enum(MEDIA_PART_INSTRUMENTS)).max(16).optional(),
    /** With `instruments`, for a separated song, where the app's init says `mediaModels`: the parts not on Auto. */
    models: MediaModelChoiceSchema.optional(),
  })
  .refine(
    ({ from, to }) => from === undefined || to === undefined || to > from,
    { message: "to must be after from" },
  );

/**
 * lab.media.carryOn: what the app is to finish with the open song when the musician goes to another page before it is
 * done (31 December 2026). Told as the work starts and null once it is over, so the app knows it when the tool is gone.
 */
export const CarryOnSchema = z.object({
  title: z.string().max(200),
  /** The notes too. False: only what the app separates (a question about them is still open). */
  write: z.boolean(),
  /** There is a page already: a separation that fails then has nothing else to finish. */
  written: z.boolean(),
  /** The instruments named, when their notes may be sent to be written apart. */
  instruments: z.array(z.enum(MEDIA_PART_INSTRUMENTS)).max(16).optional(),
  models: MediaModelChoiceSchema.optional(),
  /** One instrument's page: the whole recording, separated or not. */
  whole: z.boolean(),
  layout: z.enum(["auto", "line", "chords", "piano", "band"]),
  strums: z.boolean(),
});
export type CarryOn = z.infer<typeof CarryOnSchema>;

/**
 * lab.media.analyze: what a chord chart needs from the open recording (Task 11 of
 * docs/plans/template-reduction.md). The app finds the tuning and the beats and, for each beat, how
 * strongly each pitch class sounds above and in the bass; lab.theory.chordTimeline names the chords.
 * Still no audio for the tool. Added after the 1.0 phone app: a host that answers it says so in its
 * init message (`mediaAnalyze`), and a tool falls back to lab.media.transcribe where it doesn't.
 */
export const ANALYZE_LIMITS = {
  /** Seconds one request may cover: a whole song. */
  maxSeconds: 360,
  /** The shortest passage worth charting, seconds. */
  minSeconds: 4,
  /** Beats in one answer (6 minutes at 300 BPM). */
  maxBeats: 1800,
  /** How long the app works on one before giving up, in seconds. */
  timeLimit: 120,
} as const;

const PitchClassesSchema = z.array(z.number().min(0).max(1)).length(12);

export const ChordAnalysisSchema = z.object({
  /** Seconds of audio heard. */
  seconds: z.number().min(0).max(86_400),
  /** Where the passage starts in the file; every time below is already in the file's timeline. */
  offset: z.number().min(0).max(86_400),
  /** When the last beat ends. */
  end: z.number().min(0).max(86_400).optional(),
  /** Cents off A = 440 (a guitar tuned a little flat reads negative). */
  tuning: z.number().min(-50).max(50),
  /** Beats a minute (0 when no beat was found). */
  tempo: z.number().min(0).max(400),
  /** When each beat starts, seconds in the file. */
  beats: z.array(z.number().min(0).max(86_400)).max(ANALYZE_LIMITS.maxBeats),
  /** For each beat: how strongly each pitch class (0 = C) sounds, the loudest 1. */
  chroma: z.array(PitchClassesSchema).max(ANALYZE_LIMITS.maxBeats),
  /** For each beat: the same in the bass. */
  bass: z.array(PitchClassesSchema).max(ANALYZE_LIMITS.maxBeats),
  /**
   * For each beat: the same in the middle of the range, where a chord's own notes are played (E2 to
   * about C5): what says a chord is Gm6 or Cadd9 rather than Gm or C. Added 19 December 2026; an older
   * app leaves it out and chords keep their plain names.
   */
  middle: z.array(PitchClassesSchema).max(ANALYZE_LIMITS.maxBeats).optional(),
  /** For each beat: how loud, 0–1 (the recording's loud parts near 1). */
  energy: z.array(z.number().min(0).max(1)).max(ANALYZE_LIMITS.maxBeats),
  /** With `stem: "drums"`: each kick, snare and hi-hat hit heard, in time order. */
  drums: z.array(DrumHitSchema).max(DRUM_HITS_MAX).optional(),
  /** With `stem`: how loud that part is against the whole recording, as in a transcription. */
  level: z.number().min(0).max(16).optional(),
});
export type ChordAnalysis = z.infer<typeof ChordAnalysisSchema>;

/** A part of the open recording to analyse (seconds in the file), or `cancel` to stop the one running. */
export const AnalyzeRequestSchema = z
  .object({
    from: z.number().min(0).max(86_400).optional(),
    to: z.number().min(0).max(86_400).optional(),
    cancel: z.boolean().optional(),
    /** Listen to one stem of a separated song, or everything but the drums, instead of the whole mix. */
    stem: z.enum(STEM_SOURCES).optional(),
  })
  .refine(
    ({ from, to }) => from === undefined || to === undefined || to > from,
    { message: "to must be after from" },
  );
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
