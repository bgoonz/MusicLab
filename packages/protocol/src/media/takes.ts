import "../zod-config";
import { z } from "zod";

/**
 * lab.takes: record the musician playing and listen back. The app records (the tool asks it to
 * start and stop), keeps every take on this device in its own storage, shows a recording indicator
 * the tool can't hide, and plays takes back in its own player. The tool gets each take's details,
 * a rough waveform and the player's position, never the audio. Needs "record" in the manifest.
 */

export const TAKES_LIMITS = {
  /** Longest take, in seconds; a recording stops by itself here. */
  maxSeconds: 600,
  /** How long a take may run when the tool doesn't say. */
  defaultSeconds: 300,
  /** Largest take the app keeps; recording stops when it gets this big. */
  maxBytes: 25_000_000,
  /** Takes on this device, across every tool; the app refuses to record more until some are deleted. */
  maxCount: 60,
  /** All takes on this device together. */
  maxTotalBytes: 300_000_000,
  /** A tool's own data kept with a take (a pitch trace, a match result), as JSON. */
  dataBytes: 50_000,
  /** How far ahead a take may be scheduled to begin (a count-in), in milliseconds. */
  maxLeadMs: 30_000,
  /** Shortest and longest lab.takes.listen, in seconds. */
  listenMin: 0.5,
  listenMax: 10,
  /** Points in a take's waveform (peaks). */
  peaks: 200,
} as const;

export const TakeIdSchema = z.string().regex(/^take-[A-Za-z0-9-]{4,40}$/);
export const TakeNameSchema = z.string().trim().min(1).max(60);
export const TakeNoteSchema = z.string().max(300);

/** Bytes of a value as JSON (Infinity when it can't be encoded). messages.ts imports this file, so not shared. */
function jsonBytes(value: unknown): number {
  try {
    const encoded = JSON.stringify(value);
    return encoded === undefined
      ? Infinity
      : new TextEncoder().encode(encoded).length;
  } catch {
    return Infinity;
  }
}

/** A take's own data from the tool: anything JSON, at most TAKES_LIMITS.dataBytes. */
export const TakeDataSchema = z
  .unknown()
  .refine(
    (value) => value === null || jsonBytes(value) <= TAKES_LIMITS.dataBytes,
    {
      message: `Take data must be JSON of at most ${TAKES_LIMITS.dataBytes} bytes.`,
    },
  );

/** What a tool learns about a take: never the audio. */
export const TakeSummarySchema = z.object({
  id: TakeIdSchema,
  name: z.string().max(60),
  note: TakeNoteSchema,
  createdAt: z.number(),
  /** Seconds, from the take's start (after any count-in). */
  duration: z.number().min(0),
  /** The bar the take started on, when the tool said. */
  startBar: z.number().int().min(-8).max(100_000).nullable(),
  /** The tempo it was played at, when the tool said. */
  bpm: z.number().min(10).max(400).nullable(),
  /** Speed of the reference recording (lab.media) while recording; 1 without one. */
  rate: z.number().min(0.25).max(2),
  /** Where in the reference recording the take started (seconds), or null when there wasn't one. */
  refStart: z.number().min(0).nullable(),
  /** The title of the tool that recorded it. */
  tool: z.string().max(80),
  /** Whether this tool recorded it (only those can be renamed, noted or removed by the tool). */
  mine: z.boolean(),
});
export type TakeSummary = z.infer<typeof TakeSummarySchema>;

const wallMs = z.number().finite().min(0);
const seconds = z.number().min(0).max(86_400);

export const TakesRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("record"),
    /** When the take's music begins, as wall-clock ms (the SDK converts lab.clock times); now when left out. */
    startAt: wallMs.optional(),
    name: TakeNameSchema.optional(),
    startBar: z.number().int().min(-8).max(100_000).optional(),
    bpm: z.number().min(10).max(400).optional(),
    maxSeconds: z.number().min(1).max(TAKES_LIMITS.maxSeconds).optional(),
    /** Start the reference recording (lab.media) from its loop start, together with the take. */
    withReference: z.boolean().optional(),
  }),
  /** Stop recording (resolves to the new take) or playing. */
  z.object({ action: z.literal("stop") }),
  z.object({
    action: z.literal("play"),
    id: TakeIdSchema,
    /** Seconds into the take's music (after its count-in). */
    from: seconds.optional(),
    /** When to start, as wall-clock ms; now when left out. */
    startAt: wallMs.optional(),
    /** Play the reference recording (lab.media) along, lined up with the take. */
    withReference: z.boolean().optional(),
    /** 0–1. */
    volume: z.number().min(0).max(1).optional(),
  }),
  /** This tool's takes, or every take on the device with `all` (not for community tools). */
  z.object({ action: z.literal("list"), all: z.boolean().optional() }),
  /** One take with the tool's own data. */
  z.object({ action: z.literal("get"), id: TakeIdSchema }),
  z.object({ action: z.literal("peaks"), id: TakeIdSchema }),
  z.object({
    action: z.literal("rename"),
    id: TakeIdSchema,
    name: TakeNameSchema,
  }),
  z.object({
    action: z.literal("note"),
    id: TakeIdSchema,
    note: TakeNoteSchema,
  }),
  z.object({
    action: z.literal("data"),
    id: TakeIdSchema,
    data: TakeDataSchema,
  }),
  /** The app asks the musician first. */
  z.object({ action: z.literal("remove"), id: TakeIdSchema }),
  /** Save the take as a file; the app asks the musician first. */
  z.object({ action: z.literal("save"), id: TakeIdSchema }),
  /**
   * Listen to the microphone for `seconds` and return the notes heard (a Transcription), times from
   * the listen's start. Nothing is kept: no take, no audio. Needs a press, like record.
   */
  z.object({
    action: z.literal("listen"),
    seconds: z.number().min(TAKES_LIMITS.listenMin).max(TAKES_LIMITS.listenMax),
  }),
  /** The notes in the take (or seconds `from`–`to` of its music), heard by the app; never the audio. */
  z.object({
    action: z.literal("transcribe"),
    id: TakeIdSchema,
    from: seconds.optional(),
    to: seconds.optional(),
  }),
]);
export type TakesRequest = z.infer<typeof TakesRequestSchema>;
export type TakesAction = TakesRequest["action"];

/** The app's recorder and player, sent to the tool as it changes. */
export const TakesStateSchema = z.object({
  /** "waiting": the microphone is open and the take begins at its start time (a count-in). */
  status: z.enum(["idle", "waiting", "recording", "playing"]),
  /** The take being recorded or played; null while listening (lab.takes.listen keeps nothing). */
  take: TakeIdSchema.nullable(),
  /** Seconds into the take's music (negative while waiting). */
  time: z.number().min(-60).max(86_400),
  /** How many takes this tool has on the device. */
  count: z.number().int().min(0).max(10_000),
  /** A take that just finished recording (sent once). */
  finished: TakeSummarySchema.optional(),
  /** Why recording or playing stopped by itself, in plain words. */
  stopped: z.string().max(200).optional(),
});
export type TakesState = z.infer<typeof TakesStateSchema>;

export const TAKES_IDLE: TakesState = {
  status: "idle",
  take: null,
  time: 0,
  count: 0,
};

/** "Take 3": the name a new take gets when the tool doesn't give one. */
export function nextTakeName(existing: readonly { name: string }[]): string {
  let highest = 0;
  for (const { name } of existing) {
    const match = /^Take (\d+)$/.exec(name);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `Take ${Math.max(highest, existing.length) + 1}`;
}

/**
 * Whether one more take fits on the device: count and total size. Returns the reason in plain
 * words when it doesn't.
 */
export function takesRoom(
  existing: readonly { bytes: number }[],
): { ok: true } | { ok: false; error: string } {
  if (existing.length >= TAKES_LIMITS.maxCount) {
    return {
      ok: false,
      error: `There are ${TAKES_LIMITS.maxCount} takes on this device. Delete some before recording more.`,
    };
  }
  const total = existing.reduce((sum, take) => sum + take.bytes, 0);
  if (total + TAKES_LIMITS.maxBytes > TAKES_LIMITS.maxTotalBytes) {
    return {
      ok: false,
      error: `Takes on this device use ${Math.round(total / 1_000_000)} MB, near the ${TAKES_LIMITS.maxTotalBytes / 1_000_000} MB limit. Delete some before recording more.`,
    };
  }
  return { ok: true };
}

/** The extension for a recorded take's media type ("audio/webm;codecs=opus" → "webm"). */
export function takeExtension(mime: string): string {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (
    type === "audio/mp4" ||
    type === "video/mp4" ||
    type === "audio/x-m4a" ||
    type === "audio/aac"
  )
    return "m4a";
  if (type === "audio/ogg") return "ogg";
  if (type === "audio/wav" || type === "audio/wave") return "wav";
  return "webm";
}
