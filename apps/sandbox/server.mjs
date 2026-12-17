// Minimal static server for the built sandbox (dist/). It exists so local development sends
// the same security headers production will, which Vite's dev server can't do for an
// opaque-origin document.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { APP_ORIGINS, SANDBOX_ORIGIN } from "./config.mjs";
import {
  PLAYERS,
  assetHeaders,
  documentHeaders,
  playerHeaders,
  scoreHeaders,
} from "./headers.mjs";

const DIST = join(import.meta.dirname, process.env.SANDBOX_OUT_DIR ?? "dist");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  // The score library (public/scores/).
  ".mid": "audio/midi",
  ".mxl": "application/vnd.recordare.musicxml",
  ".musicxml": "application/vnd.recordare.musicxml+xml",
  ".abc": "text/vnd.abc; charset=utf-8",
  ".gp": "application/octet-stream",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const url = new URL(SANDBOX_ORIGIN);
const origins = { sandboxOrigin: SANDBOX_ORIGIN, appOrigins: APP_ORIGINS };
const docHeaders = documentHeaders(origins);
const players = new Map(
  PLAYERS.map((provider) => [
    `/${provider}.html`,
    playerHeaders(provider, origins),
  ]),
);
players.set("/score.html", scoreHeaders(origins));

const server = createServer(async (request, response) => {
  if (process.env.PL_E2E_ID) response.setHeader("X-PL-Run", "sandbox-" + process.env.PL_E2E_ID);
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405).end();
    return;
  }
  const pathname = decodeURIComponent(
    new URL(request.url ?? "/", SANDBOX_ORIGIN).pathname,
  );
  const file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST + sep)) {
    response.writeHead(404).end();
    return;
  }
  const type = TYPES[/** @type {keyof typeof TYPES} */ (extname(file))];
  if (!type) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    const headers =
      players.get(pathname) ??
      (type.startsWith("text/html") ? docHeaders : assetHeaders());
    response.writeHead(200, {
      "Content-Type": type,
      "Content-Length": body.length,
      ...headers,
    });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    response.writeHead(404, assetHeaders()).end();
  }
});

server.listen(Number(url.port || 80), url.hostname, () => {
  console.log(
    `sandbox serving ${DIST} at ${SANDBOX_ORIGIN}/run.html (embeddable by ${APP_ORIGINS.join(", ")})`,
  );
});
