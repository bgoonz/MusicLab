import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { expect, test, type Frame, type Page } from "@playwright/test";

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
  document.addEventListener("pointerdown", () => { window.__pressed ??= performance.now(); }, true);
  document.addEventListener("keydown", () => { window.__pressed ??= performance.now(); }, true);
})()`;

type Heard = { at: number; when: number; lead: number };

async function sandboxOf(page: Page): Promise<Frame> {
  await expect
    .poll(() => page.frames().some((f) => f.url().includes("/run.html")))
    .toBe(true);
  return page.frames().find((f) => f.url().includes("/run.html"))!;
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
const sameFrame = (page: Page) =>
  page.evaluate(
    () =>
      (
        document.querySelector('[data-testid="tool-iframe"]') as unknown as {
          __first?: boolean;
        }
      ).__first === true,
  );

test("the tool plays before the app is there, and plays on evenly as the app takes it over", async ({
  page,
  browserName,
}) => {
  test.skip(!movesFrames(browserName), "this browser reloads a moved frame");
  await page.addInitScript(WATCH_SOUND);
  const release = await holdApp(page);
  await page.goto("/practice/online-metronome", { waitUntil: "commit" });
  const sandbox = await sandboxOf(page);
  await sandbox.getByRole("button", { name: "Play", exact: true }).click();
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
  test(`the first press sounds on time: ${slug} (${what})`, async ({
    page,
    browserName,
  }) => {
    await page.addInitScript(WATCH_SOUND);
    // The hardest moment: pressed as soon as it can be, before the app has loaded where the browser allows it.
    const release = movesFrames(browserName) ? await holdApp(page) : () => {};
    await page.goto(`/practice/${slug}`, { waitUntil: "commit" });
    const sandbox = await sandboxOf(page);
    await sandbox.getByRole("button", { name: button }).first().click();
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

test("a device that has opened the app gets the app at once", async ({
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

test("a tool the app would start another way is started again by the app", async ({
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
  release();
  await appHasTool(page);
  expect(await sameFrame(page)).toBe(false);
  await expect(
    (await sandboxOf(page)).getByRole("button", { name: "Start listening" }),
  ).toBeEnabled();
});

test("a part of the SDK that doesn't download at first is asked for again", async ({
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
