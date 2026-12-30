/**
 * GET /community-image/{publishedId}.jpg: the picture of a published community tool as a real image
 * file, for its page's og:image and structured data (Google search results and link previews can't
 * use the data: URL the app stores). Published tools are public, so the Worker reads
 * community/{id} through Firestore's REST API without credentials, asking only for the `image`
 * field, and Cloudflare's cache keeps the answer for a day.
 */

import { apiFetch } from "@practice-lab/protocol";

/** Published ids as the app makes them: an owner prefix, a dash and the tool's manifest id. */
export const PUBLISHED_ID = /^[a-z0-9][a-z0-9-]{2,100}$/;
const PATH = /^\/community-image\/([a-z0-9-]+)\.jpg$/;
const JPEG = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
/** The app keeps pictures under 400,000 characters (THUMBNAIL_MAX_CHARS); allow nothing bigger. */
const MAX_CHARS = 400_000;

export const isCommunityImagePath = (pathname: string) => PATH.test(pathname);

/** The JPEG bytes in a data: URL, or null if it isn't one we serve. */
export function jpegBytes(dataUrl: unknown): Uint8Array<ArrayBuffer> | null {
  if (typeof dataUrl !== "string" || dataUrl.length > MAX_CHARS) return null;
  const base64 = JPEG.exec(dataUrl)?.[1];
  if (!base64) return null;
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    // A JPEG starts with FF D8.
    return bytes[0] === 0xff && bytes[1] === 0xd8 ? bytes : null;
  } catch {
    return null;
  }
}

interface CacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

export async function communityImage(
  request: Request,
  options: {
    projectId: string;
    fetch?: typeof fetch;
    cache?: CacheLike;
    waitUntil?: (promise: Promise<unknown>) => void;
  },
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD")
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  const id = PATH.exec(new URL(request.url).pathname)?.[1];
  if (!id || !PUBLISHED_ID.test(id))
    return new Response("Not found", { status: 404 });

  // Keyed on the path alone, so a made-up query string can't skip the cache and cost a Firestore read.
  const address = new URL(request.url);
  const cacheKey = new Request(address.origin + address.pathname, {
    method: "GET",
  });
  const cached = await options.cache?.match(cacheKey).catch(() => undefined);
  if (cached)
    return request.method === "HEAD" ? new Response(null, cached) : cached;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(options.projectId)}/databases/(default)/documents/community/${id}?mask.fieldPaths=image`;
  const answer = await apiFetch("once", url, undefined, {
    fetch: options.fetch,
    timeoutMs: 8_000,
  }).catch(() => null);
  if (!answer)
    return new Response("Unavailable", {
      status: 503,
      headers: { "Retry-After": "60" },
    });
  if (answer.status === 404)
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=300" },
    });
  if (!answer.ok)
    return new Response("Unavailable", {
      status: 503,
      headers: { "Retry-After": "60" },
    });
  const json = (await answer.json().catch(() => null)) as {
    fields?: { image?: { stringValue?: string } };
  } | null;
  const bytes = jpegBytes(json?.fields?.image?.stringValue);
  if (!bytes)
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=300" },
    });

  const response = new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      // A republished picture shows within a day; browsers keep it an hour.
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
  if (options.cache) {
    const stored = options.cache
      .put(cacheKey, response.clone())
      .catch(() => {});
    if (options.waitUntil) options.waitUntil(stored);
  }
  return request.method === "HEAD" ? new Response(null, response) : response;
}
