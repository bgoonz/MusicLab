// HTTP headers that make the sandbox a sandbox. The local server uses these, and the
// production hosting config (firebase.json) must send exactly the same ones.

/**
 * Headers for the sandbox document (run.html), the page that executes tool code.
 * @param {{ sandboxOrigin: string, appOrigins: string[] }} origins
 */
export function documentHeaders({ sandboxOrigin, appOrigins }) {
  const csp = [
    "default-src 'none'",
    // Tool code is inline by design. The SDK and its lazy chunks come from the sandbox origin.
    // blob: covers the audio engine's worker and worklets.
    `script-src 'unsafe-inline' blob: ${sandboxOrigin}`,
    `style-src 'unsafe-inline' ${sandboxOrigin}`,
    `img-src data: blob: ${sandboxOrigin}`,
    `font-src data: ${sandboxOrigin}`,
    `media-src data: blob: ${sandboxOrigin}`,
    // No network except the SDK's own sample library and score library on the sandbox origin:
    // fetch, XHR, WebSocket, EventSource and sendBeacon to anywhere else are blocked.
    `connect-src ${sandboxOrigin}/sounds/ ${sandboxOrigin}/scores/`,
    "worker-src blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "manifest-src 'none'",
    // Only the app may embed the sandbox.
    `frame-ancestors ${appOrigins.join(" ")}`,
  ].join("; ");

  return {
    "Content-Security-Policy": csp,
    "Permissions-Policy":
      "camera=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), display-capture=(), publickey-credentials-get=(), clipboard-read=()",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
}

/**
 * The sites each practice player page may load. Every player lives in its own document, away from
 * the one that runs user tools, and only gets the third-party origins its site's embed needs.
 */
export const PLAYER_SOURCES = {
  youtube: {
    script: ["https://www.youtube.com"],
    frame: ["https://www.youtube-nocookie.com"],
  },
  tiktok: { script: [], frame: ["https://www.tiktok.com"] },
  instagram: { script: [], frame: ["https://www.instagram.com"] },
  facebook: {
    script: ["https://connect.facebook.net"],
    frame: ["https://www.facebook.com", "https://web.facebook.com"],
    img: ["https://www.facebook.com"],
  },
};
export const PLAYERS = /** @type {(keyof typeof PLAYER_SOURCES)[]} */ (
  Object.keys(PLAYER_SOURCES)
);

/**
 * Headers for one practice player page (youtube.html, tiktok.html, …).
 * @param {keyof typeof PLAYER_SOURCES} provider
 * @param {{ sandboxOrigin: string, appOrigins: string[] }} origins
 */
export function playerHeaders(provider, origins) {
  const headers = documentHeaders(origins);
  /** @type {{ script: string[], frame: string[], img?: string[] }} */
  const sources = PLAYER_SOURCES[provider];
  return {
    ...headers,
    "Content-Security-Policy": [
      "default-src 'none'",
      ["script-src 'self'", ...sources.script].join(" "),
      "style-src 'self' 'unsafe-inline'",
      ...(sources.img ? [["img-src data:", ...sources.img].join(" ")] : []),
      ["frame-src", ...sources.frame].join(" "),
      "base-uri 'none'",
      "form-action 'none'",
      `frame-ancestors ${origins.appOrigins.join(" ")}`,
    ].join("; "),
    "Referrer-Policy": "strict-origin",
  };
}

/**
 * Headers for the score page (score.html): OpenSheetMusicDisplay draws a MusicXML file the app sends
 * by message. Its own scripts and styles only, no network, no frames.
 * @param {{ sandboxOrigin: string, appOrigins: string[] }} origins
 */
export function scoreHeaders(origins) {
  return {
    ...documentHeaders(origins),
    "Content-Security-Policy": [
      "default-src 'none'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src data: blob:",
      "font-src 'self' data:",
      "base-uri 'none'",
      "form-action 'none'",
      `frame-ancestors ${origins.appOrigins.join(" ")}`,
    ].join("; "),
  };
}

/** The YouTube player page's headers (kept for existing callers). */
export function youtubeHeaders(origins) {
  return playerHeaders("youtube", origins);
}

/**
 * Headers for SDK scripts and other static assets. The sandbox document has an opaque
 * origin ("null"), so every asset it loads is a cross-origin CORS request.
 */
export function assetHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-cache",
  };
}

/**
 * HTTPS only, for a year, on the sandbox's host and any below it (pass 3, I1), the same as the app sends. Only in
 * the hosted `_headers` file: the phone apps' bundled copy is answered by their own code, where it means nothing.
 */
export const HSTS = "max-age=31536000; includeSubDomains";

/**
 * The same headers as a Cloudflare Pages `_headers` file, for hosting the built sandbox there.
 * Pages serves run.html at /run (it strips .html), so both paths get the document headers.
 * Hashed bundles never change; sounds are asked for with their version on (sound-versions.mjs).
 * @param {{ sandboxOrigin: string, appOrigins: string[] }} origins
 */
export function cloudflareHeadersFile(origins) {
  /** @param {string} path @param {Record<string, string>} headers */
  const rule = (path, headers) =>
    [
      path,
      ...Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`),
    ].join("\n");
  const doc = documentHeaders(origins);
  const assets = assetHeaders();
  return [
    "# Generated by scripts/build-prod.mjs from apps/sandbox/headers.mjs. Do not edit.",
    rule("/*", { "Strict-Transport-Security": HSTS }),
    rule("/run.html", doc),
    rule("/run", doc),
    rule("/warm.html", doc),
    rule("/warm", doc),
    ...PLAYERS.flatMap((provider) => [
      rule(`/${provider}.html`, playerHeaders(provider, origins)),
      rule(`/${provider}`, playerHeaders(provider, origins)),
    ]),
    rule("/score.html", scoreHeaders(origins)),
    rule("/score", scoreHeaders(origins)),
    rule("/assets/*", {
      ...assets,
      "Cache-Control": "public, max-age=31536000, immutable",
    }),
    // The SDK asks for every sound with its folder's version on it (sound-versions.mjs): a changed
    // sound is a new address, so browsers may keep them for a year without asking again.
    rule("/sounds/*", {
      ...assets,
      "Cache-Control": "public, max-age=31536000, immutable",
    }),
    rule("/scores/*", { ...assets, "Cache-Control": "public, max-age=86400" }),
    "",
  ].join("\n\n");
}

/**
 * The copy of the sandbox inside the iOS and Android apps, for running templates and saved tools with no
 * network (docs/plans/phone-apps/mobile-offline.md). The player pages are left out: YouTube and the other players
 * need the internet anyway. So are source maps.
 * @param {string} path a built file's path inside the sandbox's dist folder, with "/" separators
 */
export function shipsOffline(path) {
  if (path === "run.html" || path === "score.html") return true;
  // The other sound sets a musician can choose under Settings (sounds/ms-basic/sets/) stay online: offline,
  // an instrument plays its default set, which ships.
  if (path.startsWith("sounds/ms-basic/sets/")) return false;
  if (path.startsWith("sounds/") || path.startsWith("scores/")) return true;
  if (!path.startsWith("assets/") || path.endsWith(".map")) return false;
  return !PLAYERS.some((provider) => path.startsWith(`assets/${provider}-`));
}

/**
 * The headers the apps' native code sends with the bundled sandbox (OfflineSandboxSchemeHandler on iOS,
 * OfflineSandboxWebViewClient on Android): the same ones the live sandbox sends. A key ending in "/" covers
 * every file under it; any other key is one file.
 * @param {{ sandboxOrigin: string, appOrigins: string[] }} origins
 */
export function offlineSandboxHeaders(origins) {
  const assets = assetHeaders();
  return {
    "/run.html": documentHeaders(origins),
    "/score.html": scoreHeaders(origins),
    "/assets/": assets,
    "/sounds/": assets,
    "/scores/": assets,
  };
}
