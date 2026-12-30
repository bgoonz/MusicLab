import "../zod-config";
import { z } from "zod";
import { youtubeVideoId } from "./youtube";

/**
 * lab.openLink: a tool that offers videos asks the app to open a video site's search or a video in a
 * new tab (tools can't open windows themselves: their frame is sandboxed without popups). Only these
 * addresses, rebuilt from their known parts, and only right after a press in the tool.
 */
export const LinkOpenRequestSchema = z.object({ url: z.string().max(2048) });
export type LinkOpenRequest = z.infer<typeof LinkOpenRequestSchema>;

export type OpenableLink = {
  url: string;
  provider: "youtube" | "tiktok" | "instagram";
};

const YOUTUBE = ["youtube.com", "www.youtube.com", "m.youtube.com"];
const TIKTOK = ["tiktok.com", "www.tiktok.com"];
const INSTAGRAM = ["instagram.com", "www.instagram.com"];

/**
 * Whether an https link goes to one of these video sites. The phone apps hand such a link to the system,
 * so the site's own app opens it when installed. This only picks how a link the app already shows is
 * opened; what a tool may ask to open is openableLink's narrower list.
 */
export function isVideoSite(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password)
    return false;
  const host = url.hostname.toLowerCase();
  return (
    host === "youtu.be" ||
    YOUTUBE.includes(host) ||
    TIKTOK.includes(host) ||
    INSTAGRAM.includes(host)
  );
}

/** The safe, rebuilt address for a YouTube, TikTok or Instagram search or video link, or null for anything else. */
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
  if (INSTAGRAM.includes(host)) return instagramLink(url);
  return null;
}

function instagramLink(url: URL): OpenableLink | null {
  const rebuilt = (path: string): OpenableLink => ({
    url: `https://www.instagram.com/${path}`,
    provider: "instagram",
  });
  if (/^\/explore\/search\/keyword\/?$/.test(url.pathname)) {
    const query = (url.searchParams.get("q") ?? "").trim();
    if (!query || query.length > 200) return null;
    return rebuilt(
      `explore/search/keyword/?${new URLSearchParams({ q: query })}`,
    );
  }
  const tag = /^\/explore\/tags\/([^/]+)\/?$/.exec(url.pathname);
  if (tag) {
    let name: string;
    try {
      name = decodeURIComponent(tag[1]!);
    } catch {
      return null;
    }
    return /^[\p{L}\p{M}\p{N}_]{1,100}$/u.test(name)
      ? rebuilt(`explore/tags/${encodeURIComponent(name)}/`)
      : null;
  }
  const video = /^\/(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,64})\/?$/.exec(
    url.pathname,
  );
  if (video)
    return rebuilt(`${video[1] === "reels" ? "reel" : video[1]}/${video[2]}/`);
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
