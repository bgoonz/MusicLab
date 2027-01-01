import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  expect,
  test,
  type BrowserContext,
  type CDPSession,
  type Frame,
  type FrameLocator,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  onsetTime,
  scoreClock,
  type Beat,
  type Requested,
  type TapOnset,
} from "../../../bench/clock/analyse";
import { clockMarkdown, readRuns, type ClockRun } from "../../../bench/clock/report";
import { SPY_SCRIPT, TAKE_SPY, TAP_SCRIPT } from "../../../bench/clock/tap";
import { CHROMIUM_MUTE } from "../../../mute";
import { toolFrame } from "../../helpers";

/**
 * Clock bench (docs/features/tools/listening-bench.md): runs Standard Metronome, Timing Trainer, Chord
 * Play-Along (click only) and the Looper's click in muted headless Chromium, hears what each tool
 * really sends to the output inside its frame (tests/bench/clock/tap.ts), and scores every click:
 * missing, doubled, stacked, late, and the gaps against the grid the tool asked for. Three runs per
 * tool: plain, with the page's processor slowed, and slowed with the tab hidden for a while (the
 * plan's bar).
 *
 * Headless Chromium can't hide a tab: another page in front, or a minimised window, leaves
 * document.visibilityState "visible" and timers at full speed (tried in both headless modes, 11
 * December). So "hidden" sends the page-visibility signal to every frame (visibilityState "hidden",
 * a visibilitychange event, and back): the SDK's sound recovery, the app's looper and wake lock run
 * their hidden-tab code, but Chrome's own background throttling does not happen.
 *
 * It measures; it fails only when the bench itself is broken (no click asked for, nothing heard).
 * Settings, all optional:
 *   LISTEN_SECONDS     length of each run (default 12; `npm run listen:clock` uses 600)
 *   LISTEN_CPU         how many times slower the processor is in the slowed runs (default 4)
 *   LISTEN_TOOLS       comma list of tools (default all four)
 *   LISTEN_CONDITIONS  comma list of runs (default "slowed + hidden", the hardest, in the e2e suite;
 *                      `npm run listen:clock` runs "plain,slowed,slowed + hidden")
 * Results: .cache/listening-bench/clock/<seconds>s/ (a JSON per run and report.md).
 */

const SECONDS = Number(process.env.LISTEN_SECONDS ?? 12);
const CPU = Number(process.env.LISTEN_CPU ?? 4);
const TOOLS = (
  process.env.LISTEN_TOOLS ??
  "standard-metronome,gap-click-ramp,chord-play-along,looper"
).split(",");
// In the suite this bench only proves it still runs (it judges nothing), so one condition per tool
// does: the other two added about 130 s (20 December test trim).
const CONDITIONS = (process.env.LISTEN_CONDITIONS ?? "slowed + hidden").split(
  ",",
);
const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const OUT = join(ROOT, ".cache/listening-bench/clock", `${SECONDS}s`);

test.use({
  launchOptions: {
    args: [
      "--autoplay-policy=no-user-gesture-required",
      // No sound (tests/mute.ts), and Chromium's fake audio output, whose clock keeps time on this Mac
      // where the real one can stall headless (handoff, testing gotchas). The graph still runs.
      CHROMIUM_MUTE,
      "--disable-audio-output",
      "--host-resolver-rules=MAP firestore.googleapis.com ~NOTFOUND",
      "--site-per-process",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      // The same fake microphone as playwright.config.ts (it writes this file); the Looper records it.
      `--use-file-for-fake-audio-capture=${join(ROOT, ".cache/test-audio/a4-bursts.wav")}`,
    ],
    // Playwright turns background throttling off by default; left on, in case a headless tab can be hidden one day.
    ignoreDefaultArgs: [
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
    ],
  },
});

const runFrame = (page: Page): Frame =>
  page
    .frames()
    .find(
      (f) =>
        f !== page.mainFrame() &&
        /\/run(\.html)?$/.test(new URL(f.url()).pathname),
    )!;

interface Driver {
  path: string;
  /** What shows once the tool has loaded (default: its Play button). */
  ready?(view: FrameLocator): Locator;
  /** Set the tool up for the run (tempo, parts). */
  prepare?(view: FrameLocator, frame: Frame): Promise<void>;
  /** Start it the way a musician would. */
  start(view: FrameLocator, frame: Frame): Promise<void>;
}

const playButton = (view: FrameLocator) =>
  view.getByRole("button", { name: "Play", exact: true }).first();

const pressPlay = async (view: FrameLocator) => {
  const play = playButton(view);
  await expect(play).toBeEnabled();
  await play.press("Enter");
};

const DRIVERS: Record<string, Driver> = {
  "standard-metronome": {
    path: "/practice/online-metronome",
    async prepare(view, frame) {
      const field = view.getByLabel("Tempo in BPM");
      await field.fill("120");
      await field.press("Enter");
      await expect.poll(() => frame.evaluate("lab.clock.bpm")).toBe(120);
    },
    start: pressPlay,
  },
  "gap-click-ramp": {
    path: "/practice/metronome-with-silent-bars",
    start: pressPlay,
  },
  "chord-play-along": {
    path: "/practice/chord-progression-play-along",
    // The click alone: drums, chords and bass off with the tool's own switches, so each click can be heard.
    async prepare(_view, frame) {
      await frame.evaluate(() => {
        const set = (id: string, value: boolean | string) => {
          const el = document.getElementById(id) as
            | HTMLInputElement
            | HTMLSelectElement;
          if (typeof value === "boolean")
            (el as HTMLInputElement).checked = value;
          else el.value = value;
          el.dispatchEvent(new Event("change", { bubbles: true }));
          el.dispatchEvent(new Event("input", { bubbles: true }));
        };
        set("click", true);
        set("drums", "off");
        set("chords", false);
        set("bass", "off");
      });
    },
    start: pressPlay,
  },
  looper: {
    path: "/practice/online-looper-pedal",
    // Its transport (Play) shows only once a loop is recorded.
    ready: (view) => view.locator("#pedal"),
    // Record a first loop from the fake microphone (count-in, two bars), then play it: its click runs.
    async prepare(view) {
      const pedal = view.locator("#pedal");
      await expect(pedal).toBeEnabled();
      await pedal.press("Enter");
      await expect(view.locator("#play")).toBeEnabled({ timeout: 30_000 });
    },
    async start(view, frame) {
      await view.locator("#play").press("Enter");
      await expect.poll(() => frame.evaluate("lab.clock.running")).toBe(true);
    },
  },
};

async function throttle(
  context: BrowserContext,
  page: Page,
  frame: Frame,
  rate: number,
) {
  const sessions: CDPSession[] = [
    await context.newCDPSession(page),
    await context.newCDPSession(frame),
  ];
  for (const session of sessions)
    await session.send("Emulation.setCPUThrottlingRate", { rate });
  return sessions;
}

/** Milliseconds a fixed busy loop takes in the frame. */
const busy = (frame: Frame) =>
  frame.evaluate(() => {
    const t0 = performance.now();
    let x = 0;
    for (let i = 0; i < 3e6; i++) x += Math.sqrt(i);
    return (performance.now() - t0) * (x > 0 ? 1 : 0);
  });

/** The page-visibility signal, in every frame: what a hidden tab tells the page (see the top). */
async function showPage(page: Page, shown: boolean) {
  for (const f of page.frames())
    await f
      .evaluate((visible) => {
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          get: () => (visible ? "visible" : "hidden"),
        });
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => !visible,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      }, shown)
      .catch(() => {});
}

test.afterAll(() => {
  const runs = readRuns(OUT);
  if (runs.length) writeFileSync(join(OUT, "report.md"), clockMarkdown(runs));
});

for (const tool of TOOLS)
  for (const condition of CONDITIONS)
    test(`clock bench: ${tool}, ${condition}`, async ({ page, context }) => {
      test.setTimeout((SECONDS + 120) * 1000);
      const driver = DRIVERS[tool]!;
      await page.addInitScript(TAP_SCRIPT);
      await page.goto(driver.path);
      const view = toolFrame(page);
      await expect((driver.ready ?? playButton)(view)).toBeVisible({
        timeout: 30_000,
      });
      const frame = runFrame(page);
      await expect.poll(() => frame.evaluate(SPY_SCRIPT)).toBe(true);
      expect(await frame.evaluate("!!window.__benchTap")).toBe(true);
      await driver.prepare?.(view, frame);

      const requested: Requested[] = [];
      const beats: Beat[] = [];
      const onsets: TapOnset[] = [];
      let contexts = 0;
      let kinds: string[] = [];
      const take = async () => {
        const spy = (await frame.evaluate(TAKE_SPY)) as {
          clicks: Requested[];
          beats: Beat[];
        };
        requested.push(...spy.clicks);
        beats.push(...spy.beats);
        const tap = (await frame.evaluate("window.__benchTap.take()")) as {
          onsets: TapOnset[];
          contexts: number;
          kinds: string[];
          errors: string[];
        };
        onsets.push(...tap.onsets);
        contexts = tap.contexts;
        kinds = tap.kinds;
        expect(tap.errors).toEqual([]);
      };
      const audioNow = () =>
        frame.evaluate(
          "window.__benchTap.now() ?? lab.clock.inputTime()",
        ) as Promise<number>;

      // Forget what loading and preparing played (the Looper's recording count-in), then listen.
      await take();
      requested.length = beats.length = onsets.length = 0;
      await frame.evaluate("window.__benchTap.start()");
      await driver.start(view, frame);
      const startAudio = await audioNow();
      const started = Date.now();

      // How much slower the tool's frame really runs: the same busy loop before and after.
      const before = await busy(frame);
      const sessions = condition.includes("slowed")
        ? await throttle(context, page, frame, CPU)
        : [];
      const slowdown = (await busy(frame)) / before;
      // Hidden for a minute (or 40% of a short run) from 40% of the way in.
      const hiddenFor = Math.min(60, SECONDS * 0.4);
      const hidden: [number, number] | null = condition.includes("hidden")
        ? [SECONDS * 0.4, SECONDS * 0.4 + hiddenFor]
        : null;
      let hiddenAudio: [number, number] | null = null;
      let visibility: string | null = null;
      const elapsed = () => (Date.now() - started) / 1000;
      while (elapsed() < SECONDS) {
        const t = elapsed();
        if (hidden && !hiddenAudio && t >= hidden[0]) {
          const at = await audioNow();
          await showPage(page, false);
          visibility = (await frame.evaluate(
            "document.visibilityState",
          )) as string;
          hiddenAudio = [at, Number.NaN];
        } else if (
          hiddenAudio &&
          Number.isNaN(hiddenAudio[1]) &&
          t >= hidden![1]
        ) {
          await showPage(page, true);
          hiddenAudio[1] = await audioNow();
        } else if (Math.floor(t) % 5 === 0) await take();
        await page.waitForTimeout(250);
      }
      if (hiddenAudio && Number.isNaN(hiddenAudio[1])) {
        await showPage(page, true);
        hiddenAudio[1] = await audioNow();
      }
      for (const session of sessions)
        await session.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      const endAudio = await audioNow();
      // Let the last asked-for clicks sound, then collect.
      await page.waitForTimeout(600);
      await take();

      const from = startAudio + 0.2;
      const to = endAudio - 0.3;
      const heard = onsets.filter((o) => o.context === 1);
      const whole = scoreClock({ requested, onsets: heard, beats, from, to });
      const run: ClockRun = {
        tool,
        condition,
        seconds: SECONDS,
        cpu: CPU,
        slowdown,
        hidden,
        visibility,
        contexts,
        kinds,
        whole,
        whileHidden: hiddenAudio
          ? scoreClock({
              requested,
              onsets: heard,
              beats,
              from: hiddenAudio[0],
              to: hiddenAudio[1],
            })
          : null,
        when: new Date().toISOString().slice(0, 16).replace("T", " "),
        // Enough to score the run again, and the sound around each problem, to look at.
        raw: {
          requested: requested.map((r) => [
            r.t,
            r.audio,
            r.accent ? 1 : 0,
            r.volume ?? 1,
          ]),
          attacks: onsets.map((o) => [onsetTime(o), o.peak, o.context]),
        },
        snippets: onsets
          .filter((o) =>
            whole.problems.some(
              (p) =>
                p.what !== "missing" && Math.abs(onsetTime(o) - p.t) < 0.06,
            ),
          )
          .slice(0, 20),
      };
      mkdirSync(OUT, { recursive: true });
      writeFileSync(
        join(OUT, `${tool}-${condition.replace(/\W+/g, "-")}.json`),
        JSON.stringify(run, null, 1),
      );
      test.info().annotations.push({
        type: "clock bench",
        description: `${whole.requested} clicks: ${whole.missing} missing, ${whole.doubled} doubled, ${whole.stacked} stacked, ${whole.extra} extra, ${whole.late10} late >10 ms, gaps within 2 ms ${whole.gapsWithin2.toFixed(1)}%`,
      });
      // The bench itself worked: clicks were asked for and heard.
      expect(whole.requested).toBeGreaterThan(0);
      expect(whole.attacks).toBeGreaterThan(0);
    });
