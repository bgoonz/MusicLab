import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { MUTE_SCRIPT } from "../../../mute";
import { status, toolFrame } from "../../helpers";

// TestFlight 1.0.1 (37), Bryan, 16 December: "it doesn't trim silence off the end of the recording".
// A synthetic take on a phone-like microphone: a 220 Hz tone over a steady hiss (about -50 dBFS, a
// phone's noise floor in measurement mode), then 1.5 s of hiss alone, a tap's thump, then the press.
// Headless and silent. Chromium here, WebKit with the same spec under a Safari device.

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

/** A microphone the test controls: a tone at window.__micLevel over a constant hiss. */
const NOISY_MIC = () => {
  if (window.top !== window) return;
  const w = window as unknown as { __micLevel: number };
  w.__micLevel = 0;
  const fake = async () => {
    const context = new AudioContext();
    const tone = context.createOscillator();
    tone.frequency.value = 220;
    const level = context.createGain();
    level.gain.value = w.__micLevel;
    const out = context.createMediaStreamDestination();
    tone.connect(level).connect(out);
    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.005;
    const hiss = context.createBufferSource();
    hiss.buffer = noise;
    hiss.loop = true;
    hiss.connect(out);
    hiss.start();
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
  await page.addInitScript(MUTE_SCRIPT);
  await page.addInitScript(NOISY_MIC);
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator("#bpm").fill(String(bpm));
  await frame.locator("#bpm").press("Tab");
  return frame;
}

test("Free, closed by a press after 1.5 s of quiet and a tap: the quiet at the end is cut off", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await open(page, 70);
  await frame.locator("#mode-free").check({ force: true });
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Waiting for you to play", {
    timeout: 10_000,
  });
  await page.waitForTimeout(800);
  await setMic(page, 0.3);
  await expect(frame.locator("#status")).toHaveText("Recording the loop", {
    timeout: 5_000,
  });
  await page.waitForTimeout(2_000);
  await setMic(page, 0);
  await page.waitForTimeout(1_500);
  // The finger landing on the phone: its mic hears a short thump just before the press.
  await setMic(page, 0.5);
  await page.waitForTimeout(40);
  await setMic(page, 0);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).not.toHaveText("Recording the loop", {
    timeout: 5_000,
  });
  const state = await toolRealm(page).evaluate(() => window.lab.looper.state);
  expect(state.layers).toHaveLength(1);
  expect(state.layers[0]!.trimmed).toBe(true);
  // 2 s of playing, its ring and a little of the gain's glide: not the 1.5 s of quiet.
  expect(state.length).toBeGreaterThan(1.9);
  expect(state.length).toBeLessThan(2.5);
});
