import type {} from "../../../packages/sdk/src/index"; // window.lab typing
import { expect, test, type Frame, type Page } from "@playwright/test";
import { status, toolFrame } from "../helpers";
import { firstPeak, firstSound, tapScript } from "../listen";

/**
 * Play after Stop is heard, whatever was sounding at Stop and however long the wait. Until 30 December 2026 a Stop
 * during a click and a wait of more than 2.5 s left the whole next Play silent in Chromium 159, which drops a planned
 * volume change when the sound ends before it is due (createStopGate in packages/sdk/src/sound/sound.ts).
 *
 * The @release test runs in Chromium, Firefox and WebKit before every release (npm run test:first-visit).
 */

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;
type Heard = typeof globalThis & { audioPeak: () => number };

/** Presses the tool's own Stop the moment something sounds, from inside its page: a test's press is too slow for a click. */
async function stopWhileSounding(frame: Frame) {
  const level = await frame.evaluate(async () => {
    const read = () => (window as unknown as Heard).audioPeak();
    const end = performance.now() + 10_000;
    while (read() < 0.05 && performance.now() < end)
      await new Promise((resolve) => setTimeout(resolve, 2));
    const heard = read();
    document
      .querySelector<HTMLButtonElement>("lab-play-button button")!
      .click();
    return heard;
  });
  expect(level, "something sounded at Stop").toBeGreaterThan(0.05);
}

// Around the 2.5 s after which the sound opens again by itself, and well before and after it.
for (const [waits, tag] of [
  [[2400, 2600, 3000], " @release"],
  [[400, 1000, 10_000], ""],
] as const)
  test(`the metronome's first beat is at full level ${waits.map((ms) => ms / 1000).join(", ")} s after a Stop during a click${tag}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.addInitScript(tapScript);
    await page.goto("/practice/online-metronome");
    const play = toolFrame(page).locator("lab-play-button button").first();
    await expect(play).toBeVisible({ timeout: 20_000 });
    // On a first visit the app takes the running tool over: wait until it has.
    await page.waitForLoadState("networkidle").catch(() => {});
    const first = firstPeak(sandboxFrame(page));
    await play.press("Enter");
    const full = await first;
    expect(full, "the first Play").toBeGreaterThan(0.05);
    for (const wait of waits) {
      const sandbox = sandboxFrame(page);
      await stopWhileSounding(sandbox);
      await expect(play).toHaveAttribute("data-playing", "false");
      // The fade and what the meter still holds (about 45 ms), then nothing.
      await page.waitForTimeout(150);
      expect(await firstSound(sandbox, wait - 150)).toBeLessThan(0.002);
      const beat = firstPeak(sandbox, 4000);
      await play.press("Enter");
      expect(await beat, `Play ${wait} ms after Stop`).toBeGreaterThan(
        full * 0.9,
      );
    }
    await play.press("Enter");
  });

// Every way a tool can start a sound, each after a Stop during a click and a wait past the reopening.
const WAYS: Record<string, () => unknown> = {
  "a note": () => window.lab.sound.note("C4", 0.5),
  "a note a second ahead": () =>
    window.lab.sound.note("C4", 0.5, window.lab.clock.now() + 1),
  "a held key": () => window.lab.sound.hold("C4"),
  "a chord": () => window.lab.sound.chord("Am7", 0.5),
  "a sequence": () => window.lab.sound.sequence(["C4", "E4"]),
  "a glide": () =>
    window.lab.sound.note("C4", 0.5, undefined, { glide: { to: "E4" } }),
  "a muted note": () =>
    window.lab.sound.note("C4", 0.5, undefined, { muted: true }),
  "a drum": () => window.lab.sound.drum("snare"),
  "a click": () => window.lab.sound.click(),
  "a part with effects": () => {
    window.lab.sound.effects("test", { eq: { low: 1 } });
    window.lab.sound.note("C4", 0.5, undefined, { bus: "test" });
  },
  "a drone": () => {
    const drone = window.lab.sound.drone("C3");
    setTimeout(() => drone.stop(), 600);
  },
};

/** Sounds a click and stops everything in the middle of it, then waits. */
async function stopInAClick(frame: Frame, wait: number) {
  await frame.evaluate(async (ms) => {
    const read = () => (window as unknown as Heard).audioPeak();
    window.lab.sound.click();
    const end = performance.now() + 5000;
    while (read() < 0.05) {
      if (performance.now() > end) throw new Error("the click was not heard");
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
    window.lab.sound.cancelScheduled();
    await new Promise((resolve) => setTimeout(resolve, ms));
  }, wait);
}

const names = Object.keys(WAYS);
for (let i = 0; i < names.length; i += 4) {
  const some = names.slice(i, i + 4);
  test(`after such a Stop, ${some.join(", ")} sounds`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(tapScript);
    await page.goto("/practice/online-metronome");
    const play = toolFrame(page).locator("lab-play-button button").first();
    await expect(play).toBeVisible({ timeout: 20_000 });
    // A first press of the musician's own, which a browser wants before any sound.
    await play.press("Enter");
    await play.press("Enter");
    const sandbox = sandboxFrame(page);
    for (const name of some) {
      // The one before has rung out.
      await sandbox.evaluate(() => window.lab.sound.cancelScheduled());
      await page.waitForTimeout(2800);
      await stopInAClick(sandbox, 3000);
      const heard = firstSound(sandbox, 3000);
      await sandbox.evaluate(WAYS[name]!);
      expect(await heard, name).toBeGreaterThan(0.005);
    }
  });
}

for (const [slug, button] of [
  ["score-player", "#play button"],
  ["groove-pads", "lab-play-button button"],
] as const)
  test(`after such a Stop, ${slug}'s Play sounds`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(tapScript);
    await page.goto(`/templates/${slug}/edit`);
    await expect(status(page)).toHaveText("running");
    const frame = toolFrame(page);
    if (slug === "score-player") {
      await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
      await frame.locator("#sampleList button").first().press("Enter");
      await expect(frame.locator("#sheet svg").first()).toBeVisible({
        timeout: 20_000,
      });
    }
    const play = frame.locator(button).first();
    const sandbox = sandboxFrame(page);
    let heard = firstSound(sandbox);
    await play.press("Enter");
    expect(await heard, "the first Play").toBeGreaterThan(0.005);
    await play.press("Enter");
    await page.waitForTimeout(2800);
    await stopInAClick(sandbox, 3000);
    heard = firstSound(sandbox);
    await play.press("Enter");
    expect(await heard, "the Play after it").toBeGreaterThan(0.005);
    await play.press("Enter");
  });
