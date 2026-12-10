import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

// Bryan, 10 December (Looper round 2): the loop's length on the main screen, a loop that starts and
// stops with the playing, the ring full when recording stops, and on a speaker a louder loop with its
// bleed taken out of overdubs. Headless and silent: the microphone is a tone the test turns up and down.

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

/** A microphone the test controls: a 220 Hz tone at window.__micLevel (the app page's own). */
const CONTROLLED_MIC = () => {
  if (window.top !== window) return;
  const w = window as unknown as { __micLevel: number };
  w.__micLevel = 0.0005;
  const fake = async () => {
    const context = new AudioContext();
    const tone = context.createOscillator();
    tone.frequency.value = 220;
    const level = context.createGain();
    level.gain.value = w.__micLevel;
    const out = context.createMediaStreamDestination();
    tone.connect(level).connect(out);
    tone.start();
    void context.resume();
    setInterval(() => {
      level.gain.setTargetAtTime(w.__micLevel, context.currentTime, 0.003);
    }, 10);
    return out.stream;
  };
  Object.defineProperty(MediaDevices.prototype, "getUserMedia", {
    configurable: true,
    writable: true,
    value: fake,
  });
};
const setMic = (page: Page, level: number) =>
  page.evaluate((value) => {
    (window as unknown as { __micLevel: number }).__micLevel = value;
  }, level);

async function open(page: Page, bpm: number) {
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator("#bpm").fill(String(bpm));
  await frame.locator("#bpm").press("Tab");
  return frame;
}

test("the ring is full exactly as a bar loop's first layer closes", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const frame = await open(page, 180);
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  // Every frame: the ring's fill and the looper's status.
  await toolRealm(page).evaluate(() => {
    const w = window as unknown as {
      __ring: { fill: number; status: string }[];
    };
    w.__ring = [];
    const ring = document.getElementById("ring")!;
    const sample = () => {
      const offset = Number(
        getComputedStyle(ring).strokeDashoffset.replace("px", ""),
      );
      w.__ring.push({
        fill: 1 - offset / 289.03,
        status: window.lab.looper.state.status,
      });
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  const samples = await toolRealm(page).evaluate(
    () =>
      (window as unknown as { __ring: { fill: number; status: string }[] })
        .__ring,
  );
  const recording = samples.filter((s) => s.status === "recording");
  expect(recording.length).toBeGreaterThan(20);
  // It rose steadily and was full (to within a frame or two of a 1.33 s loop) when it closed: it used
  // to fill over 8 seconds whatever the loop's length.
  expect(recording.at(-1)!.fill).toBeGreaterThan(0.97);
  const middle = recording[Math.floor(recording.length / 2)]!.fill;
  expect(middle).toBeGreaterThan(0.25);
  expect(middle).toBeLessThan(0.75);
});

test("By sound: the loop starts on the first note and closes when the playing stops, rounded to a bar", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(CONTROLLED_MIC);
  const frame = await open(page, 120);
  await frame.locator("#mode-sound").check({ force: true });
  await expect(frame.locator("#snap")).toBeChecked();
  await expect(frame.locator("#lengths")).toBeHidden();
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Waiting for you to play", {
    timeout: 10_000,
  });
  // The room, for a second; then 2.2 s of playing (a bar at 120 is 2 s), then quiet.
  await page.waitForTimeout(1_000);
  await setMic(page, 0.3);
  await expect(frame.locator("#status")).toHaveText("Recording the loop", {
    timeout: 5_000,
  });
  await page.waitForTimeout(2_200);
  await setMic(page, 0.0005);
  // Two seconds of quiet close it, and it plays at once.
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 8_000,
  });
  const state = await toolRealm(page).evaluate(() => window.lab.looper.state);
  expect(state.bars).toBe(1);
  expect(state.length).toBeCloseTo(2, 2);
  expect(state.layers).toHaveLength(1);
});

test("on the speaker an overdub asks for a louder loop and its bleed taken out; with headphones it doesn't", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await open(page, 180);
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  // The template's own choice for the next overdub (its top-level overdubCleaning()).
  const cleaning = () =>
    toolRealm(page).evaluate("overdubCleaning()") as Promise<
      Record<string, unknown>
    >;
  await frame.locator("#more-options summary").click();
  await frame.locator("#headphones").setChecked(false);
  expect(await cleaning()).toEqual({
    trim: true,
    louder: 2,
    cancelBleed: true,
  });
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  await page.waitForTimeout(1_100);
  // The app takes the options: the overdub records and the loop plays on with both layers.
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Overdubbing", {
    timeout: 10_000,
  });
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 10_000,
  });
  expect(
    await toolRealm(page).evaluate(() => window.lab.looper.state.layers.length),
  ).toBe(2);
  // Under Advanced: what happened to the loop's sound in that overdub (the clean-up's worker answers
  // a moment later), and the button that saves it for checking.
  await expect(frame.locator("#bleed-report")).toBeVisible({ timeout: 10_000 });
  await expect(frame.locator("#bleed-report")).toContainText("Layer 2");
  await expect(frame.locator("#save-check")).toBeVisible();
  // The phone's own echo cancelling is off unless chosen; on the speaker when chosen.
  await frame.locator("#system").selectOption("auto");
  expect(await cleaning()).toEqual({
    trim: true,
    louder: 2,
    cancelBleed: true,
    systemCancel: true,
  });
  await frame.locator("#system").selectOption("off");

  await frame.locator("#headphones").setChecked(true);
  expect(await cleaning()).toEqual({ trim: true });
  // Never, even on the speaker.
  await frame.locator("#headphones").setChecked(false);
  await frame.locator("#louder").selectOption("off");
  await frame.locator("#unbleed").selectOption("off");
  expect(await cleaning()).toEqual({ trim: true });
});

test("Free: starts on the first note and stops by itself after 5 s of quiet, ending where the playing did", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(CONTROLLED_MIC);
  const frame = await open(page, 120);
  await frame.locator("#mode-free").check({ force: true });
  await expect(frame.locator("#mode-free + span")).toContainText(
    "stops after 5 s of quiet",
  );
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Waiting for you to play", {
    timeout: 10_000,
  });
  await page.waitForTimeout(1_000);
  await setMic(page, 0.3);
  await expect(frame.locator("#status")).toHaveText("Recording the loop", {
    timeout: 5_000,
  });
  await expect(frame.locator("#hint")).toContainText("5 seconds of quiet");
  await page.waitForTimeout(1_700);
  await setMic(page, 0.0005);
  // Three seconds of quiet: still recording (Free waits for five).
  await page.waitForTimeout(3_000);
  await expect(frame.locator("#status")).toHaveText("Recording the loop");
  // Then it closes, stopped (Free doesn't play at once), the quiet at its end left out.
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 6_000,
  });
  const state = await toolRealm(page).evaluate(() => window.lab.looper.state);
  expect(state.layers).toHaveLength(1);
  expect(state.bars).toBeNull();
  expect(state.length).toBeGreaterThan(1.6);
  expect(state.length).toBeLessThan(2.3);
});
