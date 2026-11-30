import "./zod-config";
import { z } from "zod";

const VideoIdSchema = z.string().length(11).refine((id) => !/[^A-Za-z0-9_-]/.test(id));
const SecondsSchema = z.number().min(0).max(86_400);

export const YouTubeVideoSchema = z.object({
  videoId: VideoIdSchema,
  start: SecondsSchema.optional(),
  end: SecondsSchema.optional(),
  loop: z.boolean().optional(),
  rate: z.number().positive().max(16).optional(),
}).refine(({ start = 0, end }) => end === undefined || end > start);
export type YouTubeVideo = z.infer<typeof YouTubeVideoSchema>;

export const YouTubeRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("show"), video: YouTubeVideoSchema }),
  z.object({ action: z.literal("hide") }),
]);

/** Parse an ID or a supported YouTube link locally. No lookup is made. */
export function youtubeVideoId(source: string): string | null {
  if (typeof source !== "string" || source.length > 2048) return null;
  const value = source.trim();
  if (VideoIdSchema.safeParse(value).success) return value;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;

  const host = url.hostname;
  let id: string | null = null;
  if (host === "youtu.be") {
    id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  } else if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
    id = url.pathname === "/watch"
      ? url.searchParams.get("v")
      : /^\/(?:embed|shorts|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  } else if (["youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
    id = /^\/embed\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  }
  return VideoIdSchema.safeParse(id).success ? id : null;
}
