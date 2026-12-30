import "../zod-config";
import { z } from "zod";

/**
 * lab.audio (phase 16): a recording the musician opens in the app, played by the app's own player
 * outside the sandbox. The file never reaches the tool; the tool asks the player to show itself,
 * controls playback, and hears back the player's state (including a coarse waveform).
 */

const seconds = z.number().min(0).max(86_400);
export const AUDIO_RATES = { min: 0.25, max: 2 } as const;
export const AUDIO_PEAKS = 400;

export const AudioOfferSchema = z.object({
  /** Loop or play from here (seconds). */
  start: seconds.optional(),
  end: seconds.optional(),
  rate: z.number().min(AUDIO_RATES.min).max(AUDIO_RATES.max).optional(),
  loop: z.boolean().optional(),
  /** What the tool wants the musician to open, shown in the app's panel. */
  prompt: z.string().max(200).optional(),
});
export type AudioOffer = z.infer<typeof AudioOfferSchema>;

export const AudioRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("show"), offer: AudioOfferSchema }),
  z.object({ action: z.literal("hide") }),
]);

export const AudioControlSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("play") }),
  z.object({ action: z.literal("pause") }),
  z.object({ action: z.literal("seek"), time: seconds }),
  z.object({ action: z.literal("range"), start: seconds, end: seconds }),
  z.object({
    action: z.literal("rate"),
    rate: z.number().min(AUDIO_RATES.min).max(AUDIO_RATES.max),
  }),
  z.object({ action: z.literal("loop"), loop: z.boolean() }),
]);
export type AudioControl = z.infer<typeof AudioControlSchema>;

export const AudioStateSchema = z.object({
  loaded: z.boolean(),
  /** The file's name, so the tool can say what's playing (no path). */
  name: z.string().max(200).optional(),
  duration: seconds,
  time: seconds,
  playing: z.boolean(),
  rate: z.number().min(AUDIO_RATES.min).max(AUDIO_RATES.max),
  start: seconds,
  end: seconds,
  loop: z.boolean(),
  /** Loudest level (0–1) in each of up to AUDIO_PEAKS slices, sent when a file loads. */
  peaks: z.array(z.number().min(0).max(1)).max(AUDIO_PEAKS).optional(),
});
export type AudioState = z.infer<typeof AudioStateSchema>;
