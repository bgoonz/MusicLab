import "../zod-config";
import { z } from "zod";

/**
 * lab.looper: a looper pedal in the app. The app records each layer from the microphone (a chosen
 * audio input, such as an interface), a MIDI keyboard, or an audio file the musician picks. It keeps
 * the layers sample-aligned on its own audio clock and plays them looped; the tool presses the pedal
 * (record, overdub, undo, mute…) and hears the state, never the audio. Needs "record" in the
 * manifest, like lab.takes: the app shows a red sign it can't hide while a layer is recording.
 */

export const LOOPER_LIMITS = {
  /** Layers in one loop (undone layers waiting for redo don't count). */
  maxLayers: 8,
  /** Longest loop, in seconds. */
  maxSeconds: 60,
  /** Shortest loop, in seconds. */
  minSeconds: 0.25,
  /** Longest loop set in bars. */
  maxBars: 32,
  /** Passes one overdub may record (sound on sound) before it stops by itself. */
  maxPasses: 8,
  /** How far ahead a recording or playback may be scheduled (a count-in), in milliseconds. */
  maxLeadMs: 30_000,
  /** Points in a layer's waveform. */
  peaks: 120,
  /** Recordings a tool may start in a minute. */
  recordingsPerMinute: 30,
  /** Passes of the loop in a saved WAV. */
  maxSavePasses: 8,
} as const;

export const LayerIdSchema = z.string().regex(/^layer-[A-Za-z0-9]{4,40}$/);
export const LOOPER_SPEEDS = [0.5, 1] as const;

const wallMs = z.number().finite().min(0);
const volume = z.number().min(0).max(1);
const name = z.string().trim().min(1).max(60);

/** An input channel: 0 for all of them mixed to one, or 1 to 8. */
export const INPUT_CHANNELS_MAX = 8;
const inputChannel = z.number().int().min(0).max(INPUT_CHANNELS_MAX);

export const LooperRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("record"),
    /** When the layer begins, as wall-clock ms of the moment it is heard (the SDK converts lab.clock times); now when left out. */
    startAt: wallMs.optional(),
    /** For the first layer: the loop's length in bars at `bpm` and `beatsPerBar`; null or left out for free length (ended by "finish"). */
    bars: z
      .number()
      .int()
      .min(1)
      .max(LOOPER_LIMITS.maxBars)
      .nullable()
      .optional(),
    bpm: z.number().min(20).max(400).optional(),
    beatsPerBar: z.number().int().min(1).max(16).optional(),
    /** For a free-length first layer: round its length to whole beats, whole bars, or not at all (default "beat" when bpm is given). */
    quantize: z.enum(["beat", "bar", "none"]).optional(),
    /** Overdubs: passes to record before stopping by itself (default 1); null to record until "finish". */
    passes: z
      .number()
      .int()
      .min(1)
      .max(LOOPER_LIMITS.maxPasses)
      .nullable()
      .optional(),
    /** Overdubs: the loop is silent from this moment (wall-clock ms, its count-in) until the layer begins. */
    quietFrom: wallMs.optional(),
    /** First layer: false to stop when it closes instead of starting to play (default true). */
    playAfter: z.boolean().optional(),
    /**
     * First layer: wait for the input to be heard and begin there (with a few milliseconds before it),
     * instead of at `startAt`. While it waits the status is "waiting" and `recording.sound` is true.
     */
    startOn: z.literal("sound").optional(),
    /**
     * A free-length first layer begun on sound: close it when the input has been quiet (against the
     * room heard while waiting) for `silenceSeconds` (default 2), just after the last note's ring,
     * rounded by `quantize` when a tempo is given.
     */
    stopOn: z.literal("silence").optional(),
    silenceSeconds: z.number().min(0.5).max(8).optional(),
    /**
     * Silence the quiet before the first note and after the last (default true). The take keeps its
     * length, except a free loop with no rounding closed by "finish": that is cut to the playing.
     */
    trim: z.boolean().optional(),
    /**
     * Overdubs: take the loop's own sound back out of the take (it bleeds into the microphone from
     * a speaker), and move the take into time with where that sound was. Only when it is clearly found;
     * otherwise the take stays as recorded. Default false.
     */
    cancelBleed: z.boolean().optional(),
    /**
     * Overdubs: the loop plays louder while the layer records (a speaker): this many times where its peaks
     * leave room, and more in its quiet parts. 1–4, default 1 (as it is).
     */
    louder: z.number().min(1).max(4).optional(),
    /**
     * Overdubs: open the microphone with the device's own echo cancelling (getUserMedia's
     * echoCancellation; on an iPhone, Apple's voice processing), noise suppression and gain control
     * still off. Default false: a raw microphone.
     */
    systemCancel: z.boolean().optional(),
  }),
  /** End the recording now and keep playing (closes a free-length loop). */
  z.object({
    action: z.literal("finish"),
    /**
     * When the musician pressed (wall-clock ms): the finger landing, before the message reached the
     * app. Used when it is within the last half second; otherwise the recording ends now.
     */
    at: wallMs.optional(),
  }),
  /** Play the loop from its start at `startAt` (wall-clock ms; now when left out). */
  z.object({
    action: z.literal("play"),
    startAt: wallMs.optional(),
    /** Seconds into the loop to play from (default its start): to carry on after a pause. */
    from: z.number().min(0).max(LOOPER_LIMITS.maxSeconds).optional(),
  }),
  /** Stop playing (a recording in progress is kept as a layer). */
  z.object({ action: z.literal("stop") }),
  z.object({
    action: z.literal("layer"),
    id: LayerIdSchema,
    muted: z.boolean().optional(),
    volume: volume.optional(),
  }),
  z.object({ action: z.literal("remove"), id: LayerIdSchema }),
  z.object({ action: z.literal("undo") }),
  z.object({ action: z.literal("redo") }),
  /** Every layer goes, and a free length with them. */
  z.object({ action: z.literal("clear") }),
  /** Half speed (an octave down) or normal, forwards or reversed. */
  z.object({
    action: z.literal("playback"),
    speed: z.union([z.literal(0.5), z.literal(1)]).optional(),
    reverse: z.boolean().optional(),
  }),
  /** The whole loop's volume, 0–1. */
  z.object({ action: z.literal("volume"), volume }),
  z.object({ action: z.literal("peaks"), id: LayerIdSchema }),
  /** The notes in one layer, or in the loop as heard (unmuted layers), heard by the app; never the audio. */
  z.object({ action: z.literal("transcribe"), id: LayerIdSchema.optional() }),
  /** Save the mixed loop as a WAV file; the app asks the musician first. */
  z.object({
    action: z.literal("save"),
    name: name.optional(),
    passes: z.number().int().min(1).max(LOOPER_LIMITS.maxSavePasses).optional(),
    /**
     * Save the last overdub for checking instead of the loop: a stereo WAV, the take as the
     * microphone recorded it on the left and what the speaker played on the right.
     */
    check: z.boolean().optional(),
  }),
  /** Keep the mixed loop (and with `layers`, each layer) as takes on this device (lab.takes). */
  z.object({
    action: z.literal("keep"),
    name: name.optional(),
    layers: z.boolean().optional(),
  }),
  /**
   * Audio inputs and whether the microphone is allowed. `ask` opens the browser's permission prompt
   * (from a press) so device names appear.
   */
  z.object({ action: z.literal("sources"), ask: z.boolean().optional() }),
  /** Which input the next recording uses. `deviceId` left out or "" is the browser's default microphone. */
  z.object({
    action: z.literal("input"),
    source: z.enum(["microphone", "midi"]),
    deviceId: z.string().max(200).optional(),
    label: z.string().max(120).optional(),
    /**
     * Which of the input's channels to record: 0 mixes them all (a guitar on any input of an audio
     * interface is heard), 1 to 8 records only that input (a guitar on input 2, a microphone on 1).
     */
    channel: inputChannel.optional(),
  }),
  /**
   * Check the input before recording: the app opens it and reports its level (state.level) with a
   * sign that it's listening, until `on: false`, a recording starts, or 60 seconds pass. From a press.
   */
  z.object({ action: z.literal("monitor"), on: z.boolean() }),
  /**
   * A count-in just shown, for the app's Looper sound report (no sound, no names): when each count was due,
   * should have been heard and was drawn, in ms from the first one's due time. Apps from before it refuse
   * it, and the SDK drops the refusal.
   */
  z.object({
    action: z.literal("counted"),
    layer: z.enum(["first", "overdub"]),
    /** The output delay the numbers waited for, whether it was measured, and the browser's own figure. */
    offsetMs: z.number(),
    measured: z.boolean(),
    browserMs: z.number(),
    counts: z
      .array(
        z.object({
          due: z.number(),
          heard: z.number(),
          drawn: z.number(),
          /** The page's clock as it was drawn: against `drawn`, whether the audio clock stood still. */
          page: z.number(),
        }),
      )
      .max(16),
  }),
  /** Open an audio file and add it as a layer. From a press. The app shows the file picker. */
  z.object({ action: z.literal("file") }),
  /**
   * The musician says they're wearing headphones (or not): the app stops suggesting them. Sent back
   * in state.headphones. `shown`: the tool shows state.headphonesTip itself, so the app doesn't as well.
   */
  z.object({
    action: z.literal("headphones"),
    on: z.boolean(),
    shown: z.boolean().optional(),
  }),
]);
export type LooperRequest = z.infer<typeof LooperRequestSchema>;
export type LooperAction = LooperRequest["action"];

export const LooperLayerSchema = z.object({
  id: LayerIdSchema,
  /** 1 for the first layer recorded in this loop, and so on. */
  number: z.number().int().min(1).max(10_000),
  muted: z.boolean(),
  volume,
  /** The loudest moment, 0–1. */
  peak: z.number().min(0).max(1),
  /** The quiet before the first note or after the last was silenced. */
  trimmed: z.boolean().optional(),
  /**
   * Seconds the microphone took to start sending after the layer's set start (more than 20 ms): the
   * layer kept its place, so its start is missing. Absent when it was on time.
   */
  lateSeconds: z.number().min(0).max(60).optional(),
  /**
   * The loudest moment of the input as it came in, 0–1, before make-up gain (a microphone layer):
   * under 0.005 the take is almost silent, at 0.98 or more it reached full level and may be rough.
   */
  inputPeak: z.number().min(0).max(1).optional(),
  /** How loud the loop's bleed taken out of this take was, dB relative to the take (cancelBleed). */
  bleedDb: z.number().optional(),
  /** What cancelBleed did with this take, for checking (looper-dsp.ts's BleedReport). */
  bleed: z
    .object({
      outcome: z.enum(["cancelled", "unclear", "unsure"]),
      delayMs: z.number(),
      sure: z.boolean(),
      movedMs: z.number().optional(),
      slipMs: z.number().optional(),
      echoDb: z.number().optional(),
      fit: z.number().optional(),
      tailMs: z.number().optional(),
      linearDb: z.number().optional(),
      residualDb: z.number().optional(),
      systemCancel: z.boolean().optional(),
    })
    .optional(),
});
export type LooperLayer = z.infer<typeof LooperLayerSchema>;

/** The app's looper, sent to the tool as it changes and about 20 times a second while it plays or records. */
export const LooperStateSchema = z.object({
  /**
   * "empty": no loop yet. "waiting": the microphone is open and recording begins at its start time
   * (a count-in). "recording": the first layer. "overdubbing": a layer over the playing loop.
   * "playing" / "stopped": a loop with layers.
   */
  status: z.enum([
    "empty",
    "waiting",
    "recording",
    "overdubbing",
    "playing",
    "stopped",
  ]),
  /** Seconds in one pass at normal speed; 0 until the first layer sets it. */
  length: z.number().min(0).max(LOOPER_LIMITS.maxSeconds),
  /** The loop's bars, beats per bar and tempo, when it was set in bars (or a free loop was rounded to them). */
  bars: z.number().min(0).max(10_000).nullable(),
  beatsPerBar: z.number().int().min(1).max(16).nullable(),
  bpm: z.number().min(20).max(400).nullable(),
  /** Wall-clock ms when the current pass was heard to begin, while playing; null otherwise. */
  start: z.number().nullable(),
  /** Seconds into the loop (at normal speed) when this state was sent. */
  position: z.number().min(0).max(LOOPER_LIMITS.maxSeconds),
  /** Passes since play began. */
  pass: z.number().int().min(0).max(1_000_000),
  speed: z.union([z.literal(0.5), z.literal(1)]),
  reverse: z.boolean(),
  volume,
  layers: z.array(LooperLayerSchema).max(LOOPER_LIMITS.maxLayers),
  /** Layers undo took away that redo brings back. */
  redo: z.number().int().min(0).max(LOOPER_LIMITS.maxLayers),
  /**
   * The layer being recorded, and when it ends by itself (wall-clock ms; null until "finish").
   * `sound`: it is waiting to hear the input before it begins (record's startOn "sound").
   */
  recording: z
    .object({
      id: LayerIdSchema,
      endsAt: z.number().nullable(),
      sound: z.boolean().optional(),
    })
    .nullable(),
  /** The input's level while recording or checking the input (monitor), 0–1. */
  level: z.number().min(0).max(1),
  /** The app is checking the input's level (monitor), not recording. */
  monitoring: z.boolean().default(false),
  /**
   * Where the next layer is recorded from. `permission` is the microphone's, so a tool can ask
   * before the browser does. Missing on older hosts; treated as the default microphone.
   */
  input: z
    .object({
      source: z.enum(["microphone", "midi"]),
      deviceId: z.string().max(200),
      label: z.string().max(120),
      permission: z.enum(["granted", "prompt", "denied", "unknown"]),
      /** The channel recorded: 0 all mixed, or 1 to 8. */
      channel: inputChannel.default(0),
      /** How many channels the input gave the last time it was opened (0 until then). */
      channels: z.number().int().min(0).max(32).default(0),
    })
    .default({
      source: "microphone",
      deviceId: "",
      label: "Microphone",
      permission: "unknown",
      channel: 0,
      channels: 0,
    }),
  /**
   * Where the sound comes out, as far as the app can tell: "speaker" (the microphone hears the loop),
   * "headphones", or "unknown" (most browsers don't say). Missing on older hosts.
   */
  route: z.enum(["speaker", "headphones", "unknown"]).optional(),
  /**
   * The output is wireless headphones (AirPods, Bluetooth), which add a delay the app can't see, so
   * overdubs can land late. Only where the output's name can be read (absent in iPhone Safari).
   */
  wireless: z.boolean().optional(),
  /** What the tool said with the "headphones" request; null until it says. Missing on older hosts. */
  headphones: z.boolean().nullable().optional(),
  /** Why headphones are worth wearing, one sentence in the app's language. Missing on older hosts. */
  headphonesTip: z.string().max(300).optional(),
  /** The tool said it shows that itself. */
  headphonesShown: z.boolean().optional(),
  /** A layer that just finished recording (sent once). */
  finished: LooperLayerSchema.optional(),
  /** Why something stopped by itself, in plain words. */
  stopped: z.string().max(200).optional(),
});
export type LooperState = z.infer<typeof LooperStateSchema>;

export const LOOPER_EMPTY: LooperState = {
  status: "empty",
  length: 0,
  bars: null,
  beatsPerBar: null,
  bpm: null,
  start: null,
  position: 0,
  pass: 0,
  speed: 1,
  reverse: false,
  volume: 1,
  layers: [],
  redo: 0,
  recording: null,
  level: 0,
  monitoring: false,
  input: {
    source: "microphone",
    deviceId: "",
    label: "Microphone",
    permission: "unknown",
    channel: 0,
    channels: 0,
  },
};

/** What `sources` tells the tool: whether the microphone is allowed, and the inputs it can use. */
export interface LooperSources {
  permission: "granted" | "prompt" | "denied" | "unknown";
  devices: { id: string; label: string }[];
  /** This browser can open MIDI keyboards. */
  midi: boolean;
  source: "microphone" | "midi";
  deviceId: string;
}

/**
 * A free loop's length rounded to the tempo: whole beats or bars (at least one), or as played.
 * Never shorter than LOOPER_LIMITS.minSeconds nor longer than maxSeconds.
 */
export function quantizeLoopLength(
  seconds: number,
  options: {
    bpm?: number | null;
    beatsPerBar?: number | null;
    quantize?: "beat" | "bar" | "none";
  },
): { seconds: number; bars: number | null } {
  const clamp = (value: number) =>
    Math.min(
      LOOPER_LIMITS.maxSeconds,
      Math.max(LOOPER_LIMITS.minSeconds, value),
    );
  const mode = options.quantize ?? (options.bpm ? "beat" : "none");
  if (mode === "none" || !options.bpm)
    return { seconds: clamp(seconds), bars: null };
  const beat = 60 / options.bpm;
  const perBar = options.beatsPerBar ?? 4;
  const unit = mode === "bar" ? beat * perBar : beat;
  let units = Math.max(1, Math.round(seconds / unit));
  while (units > 1 && units * unit > LOOPER_LIMITS.maxSeconds) units -= 1;
  const length = clamp(units * unit);
  return {
    seconds: length,
    bars: Math.round((length / (beat * perBar)) * 1000) / 1000,
  };
}

/** Seconds of a loop set in bars. */
export function barsToSeconds(
  bars: number,
  bpm: number,
  beatsPerBar: number,
): number {
  return (bars * beatsPerBar * 60) / bpm;
}
