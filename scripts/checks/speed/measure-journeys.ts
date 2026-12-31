/**
 * How long a musician waits after the first load: moving between pages, opening a second and a third tool,
 * the first note, a long score, a song, typing in lists, coming back tomorrow, and memory over many tools.
 * The companion of measure-ready.ts, which times the first visit. Results and what they mean:
 * docs/proposals/website-and-phone/speed-after-first-load.md.
 *
 * Production builds served from this machine (speed-serve.ts), every other host refused. The Community list
 * is answered here with made-up entries, FAKE_DATABASE_MS late, so it shows the page's own cost and not
 * Firestore's. "phone" is measure-ready's profile (Pixel 7, Slow 4G, 4x slower processor); "desktop" has no
 * slowdown. Times run from the press (the click event's own time) to the first frame that shows the result.
 *
 *   npx tsx scripts/checks/speed/measure-journeys.ts [--only pages,tools,…] [--profile phone|desktop]
 *     [--runs 3] [--no-build] [--json <file>]
 *
 * Journeys: pages, tools, notes, score, song, looper, typing, workshop, nextday, bfcache, memory.
 * --shared-cache turns off Chrome's cache partitioning, which is what keeps a tool frame's downloads from being
 * kept: the difference from a normal run is what keeping them would gain (it is not what visitors have).
 * SPEED_CHROMIUM names a browser to use when Playwright's own isn't installed (the cloud).
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  chromium,
  devices,
  type Browser,
  type BrowserContext,
  type CDPSession,
  type Frame,
  type Page,
} from "@playwright/test";
import { CHROMIUM_MUTE } from "../../../tests/mute";
import {
  APP_ORIGIN,
  PHONE_PROFILE,
  SANDBOX_ORIGIN,
  build,
  checkBuilt,
  startServers,
} from "./speed-serve";

type Profile = "phone" | "desktop";
/** One measured step: how long, how much came over the network meanwhile, and the longest block of the page. */
interface Step {
  name: string;
  ms: number | null;
  kib?: number;
  longest?: number;
}

const FAKE_DATABASE_MS = 200;
const args = process.argv.slice(2);
const flag = (name: string) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const RUNS = Number(flag("--runs") ?? 3);

/** Runs in every page and tool frame: remembers the last press, long tasks and slow answers to input. */
const WATCH = `(() => {
  window.__press = 0; window.__long = []; window.__slow = [];
  addEventListener("click", (e) => { window.__press = performance.timeOrigin + e.timeStamp; }, true);
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) =>
      window.__long.push([performance.timeOrigin + e.startTime, e.duration]))).observe({ type: "longtask" });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.interactionId)
      window.__slow.push([e.name, Math.round(e.duration), Math.round(e.processingEnd - e.processingStart)]); }))
      .observe({ type: "event", durationThreshold: 16 });
  } catch {}
})();`;

/** An in-page condition as a string: true when `selector` shows (and its text matches). */
const shows = (selector: string, text = "") =>
  `[...document.querySelectorAll(${JSON.stringify(selector)})].some((e) => e.getClientRects().length && new RegExp(${JSON.stringify(text)}, "i").test((e.getAttribute("aria-label") || e.textContent || "").trim()))`;

class Visit {
  bytes = 0;
  #at = 0;
  constructor(
    readonly context: BrowserContext,
    readonly page: Page,
    readonly cdp: CDPSession,
  ) {
    cdp.on(
      "Network.loadingFinished",
      (e) => (this.bytes += e.encodedDataLength),
    );
  }

  /** The moment (this machine's clock) `condition` first held at a drawn frame, or null. */
  async when(
    condition: string,
    where: Page | Frame = this.page,
    timeout = 30_000,
  ) {
    const deadline = Date.now() + timeout;
    for (;;) {
      try {
        const handle = await where.waitForFunction(
          `(${condition}) ? performance.timeOrigin + performance.now() : false`,
          undefined,
          { polling: "raf", timeout: Math.max(1, deadline - Date.now()) },
        );
        return (await handle.jsonValue()) as number;
      } catch (error) {
        // A frame just created is about to load its page, which ends the wait: ask again in the new page.
        if (Date.now() >= deadline || (error as Error).name === "TimeoutError")
          return null;
        await new Promise((done) => setTimeout(done, 5));
      }
    }
  }

  /** Press, then time until the condition holds. The press is timed where it lands (page or frame). */
  async press(
    name: string,
    press: () => Promise<unknown>,
    condition: string,
    where: () => Promise<Page | Frame> | Page | Frame = () => this.page,
    pressedIn: Page | Frame = this.page,
  ): Promise<Step> {
    const before = this.bytes;
    await pressedIn.evaluate("window.__press = 0; window.__long = []");
    // The address changes at the press and the page only once its code is here: a page has opened when its
    // heading is another one than the page being left had.
    if (pressedIn === this.page)
      await this.page.evaluate(
        "window.__left = document.querySelector('h1')?.textContent",
      );
    await press();
    const place = await where();
    const at = await this.when(condition, place);
    const kib = Math.round((this.bytes - before) / 1024);
    if (args.includes("--trace"))
      console.log(`  … ${name}: ${at && Math.round(at)}`);
    if (at === null) console.log(`  (${name}: never, at ${this.page.url()})`);
    const from = (await pressedIn
      .evaluate("window.__press")
      .catch(() => 0)) as number;
    const long = (await place.evaluate("window.__long").catch(() => [])) as [
      number,
      number,
    ][];
    return {
      name,
      ms: at && from ? Math.round(at - from) : null,
      kib,
      longest: Math.round(
        Math.max(0, ...long.filter(([t]) => !at || t < at).map(([, d]) => d)),
      ),
    };
  }

  /** The tool frame showing now, once it has replaced `old`. */
  async tool(old?: Frame | null, timeout = 60_000): Promise<Frame> {
    const deadline = Date.now() + timeout;
    for (;;) {
      const frame = this.page
        .frames()
        .filter(
          (f) =>
            f !== old &&
            !f.isDetached() &&
            f.url().startsWith(`${SANDBOX_ORIGIN}/run`),
        )
        .at(-1);
      if (frame) return frame;
      if (Date.now() > deadline) throw new Error("no tool frame");
      await new Promise((done) => setTimeout(done, 10));
    }
  }

  /** Until nothing has come over the network for a while: the idle downloads are in. */
  async settle(quietMs = 1500, limitMs = 40_000) {
    const deadline = Date.now() + limitMs;
    let last = -1;
    this.#at = Date.now();
    while (Date.now() < deadline) {
      if (this.bytes !== last) {
        last = this.bytes;
        this.#at = Date.now();
      } else if (Date.now() - this.#at > quietMs) return;
      await this.page.waitForTimeout(100);
    }
  }
}

/** Made-up Community entries, as Firestore's REST API answers them. */
function fakeCards(count: number) {
  const s = (stringValue: string) => ({ stringValue });
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => ({
    document: {
      name: `projects/x/databases/(default)/documents/community/tool-${i}`,
      fields: {
        toolId: s(`tool-${i}`),
        ownerId: s(`someone-${i % 40}`),
        ownerName: s(`Musician ${i % 40}`),
        title: s(`Practice tool number ${i}`),
        description: s(
          "A made-up tool with a description about as long as people write, for timing the list.",
        ),
        category: s(["Metronome", "Rhythm", "Ear training"][i % 3]!),
        version: { integerValue: "1" },
        id: s(`tool-${i}`),
        publishedAt: { integerValue: String(now - i * 3_600_000) },
        updatedAt: { integerValue: String(now - i * 3_600_000) },
      },
    },
  }));
}

async function open(
  browser: Browser,
  profile: Profile,
  context?: BrowserContext,
): Promise<Visit> {
  const own =
    context ??
    (await browser.newContext({
      ...(profile === "phone" ? devices["Pixel 7"] : devices["Desktop Chrome"]),
      serviceWorkers: "block",
    }));
  if (!context) {
    await own.addInitScript(WATCH);
  }
  const page = await own.newPage();
  const cdp = await own.newCDPSession(page);
  await cdp.send("Network.enable");
  // Not Playwright's route(): that turns the browser's cache off, and every tool would download its code again.
  cdp.on("Fetch.requestPaused", ({ requestId, request }) => {
    const list =
      request.url.endsWith(":runQuery") &&
      (request.postData ?? "").includes('"community"');
    const answer = {
      requestId,
      responseCode: 200,
      responseHeaders: [
        { name: "Access-Control-Allow-Origin", value: "*" },
        { name: "Access-Control-Allow-Headers", value: "*" },
        { name: "Access-Control-Max-Age", value: "3600" },
        { name: "Content-Type", value: "application/json" },
      ],
      body: Buffer.from(JSON.stringify(list ? fakeCards(200) : [])).toString(
        "base64",
      ),
    };
    setTimeout(
      () => void cdp.send("Fetch.fulfillRequest", answer).catch(() => {}),
      FAKE_DATABASE_MS,
    );
  });
  await cdp.send("Fetch.enable", {
    patterns: [{ urlPattern: "https://firestore.googleapis.com/v1/*" }],
  });
  if (profile === "phone") {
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
  return new Visit(own, page, cdp);
}

/** Go somewhere by a link the app itself draws (added off to the side when this page has none). */
const follow = (visit: Visit, path: string) => async () => {
  // A phone keeps its links in a drawer, and scrolling to one costs time that isn't the page's. A link of
  // the page's own that is in the document is pressed where it is; the router hears the click either way.
  const there = await visit.page.evaluate(
    `(() => { const a = document.querySelector('a[href="${path}"]'); if (a) a.click(); return !!a; })()`,
  );
  if (!there) throw new Error(`no link to ${path} on ${visit.page.url()}`);
};
const at = (path: string, more = "true") =>
  `location.pathname === ${JSON.stringify(path)} && ${shows("h1")} && document.querySelector("h1").textContent !== window.__left && (${more})`;

const TOOL_READY = {
  "/practice/online-metronome": shows("button", "^play$"),
  "/practice/chromatic-tuner": shows("button", "^start listening$"),
  "/practice/chord-progression-play-along": shows("button", "^play$"),
  "/practice/online-looper-pedal": shows("button", "^record$"),
} as const;

const JOURNEYS: Record<
  string,
  (browser: Browser, profile: Profile) => Promise<Step[]>
> = {
  /** Home and round the main pages, then round again: the second time everything has been downloaded. */
  async pages(browser, profile) {
    const visit = await open(browser, profile);
    await visit.page.goto(APP_ORIGIN);
    await visit.when(at("/"));
    await visit.settle();
    const steps: Step[] = [];
    const stops: [string, string, string][] = [
      ["Templates", "/templates", shows("[data-testid=all-templates] a")],
      [
        "Community, list showing",
        "/community",
        shows("main", "Practice tool number"),
      ],
      ["My files", "/files", "true"],
      ["Settings", "/settings", "true"],
      ["Guides", "/guides", "true"],
      ["Home", "/", "true"],
    ];
    for (const round of ["first time", "again"])
      for (const [name, path, more] of stops) {
        try {
          steps.push(
            await visit.press(
              `${name}, ${round}`,
              follow(visit, path),
              at(path, more),
            ),
          );
        } catch (error) {
          console.log(`  (${name}: ${(error as Error).message})`);
          await visit.page.goto(APP_ORIGIN + path);
        }
        await visit.settle(800, 15_000);
      }
    await visit.context.close();
    return steps;
  },

  /** Templates → metronome → back → tuner → back → play-along → back → metronome again. */
  async tools(browser, profile) {
    const visit = await open(browser, profile);
    await visit.page.goto(`${APP_ORIGIN}/templates`);
    await visit.when(at("/templates"));
    await visit.settle();
    const steps: Step[] = [];
    const visits: [string, keyof typeof TOOL_READY][] = [
      ["1st tool (metronome)", "/practice/online-metronome"],
      ["2nd tool (tuner)", "/practice/chromatic-tuner"],
      ["3rd tool (play-along)", "/practice/chord-progression-play-along"],
      ["metronome again", "/practice/online-metronome"],
    ];
    for (const [name, path] of visits) {
      const step = await visit.press(
        name,
        follow(visit, path),
        TOOL_READY[path],
        () => visit.tool(),
      );
      const frame = await visit.tool();
      steps.push(step);
      // Where the frame's time went: its page, its code, then running it.
      const parts = (await frame.evaluate(`(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const run = performance.getEntriesByType("resource").find((r) => /\\/run-/.test(r.name));
        return { started: performance.timeOrigin, html: nav.responseEnd, code: run ? run.responseEnd : 0, dom: nav.domContentLoadedEventEnd };
      })()`)) as { started: number; html: number; code: number; dom: number };
      const pressed = (await visit.page.evaluate("window.__press")) as number;
      steps.push({
        name: `  ${name}: press to frame created`,
        ms: Math.round(parts.started - pressed),
      });
      steps.push({
        name: `  ${name}: frame's page here`,
        ms: Math.round(parts.html),
      });
      steps.push({
        name: `  ${name}: then its code here`,
        ms: Math.round(parts.code - parts.html),
      });
      steps.push({
        name: `  ${name}: then its code run`,
        ms: Math.round(parts.dom - parts.code),
      });
      await visit.settle(1000, 20_000);
      steps.push(
        await visit.press(
          `${name}: Back to Templates`,
          () =>
            visit.page.evaluate(
              "window.__press = performance.timeOrigin + performance.now(); history.back()",
            ),
          at("/templates", shows("[data-testid=all-templates] a")),
        ),
      );
      await visit.settle(800, 15_000);
    }
    await visit.context.close();
    return steps;
  },

  /** The first notes of a tool: how long after the press the real (sampled) sound is in. */
  async notes(browser, profile) {
    const steps: Step[] = [];
    for (const [name, path, button, instruments] of [
      [
        "Keyboard and scales, first key",
        "/templates/keyboard-shapes",
        "lab-keyboard",
        ["piano"],
      ],
      [
        "Chord Play-Along, Play",
        "/practice/chord-progression-play-along",
        "lab-play-button button",
        ["piano", "electric-bass", "drums"],
      ],
    ] as const) {
      const visit = await open(browser, profile);
      await visit.page.goto(APP_ORIGIN + path);
      const frame = await visit.tool();
      await visit.when(shows("button, lab-keyboard"), frame);
      await visit.settle(1500, 30_000);
      const loaded = instruments
        .map((i) => `lab.sound.isLoaded(${JSON.stringify(i)})`)
        .join(" && ");
      for (const round of ["first press", "after it stopped, again"]) {
        const target = frame.locator(button).first();
        steps.push(
          await visit.press(
            `${name}, ${round}`,
            () => target.click({ timeout: 10_000 }),
            loaded,
            () => frame,
            frame,
          ),
        );
        await visit.settle(1000, 20_000);
        if (instruments.length > 1) await target.click();
        await visit.page.waitForTimeout(500);
      }
      await visit.context.close();
    }
    // What the first key would cost if it asked for its own sample only.
    const visit = await open(browser, profile);
    await visit.page.goto(`${APP_ORIGIN}/templates/keyboard-shapes`);
    const frame = await visit.tool();
    await visit.when(shows("lab-keyboard"), frame);
    await visit.settle(1500, 30_000);
    const before = visit.bytes;
    const ms = (await frame.evaluate(
      `(async () => { const from = performance.now(); await lab.sound.loadNotes("piano", ["C4"]); return performance.now() - from; })()`,
    )) as number;
    steps.push({
      name: "One piano note, asked for by itself",
      ms: Math.round(ms),
      kib: Math.round((visit.bytes - before) / 1024),
    });
    await visit.context.close();
    return steps;
  },

  /** Score Player: the first score (its engraver downloads), the longest in the library, and playing it. */
  async score(browser, profile) {
    const visit = await open(browser, profile);
    await visit.page.goto(`${APP_ORIGIN}/templates/score-player`);
    const frame = await visit.tool();
    await visit.when(shows("button", "Try a sample"), frame);
    await visit.settle();
    const steps: Step[] = [];
    const drawn = `(() => { const s = document.querySelector("lab-sheet svg"); return s && s.getBoundingClientRect().height > 0 && s.querySelectorAll(".vf-notehead").length !== window.__heads; })()`;
    await frame.evaluate(`document.querySelector("#trySample").click()`);
    await visit.when(shows("#sampleList button"), frame);
    await visit.settle(1000, 15_000);
    const nth = (name: string) =>
      `[...document.querySelectorAll("#sampleList button")].find((b) => b.textContent.includes(${JSON.stringify(name)})).click()`;
    for (const [name, title] of [
      ["the first score", "Ode to Joy"],
      ["a song, voice and piano", "Im wunderschönen Monat Mai"],
      ["the first score again", "Ode to Joy"],
    ] as const) {
      await frame.evaluate(
        `window.__heads = document.querySelectorAll("lab-sheet svg .vf-notehead").length`,
      );
      steps.push(
        await visit.press(
          `Score Player, ${name}`,
          () => frame.evaluate(nth(title)),
          drawn,
          () => frame,
          frame,
        ),
      );
      await visit.settle(1200, 20_000);
    }
    // A long score: the bench's own, or a made-up piano piece, opened as a file.
    for (const bars of [32, 128]) {
      await frame.evaluate(
        `window.__heads = document.querySelectorAll("lab-sheet svg .vf-notehead").length`,
      );
      const file = {
        name: `long-${bars}.musicxml`,
        mimeType: "application/vnd.recordare.musicxml+xml",
        buffer: Buffer.from(longScore(bars)),
      };
      const start = Date.now();
      await frame.evaluate("window.__long = []");
      await frame.locator('input[type="file"]').first().setInputFiles(file);
      const done = await visit.when(drawn, frame, 90_000);
      const blocks = (await frame.evaluate("window.__long")) as [
        number,
        number,
      ][];
      steps.push({
        name: `Score Player, ${bars}-bar piano file`,
        ms: done && Math.round(done - start),
        longest: Math.round(Math.max(0, ...blocks.map(([, d]) => d))),
      });
      await visit.settle(800, 10_000);
    }
    await visit.context.close();
    return steps;
  },

  /** Song Studio: a 30-second song from the tests, opened, then left and opened again. */
  async song(browser, profile) {
    const visit = await open(browser, profile);
    visit.page.on("filechooser", () => {});
    const steps: Step[] = [];
    const song = {
      name: "01-strum-pop-c.mp3",
      mimeType: "audio/mpeg",
      buffer: readFileSync("tests/fixtures/chords/01-strum-pop-c.mp3"),
    };
    for (const round of ["first song", "the same song after coming back"]) {
      await visit.page.goto(`${APP_ORIGIN}/templates/song-studio`);
      const frame = await visit.tool();
      await visit.when(shows("button", "Open a song"), frame);
      await visit.settle(1500, 20_000);
      const chooser = visit.page.waitForEvent("filechooser");
      await frame.getByRole("button", { name: "Open a song" }).press("Enter");
      const before = visit.bytes;
      await frame.evaluate("window.__long = []");
      await visit.page.evaluate("window.__long = []");
      const start = Date.now();
      await (await chooser).setFiles(song);
      const since = (ms: number | null) => ms && Math.round(ms - start);
      const chords = await visit.when(
        `/BPM/.test(document.querySelector("#tempo")?.textContent || "")`,
        frame,
        150_000,
      );
      steps.push({
        name: `Song Studio, ${round}: chords and tempo`,
        ms: since(chords),
        kib: Math.round((visit.bytes - before) / 1024),
      });
      const written = await visit.when(
        `!!document.querySelector("#sheet svg")`,
        frame,
        150_000,
      );
      const pageLong = (await visit.page.evaluate("window.__long")) as [
        number,
        number,
      ][];
      const frameLong = (await frame.evaluate("window.__long")) as [
        number,
        number,
      ][];
      steps.push({
        name: `Song Studio, ${round}: score drawn`,
        ms: since(written),
        kib: Math.round((visit.bytes - before) / 1024),
        longest: Math.round(
          Math.max(
            0,
            ...pageLong.map(([, d]) => d),
            ...frameLong.map(([, d]) => d),
          ),
        ),
      });
    }
    await visit.context.close();
    return steps;
  },

  /** The Looper, with the browser's pretend microphone: Record pressed, then pressed again to hear the loop. */
  async looper(browser, profile) {
    const visit = await open(browser, profile);
    await visit.context.grantPermissions(["microphone"], {
      origin: APP_ORIGIN,
    });
    await visit.page.goto(`${APP_ORIGIN}/practice/online-looper-pedal`);
    const frame = await visit.tool();
    await visit.when(TOOL_READY["/practice/online-looper-pedal"], frame);
    await visit.settle();
    await frame.evaluate(`document.querySelector("#mode-free").click()`);
    // A real press: the app only records from one.
    const pedal = () => frame.locator("#pedal").click();
    const state = (name: string) =>
      `document.querySelector("#pedal").dataset.state === ${JSON.stringify(name)}`;
    const steps: Step[] = [];
    for (const round of ["first loop", "a loop after Clear"]) {
      steps.push(
        await visit.press(
          `Looper, ${round}: recording`,
          pedal,
          state("recording"),
          () => frame,
          frame,
        ),
      );
      await visit.page.waitForTimeout(3000);
      steps.push(
        await visit.press(
          `Looper, ${round}: playing back`,
          pedal,
          state("ready"),
          () => frame,
          frame,
        ),
      );
      await visit.page.waitForTimeout(1000);
      await frame.evaluate(
        `document.querySelector("#stop").click(); document.querySelector("#clear").click()`,
      );
      await visit.page.waitForTimeout(1000);
    }
    await visit.context.close();
    return steps;
  },

  /** Search boxes and the busiest switches: how long until the screen answers (Event Timing). */
  async typing(browser, profile) {
    const visit = await open(browser, profile);
    const steps: Step[] = [];
    const worst = async (name: string) => {
      await visit.page.waitForTimeout(600);
      const slow = (await visit.page.evaluate("window.__slow.splice(0)")) as [
        string,
        number,
        number,
      ][];
      const keys = slow.sort((a, b) => b[1] - a[1]);
      steps.push({ name, ms: keys[0]?.[1] ?? 16, longest: keys[0]?.[2] ?? 0 });
    };
    await visit.page.goto(`${APP_ORIGIN}/templates`);
    await visit.when(at("/templates"));
    await visit.settle();
    const search = visit.page.getByTestId("template-search");
    await search.click();
    await worst("press in Templates search");
    await search.pressSequentially("metronome", { delay: 120 });
    await worst("Templates search, slowest key");
    for (let i = 0; i < 9; i++) await search.press("Backspace", { delay: 60 });
    await worst("Templates search, clearing it, slowest key");
    await visit.page.goto(`${APP_ORIGIN}/community`);
    await visit.when(at("/community", shows("main", "Practice tool number")));
    await visit.settle();
    const find = visit.page
      .locator('main input[type="search"], main input[type="text"]')
      .first();
    await find.click();
    await worst("press in Community search");
    await find.pressSequentially("number 19", { delay: 120 });
    await worst("Community search over 200 tools, slowest key");
    await visit.page.goto(`${APP_ORIGIN}/settings`);
    await visit.when(at("/settings"));
    await visit.settle();
    if (profile === "phone") {
      await visit.page.getByTestId("menu-button").click();
      await worst("open the phone menu");
    }
    await visit.context.close();
    return steps;
  },

  /** The Workshop from the homepage, and Build pressed: how long until a request could leave. */
  async workshop(browser, profile) {
    const visit = await open(browser, profile);
    await visit.page.goto(APP_ORIGIN);
    await visit.when(at("/"));
    await visit.settle();
    await visit.page
      .getByTestId("hero-prompt")
      .fill("A metronome that skips every fourth bar");
    const steps = [
      await visit.press(
        "Build pressed on Home, Workshop showing",
        () =>
          visit.page.evaluate(
            `document.querySelector("[data-testid=hero-build]").click()`,
          ),
        at("/new", shows("textarea")),
      ),
    ];
    await visit.context.close();
    return steps;
  },

  /** Tomorrow: the same browser, its cache on, a new tab. Then its database client and the rest. */
  async nextday(browser, profile) {
    const steps: Step[] = [];
    for (const [name, path, ready] of [
      ["Home", "/", at("/")],
      ["Templates", "/templates", at("/templates")],
      ["Settings", "/settings", at("/settings")],
      [
        "Metronome",
        "/practice/online-metronome",
        TOOL_READY["/practice/online-metronome"],
      ],
    ] as const) {
      const first = await open(browser, profile);
      await first.page.goto(APP_ORIGIN + path);
      if (path.startsWith("/practice"))
        await first.when(ready, await first.tool());
      else await first.when(ready);
      await first.settle();
      await first.page.close();
      const visit = await open(browser, profile, first.context);
      await visit.page.goto(APP_ORIGIN + path, { waitUntil: "commit" });
      const done = await visit.when(
        ready,
        path.startsWith("/practice") ? await visit.tool() : visit.page,
      );
      const origin = (await visit.page.evaluate(
        "performance.timeOrigin",
      )) as number;
      const long = (await visit.page.evaluate("window.__long")) as [
        number,
        number,
      ][];
      steps.push({
        name: `Next day: ${name}`,
        ms: done && Math.round(done - origin),
        kib: Math.round(visit.bytes / 1024),
        longest: Math.round(Math.max(0, ...long.map(([, d]) => d))),
      });
      await visit.context.close();
    }
    return steps;
  },

  /** Leaving for another site and pressing Back: does the browser still hold the page, and if not, why? */
  async bfcache(browser, profile) {
    const steps: Step[] = [];
    for (const [name, path] of [
      ["Templates", "/templates"],
      ["Metronome", "/practice/online-metronome"],
    ] as const) {
      const visit = await open(browser, profile);
      await visit.page.goto(APP_ORIGIN + path);
      if (path.startsWith("/practice"))
        await visit.when(
          TOOL_READY["/practice/online-metronome"],
          await visit.tool(),
        );
      await visit.settle();
      await visit.page.evaluate("window.__kept = true");
      await visit.page.goto(`${SANDBOX_ORIGIN}/scores/manifest.json`);
      const start = Date.now();
      await visit.page.goBack({ waitUntil: "commit" });
      const done = await visit.when(at(path));
      const why = await visit.page.evaluate(
        `JSON.stringify(performance.getEntriesByType("navigation")[0].notRestoredReasons ?? null)`,
      );
      const kept = await visit.page.evaluate("window.__kept === true");
      console.log(
        `  ${name}, back from another site: ${kept ? "the same page, kept" : `loaded again (${why})`}`,
      );
      steps.push({
        name: `${name}, Back from another site`,
        ms: done && Math.round(done - start),
      });
      await visit.context.close();
    }
    return steps;
  },

  /** Memory: twenty tools opened and closed, then a metronome left running. */
  async memory(browser, profile) {
    const visit = await open(browser, profile);
    await visit.page.goto(`${APP_ORIGIN}/templates`);
    await visit.when(at("/templates"));
    await visit.settle();
    const steps: Step[] = [];
    const heap = async (name: string) => {
      for (let i = 0; i < 3; i++)
        await visit.cdp.send("HeapProfiler.collectGarbage");
      await visit.page.waitForTimeout(300);
      const { usedSize } = await visit.cdp.send("Runtime.getHeapUsage");
      const { nodes, documents, jsEventListeners } = await visit.cdp.send(
        "Memory.getDOMCounters",
      );
      console.log(
        `  ${name}: ${(usedSize / 1048576).toFixed(1)} MB, ${nodes} nodes, ${documents} documents, ${jsEventListeners} listeners`,
      );
      steps.push({
        name: `${name} (KiB of heap, not ms)`,
        ms: Math.round(usedSize / 1024),
      });
    };
    const paths = Object.keys(TOOL_READY) as (keyof typeof TOOL_READY)[];
    await heap("Memory before any tool");
    for (let i = 1; i <= 20; i++) {
      const path = paths[i % paths.length]!;
      await follow(visit, path)();
      const frame = await visit.tool();
      await visit.when(TOOL_READY[path], frame);
      await visit.page.goBack();
      await visit.when(
        at("/templates", shows("[data-testid=all-templates] a")),
      );
      if (i % 5 === 0) await heap(`Memory after ${i} tools opened and closed`);
    }
    await follow(visit, "/practice/online-metronome")();
    const frame = await visit.tool();
    await visit.when(TOOL_READY["/practice/online-metronome"], frame);
    await frame
      .getByRole("button", { name: /^play$/i })
      .first()
      .click();
    await visit.page.waitForTimeout(15_000);
    await heap("Metronome, 15 s");
    for (const minute of [1, 2, 3]) {
      await visit.page.waitForTimeout(60_000);
      await heap(`Metronome, ${minute} min more`);
    }
    await visit.context.close();
    return steps;
  },
};

/** A made-up two-stave piano piece: sixteenths over quarters, so 128 bars hold about 2,500 notes. */
function longScore(bars: number) {
  const steps = "CDEFGAB";
  const note = (
    i: number,
    octave: number,
    duration: number,
    type: string,
    staff: number,
    voice: number,
  ) =>
    `<note><pitch><step>${steps[i % 7]}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><voice>${voice}</voice><type>${type}</type><staff>${staff}</staff></note>`;
  const measures = Array.from({ length: bars }, (_, bar) => {
    const right = Array.from({ length: 16 }, (_, i) =>
      note(bar + i, 5, 1, "16th", 1, 1),
    ).join("");
    const left = Array.from({ length: 4 }, (_, i) =>
      note(bar + i * 2, 3, 4, "quarter", 2, 2),
    ).join("");
    const head = bar
      ? ""
      : `<attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`;
    return `<measure number="${bar + 1}">${head}${right}<backup><duration>16</duration></backup>${left}</measure>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measures}</part></score-partwise>`;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)]! : null;
};

async function main() {
  if (!Number.isSafeInteger(RUNS) || RUNS < 1)
    throw new Error("--runs needs a positive integer");
  const names = (
    flag("--only") ?? "pages,tools,notes,score,typing,workshop,nextday"
  ).split(",");
  const profiles = (flag("--profile")?.split(",") ?? [
    "desktop",
    "phone",
  ]) as Profile[];
  for (const name of names)
    if (!JOURNEYS[name]) throw new Error(`No journey called ${name}`);
  if (!args.includes("--no-build")) build();
  await checkBuilt();
  const servers = await startServers();
  const browser = await chromium.launch({
    executablePath: process.env.SPEED_CHROMIUM,
    // Playwright turns the back/forward cache off; the bfcache journey needs it as visitors have it.
    ignoreDefaultArgs: names.includes("bfcache")
      ? ["--disable-back-forward-cache"]
      : [],
    args: [
      CHROMIUM_MUTE,
      "--autoplay-policy=no-user-gesture-required",
      "--use-fake-device-for-media-stream",
      "--disable-site-isolation-trials",
      // A machine behind a proxy (the cloud) would otherwise reach other hosts through it.
      "--no-proxy-server",
      ...(args.includes("--shared-cache")
        ? [
            "--disable-features=SplitCacheByNetworkIsolationKey,IsolateOrigins,site-per-process",
          ]
        : ["--disable-features=IsolateOrigins,site-per-process"]),
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
    ],
  });
  const all: Record<string, unknown> = {};
  try {
    for (const profile of profiles)
      for (const journey of names) {
        const runs: Step[][] = [];
        for (let i = 0; i < RUNS; i++)
          runs.push(await JOURNEYS[journey]!(browser, profile));
        console.log(`\n${journey}, ${profile}, median of ${RUNS}:`);
        const rows = runs[0]!.map(({ name }) => {
          const same = runs.flatMap((run) =>
            run.filter((step) => step.name === name),
          );
          const of = (key: "ms" | "kib" | "longest") =>
            median(
              same.flatMap((step) => (step[key] == null ? [] : [step[key]])),
            );
          return {
            name,
            ms: of("ms"),
            all: same.map((s) => s.ms),
            kib: of("kib"),
            longest: of("longest"),
          };
        });
        for (const row of rows)
          console.log(
            `  ${row.name.padEnd(58)} ${String(row.ms ?? "never").padStart(7)} ms  (${row.all.join(", ")})${row.kib == null ? "" : `  ${row.kib} KiB`}${row.longest ? `  longest block ${row.longest} ms` : ""}`,
          );
        all[`${journey}/${profile}`] = rows;
        const file = flag("--json");
        if (file) writeFileSync(file, JSON.stringify(all, null, 1));
      }
  } finally {
    await browser.close();
    for (const server of servers) server.close();
  }
}

await main();
