import "./zod-config";
import { z } from "zod";
import { AudioControlSchema, AudioOfferSchema, AudioStateSchema, type AudioState } from "./audio";

/**
 * lab.media: an audio or video file the musician opens from their own device, played by the app's
 * own player outside the sandbox. It extends lab.audio (audio only) with video, transposing,
 * listening to one part of the sound, a speed trainer, a gap between repeats and mirroring.
 * The file never reaches the tool or any server.
 */

export const MEDIA_TRANSPOSE = 12;
export const MEDIA_FOCUS = ["full", "low", "mid", "high"] as const;
export type MediaFocus = (typeof MEDIA_FOCUS)[number];
export const MEDIA_KINDS = ["audio", "video", "any"] as const;
/** What the file picker offers. Browsers play most of these; the panel says so when one won't. */
export const MEDIA_ACCEPT = {
  audio: "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.weba",
  video: "video/*,.mp4,.m4v,.mov,.webm,.ogv",
  any: "audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.weba,.mp4,.m4v,.mov,.webm,.ogv",
} as const;

const rate = z.number().min(0.25).max(2);
const transpose = z.number().int().min(-MEDIA_TRANSPOSE).max(MEDIA_TRANSPOSE);
const gap = z.number().min(0).max(10);

/** Speed up a little after each finished pass, from `from` to `to`. */
export const MediaTrainerSchema = z.object({
  from: rate,
  to: rate,
  step: z.number().min(0.01).max(0.5),
}).refine(({ from, to }) => to >= from, { message: "to must be at least from" });
export type MediaTrainer = z.infer<typeof MediaTrainerSchema>;

export const MediaOfferSchema = AudioOfferSchema.extend({
  /** Which files to ask for. */
  kind: z.enum(MEDIA_KINDS).optional(),
  transpose: transpose.optional(),
  focus: z.enum(MEDIA_FOCUS).optional(),
  gap: gap.optional(),
  trainer: MediaTrainerSchema.optional(),
  mirror: z.boolean().optional(),
});
export type MediaOffer = z.infer<typeof MediaOfferSchema>;

export const MediaRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("show"), offer: MediaOfferSchema }),
  z.object({ action: z.literal("hide") }),
]);

const seconds = z.number().min(0).max(86_400);

/** Several settings in one request, so a tool can set up a drill without many round trips. */
export const MediaSettingsSchema = z.object({
  start: seconds.optional(),
  end: seconds.optional(),
  loop: z.boolean().optional(),
  rate: rate.optional(),
  transpose: transpose.optional(),
  focus: z.enum(MEDIA_FOCUS).optional(),
  gap: gap.optional(),
  trainer: MediaTrainerSchema.nullable().optional(),
  mirror: z.boolean().optional(),
}).refine(({ start, end }) => start === undefined || end === undefined || end > start, { message: "end must be after start" });
export type MediaSettings = z.infer<typeof MediaSettingsSchema>;

export const MediaControlSchema = z.union([
  AudioControlSchema,
  z.object({ action: z.literal("set"), settings: MediaSettingsSchema }),
  z.object({ action: z.literal("transpose"), semitones: transpose }),
  z.object({ action: z.literal("focus"), focus: z.enum(MEDIA_FOCUS) }),
  z.object({ action: z.literal("gap"), gap }),
  z.object({ action: z.literal("trainer"), trainer: MediaTrainerSchema.nullable() }),
  z.object({ action: z.literal("mirror"), mirror: z.boolean() }),
]);
export type MediaControl = z.infer<typeof MediaControlSchema>;

export const MediaStateSchema = AudioStateSchema.extend({
  /** What's open: nothing yet, a recording, or a video. */
  kind: z.enum(["none", "audio", "video"]),
  transpose,
  focus: z.enum(MEDIA_FOCUS),
  gap,
  trainer: MediaTrainerSchema.nullable(),
  mirror: z.boolean(),
  /** Times the passage has finished since the file opened. */
  passes: z.number().int().min(0).max(1_000_000),
});
export type MediaState = z.infer<typeof MediaStateSchema>;

/** The part of a media state an older lab.audio tool understands. */
export function audioStateOf(state: MediaState): AudioState {
  const { kind: _kind, transpose: _t, focus: _f, gap: _g, trainer: _tr, mirror: _m, passes: _p, ...audio } = state;
  return audio;
}
