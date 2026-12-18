import "./zod-config";
import { z } from "zod";

/**
 * Stems of the recording open in the media player (Song Studio, docs/plans/song-studio.md): the
 * song separated into drums, bass, vocals and everything else by the app's separation service. Added
 * after the 1.0 phone apps: a host that can do it puts `stems` in its media state, and every field
 * here is optional on the wire, so an older host or sandbox simply has no stems.
 */
export const STEMS = ["vocals", "drums", "bass", "other"] as const;
export type Stem = (typeof STEMS)[number];

/** What lab.media.analyze and transcribe can listen to instead of the whole mix. */
export const STEM_SOURCES = [...STEMS, "no-drums"] as const;
export type StemSource = (typeof STEM_SOURCES)[number];

const level = z.number().min(0).max(1);
/** How loud each stem plays, 0 (silent) to 1; a stem left out keeps its level. */
export const StemLevelsSchema = z.object({
  vocals: level.optional(),
  drums: level.optional(),
  bass: level.optional(),
  other: level.optional(),
});
export type StemLevels = z.infer<typeof StemLevelsSchema>;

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
  levels: z.object({ vocals: level, drums: level, bass: level, other: level }),
});
export type MediaStems = z.infer<typeof MediaStemsSchema>;

export const FULL_LEVELS = Object.freeze({
  vocals: 1,
  drums: 1,
  bass: 1,
  other: 1,
});

/** Songs longer than this can't be separated (the service answers within two and a half minutes). */
export const STEMS_MAX_SECONDS = 6 * 60 + 30;
export const STEMS_MAX_BYTES = 60 * 1024 * 1024;

/** One drum hit heard in a drum stem. */
export const DrumHitSchema = z.object({
  drum: z.enum(["kick", "snare", "hat"]),
  time: z.number().min(0).max(86_400),
  strength: z.number().min(0).max(1000),
});
export type DrumHit = z.infer<typeof DrumHitSchema>;
export const DRUM_HITS_MAX = 20_000;
