/**
 * Time to ready for the daily-five pages: how long after a musician opens the page until the tool's Play
 * (or Start) button is enabled, on a slowed phone: a Pixel 7 screen, 4x slower processor and Lighthouse's
 * "Slow 4G" network (1.6 Mbps, 150 ms), cold cache, a new browser context for every run. The plan's
 * budget is 2.5 seconds (docs/plans/professional-tool.md, the bar's "Speed" row); the median of the runs
 * is compared with it and the script exits 1 when a page passes it (--report-only: print and exit 0).
 *
 * What is measured: production builds of the app and the sandbox, served from this machine with Brotli
 * (as the host sends them), the app built with a stand-in Firebase config and every other host refused,
 * so no service is contacted. Third-party scripts a real visit also loads (reCAPTCHA, Google Analytics)
 * are not in it: real visits are slower than these numbers. Chromium is launched muted (tests/mute.ts) and
 * with site isolation off, the way Chrome on a phone runs a cross-origin frame in the page's own process,
 * so the throttling covers the tool frame too.
 *
 *   scripts/heavy.sh npx tsx scripts/measure-ready.ts [--runs 3] [--page <path-part>] [--no-build] [--report-only]
 *
 * The build step makes the two production builds into their own folders (the app into
 * apps/web/dist-e2e-speed, the sandbox into apps/sandbox/dist-e2e-speed), so it never replaces the
 * apps/web/dist that deploys and other checks use. Ports: SPEED_APP_PORT (5455) and SPEED_SANDBOX_PORT (5456).
 */
import { execFileSync } from "node:child_process";
import { createServer, type Server } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";
import {
  chromium,
  devices,
  type Browser,
  type Frame,
  type Page,
} from "@playwright/test";
import { CHROMIUM_MUTE } from "../tests/mute";
import { assetHeaders, documentHeaders } from "../apps/sandbox/headers.mjs";
import { READY_BUDGET_MS, judgeReady } from "./speed-budget.mjs";

const APP_PORT = Number(process.env.SPEED_APP_PORT ?? 5455);
const SANDBOX_PORT = Number(process.env.SPEED_SANDBOX_PORT ?? 5456);
const APP_ORIGIN = `http://localhost:${APP_PORT}`;
const SANDBOX_ORIGIN = `http://127.0.0.1:${SANDBOX_PORT}`;
const APP_DIST = resolve("apps/web/dist-e2e-speed");
const SANDBOX_DIST = resolve("apps/sandbox/dist-e2e-speed");

/** Lighthouse's mobile "Slow 4G" and its 4x CPU slowdown. */
const PHONE_PROFILE = {
  cpuRate: 4,
  latencyMs: 150,
  downloadBytesPerSecond: (1.6 * 1024 * 1024) / 8,
  uploadBytesPerSecond: (750 * 1024) / 8,
} as const;

/**
 * The daily five (professional tool plan, rule 1). `ready` is the name of the tool's first action: the page
 * is ready when that button is on screen and enabled. For the metronome, play-along and Looper it is Play or
 * Record; for the tools that start by choosing something (a recording, a video) it is the button that does.
 */
const PAGES: { name: string; path: string; ready: RegExp }[] = [
  {
    name: "Standard Metronome",
    path: "/practice/online-metronome",
    ready: /^Play$/,
  },
  {
    name: "Chromatic Tuner",
    path: "/practice/chromatic-tuner",
    ready: /^Start listening$/,
  },
  {
    name: "Intonation Drone",
    path: "/practice/tuning-drone-intonation",
    ready: /^Start drone$/,
  },
  {
    name: "Chord Play-Along",
    path: "/practice/chord-progression-play-along",
    ready: /^Play$/,
  },
  {
    name: "Video Loop Practice",
    path: "/practice/loop-tiktok-instagram-video",
    ready: /^Search YouTube$/,
  },
  {
    name: "Transcribe by Ear",
    path: "/practice/transcribe-music-by-ear",
    ready: /^Open a recording$/,
  },
  {
    name: "Looper Pedal",
    path: "/practice/online-looper-pedal",
    ready: /^Record$/,
  },
];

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

/** A static server for a build folder: Brotli like the host, optional single-page fallback, extra headers. */
function serve(
  root: string,
  port: number,
  options: {
    fallback?: string;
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
    const found = await stat(file).catch(() => null);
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

function build() {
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
      APP_ORIGINS: APP_ORIGIN,
      SANDBOX_OUT_DIR: "dist-e2e-speed",
    },
    "npm",
    "run",
    "build",
    "-w",
    "@practice-lab/sandbox",
    "--",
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
    "npm",
    "run",
    "build",
    "-w",
    "@practice-lab/web",
  );
}

/** The sandbox frame once the app has put it on the page. */
async function toolFrame(page: Page, timeout: number): Promise<Frame> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const frame = page
      .frames()
      .find(
        (f) => f !== page.mainFrame() && f.url().startsWith(SANDBOX_ORIGIN),
      );
    if (frame) return frame;
    if (Date.now() > deadline) throw new Error("the tool frame never appeared");
    await page.waitForTimeout(25);
  }
}

/** One cold load of a page on the slowed phone; milliseconds until the tool's action is enabled, or null. */
async function oneRun(
  browser: Browser,
  page: (typeof PAGES)[number],
  { inspect = false, throttle = true } = {},
): Promise<{
  readyMs: number | null;
  fcpMs: number | null;
  transferKiB: number;
}> {
  const context = await browser.newContext({
    ...devices["Pixel 7"],
    serviceWorkers: "block",
  });
  try {
    const tab = await context.newPage();
    const cdp = await context.newCDPSession(tab);
    await cdp.send("Network.enable");
    let transferred = 0;
    cdp.on("Network.loadingFinished", (event) => {
      transferred += event.encodedDataLength;
    });
    if (throttle) {
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: PHONE_PROFILE.latencyMs,
        downloadThroughput: PHONE_PROFILE.downloadBytesPerSecond,
        uploadThroughput: PHONE_PROFILE.uploadBytesPerSecond,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", {
        rate: PHONE_PROFILE.cpuRate,
      });
    }
    await tab.goto(APP_ORIGIN + page.path, { waitUntil: "commit" });
    const frame = await toolFrame(tab, 30_000);
    const ready = await frame
      .waitForFunction(
        (source) => {
          const name = new RegExp(source);
          const shown = [...document.querySelectorAll("button")].filter(
            (b) =>
              name.test(
                (b.getAttribute("aria-label") || b.textContent || "").trim(),
              ) &&
              !b.disabled &&
              b.getBoundingClientRect().width > 0 &&
              b.getBoundingClientRect().height > 0,
          );
          return shown.length > 0
            ? performance.timeOrigin + performance.now()
            : false;
        },
        page.ready.source,
        { polling: "raf", timeout: 30_000 },
      )
      .then((handle) => handle.jsonValue() as Promise<number>)
      .catch(() => null);
    if (inspect) {
      await tab.waitForTimeout(1500);
      console.log(
        page.name,
        await frame.evaluate(() =>
          [...document.querySelectorAll("button")].map(
            (b) =>
              `${(b.getAttribute("aria-label") ?? b.textContent ?? "").trim().slice(0, 30)}#${b.id}${b.disabled ? " (disabled)" : ""}${b.getBoundingClientRect().width ? "" : " (hidden)"}`,
          ),
        ),
      );
    }
    const origin = await tab.evaluate(() => performance.timeOrigin);
    const fcp = await tab.evaluate(
      () =>
        performance.getEntriesByName("first-contentful-paint")[0]?.startTime ??
        null,
    );
    return {
      readyMs: ready === null ? null : Math.round(ready - origin),
      fcpMs: fcp === null ? null : Math.round(fcp),
      transferKiB: Math.round(transferred / 1024),
    };
  } finally {
    await context.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const runs = Number(flag("--runs") ?? 3);
  const only = flag("--page");
  const reportOnly = args.includes("--report-only");
  const inspect = args.includes("--inspect");
  // For comparison only: the same load with no slowdown (the verdict is then meaningless).
  const throttle = !args.includes("--no-throttle");
  if (!args.includes("--no-build")) build();
  for (const [dist, page] of [
    [APP_DIST, "index.html"],
    [SANDBOX_DIST, "run.html"],
  ] as const)
    if (!(await stat(join(dist, page)).catch(() => null))) {
      console.error(`No build in ${dist}. Run without --no-build.`);
      process.exit(2);
    }

  const servers = [
    await serve(APP_DIST, APP_PORT, {
      fallback: "/index.html",
      headers: () => ({ "Cache-Control": "no-cache" }),
    }),
    await serve(SANDBOX_DIST, SANDBOX_PORT, {
      headers: (path) =>
        path === "/run.html"
          ? documentHeaders({
              sandboxOrigin: SANDBOX_ORIGIN,
              appOrigins: [APP_ORIGIN],
            })
          : assetHeaders(),
    }),
  ];
  const browser = await chromium.launch({
    args: [
      CHROMIUM_MUTE,
      "--autoplay-policy=no-user-gesture-required",
      "--disable-site-isolation-trials",
      "--disable-features=IsolateOrigins,site-per-process",
      // Nothing outside this machine: Firebase's stand-in config and fonts fail at once.
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
    ],
  });
  try {
    const pages = PAGES.filter((p) => !only || p.path.includes(only));
    const measured: {
      page: string;
      runs: (number | null)[];
      fcp: (number | null)[];
    }[] = [];
    for (const page of pages) {
      const results = [];
      for (let i = 0; i < runs; i += 1)
        results.push(await oneRun(browser, page, { inspect, throttle }));
      measured.push({
        page: page.name,
        runs: results.map((r) => r.readyMs),
        fcp: results.map((r) => r.fcpMs),
      });
      console.log(
        `${page.name.padEnd(22)} ready ${results.map((r) => (r.readyMs === null ? "never" : `${r.readyMs} ms`)).join(", ")}   (first paint ${results.map((r) => r.fcpMs ?? "-").join(", ")} ms; ${results.map((r) => r.transferKiB).join(", ")} KiB transferred)`,
      );
    }
    const verdict = judgeReady(measured, READY_BUDGET_MS);
    console.log(
      `\nTime to ready on a slowed phone (Pixel 7, ${PHONE_PROFILE.cpuRate}x CPU, Slow 4G, cold cache), median of ${runs}:`,
    );
    for (const result of verdict.results)
      console.log(
        `${result.ok ? "ok  " : "OVER"}  ${result.page.padEnd(22)} ${result.medianMs == null ? "never ready" : `${Math.round(result.medianMs)} ms`}   worst ${result.worstMs ?? "-"} ms`,
      );
    console.log(
      verdict.ok
        ? `PASS: every page is ready within ${READY_BUDGET_MS} ms.`
        : `${reportOnly ? "OVER" : "FAIL"}: a page passes the ${READY_BUDGET_MS} ms budget.`,
    );
    if (!verdict.ok && !reportOnly) process.exitCode = 1;
  } finally {
    await browser.close();
    for (const server of servers) server.close();
  }
}

await main();
