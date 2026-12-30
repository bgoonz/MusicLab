import { expect, test, type Frame, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

/**
 * Clapping a polyrhythm into the microphone, through the real path: the app page's microphone is a
 * MediaStream fed by synthetic claps and the "speaker's" marimba notes (an AudioContext that only
 * feeds that stream, never the speakers; the browser is muted too), so they reach the AudioWorklet's
 * onset detector, the app's mic events and the template's clap logic as on a phone.
 */

async function openTrainer(page: Page) {
  await page.goto("/templates/polyrhythm-trainer/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Polyrhythm Trainer",
  );
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

interface Sound {
  /** Wall-clock ms (performance.timeOrigin + performance.now()). */
  at: number;
  kind: "clap" | "note";
  level: number;
  hz?: number;
}

/** Replaces the app page's microphone with a stream it can play claps and notes into. */
async function fakeMicrophone(page: Page) {
  await page.evaluate(() => {
    const context = new AudioContext();
    const stream = context.createMediaStreamDestination();
    // A quiet room: a little noise all the time.
    const room = context.createBuffer(
      1,
      context.sampleRate * 2,
      context.sampleRate,
    );
    const samples = room.getChannelData(0);
    for (let i = 0; i < samples.length; i++)
      samples[i] = (Math.random() * 2 - 1) * 0.003;
    const hiss = context.createBufferSource();
    hiss.buffer = room;
    hiss.loop = true;
    hiss.connect(stream);
    hiss.start();
    navigator.mediaDevices.getUserMedia = async () => {
      await context.resume();
      return stream.stream;
    };
    const clap = (level: number) => {
      const rate = context.sampleRate;
      const buffer = context.createBuffer(1, Math.round(rate * 0.15), rate);
      const data = buffer.getChannelData(0);
      // Noise through a resonator near 1.6 kHz, a 1.5 ms attack and a 20 ms decay.
      const w = (2 * Math.PI * 1600) / rate;
      const r = 1 - w / 2.4;
      let y1 = 0,
        y2 = 0;
      for (let i = 0; i < data.length; i++) {
        const y =
          Math.sqrt(1 - r) * 0.3 * (Math.random() * 2 - 1) +
          2 * r * Math.cos(w) * y1 -
          r * r * y2;
        y2 = y1;
        y1 = y;
        const t = i / rate;
        data[i] = level * y * Math.min(1, t / 0.0015) * Math.exp(-t / 0.02);
      }
      return buffer;
    };
    const note = (hz: number, level: number) => {
      const rate = context.sampleRate;
      const buffer = context.createBuffer(1, Math.round(rate * 0.6), rate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        data[i] =
          level *
          Math.min(1, t / 0.002) *
          Math.exp(-t / 0.18) *
          Math.sin(2 * Math.PI * hz * t);
      }
      return buffer;
    };
    (
      window as unknown as { playIntoMic: (sounds: Sound[]) => void }
    ).playIntoMic = (sounds) => {
      const wall = performance.timeOrigin + performance.now();
      for (const sound of sounds) {
        const source = context.createBufferSource();
        source.buffer =
          sound.kind === "clap"
            ? clap(sound.level)
            : note(sound.hz ?? 784, sound.level);
        source.connect(stream);
        source.start(
          Math.max(
            context.currentTime,
            context.currentTime + (sound.at - wall) / 1000,
          ),
        );
      }
    };
  });
}

/**
 * The next cycles' sounds, in wall-clock ms, from the trainer's own timeline: your claps (with a
 * little jitter and one extra half way between two) and the other voice's notes from the speaker.
 */
async function plan(sandbox: Frame, cycles: number[]) {
  const timeline = (await sandbox.evaluate(
    "({ start: current.start, length: current.length, bar: cycle })",
  )) as { start: number; length: number; bar: number };
  return (await sandbox.evaluate(
    ({ cycles, timeline }) => {
      const { start, length, bar } = timeline;
      const wall = performance.timeOrigin + performance.now();
      const now = window.lab.clock.inputTime();
      const toWall = (t: number) => wall + (t - now) * 1000;
      const jitter = [8, -6, 4, -10, 0, 6, -4, 10];
      const sounds: Sound[] = [];
      const claps: number[] = [];
      let n = 0;
      for (const pass of cycles) {
        const from = start + (pass - bar) * length;
        // You: the low voice, 2 notes a cycle. The speaker: the high voice, 3 (soft on the shared beat).
        for (let k = 0; k < 2; k++) {
          const t = from + (k / 2) * length;
          claps.push(t);
          sounds.push({
            at: toWall(t) + jitter[n++ % jitter.length]!,
            kind: "clap",
            level: 0.6,
          });
        }
        for (let k = 0; k < 3; k++)
          sounds.push({
            at: toWall(from + (k / 3) * length),
            kind: "note",
            hz: 784,
            level: k === 0 ? 0.05 : 0.2,
          });
      }
      // One extra clap, between the first cycle's two notes and away from the speaker's.
      const extra = start + (cycles[0]! - bar) * length + length * 0.25;
      sounds.push({ at: toWall(extra), kind: "clap", level: 0.6 });
      return { sounds, claps, extra };
    },
    { cycles, timeline },
  )) as { sounds: Sound[]; claps: number[]; extra: number };
}

test("claps into the microphone are scored per note, the speaker's notes and an extra clap aren't taken for notes", async ({
  page,
}) => {
  const frame = await openTrainer(page);
  const sandbox = sandboxFrame(page);
  await fakeMicrophone(page);
  await frame.locator("#ratio").selectOption("3:2");
  await frame.locator("#listen-first").press("Space");
  await expect(frame.locator("#listen-first")).not.toBeChecked();
  await frame.locator("#input").selectOption("mic");
  await frame.locator("lab-tempo input[type=range]").fill("80");
  await frame.locator("lab-play-button button").press("Enter");
  await expect
    .poll(() => sandbox.evaluate("cycle"), { timeout: 10_000, intervals: [20] })
    .toBe(0);
  // The speaker plays from cycle 1; you clap cycles 1 to 3.
  const { sounds, claps } = await plan(sandbox, [1, 2, 3]);
  await page.evaluate(
    (sounds) =>
      (window as unknown as { playIntoMic: (s: unknown) => void }).playIntoMic(
        sounds,
      ),
    sounds,
  );
  // A mark lands on the low voice's track as the claps are scored.
  await expect(frame.locator("#track-b .mark").first()).toBeAttached({
    timeout: 8_000,
  });
  await expect(frame.locator("#cycle")).toHaveText(/^Cycle 4: /, {
    timeout: 12_000,
  });
  const result = (await sandbox.evaluate(`(() => {
    const match = lab.score.match(expected.b, played.b, { missMs: 150 });
    const scored = match.results.filter((r) => r.pass >= 1 && r.pass <= 3);
    return {
      matched: scored.filter((r) => r.offsetMs !== null).length,
      offsets: scored.map((r) => r.offsetMs),
      extras: match.extras.length,
      played: played.b.length,
      high: played.a.length,
    };
  })()`)) as {
    matched: number;
    offsets: (number | null)[];
    extras: number;
    played: number;
    high: number;
  };
  // Every clap counted for its note, the extra one as an extra, and nothing else: the speaker's
  // notes never came in as claps, and nothing went to the high voice you don't play.
  expect(result.matched).toBe(claps.length);
  expect(result.extras).toBe(1);
  expect(result.played).toBe(claps.length + 1);
  expect(result.high).toBe(0);
  // Through the real audio path the claps land close to where they were made (±10 ms jitter, plus
  // the stream's own delay).
  for (const offset of result.offsets)
    expect(Math.abs(offset!)).toBeLessThan(60);
  await frame.locator("lab-play-button button").click();
});

test("Play opens the microphone before the count-in, and a second press calls it off", async ({
  page,
}) => {
  // The browser asks, and the answer takes a while.
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const get = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = (options) =>
      new Promise((resolve, reject) =>
        setTimeout(() => get(options).then(resolve, reject), 1_500),
      );
  });
  const frame = await openTrainer(page);
  const sandbox = sandboxFrame(page);
  // Saved on the microphone, so it isn't open yet when Play is pressed.
  await sandbox.evaluate(
    "lab.save({ ...preferences(), input: 'mic', inputChosen: true })",
  );
  await page.reload();
  const play = frame.locator("lab-play-button button");
  await expect(frame.locator("#input")).toHaveValue("mic");
  await play.press("Enter");
  await expect(frame.locator("#state")).toHaveText("Opening the microphone…");
  await play.press("Enter");
  await expect(frame.locator("#state")).toHaveText(/^Press play/);
  await page.waitForTimeout(2_000);
  expect(await sandboxFrame(page).evaluate("lab.clock.running")).toBe(false);
  await play.press("Enter");
  await expect(frame.locator("#state")).toHaveText("Opening the microphone…");
  await expect(play).toHaveAttribute("data-playing", "true", {
    timeout: 6_000,
  });
  expect(await sandboxFrame(page).evaluate("lab.mic.active")).toBe(true);
  await play.press("Enter");
});
