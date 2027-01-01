import type {} from "../../../packages/sdk/src/index"; // window.lab typing
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import {
  expect,
  test,
  type Frame,
  type Locator,
  type Page,
} from "@playwright/test";

/**
 * A first visit to a practice page, on the built and pre-rendered site (playwright.layout-shift.config.ts; the dev
 * server has no such pages). Where the browser can move a running frame, the page starts the tool before the app
 * and the app takes it over (apps/web/head-start.js, src/sandbox/head-start.ts); elsewhere the app starts it.
 */

const APP = /\/assets\/index-[\w-]+\.js$/;
const movesFrames = (browser: string) => browser !== "webkit";

test.beforeEach(() => {
  test.skip(
    !test.info().config.configFile?.includes("layout-shift"),
    "needs the pre-rendered site: npm run test:layout-shift",
  );
});

/** In every frame: when each sound was asked for, and how far ahead of the audio clock it was to start. */
const WATCH_SOUND = `(() => {
  const heard = (window.__heard = []);
  for (const Node of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode, window.OscillatorNode]) {
    if (!Node || !Object.hasOwn(Node.prototype, "start")) continue;
    const start = Node.prototype.start;
    Node.prototype.start = function (when = 0, ...rest) {
      // Tone's own silent, always-on sources start at 0.
      if (when > 0) heard.push({ at: performance.now(), when, lead: when - this.context.currentTime });
      return start.call(this, when, ...rest);
    };
  }
  document.addEventListener("pointerdown", (event) => {
    // Beside the button (it moves while the tool lays itself out): not a press of it.
    if (event.target.closest?.("button")) window.__pressed ??= performance.now();
    else console.warn("first-visit: a press missed the button");
  }, true);
  document.addEventListener("keydown", () => { window.__pressed ??= performance.now(); }, true);
})()`;

/** A silent mono WAV file. */
function silence(seconds: number): Buffer {
  const rate = 8000;
  const size = seconds * rate * 2;
  const file = Buffer.alloc(44 + size);
  file.write("RIFF", 0);
  file.writeUInt32LE(36 + size, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(size, 40);
  return file;
}

type Heard = { at: number; when: number; lead: number };

async function sandboxOf(page: Page): Promise<Frame> {
  await expect
    .poll(() => page.frames().some((f) => f.url().includes("/run.html")))
    .toBe(true);
  return page.frames().find((f) => f.url().includes("/run.html"))!;
}

/**
 * Press a button of the tool as soon as it is drawn. For about 0.1 s Chromium can still give a press over a new frame to
 * the page around it (2 in 500 on a busy Mac), so one the tool never got is sent again; one it got has to work.
 */
async function press(sandbox: Frame, button: Locator) {
  await sandbox.evaluate(() => {
    const w = window as unknown as { __got?: boolean };
    w.__got = false;
    document.addEventListener("pointerdown", () => (w.__got = true), true);
  });
  await expect(async () => {
    await button.click();
    expect(
      await sandbox.evaluate(
        () => (window as unknown as { __got?: boolean }).__got,
      ),
    ).toBe(true);
  }).toPass({ intervals: [0], timeout: 5_000 });
}

/** The player grows as it opens a recording and pushes the tool down: a press in that moment misses the button. */
async function toolStandsStill(page: Page) {
  await page.getByTestId("tool-iframe").evaluate(async (frame) => {
    let top = NaN;
    for (let still = 0; still < 15; ) {
      await new Promise(requestAnimationFrame);
      const now = frame.getBoundingClientRect().top;
      still = now === top ? still + 1 : 0;
      top = now;
    }
  });
}

/** Hold the app's code back until `release()`, so a test can act before the app is there. */
async function holdApp(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(APP, async (route) => {
    await held;
    await route.continue();
  });
  return () => release();
}

const markFrame = (page: Page) =>
  page.evaluate(() => {
    const frame = document.querySelector('[data-testid="tool-iframe"]');
    (frame as unknown as { __first?: boolean }).__first = true;
  });

/** The app has the page: its own frame box holds the one frame, and nothing waits to be taken over. */
async function appHasTool(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const frames = document.querySelectorAll('[data-testid="tool-iframe"]');
        return (
          frames.length === 1 &&
          Object.keys(frames[0]!.parentElement!).some((key) =>
            key.startsWith("__reactFiber"),
          )
        );
      }),
    )
    .toBe(true);
}
/** Save as a held button does: faster than one save can follow another, so the last ones wait inside the tool. */
const saveOften = (sandbox: Frame) =>
  sandbox.evaluate(() => {
    for (let step = 1; step <= 12; step += 1) void window.lab.save({ step });
  });
const load = (sandbox: Frame) =>
  sandbox.evaluate(() => window.lab.load()).catch(() => "not there yet");

const sameFrame = (page: Page) =>
  page.evaluate(
    () =>
      (
        document.querySelector('[data-testid="tool-iframe"]') as unknown as {
          __first?: boolean;
        }
      ).__first === true,
  );

test("the tool plays before the app is there, and plays on evenly as the app takes it over @release", async ({
  page,
  browserName,
}) => {
  test.skip(!movesFrames(browserName), "this browser reloads a moved frame");
  await page.addInitScript(WATCH_SOUND);
  const release = await holdApp(page);
  await page.goto("/practice/online-metronome", { waitUntil: "commit" });
  const sandbox = await sandboxOf(page);
  await press(
    sandbox,
    sandbox.getByRole("button", { name: "Play", exact: true }),
  );
  await markFrame(page);
  await sandbox.evaluate(() => {
    const w = window as unknown as { __clicks: number[] };
    w.__clicks = [];
    const click = window.lab.sound.click.bind(window.lab.sound);
    (window.lab.sound as { click: unknown }).click = (
      time?: number,
      ...rest: []
    ) => {
      w.__clicks.push(time ?? 0);
      return click(time, ...rest);
    };
  });
  const clicks = () =>
    sandbox.evaluate(
      () => (window as unknown as { __clicks: number[] }).__clicks,
    );
  await expect.poll(async () => (await clicks()).length).toBeGreaterThan(1);
  release();
  await appHasTool(page);
  expect(await sameFrame(page)).toBe(true);
  const before = (await clicks()).length;
  await expect
    .poll(async () => (await clicks()).length)
    .toBeGreaterThan(before + 2);
  const times = await clicks();
  const gaps = times.slice(1).map((time, i) => time - times[i]!);
  // Every beat, none twice, all the same length: the clock never stopped or skipped.
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.002);
  // The app has the tool: its Stop is heard, and what it saves is kept.
  await sandbox.getByRole("button", { name: /^(Stop|Pause)$/ }).press("Enter");
  await expect
    .poll(() => sandbox.evaluate(() => window.lab.clock.running))
    .toBe(false);
  await sandbox.evaluate(() => window.lab.save({ kept: "yes" }));
  expect(await sandbox.evaluate(() => window.lab.load())).toEqual({
    kept: "yes",
  });
});

// One tool for each kind of code the sandbox loads only for the tools that name it (packages/sdk/src/optional.ts).
// The release checks run only the simplest: these measure time, and the Mac is busy then.
const FIRST_PRESSES: [slug: string, what: string, button: RegExp][] = [
  ["online-metronome", "nothing extra", /^Play$/],
  ["chord-progression-play-along", "the band, chords and shapes", /^Play$/],
  ["online-drum-machine", "patterns", /^Play$/],
  ["polyrhythm-trainer", "pads", /^(Play|Start)$/],
  ["metronome-with-silent-bars", "a merged tool's modes", /^(Play|Start)$/],
  ["interval-ear-training", "hints and numerals", /^Start$/],
  ["random-chord-progression", "the randomizer", /^Play$/],
  ["music-theory-calculator", "theory and instruments", /^Play$/],
  ["piano-interval-chord-identification", "the keyboard", /^(Play|Hear it)$/],
  ["vocal-warm-ups-in-your-range", "theory", /^Start$/],
  [
    "chromatic-tuner?settings=eyJ0b29sIjoiZHJvbmUifQ",
    "the drone, from a shared link",
    /^Start drone$/,
  ],
];
for (const [slug, what, button] of FIRST_PRESSES)
  test(`the first press sounds on time: ${slug} (${what})${slug === "online-metronome" ? " @release" : ""}`, async ({
    page,
    browserName,
  }) => {
    await page.addInitScript(WATCH_SOUND);
    page.on("console", (message) => {
      if (message.text().startsWith("first-visit:"))
        console.log(slug, message.text());
    });
    // The hardest moment: pressed as soon as it can be, before the app has loaded where the browser allows it.
    const release = movesFrames(browserName) ? await holdApp(page) : () => {};
    await page.goto(`/practice/${slug}`, { waitUntil: "commit" });
    const sandbox = await sandboxOf(page);
    // Sent a few hundredths of a second after the button is drawn, a press can land beside it. Then press again; one
    // that reached the button must sound.
    await expect(async () => {
      await sandbox.getByRole("button", { name: button }).first().click();
      expect(
        await sandbox.evaluate(
          () => (window as unknown as { __pressed?: number }).__pressed,
        ),
      ).toBeDefined();
    }).toPass({ intervals: [0], timeout: 5_000 });
    const heard = () =>
      sandbox.evaluate(
        () =>
          (window as unknown as { __heard: Heard[] }).__heard as unknown as {
            at: number;
            when: number;
            lead: number;
          }[],
      );
    await expect.poll(async () => (await heard()).length).toBeGreaterThan(0);
    const pressed = await sandbox.evaluate(
      () => (window as unknown as { __pressed: number }).__pressed,
    );
    const [first] = await heard();
    // Asked for within the press's own time (samples may still be on their way: a synth stands in), and never late.
    expect(first!.at - pressed).toBeLessThan(1500);
    expect(first!.lead).toBeGreaterThan(-0.05);
    if (movesFrames(browserName)) await markFrame(page);
    release();
    await appHasTool(page);
    if (movesFrames(browserName)) expect(await sameFrame(page)).toBe(true);
  });

test("a device that has opened the app gets the app at once @release", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (window.top === window)
      localStorage.setItem("practice-lab:guest-id", "guest-test");
  });
  const release = await holdApp(page);
  await page.goto("/practice/online-metronome", { waitUntil: "commit" });
  await expect(page.locator("#head-start")).toBeAttached();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("tool-iframe")).toHaveCount(0);
  release();
  await appHasTool(page);
});

test("a tool the app would start another way is started again by the app, from what it saved @release", async ({
  page,
  browserName,
}) => {
  test.skip(!movesFrames(browserName), "this browser reloads a moved frame");
  // A microphone delay measured here, which the page's own HTML knows nothing of.
  await page.addInitScript(() => {
    if (window.top === window)
      localStorage.setItem(
        "practice-lab:mic-latency",
        JSON.stringify({ latencyMs: 42, measuredAt: Date.now() }),
      );
  });
  const release = await holdApp(page);
  await page.goto("/practice/chromatic-tuner", { waitUntil: "commit" });
  const early = await sandboxOf(page);
  await expect(
    early.getByRole("button", { name: "Start listening" }),
  ).toBeVisible();
  await markFrame(page);
  await saveOften(early);
  release();
  await appHasTool(page);
  expect(await sameFrame(page)).toBe(false);
  await expect
    .poll(async () => load(await sandboxOf(page)))
    .toEqual({ step: 12 });
  await expect(
    (await sandboxOf(page)).getByRole("button", { name: "Start listening" }),
  ).toBeEnabled();
});

test("a part of the SDK that doesn't download at first is asked for again @release", async ({
  page,
}) => {
  let refused = 0;
  await page.route(/\/assets\/theory-[\w-]+\.js$/, (route) =>
    refused++ < 2 ? route.abort() : route.continue(),
  );
  await page.goto("/practice/vocal-warm-ups-in-your-range");
  await appHasTool(page);
  await expect
    .poll(
      async () =>
        (await sandboxOf(page))
          .getByRole("button", { name: "Start", exact: true })
          .isEnabled()
          .catch(() => false),
      { timeout: 20_000 },
    )
    .toBe(true);
  expect(refused).toBeGreaterThan(1);
});

/** Every load of the sandbox's page here, as the server sees them. */
function pageLoads(page: Page) {
  const loads: string[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest() && /\/run\.html/.test(request.url()))
      loads.push(request.url());
  });
  return loads;
}
/** A device that has opened the app: the app itself makes the tool's frame. */
const openedBefore = (page: Page) =>
  page.addInitScript(() => {
    if (window === window.top)
      localStorage.setItem("practice-lab:guest-id", "guest-first-visit-spec");
  });

test("a tool's page that didn't start is really loaded again, with the whole SDK @release", async ({
  page,
}) => {
  await openedBefore(page);
  const loads = pageLoads(page);
  // Safari's warm-up frame asks for the same script, and would be the one refused.
  await page.route(/\/warm\.html/, (route) => route.abort());
  let refused = 0;
  // As just after a deploy: the page from one version, its script from the other.
  await page.route(/\/assets\/run-[\w-]+\.js$/, (route) =>
    refused++ === 0
      ? route.fulfill({ status: 404, body: "" })
      : route.continue(),
  );
  await page.goto("/practice/vocal-warm-ups-in-your-range");
  const frame = page.getByTestId("tool-iframe");
  await expect(frame).toHaveAttribute("src", /#parts=theory$/);
  await expect
    .poll(
      async () =>
        (await sandboxOf(page))
          .getByRole("button", { name: "Start", exact: true })
          .isEnabled()
          .catch(() => false),
      { timeout: 20_000 },
    )
    .toBe(true);
  expect(loads).toHaveLength(2);
  await expect(frame).not.toHaveAttribute("src", /#/);
  // A part it doesn't name, at once.
  expect(
    await (
      await sandboxOf(page)
    ).evaluate(() => typeof window.lab.charts.parse("C | F")),
  ).toBe("object");
  await expect(page.getByText("This tool couldn't start")).toHaveCount(0);
});

for (const known of [false, true])
  test(`a part that stays missing until the page is loaded again (${known ? "started by the app" : "a first visit"}) @release`, async ({
    page,
  }) => {
    // Asking again on the same page is not enough in Safari, which remembers that a file a part imports was missing.
    if (known) await openedBefore(page);
    const loads = pageLoads(page);
    await page.route(/\/warm\.html/, (route) => route.abort());
    await page.route(/\/assets\/theory-[\w-]+\.js$/, (route) =>
      loads.length < 2
        ? route.fulfill({ status: 404, body: "" })
        : route.continue(),
    );
    await page.goto("/practice/vocal-warm-ups-in-your-range");
    await expect
      .poll(
        async () =>
          (await sandboxOf(page))
            .getByRole("button", { name: "Start", exact: true })
            .isEnabled()
            .catch(() => false),
        { timeout: 20_000 },
      )
      .toBe(true);
    await appHasTool(page);
    expect(loads).toHaveLength(2);
    await expect(page.getByText("This tool couldn't start")).toHaveCount(0);
  });

for (const known of [false, true])
  test(`a tool finds nothing in its address (${known ? "started by the app" : "a first visit"}) @release`, async ({
    page,
  }) => {
    if (known) await openedBefore(page);
    // What the address says as the tool's first element arrives, which is before any of its scripts runs.
    await page.addInitScript(() => {
      if (window === window.top) return;
      new MutationObserver((_changes, watching) => {
        if (!document.body?.firstElementChild) return;
        (window as unknown as { __hash?: string }).__hash = location.hash;
        watching.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto("/practice/vocal-warm-ups-in-your-range");
    await appHasTool(page);
    await expect(page.getByTestId("tool-iframe")).toHaveAttribute(
      "src",
      /#parts=theory$/,
    );
    await expect
      .poll(async () =>
        (await sandboxOf(page)).evaluate(
          () => (window as unknown as { __hash?: string }).__hash,
        ),
      )
      .toBe("");
    expect(
      await (await sandboxOf(page)).evaluate(() => document.URL),
    ).not.toContain("#");
  });

test("what a tool saved before the app came is kept as the app takes it over @release", async ({
  page,
  browserName,
}) => {
  test.skip(!movesFrames(browserName), "this browser reloads a moved frame");
  const release = await holdApp(page);
  await page.goto("/practice/online-metronome", { waitUntil: "commit" });
  const sandbox = await sandboxOf(page);
  await sandbox
    .getByRole("button", { name: "Play", exact: true })
    .waitFor({ state: "visible" });
  await markFrame(page);
  await saveOften(sandbox);
  // The tool reads back its own save meanwhile.
  await expect.poll(() => load(sandbox)).toEqual({ step: 12 });
  release();
  await appHasTool(page);
  expect(await sameFrame(page)).toBe(true);
  await page.reload();
  await appHasTool(page);
  await expect
    .poll(async () => load(await sandboxOf(page)))
    .toEqual({ step: 12 });
});

test("what a tool saved is kept when the visitor leaves before the app came @release", async ({
  page,
  browserName,
}) => {
  test.skip(!movesFrames(browserName), "this browser reloads a moved frame");
  const release = await holdApp(page);
  await page.goto("/practice/online-metronome", { waitUntil: "commit" });
  const sandbox = await sandboxOf(page);
  await sandbox.getByRole("button", { name: "Play", exact: true }).waitFor();
  await saveOften(sandbox);
  await expect.poll(() => load(sandbox)).toEqual({ step: 12 });
  await page.goto("about:blank");
  release();
  await page.goto("/practice/online-metronome");
  await appHasTool(page);
  await expect
    .poll(async () => load(await sandboxOf(page)))
    .toEqual({ step: 12 });
});

// The built site sends the live site's enforced policy (scripts/checks/speed/layout-shift-site.mjs).
test.describe("with the security policy enforced", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __blocked: string[] };
      w.__blocked = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        w.__blocked.push(`${event.effectiveDirective} ${event.blockedURI}`);
      });
    });
  });
  const blocked = (page: Page) =>
    page.evaluate(
      () => (window as unknown as { __blocked: string[] }).__blocked,
    );
  /** The app's own ⋯ menu above the tool opens. */
  async function menuWorks(page: Page) {
    await page
      .getByTestId("tool-frame")
      .getByRole("button", { name: "More", exact: true })
      .click();
    await expect(page.getByRole("menu")).toBeVisible();
  }

  test("a practice page opened directly plays and its menu works, first and again @release", async ({
    page,
  }) => {
    for (const visit of ["first", "returning"]) {
      const answer = await page.goto("/practice/online-metronome");
      expect(answer?.headers()["content-security-policy"], visit).toContain(
        "script-src 'self'",
      );
      await appHasTool(page);
      const sandbox = await sandboxOf(page);
      await press(
        sandbox,
        sandbox.getByRole("button", { name: "Play", exact: true }),
      );
      await expect
        .poll(() => sandbox.evaluate(() => window.lab.clock.running))
        .toBe(true);
      await menuWorks(page);
      expect(await blocked(page), visit).toEqual([]);
    }
  });

  test("the homepage draws, and its links work @release", async ({ page }) => {
    await page.goto("/");
    const link = page.getByRole("link", { name: "Templates" }).first();
    await expect
      .poll(() =>
        link.evaluate((element) =>
          Object.keys(element).some((key) => key.startsWith("__reactFiber")),
        ),
      )
      .toBe(true);
    await link.click();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await blocked(page)).toEqual([]);
  });

  test("Loop a Passage plays a recording @release", async ({ page }) => {
    // Kept from the headless browser, which would cancel it and close the player.
    page.on("filechooser", () => {});
    await page.goto("/practice/loop-tiktok-instagram-video");
    await appHasTool(page);
    const sandbox = await sandboxOf(page);
    await press(sandbox, sandbox.locator('[data-switch="recording"]'));
    await sandbox.getByRole("button", { name: "Open a recording" }).click();
    await page.getByTestId("media-panel-file").setInputFiles({
      name: "solo.wav",
      mimeType: "audio/wav",
      buffer: silence(4),
    });
    await expect(sandbox.locator("#file")).toHaveText("solo.wav");
    await toolStandsStill(page);
    await press(
      sandbox,
      sandbox.getByRole("button", { name: "Play", exact: true }),
    );
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll("audio, video")].some(
            (media) => (media as HTMLMediaElement).currentTime > 0,
          ),
        ),
      )
      .toBe(true);
    await menuWorks(page);
    expect(await blocked(page)).toEqual([]);
  });
});

test("a phone turned before the app comes keeps its running tool @release", async ({
  page,
  browserName,
}) => {
  test.skip(!movesFrames(browserName), "this browser reloads a moved frame");
  await page.setViewportSize({ width: 390, height: 844 });
  const release = await holdApp(page);
  await page.goto("/practice/online-metronome", { waitUntil: "commit" });
  const sandbox = await sandboxOf(page);
  await sandbox.getByRole("button", { name: "Play", exact: true }).waitFor();
  await markFrame(page);
  await page.setViewportSize({ width: 844, height: 390 });
  release();
  await appHasTool(page);
  expect(await sameFrame(page)).toBe(true);
});

test("a link followed before the app takes the tool leaves no tool behind @release", async ({
  page,
  browserName,
}) => {
  test.skip(!movesFrames(browserName), "this browser reloads a moved frame");
  // The page's own code never comes, so nothing takes the frame; the app draws without it after a few seconds.
  await page.route(/\/assets\/PracticePage-[\w-]+\.js$/, () => {});
  await page.goto("/practice/online-metronome", { waitUntil: "commit" });
  await sandboxOf(page);
  const link = page.getByRole("link", { name: "Templates" }).first();
  await expect
    .poll(
      () =>
        link.evaluate((element) =>
          Object.keys(element).some((key) => key.startsWith("__reactFiber")),
        ),
      { timeout: 15_000 },
    )
    .toBe(true);
  await expect(page.getByTestId("tool-iframe")).toHaveCount(1);
  await link.press("Enter");
  await expect(page).toHaveURL(/\/templates$/);
  await expect(page.getByTestId("tool-iframe")).toHaveCount(0, {
    timeout: 1_000,
  });
});

test("the app starts on a page that arrives slowly while its own files are cached @release", async ({
  page,
  baseURL,
}) => {
  // The site, passed on: scripts may be kept, and from the second visit the page stops just before #root.
  let stall = false;
  const server = createServer(async (request, response) => {
    const answer = await fetch(new URL(request.url ?? "/", baseURL), {
      headers: { accept: request.headers.accept ?? "*/*" },
    });
    const body = Buffer.from(await answer.arrayBuffer());
    const type = answer.headers.get("content-type") ?? "";
    response.writeHead(answer.status, {
      "Content-Type": type,
      "Content-Security-Policy":
        answer.headers.get("content-security-policy") ?? "",
      "Cache-Control": request.url?.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    });
    const root = type.includes("html") ? body.indexOf('<div id="root"') : -1;
    if (!stall || root < 0) return void response.end(body);
    response.write(body.subarray(0, root));
    await new Promise((resolve) => setTimeout(resolve, 2500));
    response.end(body.subarray(root));
  });
  await new Promise<void>((done) => server.listen(0, "localhost", done));
  try {
    const site = `http://localhost:${(server.address() as AddressInfo).port}`;
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const drawn = () =>
      page.evaluate(() => {
        const bar = document.querySelector('[data-testid="tool-bar"]');
        return (
          !!bar && Object.keys(bar).some((key) => key.startsWith("__react"))
        );
      });
    // The sandbox doesn't know this address, so the tool never starts here and the app comes after 5 s, once.
    await page.goto(`${site}/practice/online-metronome`);
    await expect.poll(drawn, { timeout: 15_000 }).toBe(true);
    stall = true;
    await page.goto(`${site}/practice/online-metronome`, {
      waitUntil: "commit",
    });
    await expect.poll(drawn, { timeout: 15_000 }).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
