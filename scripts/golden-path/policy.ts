/**
 * Which requests the after-deploy check lets a page make. It runs against the live site and must only read:
 * no sign-in, no writes, no visit counted. So it is an allowlist: the site and the sandbox, GET and HEAD
 * only. Everything else (Firestore, sign-in, the free-builds Worker, analytics, forms, any POST) is refused
 * before it leaves this computer. The video page also needs YouTube's player, which is not ours to protect.
 */
export interface Targets {
  /** The app's origin, e.g. https://practicelabmusic.com. */
  site: string;
  /** The tool sandbox's origin. */
  sandbox: string;
}

/** Hosts YouTube's embedded player loads from (and their subdomains). */
const YOUTUBE = [
  "youtube.com",
  "youtube-nocookie.com",
  "ytimg.com",
  "googlevideo.com",
  "ggpht.com",
];

export function isYouTube(url: URL): boolean {
  return (
    url.protocol === "https:" &&
    YOUTUBE.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
    )
  );
}

export function allowRequest(
  request: { url: string; method: string },
  targets: Targets,
  { youtube = false } = {},
): boolean {
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return false;
  }
  // Bytes already in the page.
  if (url.protocol === "data:" || url.protocol === "blob:") return true;
  const reads = request.method === "GET" || request.method === "HEAD";
  if (url.origin === new URL(targets.site).origin) return reads;
  if (url.origin === new URL(targets.sandbox).origin) return reads;
  // The player posts its own playback reports to YouTube; nothing of ours is written by them.
  return youtube && isYouTube(url);
}

/**
 * The tool's own frame, at /run. In Safari a practice page also holds a hidden, empty one at /warm that only
 * downloads the tool's code (apps/web/head-start.js), and it comes first.
 */
export const isToolFrame = (frame: { url(): string }, sandbox: string) =>
  frame.url().startsWith(`${new URL(sandbox).origin}/run`);
