import "../zod-config";
import { z } from "zod";
import { youtubeVideoId } from "./youtube";
import { MARKER_CONTROLS, MarkersSchema } from "./media";

/**
 * lab.video: a video from YouTube, TikTok, Facebook or Instagram, played by that site's own
 * embedded player in the app (never downloaded or copied). The player runs in its own page on the
 * sandbox origin; the tool offers a video, controls it where the site allows, and hears its state.
 */

export const VIDEO_PROVIDERS = [
  "youtube",
  "tiktok",
  "facebook",
  "instagram",
] as const;
export type VideoProvider = (typeof VIDEO_PROVIDERS)[number];

export const VIDEO_PROVIDER_NAMES: Record<VideoProvider, string> = {
  youtube: "YouTube",
  tiktok: "TikTok",
  facebook: "Facebook",
  instagram: "Instagram",
};

/** What each site's embedded player lets another page do. */
export interface VideoCapabilities {
  /** Play, pause and jump to a time from the tool. */
  control: boolean;
  /** Loop a passage (start, end, repeat, a gap between repeats). */
  loop: boolean;
  /** Change the speed. */
  rate: boolean;
  /** Report the current time and whether it's playing. */
  state: boolean;
}

export const VIDEO_CAPABILITIES: Record<VideoProvider, VideoCapabilities> =
  Object.freeze({
    youtube: Object.freeze({
      control: true,
      loop: true,
      rate: true,
      state: true,
    }),
    tiktok: Object.freeze({
      control: true,
      loop: true,
      rate: false,
      state: true,
    }),
    facebook: Object.freeze({
      control: true,
      loop: true,
      rate: false,
      state: true,
    }),
    instagram: Object.freeze({
      control: false,
      loop: false,
      rate: false,
      state: false,
    }),
  });

const digits = z.string().regex(/^\d{5,25}$/);
const shortcode = z.string().regex(/^[A-Za-z0-9_-]{5,64}$/);
const facebookName = z.string().regex(/^[A-Za-z0-9.\-_]{1,100}$/);

export const VideoSourceSchema = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("youtube"),
    id: z
      .string()
      .length(11)
      .regex(/^[A-Za-z0-9_-]+$/),
  }),
  z.object({ provider: z.literal("tiktok"), id: digits }),
  z.object({
    provider: z.literal("instagram"),
    id: shortcode,
    kind: z.enum(["p", "reel"]),
  }),
  z.object({
    provider: z.literal("facebook"),
    id: digits,
    /** The page or person that posted it, for /{owner}/videos/{id} links. */
    owner: facebookName.optional(),
    kind: z.enum(["video", "reel", "watch"]),
  }),
]);
export type VideoSource = z.infer<typeof VideoSourceSchema>;

const seconds = z.number().min(0).max(86_400);
export const VIDEO_RATES = { min: 0.25, max: 2 } as const;
const rate = z.number().min(VIDEO_RATES.min).max(VIDEO_RATES.max);
const gap = z.number().min(0).max(10);

export const VideoOptionsSchema = z.object({
  start: seconds.optional(),
  end: seconds.optional(),
  loop: z.boolean().optional(),
  /** Starting speed; only YouTube can change it (to the speeds it offers). */
  rate: rate.optional(),
  /** Seconds of silence before each repeat, to reset hands or breathe. */
  gap: gap.optional(),
});
export type VideoOptions = z.infer<typeof VideoOptionsSchema>;

export const VideoSchema = VideoOptionsSchema.extend({
  source: VideoSourceSchema,
}).refine(({ start = 0, end }) => end === undefined || end > start, {
  message: "end must be after start",
});
export type Video = z.infer<typeof VideoSchema>;

export const VideoRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("show"),
    video: VideoSchema,
    /**
     * Load the player now, without the musician pressing "Load … video": the tool asks this when the
     * musician has just pasted or typed a link. The app honours it only right after a press or typing
     * in the tool (as for lab.openLink); otherwise the Load button is shown as usual.
     */
    load: z.boolean().optional(),
  }),
  z.object({ action: z.literal("hide") }),
]);

const playerSettings = {
  start: seconds.optional(),
  end: seconds.nullable().optional(),
  loop: z.boolean().optional(),
  rate: rate.optional(),
  gap: gap.optional(),
};
const PLAYER_CONTROLS = [
  z.object({ action: z.literal("play") }),
  z.object({ action: z.literal("pause") }),
  z.object({ action: z.literal("seek"), time: seconds }),
  z.object({
    action: z.literal("range"),
    start: seconds,
    end: seconds.nullable(),
  }),
  z.object({ action: z.literal("loop"), loop: z.boolean() }),
  z.object({ action: z.literal("rate"), rate }),
  z.object({ action: z.literal("gap"), gap }),
] as const;

/** What the app asks of the site's player page (markers stay in the app). */
export const VideoPlayerControlSchema = z.discriminatedUnion("action", [
  ...PLAYER_CONTROLS,
  /** Several settings in one request. */
  z.object({ action: z.literal("set"), settings: z.object(playerSettings) }),
]);
export type VideoPlayerControl = z.infer<typeof VideoPlayerControlSchema>;

/** What a tool asks of lab.video: the player's controls plus markers and named loops. */
export const VideoControlSchema = z.discriminatedUnion("action", [
  ...PLAYER_CONTROLS,
  /** Several settings in one request; `markers` replaces every marker on the video. */
  z.object({
    action: z.literal("set"),
    settings: z.object({
      ...playerSettings,
      markers: MarkersSchema.optional(),
    }),
  }),
  ...MARKER_CONTROLS,
]);
export type VideoControl = z.infer<typeof VideoControlSchema>;

/** What a player page reports about its player. */
export const VideoPlaybackSchema = z.object({
  provider: z.enum(VIDEO_PROVIDERS),
  /** The musician loaded the player and the site said it's ready. */
  loaded: z.boolean(),
  playing: z.boolean(),
  time: seconds,
  duration: seconds,
  rate,
  start: seconds,
  /** Where the passage ends; null plays to the end of the video. */
  end: seconds.nullable(),
  loop: z.boolean(),
  gap,
  /** Times the passage has finished since the player loaded. */
  passes: z.number().int().min(0).max(1_000_000),
  /** A problem the site reported, in plain words. */
  error: z.string().max(300).optional(),
});
export type VideoPlayback = z.infer<typeof VideoPlaybackSchema>;

/** What a tool hears: the player's state plus the video's markers (saved on this device per video). */
export const VideoStateSchema = VideoPlaybackSchema.extend({
  markers: MarkersSchema.default([]),
});
export type VideoState = z.infer<typeof VideoStateSchema>;

/** Which video markers are saved under: its site and id. */
export function videoMarkerKey(source: VideoSource): string {
  return `${source.provider}:${source.id}`;
}

/** The app talking to a player page (sandbox origin). "hello" tells the page where to send state. */
export const VideoPlayerCommandSchema = z.object({
  type: z.literal("lab-video-command"),
  command: z.union([
    z.object({ action: z.literal("hello") }),
    VideoPlayerControlSchema,
  ]),
});
/** A player page telling the app what its player is doing. */
export const VideoPlayerStateSchema = z.object({
  type: z.literal("lab-video-state"),
  state: VideoPlaybackSchema,
});
/** A player page passing on Escape, pressed while its controls had focus (the app's keys can't hear it). */
export const VideoPlayerKeySchema = z.object({
  type: z.literal("lab-video-key"),
  key: z.literal("Escape"),
});

export type VideoLinkResult =
  { ok: true; source: VideoSource } | { ok: false; error: string };

const SHORT_LINK =
  "That's a short link, which can't be read without opening it. Open it in your browser and copy the full address.";

/**
 * Read a video link from YouTube, TikTok, Facebook or Instagram, locally (no lookup is made).
 * Accepts an 11-character YouTube ID too. Returns a plain-language reason when it can't.
 */
export function readVideoLink(link: string): VideoLinkResult {
  const fail = (error: string): VideoLinkResult => ({ ok: false, error });
  if (typeof link !== "string" || !link.trim())
    return fail(
      "Paste a link to a YouTube, TikTok, Facebook or Instagram video.",
    );
  if (link.length > 2048) return fail("That link is too long.");
  // A share sheet may copy words around the link ("Watch this! https://youtu.be/…"): use the link alone.
  const value = /\s/.test(link.trim())
    ? (/https?:\/\/\S+/i.exec(link)?.[0] ?? link.trim())
    : link.trim();
  const youtube = youtubeVideoId(value);
  if (youtube)
    return { ok: true, source: { provider: "youtube", id: youtube } };

  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return fail(
      "That isn't a link. Copy the video's address from your browser or the app's Share button.",
    );
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return fail("Use an https link.");
  if (url.port || url.username || url.password)
    return fail("That link isn't a video address.");
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);
  const valid = (source: unknown): VideoLinkResult => {
    const parsed = VideoSourceSchema.safeParse(source);
    return parsed.success
      ? { ok: true, source: parsed.data }
      : fail("That link doesn't point to one video.");
  };

  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    if (
      host === "vm.tiktok.com" ||
      host === "vt.tiktok.com" ||
      parts[0] === "t"
    )
      return fail(SHORT_LINK);
    // /@user/video/{id}, /embed/v2/{id}, /player/v1/{id}, /v/{id}.html
    const at = parts.findIndex((part) => part === "video");
    if (parts[0]?.startsWith("@") && at === 1 && parts[2])
      return valid({ provider: "tiktok", id: parts[2] });
    if (parts[0] === "embed" && parts.length >= 2)
      return valid({ provider: "tiktok", id: parts.at(-1) });
    if (parts[0] === "player" && parts[1] === "v1" && parts[2])
      return valid({ provider: "tiktok", id: parts[2] });
    if (parts[0] === "v" && parts[1])
      return valid({ provider: "tiktok", id: parts[1].replace(/\.html$/, "") });
    if (parts[0]?.startsWith("@") && parts[1] === "photo")
      return fail("TikTok photo posts can't be looped. Use a video post.");
    return fail("Use the link to one TikTok video (tiktok.com/@name/video/…).");
  }

  if (
    host === "instagram.com" ||
    host === "www.instagram.com" ||
    host === "m.instagram.com"
  ) {
    // /p/{code}, /reel/{code}, /reels/{code}, /tv/{code}, and the same after a /{user}/ prefix.
    const at = parts.findIndex((part) =>
      ["p", "reel", "reels", "tv"].includes(part),
    );
    if (at >= 0 && at <= 1 && parts[at + 1]) {
      const kind = parts[at] === "p" || parts[at] === "tv" ? "p" : "reel";
      return valid({ provider: "instagram", id: parts[at + 1], kind });
    }
    return fail(
      "Use the link to one Instagram post or reel (instagram.com/reel/…).",
    );
  }

  if (host === "fb.watch") return fail(SHORT_LINK);
  if (
    host === "facebook.com" ||
    ["www", "m", "web", "mbasic"].some((sub) => host === `${sub}.facebook.com`)
  ) {
    if (parts[0] === "share") return fail(SHORT_LINK);
    if (parts[0] === "watch") {
      const id = url.searchParams.get("v");
      return id
        ? valid({ provider: "facebook", id, kind: "watch" })
        : fail("Use the link to one Facebook video.");
    }
    if (parts[0] === "reel" && parts[1])
      return valid({ provider: "facebook", id: parts[1], kind: "reel" });
    // /{owner}/videos/{id} or /{owner}/videos/{title}/{id}
    if (parts[1] === "videos" && parts.length >= 3) {
      return valid({
        provider: "facebook",
        id: parts.at(-1),
        owner: parts[0],
        kind: "video",
      });
    }
    if (parts[0] === "video.php" || parts[0] === "video") {
      const id = url.searchParams.get("v");
      return id
        ? valid({ provider: "facebook", id, kind: "watch" })
        : fail("Use the link to one Facebook video.");
    }
    return fail(
      "Use the link to one public Facebook video (facebook.com/…/videos/… or /reel/…).",
    );
  }

  return fail(
    "Paste a link to a YouTube, TikTok, Facebook or Instagram video.",
  );
}

/** The canonical public address of a Facebook video, for its embedded player. */
export function facebookVideoHref(
  source: Extract<VideoSource, { provider: "facebook" }>,
): string {
  if (source.kind === "reel")
    return `https://www.facebook.com/reel/${source.id}/`;
  if (source.kind === "video" && source.owner)
    return `https://www.facebook.com/${source.owner}/videos/${source.id}/`;
  return `https://www.facebook.com/watch/?v=${source.id}`;
}
