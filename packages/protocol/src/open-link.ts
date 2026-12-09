import "./zod-config";
import { z } from "zod";
import { youtubeVideoId } from "./youtube";

/**
 * lab.openLink: a tool that offers videos asks the app to open a video site's search or a video in a
 * new tab (tools can't open windows themselves: their frame is sandboxed without popups). Only these
 * addresses, rebuilt from their known parts, and only right after a press in the tool.
 */
export const LinkOpenRequestSchema = z.object({ url: z.string().max(2048) });
export type LinkOpenRequest = z.infer<typeof LinkOpenRequestSchema>;

export type OpenableLink = { url: string; provider: "youtube" | "tiktok" };

const YOUTUBE = ["youtube.com", "www.youtube.com", "m.youtube.com"];
const TIKTOK = ["tiktok.com", "www.tiktok.com"];

/** The safe, rebuilt address for a YouTube or TikTok search or video link, or null for anything else. */
export function openableLink(raw: string): OpenableLink | null {
  if (typeof raw !== "string" || raw.length > 2048) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password)
    return null;
  const host = url.hostname.toLowerCase();
  if (YOUTUBE.includes(host) && url.pathname === "/results") {
    const query = (
      url.searchParams.get("search_query") ??
      url.searchParams.get("q") ??
      ""
    ).trim();
    if (!query || query.length > 200) return null;
    return {
      url: `https://www.youtube.com/results?${new URLSearchParams({ search_query: query })}`,
      provider: "youtube",
    };
  }
  const id =
    YOUTUBE.includes(host) || host === "youtu.be"
      ? youtubeVideoId(url.href)
      : null;
  if (id)
    return {
      url: `https://www.youtube.com/watch?v=${id}`,
      provider: "youtube",
    };
  if (TIKTOK.includes(host)) {
    if (url.pathname === "/search" || url.pathname === "/search/video") {
      const query = (url.searchParams.get("q") ?? "").trim();
      if (!query || query.length > 200) return null;
      return {
        url: `https://www.tiktok.com/search?${new URLSearchParams({ q: query })}`,
        provider: "tiktok",
      };
    }
    const video = /^\/(@[\w.-]{1,64})\/video\/(\d{5,25})\/?$/.exec(
      url.pathname,
    );
    if (video)
      return {
        url: `https://www.tiktok.com/${video[1]}/video/${video[2]}`,
        provider: "tiktok",
      };
  }
  return null;
}

/** Whether a tool with these manifest permissions may open this provider's links. */
export function mayOpenLink(
  permissions: readonly string[],
  provider: OpenableLink["provider"],
): boolean {
  return (
    permissions.includes("video") ||
    (provider === "youtube" && permissions.includes("youtube"))
  );
}
