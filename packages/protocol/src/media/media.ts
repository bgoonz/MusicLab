import "../zod-config";
import {
  MediaStemsSchema,
  STEM_PARTS,
  STEM_PEAKS,
  StemLevelsSchema,
} from "./stems";
import { MEDIA_PART_INSTRUMENTS } from "./transcribe";
import { z } from "zod";
import {
  AudioControlSchema,
  AudioOfferSchema,
  AudioStateSchema,
  type AudioState,
} from "./audio";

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

/**
 * What the app does at once after a press in the tool (MediaOffer.open): open the file chooser, start
 * recording the microphone, list the musician's saved recordings, or record the sound of a video link.
 */
export const MEDIA_OPENS = ["file", "record", "saved", "link"] as const;
export type MediaOpen = (typeof MEDIA_OPENS)[number];
/** The longest video link a tool may hand over (MediaOffer.link). */
export const MEDIA_LINK_MAX = 300;

const rate = z.number().min(0.25).max(2);
const transpose = z.number().int().min(-MEDIA_TRANSPOSE).max(MEDIA_TRANSPOSE);
const gap = z.number().min(0).max(10);

/** Speed up a little after each finished pass, from `from` to `to`. */
export const MediaTrainerSchema = z
  .object({
    from: rate,
    to: rate,
    step: z.number().min(0.01).max(0.5),
  })
  .refine(({ from, to }) => to >= from, {
    message: "to must be at least from",
  });
export type MediaTrainer = z.infer<typeof MediaTrainerSchema>;

export const MediaOfferSchema = AudioOfferSchema.extend({
  /** Which files to ask for. */
  kind: z.enum(MEDIA_KINDS).optional(),
  transpose: transpose.optional(),
  focus: z.enum(MEDIA_FOCUS).optional(),
  gap: gap.optional(),
  trainer: MediaTrainerSchema.optional(),
  mirror: z.boolean().optional(),
  /**
   * Offer "Record yourself" beside opening a file: the app records the microphone and opens the
   * recording in the player (its state then says `recorded`). Hosts from before it show only Open.
   */
  record: z.boolean().optional(),
  /**
   * Offer to separate the song into stems (vocals, drums, bass, other) when the app can. The song
   * leaves the device for that, so it goes only on the musician's press. Hosts from before it ignore this.
   */
  stems: z.boolean().optional(),
  /**
   * What to do at once, when the offer comes from a press in the tool: "file" opens the file chooser,
   * "record" starts recording the microphone, "saved" lists the musician's saved recordings (the tool
   * never sees the list) and "link" records the sound of the video at `link`. Without a press (an offer
   * as the tool loads) the player shows as before. Absent: a press opens the file chooser when no file
   * is open and `record` isn't set. Hosts from before it ignore it (lab.media.canOpen is false there).
   */
  open: z.enum(MEDIA_OPENS).optional(),
  /** A YouTube link, with open "link". */
  link: z.string().trim().min(1).max(MEDIA_LINK_MAX).optional(),
  /**
   * The tool has its own Play, position and Open buttons: once a file is open the player keeps on the
   * page only what a tool can't show (a video's picture, the player's own messages, a recording under
   * way, a sign-in or purchase the musician must make). Offer again without it to show every control.
   * Hosts from before it ignore it and show the whole player.
   */
  compact: z.boolean().optional(),
});
export type MediaOffer = z.infer<typeof MediaOfferSchema>;

export const MediaRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("show"), offer: MediaOfferSchema }),
  z.object({ action: z.literal("hide") }),
]);

const seconds = z.number().min(0).max(86_400);

// ---------- markers and named loops (shared with lab.video) ----------

/** At most this many markers on one recording or video. */
export const MARKERS_MAX = 100;
export const MarkerIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
export const MarkerNameSchema = z.string().trim().min(1).max(60);
/**
 * A named point in a recording or video ("Verse 2", "Solo"). Markers belong to the recording, not
 * the tool: the app saves them on this device (a file by its name, size and length; a video by its
 * site and id), so every tool that opens the same recording sees them.
 */
export const MarkerSchema = z.object({
  id: MarkerIdSchema,
  time: seconds,
  name: MarkerNameSchema,
});
export type Marker = z.infer<typeof MarkerSchema>;
export type MediaMarker = Marker;
export const MarkersSchema = z.array(MarkerSchema).max(MARKERS_MAX);
/** A marker's id or name (for remove and rename). */
const markerRef = z.string().min(1).max(60);
/** A marker's id or name, or a time in seconds (for loops). */
const loopPoint = z.union([markerRef, seconds]);

/** Marker commands, the same for lab.media and lab.video. */
export const MARKER_CONTROLS = [
  z.object({ action: z.literal("marker-add"), marker: MarkerSchema }),
  z.object({ action: z.literal("marker-remove"), marker: markerRef }),
  z.object({
    action: z.literal("marker-rename"),
    marker: markerRef,
    name: MarkerNameSchema,
  }),
  /** Loop from one marker (or time) to another; `to` null loops to the next marker, or the end. */
  z.object({
    action: z.literal("loop-between"),
    from: loopPoint,
    to: loopPoint.nullable(),
  }),
] as const;
export const MarkerControlSchema = z.discriminatedUnion("action", [
  ...MARKER_CONTROLS,
]);
export type MarkerControl = z.infer<typeof MarkerControlSchema>;

/** An id for a marker added by a tool or by hand: "m" and ten characters, as MarkerIdSchema allows. */
export function newMarkerId(): string {
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `m${random}`;
}

/** Find a marker by id, then by name (ignoring case). */
export function findMarker(
  markers: readonly Marker[],
  ref: string,
): Marker | undefined {
  const lower = ref.trim().toLowerCase();
  return (
    markers.find((m) => m.id === ref) ??
    markers.find((m) => m.name.toLowerCase() === lower)
  );
}

/** Markers in time order, ids unique (a later duplicate replaces an earlier one), at most MARKERS_MAX. */
export function tidyMarkers(
  markers: readonly Marker[],
  duration = Infinity,
): Marker[] {
  const byId = new Map<string, Marker>();
  for (const marker of markers)
    byId.set(marker.id, {
      id: marker.id,
      time: Math.min(marker.time, duration > 0 ? duration : Infinity),
      name: marker.name,
    });
  return [...byId.values()]
    .sort((a, b) => a.time - b.time)
    .slice(0, MARKERS_MAX);
}

/** Apply an add, remove or rename to a list of markers; returns the same list when nothing changes. */
export function applyMarkerControl(
  markers: readonly Marker[],
  command: MarkerControl,
  duration = Infinity,
): readonly Marker[] {
  switch (command.action) {
    case "marker-add":
      if (
        markers.length >= MARKERS_MAX &&
        !markers.some((m) => m.id === command.marker.id)
      )
        return markers;
      return tidyMarkers([...markers, command.marker], duration);
    case "marker-remove": {
      const found = findMarker(markers, command.marker);
      return found ? markers.filter((m) => m !== found) : markers;
    }
    case "marker-rename": {
      const found = findMarker(markers, command.marker);
      return found
        ? markers.map((m) => (m === found ? { ...m, name: command.name } : m))
        : markers;
    }
    case "loop-between":
      return markers;
  }
}

/**
 * The passage a named loop covers: from a marker (or time) to another, or to the next marker after
 * it (or the end) when `to` is null. Either order works. Null when a marker isn't found or the
 * passage would be empty.
 */
export function markerLoop(
  markers: readonly Marker[],
  from: string | number,
  to: string | number | null,
  duration: number,
): { start: number; end: number } | null {
  const at = (point: string | number) =>
    typeof point === "number" ? point : findMarker(markers, point)?.time;
  const a = at(from);
  if (a === undefined) return null;
  let b: number | undefined;
  if (to === null)
    b =
      markers.find((m) => m.time > a + 0.05)?.time ??
      (duration > 0 ? duration : undefined);
  else b = at(to);
  if (b === undefined) return null;
  const limit = duration > 0 ? duration : Infinity;
  const start = Math.min(a, b, limit);
  const end = Math.min(Math.max(a, b), limit);
  return end - start >= 0.05 ? { start, end } : null;
}

/** Several settings in one request, so a tool can set up a drill without many round trips. */
export const MediaSettingsSchema = z
  .object({
    start: seconds.optional(),
    end: seconds.optional(),
    loop: z.boolean().optional(),
    rate: rate.optional(),
    transpose: transpose.optional(),
    focus: z.enum(MEDIA_FOCUS).optional(),
    gap: gap.optional(),
    trainer: MediaTrainerSchema.nullable().optional(),
    mirror: z.boolean().optional(),
    /** Replace every marker on the recording at once (one request instead of one per marker). */
    markers: MarkersSchema.optional(),
    /** How loud each stem plays once the song is separated (0–1); ignored until then. */
    stems: StemLevelsSchema.optional(),
  })
  .refine(
    ({ start, end }) => start === undefined || end === undefined || end > start,
    { message: "end must be after start" },
  );
export type MediaSettings = z.infer<typeof MediaSettingsSchema>;

export const MediaControlSchema = z.union([
  AudioControlSchema,
  z.object({ action: z.literal("set"), settings: MediaSettingsSchema }),
  z.object({ action: z.literal("transpose"), semitones: transpose }),
  z.object({ action: z.literal("focus"), focus: z.enum(MEDIA_FOCUS) }),
  z.object({ action: z.literal("gap"), gap }),
  z.object({
    action: z.literal("trainer"),
    trainer: MediaTrainerSchema.nullable(),
  }),
  z.object({ action: z.literal("mirror"), mirror: z.boolean() }),
  /**
   * Separate the song into stems: at once in the app's own templates when the musician just pressed in
   * the tool and can (a free song left today); otherwise the player opens its
   * Instruments to ask or say why.
   */
  z.object({ action: z.literal("separate") }),
  /**
   * Save one part of a separated song to the musician's device, as the app keeps it (an .m4a), named
   * "<song> - <Part>". Only from a press in the tool, and only where the stems state lists `parts`.
   */
  z.object({ action: z.literal("save-stem"), stem: z.enum(STEM_PARTS) }),
  /** Open Settings' list of the separated songs on this device. Only from a press in the tool. */
  z.object({ action: z.literal("stored-songs") }),
  /** Stop the recording running in the player (open "record" or "link"); it opens in the player. */
  z.object({ action: z.literal("stop-recording") }),
  ...MARKER_CONTROLS,
]);
export type MediaControl = z.infer<typeof MediaControlSchema>;

const partPeaks = z.array(z.number().min(0).max(1)).max(STEM_PEAKS);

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
  /** Markers on the open recording, in time order (saved on this device with the recording). */
  markers: MarkersSchema.default([]),
  /** The open file is one the musician just recorded in the player (offer `record`). */
  recorded: z.boolean().optional(),
  /** Stems of the open recording; missing in apps from before stems. */
  stems: MediaStemsSchema.optional(),
  /**
   * Each separated part's waveform, as `peaks` is the whole song's: sent once when they are ready (and
   * again only when they change). Hosts from before it leave it out.
   */
  stemPeaks: z
    .object(
      Object.fromEntries(
        STEM_PARTS.map((name) => [name, partPeaks.optional()]),
      ) as Record<(typeof STEM_PARTS)[number], z.ZodOptional<typeof partPeaks>>,
    )
    .optional(),
  /**
   * Where the open recording came from: a file the musician chose, one just recorded in the player, one
   * of their saved recordings, or a video link. A "link" recording is held in memory only (YouTube's
   * terms): the app never saves, separates or exports it, so a tool should hide its own saving and
   * sharing for it. Missing in apps from before it.
   */
  source: z.enum(["file", "recorded", "saved", "link"]).optional(),
  /**
   * The app went on with this song after the musician left (lab.media.carryOn) and has its notes, or is still
   * writing them, for these instruments: they said so then, so the tool needn't ask again. Added 31 December 2026.
   */
  kept: z
    .object({ instruments: z.array(z.enum(MEDIA_PART_INSTRUMENTS)).max(16) })
    .optional(),
  /**
   * A recording running in the player now (open "record": the microphone; "link": a video's sound),
   * and for how long; null when none. Missing in apps from before it.
   */
  recording: z
    .object({
      seconds: z.number().min(0).max(86_400),
      source: z.enum(["microphone", "video"]),
    })
    .nullable()
    .optional(),
});
export type MediaState = z.infer<typeof MediaStateSchema>;

/** The part of a media state an older lab.audio tool understands. */
export function audioStateOf(state: MediaState): AudioState {
  const {
    kind: _kind,
    transpose: _t,
    focus: _f,
    gap: _g,
    trainer: _tr,
    mirror: _m,
    passes: _p,
    markers: _mk,
    recorded: _r,
    recording: _rec,
    source: _src,
    stemPeaks: _sp,
    ...audio
  } = state;
  return audio;
}
