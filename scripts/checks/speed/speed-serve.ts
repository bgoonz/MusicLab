/**
 * Production builds of the app and the sandbox, served from this machine the way the hosts serve them, for
 * the speed checks (measure-ready.ts, measure-sound-load.ts). The app is built with a stand-in Firebase
 * config, the sandbox for these ports; both go into their own folders (apps/web/dist-e2e-speed,
 * apps/sandbox/dist-e2e-speed), never into the dist that deploys and other checks use. Text is sent with
 * Brotli, as the hosts send it; the sandbox answers `/run` with run.html, as Cloudflare Pages does.
 * Ports: SPEED_APP_PORT (5455) and SPEED_SANDBOX_PORT (5456).
 */
import { execFileSync } from "node:child_process";
import { createServer, type Server } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";
import type { Frame, Page } from "@playwright/test";
import { assetHeaders, documentHeaders } from "../../../apps/sandbox/headers.mjs";

export const APP_PORT = Number(process.env.SPEED_APP_PORT ?? 5455);
export const SANDBOX_PORT = Number(process.env.SPEED_SANDBOX_PORT ?? 5456);
export const APP_ORIGIN = `http://localhost:${APP_PORT}`;
export const SANDBOX_ORIGIN = `http://127.0.0.1:${SANDBOX_PORT}`;
export const APP_DIST = resolve("apps/web/dist-e2e-speed");
export const SANDBOX_DIST = resolve("apps/sandbox/dist-e2e-speed");

/** Stand-ins for the live site's other app origins (never contacted). */
const EXTRA_APP_ORIGINS = [
  "https://practice-lab-dev.web.app",
  "capacitor://localhost",
  "https://localhost",
];

/** Lighthouse's mobile "Slow 4G" and its 4x CPU slowdown. */
export const PHONE_PROFILE = {
  cpuRate: 4,
  latencyMs: 150,
  downloadBytesPerSecond: (1.6 * 1024 * 1024) / 8,
  uploadBytesPerSecond: (750 * 1024) / 8,
} as const;

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".mid": "audio/midi",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};
/** What the host compresses (it doesn't touch audio and images). */
const COMPRESSED = new Set([".html", ".js", ".css", ".json", ".svg", ".txt"]);
const brotliCache = new Map<string, Uint8Array>();

/**
 * A static server for a build folder: Brotli like the host, optional single-page fallback, extra headers.
 * `extensionless`: `/run` serves run.html (Cloudflare Pages strips .html).
 */
export function serve(
  root: string,
  port: number,
  options: {
    fallback?: string;
    extensionless?: boolean;
    headers: (path: string) => Record<string, string>;
  },
): Promise<Server> {
  const server = createServer(async (request, response) => {
    const pathname = decodeURIComponent(
      new URL(request.url ?? "/", "http://x").pathname,
    );
    let file = normalize(
      join(root, pathname === "/" ? "/index.html" : pathname),
    );
    if (!file.startsWith(root + sep)) return void response.writeHead(404).end();
    let found = await stat(file).catch(() => null);
    if (!found?.isFile() && options.extensionless && !extname(file)) {
      const page = `${file}.html`;
      found = await stat(page).catch(() => null);
      if (found?.isFile()) file = page;
    }
    // A pre-rendered page: /practice/online-metronome is a folder with an index.html, as the host serves it.
    if (found?.isDirectory()) {
      const page = join(file, "index.html");
      found = await stat(page).catch(() => null);
      if (found?.isFile()) file = page;
    }
    if (!found?.isFile()) {
      if (!options.fallback || extname(file)) {
        return void response.writeHead(404).end();
      }
      file = join(root, options.fallback);
    }
    const extension = extname(file);
    const type = TYPES[extension] ?? "application/octet-stream";
    let body: Uint8Array = await readFile(file);
    const headers: Record<string, string | number> = {
      "Content-Type": type,
      ...options.headers(pathname),
    };
    if (
      COMPRESSED.has(extension) &&
      String(request.headers["accept-encoding"] ?? "").includes("br")
    ) {
      let packed = brotliCache.get(file);
      if (!packed) {
        packed = brotliCompressSync(body, {
          params: { [constants.BROTLI_PARAM_QUALITY]: 6 },
        });
        brotliCache.set(file, packed);
      }
      body = packed;
      headers["Content-Encoding"] = "br";
    }
    headers["Content-Length"] = body.length;
    response
      .writeHead(200, headers)
      .end(request.method === "HEAD" ? undefined : body);
  });
  return new Promise((done, fail) => {
    server.once("error", fail);
    server.listen(port, hostFor(port), () => done(server));
  });
}
const hostFor = (port: number) =>
  port === SANDBOX_PORT ? "127.0.0.1" : "localhost";

/** The two production builds, into their own folders. */
export function build() {
  const run = (
    label: string,
    env: Record<string, string>,
    ...command: string[]
  ) => {
    console.log(`building ${label}…`);
    execFileSync(command[0]!, command.slice(1), {
      env: { ...process.env, ...env },
      stdio: ["ignore", "ignore", "inherit"],
    });
  };
  run(
    "the sandbox",
    {
      SANDBOX_ORIGIN,
      // Other origins that may embed it, as on the live site (deploy.json lists five), so a page's
      // console shows what a visitor's shows.
      APP_ORIGINS: [APP_ORIGIN, ...EXTRA_APP_ORIGINS].join(","),
      SANDBOX_OUT_DIR: "dist-e2e-speed",
    },
    "pnpm",
    "--filter",
    "@practice-lab/sandbox",
    "run",
    "build",
    "--bypass-lock",
  );
  run(
    "the app",
    {
      WEB_OUT_DIR: "dist-e2e-speed",
      VITE_SANDBOX_ORIGIN: SANDBOX_ORIGIN,
      VITE_FIREBASE_API_KEY: "x",
      VITE_FIREBASE_PROJECT_ID: "x",
      VITE_FIREBASE_APP_ID: "x",
      VITE_SITE_URL: APP_ORIGIN,
    },
    "pnpm",
    "--filter",
    "@practice-lab/web",
    "run",
    "build",
  );
  // The practice pages and the home page as visitors get them: pre-rendered, as the live build does.
  run(
    "the pre-rendered pages",
    {
      VITE_SANDBOX_ORIGIN: SANDBOX_ORIGIN,
      PRERENDER_FIREBASE_PROJECT: "",
      PRERENDER_ONLY: "/practice",
    },
    "pnpm",
    "exec",
    "tsx",
    "apps/web/prerender-snapshots.ts",
    APP_DIST,
    APP_ORIGIN,
  );
}

/** Exits with a message when a build is missing (after --no-build). */
export async function checkBuilt() {
  for (const [dist, page] of [
    [APP_DIST, "index.html"],
    [SANDBOX_DIST, "run.html"],
  ] as const)
    if (!(await stat(join(dist, page)).catch(() => null))) {
      console.error(`No build in ${dist}. Run without --no-build.`);
      process.exit(2);
    }
}

/** The app and the sandbox, served with the hosts' headers. Close them when done. */
export async function startServers(): Promise<Server[]> {
  // Mirror Firebase Hosting and the sandbox _headers for repeat visits.
  const immutable = "public, max-age=31536000, immutable";
  const origins = { sandboxOrigin: SANDBOX_ORIGIN, appOrigins: [APP_ORIGIN] };
  return [
    await serve(APP_DIST, APP_PORT, {
      fallback: "/index.html",
      headers: (path) => ({
        "Cache-Control": path.startsWith("/assets/") ? immutable : "no-cache",
      }),
    }),
    await serve(SANDBOX_DIST, SANDBOX_PORT, {
      extensionless: true,
      headers: (path) =>
        /^\/(run|warm)(\.html)?$/.test(path)
          ? documentHeaders(origins)
          : {
              ...assetHeaders(),
              "Cache-Control": /^\/(assets|sounds)\//.test(path)
                ? immutable
                : "no-cache",
            },
    }),
  ];
}

/** The sandbox frame once the app has put it on the page. */
export async function toolFrame(page: Page, timeout: number): Promise<Frame> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const frame = page
      .frames()
      .find(
        (f) =>
          f !== page.mainFrame() && f.url().startsWith(`${SANDBOX_ORIGIN}/run`),
      );
    if (frame) return frame;
    if (Date.now() > deadline) throw new Error("the tool frame never appeared");
    await page.waitForTimeout(25);
  }
}
