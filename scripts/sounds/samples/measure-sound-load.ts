/**
 * What sound costs before a tool can play it right (professionalization pass 3, E2: S-1, S-2, S-6, S-7).
 * Production builds of the app and the sandbox served from this machine (speed-serve.ts), a cold browser
 * context per run, Chromium muted and with its normal autoplay policy (so the console shows what a
 * visitor's console shows).
 *
 * - **Chord Play-Along**, on a computer (no slowdown) and on a phone (Pixel 7, Slow 4G, 4x CPU): requests
 *   and bytes when Play is enabled; when the band is "ready to play right" (Play pressed, then
 *   `lab.sound.isLoaded` true for the piano, the electric bass and the drums: every sound of the first
 *   time through sampled, no synth stand-in); and when the sound requests have stopped.
 * - **Tuner**: requests and bytes once the page has settled, before any press, and after "Play A4".
 * - **Console**: warnings and errors on tool pages before any press.
 *
 *   scripts/heavy.sh npx tsx scripts/sounds/samples/measure-sound-load.ts [--runs 2] [--no-build] [--only play-along|tuner|console]
 */
import {
  chromium,
  devices,
  type Browser,
  type BrowserContext,
  type Frame,
  type Page,
} from "@playwright/test";
import { CHROMIUM_MUTE } from "../../../tests/mute";
import { readyAt } from "../../daily-five";
import {
  APP_ORIGIN,
  PHONE_PROFILE,
  build,
  checkBuilt,
  startServers,
  toolFrame,
} from "../../checks/speed/speed-serve";

interface Tally {
  requests: number;
  bytes: number;
  soundRequests: number;
  soundBytes: number;
}

/** Counts every finished request in the page and its frames (site isolation is off, so one session sees all). */
async function watchNetwork(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  const urls = new Map<string, string>();
  const open = new Set<string>();
  /** Every finished request: when (this machine's clock, ms) and what. */
  const finished: { at: number; bytes: number; sound: boolean }[] = [];
  const tally: Tally = {
    requests: 0,
    bytes: 0,
    soundRequests: 0,
    soundBytes: 0,
  };
  let lastSound = Date.now();
  cdp.on("Network.requestWillBeSent", (event) => {
    urls.set(event.requestId, event.request.url);
    open.add(event.requestId);
    if (event.request.url.includes("/sounds/")) lastSound = Date.now();
  });
  const done = (requestId: string, bytes: number) => {
    open.delete(requestId);
    const url = urls.get(requestId) ?? "";
    if (url.startsWith("data:")) return;
    finished.push({ at: Date.now(), bytes, sound: url.includes("/sounds/") });
    tally.requests += 1;
    tally.bytes += bytes;
    if (url.includes("/sounds/")) {
      tally.soundRequests += 1;
      tally.soundBytes += bytes;
      lastSound = Date.now();
    }
  };
  cdp.on("Network.loadingFinished", (event) =>
    done(event.requestId, event.encodedDataLength),
  );
  cdp.on("Network.loadingFailed", (event) => done(event.requestId, 0));
  return {
    cdp,
    snapshot: (): Tally => ({ ...tally }),
    /** The tally of requests that had finished by `at` (ms on this machine's clock). */
    until(at: number): Tally {
      const done = finished.filter((request) => request.at <= at);
      const sounds = done.filter((request) => request.sound);
      const sum = (list: typeof done) =>
        list.reduce((total, request) => total + request.bytes, 0);
      return {
        requests: done.length,
        bytes: sum(done),
        soundRequests: sounds.length,
        soundBytes: sum(sounds),
      };
    },
    /** Resolves once no sound request has started or finished for `quietMs` and none is open. */
    async soundSettled(quietMs: number, timeoutMs: number) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const soundOpen = [...open].some((id) =>
          (urls.get(id) ?? "").includes("/sounds/"),
        );
        if (!soundOpen && Date.now() - lastSound >= quietMs) return true;
        await new Promise((done) => setTimeout(done, 100));
      }
      return false;
    },
  };
}

async function newPage(browser: Browser, phone: boolean) {
  const context = await browser.newContext({
    ...(phone ? devices["Pixel 7"] : devices["Desktop Chrome"]),
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const network = await watchNetwork(context, page);
  if (phone) {
    await network.cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: PHONE_PROFILE.latencyMs,
      downloadThroughput: PHONE_PROFILE.downloadBytesPerSecond,
      uploadThroughput: PHONE_PROFILE.uploadBytesPerSecond,
    });
    await network.cdp.send("Emulation.setCPUThrottlingRate", {
      rate: PHONE_PROFILE.cpuRate,
    });
  }
  return { context, page, network };
}

const kb = (bytes: number) => `${Math.round(bytes / 1024)} KiB`;
const show = (tally: Tally) =>
  `${tally.requests} requests, ${kb(tally.bytes)} (sounds: ${tally.soundRequests} requests, ${kb(tally.soundBytes)})`;

/**
 * Watches in the tool frame, from before the press, for the band's three sounds to be sampled, and
 * notes when (performance.timeOrigin + now: this machine's clock, ms).
 */
function watchSampled(frame: Frame) {
  // A string, so tsx's helpers (__name) stay out of the page.
  return frame.evaluate(`(() => {
    const check = () => {
      const sound = window.lab && window.lab.sound;
      if (
        sound &&
        sound.isLoaded("piano") &&
        sound.isLoaded("electric-bass") &&
        sound.isLoaded("drums")
      ) {
        window.__sampledAt = performance.timeOrigin + performance.now();
        return;
      }
      setTimeout(check, 5);
    };
    check();
  })()`);
}

/** When the band's sounds were all sampled (this machine's clock, ms), or null by the timeout. */
async function sampledAt(frame: Frame, timeoutMs: number) {
  try {
    const handle = await frame.waitForFunction(
      () => (window as unknown as { __sampledAt?: number }).__sampledAt,
      undefined,
      { polling: 50, timeout: timeoutMs },
    );
    return (await handle.jsonValue()) as number;
  } catch {
    return null;
  }
}

async function playAlong(browser: Browser, phone: boolean) {
  const { context, page, network } = await newPage(browser, phone);
  try {
    const started = Date.now();
    await page.goto(`${APP_ORIGIN}/practice/chord-progression-play-along`, {
      waitUntil: "commit",
    });
    const frame = await toolFrame(page, 60_000);
    const enabled = await readyAt(frame, /^Play$/, 60_000);
    const atPlay = network.snapshot();
    const playMs = Date.now() - started;
    await watchSampled(frame);
    const pressed = Date.now();
    await frame.locator("lab-play-button button").first().click();
    const right = await sampledAt(frame, 60_000);
    const rightMs =
      right === null ? null : Math.max(0, Math.round(right - pressed));
    const atRight = right === null ? network.snapshot() : network.until(right);
    await network.soundSettled(3000, 90_000);
    const settled = network.snapshot();
    return {
      enabled: enabled !== null,
      playMs,
      rightMs,
      atPlay,
      atRight,
      settled,
    };
  } finally {
    await context.close();
  }
}

async function tuner(browser: Browser) {
  const { context, page, network } = await newPage(browser, false);
  try {
    await page.goto(`${APP_ORIGIN}/practice/chromatic-tuner`, {
      waitUntil: "commit",
    });
    const frame = await toolFrame(page, 60_000);
    await readyAt(frame, /^Start listening$/, 60_000);
    await page.waitForLoadState("networkidle");
    await network.soundSettled(3000, 30_000);
    const opened = network.snapshot();
    await frame.locator("#play").click();
    await page.waitForTimeout(500);
    await network.soundSettled(2000, 30_000);
    const pressed = network.snapshot();
    return { opened, pressed };
  } finally {
    await context.close();
  }
}

const CONSOLE_PAGES = [
  ["Metronome", "/practice/online-metronome", /^Play$/],
  ["Chord Play-Along", "/practice/chord-progression-play-along", /^Play$/],
  ["Tuner", "/practice/chromatic-tuner", /^Start listening$/],
] as const;

async function consoleCheck(browser: Browser) {
  const results: { name: string; messages: string[] }[] = [];
  for (const [name, path, ready] of CONSOLE_PAGES) {
    const { context, page } = await newPage(browser, false);
    const messages: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "warning" && message.type() !== "error") return;
      const text = message.text();
      // What this setup causes, not the site: the stand-in Firebase config and the hosts it refuses.
      if (/@firebase|ERR_NAME_NOT_RESOLVED/.test(text)) return;
      if (message.location().url.endsWith("/deploy-meta.json")) return;
      const where = message.location().url;
      messages.push(
        `${message.type()}: ${text.slice(0, 140)}${where ? ` (${where.replace(/\?.*/, "")}:${message.location().lineNumber})` : ""}`,
      );
    });
    try {
      await page.goto(APP_ORIGIN + path, { waitUntil: "commit" });
      const frame = await toolFrame(page, 60_000);
      await readyAt(frame, ready, 60_000);
      await page.waitForTimeout(3000);
      results.push({ name, messages });
    } finally {
      await context.close();
    }
  }
  return results;
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const runs = Number(flag("--runs") ?? 2);
  const only = flag("--only");
  if (!args.includes("--no-build")) build();
  await checkBuilt();
  const servers = await startServers();
  const browser = await chromium.launch({
    args: [
      CHROMIUM_MUTE,
      "--disable-site-isolation-trials",
      "--disable-features=IsolateOrigins,site-per-process",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
    ],
  });
  try {
    if (!only || only === "play-along")
      for (const phone of [false, true])
        for (let i = 0; i < runs; i += 1) {
          const r = await playAlong(browser, phone);
          console.log(
            `Chord Play-Along, ${phone ? "phone" : "computer"}, run ${i + 1}:\n` +
              `  Play enabled after ${r.playMs} ms: ${show(r.atPlay)}\n` +
              `  ready to play right ${r.rightMs === null ? "never" : `${r.rightMs} ms after the press`} (requests finished by then): ${show(r.atRight)}\n` +
              `  sound settled: ${show(r.settled)}`,
          );
        }
    if (!only || only === "tuner") {
      const r = await tuner(browser);
      console.log(
        `Tuner:\n  opened, before any press: ${show(r.opened)}\n  after Play A4: ${show(r.pressed)}`,
      );
    }
    if (!only || only === "console")
      for (const r of await consoleCheck(browser)) {
        console.log(
          `Console, ${r.name}: ${r.messages.length} warnings and errors before any press (Firebase and refused hosts left out)`,
        );
        for (const line of r.messages) console.log(`  ${line}`);
      }
  } finally {
    await browser.close();
    for (const server of servers) server.close();
  }
}

await main();
