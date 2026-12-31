import "../zod-config";
import { z } from "zod";

/**
 * Stems of the recording open in the media player (Song Studio, docs/plans/song-studio.md): the
 * song separated into drums, bass, vocals and everything else by the app's separation service. Added
 * after the 1.0 phone apps: a host that can do it puts `stems` in its media state, and every field
 * here is optional on the wire, so an older host or sandbox simply has no stems.
 */
export const STEMS = ["vocals", "drums", "bass", "other"] as const;
export type Stem = (typeof STEMS)[number];

/**
 * The finer pieces of `other` (20 December 2026, the six-source model): guitar, piano and the rest. A
 * song separated by the service since then has them beside the four; one kept from before, or from a
 * rolled-back service, has only the four. guitar + piano + rest is `other`.
 */
export const FINE_STEMS = ["guitar", "piano", "rest"] as const;
export type FineStem = (typeof FINE_STEMS)[number];
/** Every part a separated song can have, the four that make the whole first. */
export const STEM_PARTS = [...STEMS, ...FINE_STEMS] as const;
export type StemPart = (typeof STEM_PARTS)[number];

/** What lab.media.analyze and transcribe can listen to instead of the whole mix. */
export const STEM_SOURCES = [...STEMS, "no-drums"] as const;
export type StemSource = (typeof STEM_SOURCES)[number];

const level = z.number().min(0).max(1);
/**
 * How loud each stem plays, 0 (silent) to 1; a stem left out keeps its level. `guitar`, `piano` and
 * `rest` are pieces of `other`: each plays at `other` times its own level, so `{ guitar: 0 }` is the
 * whole song without the guitar. Hosts from before them drop them, and play `other` whole.
 */
export const StemLevelsSchema = z.object({
  vocals: level.optional(),
  drums: level.optional(),
  bass: level.optional(),
  other: level.optional(),
  guitar: level.optional(),
  piano: level.optional(),
  rest: level.optional(),
});
export type StemLevels = z.infer<typeof StemLevelsSchema>;

/** The most waveform points a part has (the same as the whole song's, AUDIO_PEAKS). */
export const STEM_PEAKS = 400;

/** One part of a separated song: its name, and how loud it is against the whole recording once known. */
export const StemPartInfoSchema = z.object({
  name: z.enum(STEM_PARTS),
  /** 1 as loud as the recording, 0.01 forty decibels under it; under about 0.03 nothing is in it. */
  level: z.number().min(0).max(16).optional(),
});
export type StemPartInfo = z.infer<typeof StemPartInfoSchema>;

export const MediaStemsSchema = z.object({
  /**
   * `off`: this app can't separate (not set up, a video, too long). `ready-to-ask`: it can, and the
   * musician hasn't asked. `asking`: the player is showing its button (the tool asked without a press,
   * or the song can't go yet). `working`: the song is at the service. `ready`: the stems are here.
   */
  status: z.enum(["off", "ready-to-ask", "asking", "working", "ready"]),
  /**
   * A sentence to show: why it is off, what went wrong, or before a song is sent, what it costs (free
   * songs left, or the price in credit).
   */
  message: z.string().max(300).optional(),
  levels: z.object({
    vocals: level,
    drums: level,
    bass: level,
    other: level,
    guitar: level.optional(),
    piano: level.optional(),
    rest: level.optional(),
  }),
  /**
   * With status "ready": the parts this song has (the four, or seven with guitar, piano and rest), in
   * that order. Hosts that send it also answer the "save-stem" control and send each part's waveform
   * (MediaState.stemPeaks); hosts from before it leave it out.
   */
  parts: z.array(StemPartInfoSchema).max(STEM_PARTS.length).optional(),
  /**
   * The separated songs this device keeps, only once they take a lot of room (the app decides when): to say so
   * before another is separated. The "stored-songs" control opens their list. Since 31 December 2026.
   */
  stored: z
    .object({
      songs: z.number().int().min(1),
      bytes: z.number().min(0),
    })
    .optional(),
});
export type MediaStems = z.infer<typeof MediaStemsSchema>;

export const FULL_LEVELS = Object.freeze({
  vocals: 1,
  drums: 1,
  bass: 1,
  other: 1,
  guitar: 1,
  piano: 1,
  rest: 1,
});

/** Songs longer than this can't be separated (the service answers within two and a half minutes). */
export const STEMS_MAX_SECONDS = 6 * 60 + 30;
export const STEMS_MAX_BYTES = 60 * 1024 * 1024;

/** One drum hit heard in a drum stem. */
export const DrumHitSchema = z.object({
  drum: z.enum(["kick", "snare", "hat"]),
  time: z.number().min(0).max(86_400),
  strength: z.number().min(0).max(1000),
  /** How loud the kit was as it was struck, as a note's `loudness`. Added 30 December 2026. */
  loudness: z.number().min(0).max(16).optional(),
});
export type DrumHit = z.infer<typeof DrumHitSchema>;
export const DRUM_HITS_MAX = 20_000;
