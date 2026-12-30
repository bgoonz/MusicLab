import {
  expect,
  test,
  type Frame,
  type Locator,
  type Page,
} from "@playwright/test";
import { ENABLE_TAB_RIFF_TRAINER } from "../../templates/feature-flags";
import { status, toolFrame } from "./helpers";

// Listen to what reaches the speakers: every connection to an AudioContext's destination is also fed
// to an analyser, in every frame (the tool runs in the sandbox frame).
const tapScript = () => {
  const connect = AudioNode.prototype.connect as (
    this: AudioNode,
    ...args: unknown[]
  ) => unknown;
  const taps: AnalyserNode[] = [];
  const tapped = new WeakMap<BaseAudioContext, AnalyserNode>();
  (AudioNode.prototype as unknown as { connect: unknown }).connect = function (
    this: AudioNode,
    ...args: unknown[]
  ) {
    const result = connect.apply(this, args);
    if (args[0] instanceof AudioDestinationNode) {
      let tap = tapped.get(this.context);
      if (!tap) {
        tap = this.context.createAnalyser();
        tap.fftSize = 2048;
        tapped.set(this.context, tap);
        taps.push(tap);
      }
      connect.call(this, tap);
    }
    return result;
  };
  (window as unknown as { audioPeak: () => number }).audioPeak = () => {
    let peak = 0;
    for (const tap of taps) {
      const data = new Float32Array(tap.fftSize);
      tap.getFloatTimeDomainData(data);
      for (const value of data) peak = Math.max(peak, Math.abs(value));
    }
    return peak;
  };
  // How far the audio clocks have run (s), to tell a sound after Stop from a slow clock still fading.
  (window as unknown as { audioTime: () => number }).audioTime = () =>
    Math.max(0, ...taps.map((tap) => tap.context.currentTime));
};

/** The loudest sample heard over `ms` milliseconds. */
async function peakOver(frame: Frame, ms: number) {
  return frame.evaluate(async (duration) => {
    const read = (window as unknown as { audioPeak: () => number }).audioPeak;
    let peak = 0;
    const end = performance.now() + duration;
    while (performance.now() < end) {
      peak = Math.max(peak, read());
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return peak;
  }, ms);
}

/**
 * Listens until something is heard, for `ms` at most, and gives how loud it was. Start it before the press: in a
 * slow count-in the next click is almost two seconds after the first, so listening from later can miss both.
 */
async function firstSound(frame: Frame, ms = 8000) {
  return frame.evaluate(async (longest) => {
    const read = (window as unknown as { audioPeak: () => number }).audioPeak;
    const end = performance.now() + longest;
    let peak = read();
    while (peak <= 0.005 && performance.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      peak = read();
    }
    return peak;
  }, ms);
}

/**
 * Presses Stop, waits out the 30 ms fade and the key press's round trip, then expects `ms` of silence. When
 * something is heard it lists each reading: the ms since Stop by the page's clock and by the audio clock, and
 * the level. A reading holds the last 2048 samples (about 45 ms), so up to some 80 ms of audio after Stop is
 * what was sounding before it, however long that took on a slow clock; later is a sound Stop let through.
 */
async function expectSilenceAfter(stop: Locator, frame: Frame, ms: number) {
  type Heard = { audioPeak: () => number; audioTime: () => number };
  const before = await frame.evaluate(() => [
    performance.now(),
    (window as unknown as Heard).audioTime(),
  ]);
  await stop.press("Enter");
  await stop.page().waitForTimeout(150);
  const levels = await frame.evaluate(
    async ([duration, wall, audio]) => {
      const { audioPeak, audioTime } = window as unknown as Heard;
      const all: [number, number, number][] = [];
      const end = performance.now() + duration!;
      while (performance.now() < end) {
        all.push([
          performance.now() - wall!,
          (audioTime() - audio!) * 1000,
          audioPeak(),
        ]);
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      return all;
    },
    [ms, ...before],
  );
  const heard = levels.filter(([, , level]) => level >= 0.002);
  const last = levels.at(-1)!;
  expect(
    Math.max(...levels.map(([, , level]) => level)),
    `heard after Stop (${heard.length} of ${levels.length} readings; the audio clock ran ${Math.round(last[1])} ms in ${Math.round(last[0])}): ` +
      heard
        .slice(0, 40)
        .map(
          ([wall, audio, level]) =>
            `${Math.round(wall)} ms (audio ${Math.round(audio)}) ${level.toFixed(4)}`,
        )
        .join(", "),
  ).toBeLessThan(0.002);
}

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

test("Stop silences the band at once, even the bar it had already queued", async ({
  page,
}) => {
  await page.addInitScript(tapScript);
  await page.goto("/templates/chord-play-along/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  // Slow, so each downbeat queues four seconds of band.
  await frame.locator("lab-tempo input[type=range]").fill("60");
  const play = frame.locator("lab-play-button button");
  // A click into the tool right after it redraws can be lost; press until it's playing.
  const press = (pressed: "true" | "false") =>
    expect(async () => {
      if ((await play.getAttribute("data-playing")) !== pressed)
        await play.click();
      await expect(play).toHaveAttribute("data-playing", pressed, {
        timeout: 1_000,
      });
    }).toPass({ timeout: 10_000 });
  await press("true");
  await expect(frame.locator("#current")).toHaveText("C", { timeout: 10_000 });
  const sandbox = sandboxFrame(page);
  expect(await peakOver(sandbox, 600)).toBeGreaterThan(0.01);

  await press("false");
  // Allow the 30 ms fade and the click's round trip, then nothing should be heard.
  await page.waitForTimeout(150);
  expect(await peakOver(sandbox, 1500)).toBeLessThan(0.002);

  // And Play works again afterwards.
  await press("true");
  await expect(frame.locator("#current")).toHaveText("C", { timeout: 10_000 });
  expect(await peakOver(sandbox, 600)).toBeGreaterThan(0.01);
});

// Bryan, 19 December 2026: Stop silences everything at once, whatever state it is in.
test("Score Player's Stop silences the count-in and the notes at once, and works while sounds load", async ({
  page,
}) => {
  await page.addInitScript(tapScript);
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
  await frame.locator("#sampleList button").first().press("Enter");
  await expect(frame.locator("#sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  await frame.locator("#rate").selectOption("50"); // a count-in of seven seconds
  const sheet = frame.locator("lab-sheet");
  const play = frame.locator("#play button");
  const sandbox = sandboxFrame(page);
  const silent = async () => {
    // The 30 ms fade and the key press's round trip, then nothing.
    await page.waitForTimeout(150);
    expect(await peakOver(sandbox, 2500)).toBeLessThan(0.002);
    await expect(play).toContainText("Play");
    await expect(sheet).not.toHaveAttribute("playing", "");
  };

  // In the count-in: its later clicks were already asked for.
  const countIn = firstSound(sandbox);
  await play.press("Enter");
  await expect(sheet).toHaveAttribute("playing", "");
  expect(await countIn).toBeGreaterThan(0.005);
  await play.press("Enter");
  await silent();

  // On a held note.
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Count-in").selectOption("0");
  await frame.locator("#position").fill("4");
  const note = firstSound(sandbox);
  await play.press("Enter");
  expect(await note).toBeGreaterThan(0.005);
  await play.press("Enter");
  await silent();

  // While its sounds still load: it never starts.
  await sandbox.evaluate(() => {
    const { sound } = (
      window as unknown as {
        lab: { sound: { load(...names: string[]): Promise<unknown> } };
      }
    ).lab;
    const load = sound.load;
    sound.load = async (...names) => {
      sound.load = load;
      await new Promise((resolve) => setTimeout(resolve, 800));
      return load(...names);
    };
  });
  await play.press("Enter");
  await expect(play).toContainText("Stop");
  await play.press("Enter");
  await silent();
});

test("Tab Riff Trainer's Stop silences the count-in and the riff at once", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  await page.addInitScript(tapScript);
  await page.goto("/templates/tab-riff-trainer/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const start = frame.locator("#start");
  const sandbox = sandboxFrame(page);
  const stopped = async () => {
    await expectSilenceAfter(start, sandbox, 1500);
    await expect(start).toHaveText("Start");
  };

  await start.press("Enter");
  await expect(frame.locator("#status")).toContainText("Count-in", {
    timeout: 10_000,
  });
  expect(await peakOver(sandbox, 900)).toBeGreaterThan(0.005);
  await stopped();

  // Mid-phrase, without the click: the notes themselves stop ringing.
  await frame.locator("#click").press("Enter");
  await start.press("Enter");
  await expect(frame.locator("#status")).toContainText("Loop 1", {
    timeout: 10_000,
  });
  expect(await peakOver(sandbox, 900)).toBeGreaterThan(0.005);
  await stopped();
});

// Functions, not strings: the sandbox's CSP has no 'unsafe-eval', so a string predicate can't run there.
type SandboxWindow = typeof globalThis & {
  lab: { clock: { running: boolean } };
  audioPeak: () => number;
};
const clockRunning = () => (globalThis as SandboxWindow).lab.clock.running;
const sounding = () => (globalThis as SandboxWindow).audioPeak() > 0.01;
for (const [file, playing] of [
  [
    "trade-fours",
    () => document.getElementById("turn")?.dataset.phase === "band",
  ],
  ["groove-pads", () => document.querySelector("#pads .now") !== null],
  ["standard-metronome", clockRunning],
  ["polyrhythm-trainer", clockRunning],
  ["rhythm-reading", clockRunning],
  // These play by themselves: sounding is enough.
  ["vocal-warm-ups", sounding],
  ["interval-ear", sounding],
] as const)
  test(`${file}: Stop silences everything at once`, async ({ page }) => {
    await page.addInitScript(tapScript);
    await page.goto(`/templates/${file}/edit`);
    await expect(status(page)).toHaveText("running");
    const play = toolFrame(page).locator("lab-play-button button").first();
    const sandbox = sandboxFrame(page);
    await play.press("Enter");
    await sandbox.waitForFunction(playing, null, { timeout: 15_000 });
    expect(await peakOver(sandbox, 600)).toBeGreaterThan(0.01);
    await expectSilenceAfter(play, sandbox, 2000);
  });
