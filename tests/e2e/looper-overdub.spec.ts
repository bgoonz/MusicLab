import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

// Bryan, 10 December: "The second it finishes recording the baseline loop it immediately hops into
// overdub. After recording the initial loop it should start replaying it. Then there should be a
// button to trigger the overdub that should count in with a metronome. Also it should have an option
// to tell it if I am wearing headphones and keep playing the click through the headphones if I am."

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

interface Log {
  statuses: string[];
  /** Each click: its audio-clock time and the looper's status when it was scheduled. */
  clicks: { time: number; status: string }[];
  /** The overdub's start (wall-clock ms) and the loop's start and length then. */
  overdub: {
    start: number;
    loopStart: number;
    length: number;
    /** The same start on the audio clock (lab.sound's times). */
    at: number;
  } | null;
}

/** Log the looper's statuses, every click, and when the overdub was set to begin. */
async function watch(page: Page) {
  await toolRealm(page).evaluate(() => {
    const log: Log = { statuses: [], clicks: [], overdub: null };
    (window as unknown as { __log: Log }).__log = log;
    const lab = window.lab;
    const sound = lab.sound as unknown as {
      click: (time: number, ...rest: unknown[]) => unknown;
    };
    const original = sound.click.bind(sound);
    sound.click = (time: number, ...rest: unknown[]) => {
      log.clicks.push({ time, status: lab.looper.state.status });
      return original(time, ...rest);
    };
    lab.looper.onChange((state) => {
      if (log.statuses.at(-1) !== state.status) log.statuses.push(state.status);
      if (
        !log.overdub &&
        state.layers.length > 0 &&
        state.recording?.endsAt &&
        state.start !== null
      ) {
        // One pass: it ends a loop's length after it starts.
        const pass = state.length * 1000;
        const start = state.recording.endsAt - pass;
        // The loop's next top, on both clocks; the overdub begins a whole number of passes after it.
        const now = performance.timeOrigin + performance.now();
        const top = state.start + Math.ceil((now - state.start) / pass) * pass;
        log.overdub = {
          start,
          loopStart: state.start,
          length: state.length,
          at:
            lab.looper.nextLoopStart()! +
            Math.round((start - top) / pass) * state.length,
        };
      }
    });
  });
}
const log = (page: Page) =>
  toolRealm(page).evaluate(() => (window as unknown as { __log: Log }).__log);

async function open(page: Page, headphones?: boolean) {
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  await frame.locator("#bpm").fill("180");
  await frame.locator("#bpm").press("Tab");
  if (headphones !== undefined) {
    await frame.locator("#more-options summary").click();
    await frame.locator("#headphones").setChecked(headphones);
  }
  await watch(page);
  return frame;
}

/** Record the one-bar loop (180 BPM: 1.33 s) and wait for it to play. */
async function firstLayer(page: Page) {
  const frame = toolFrame(page);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 10_000,
  });
  return frame;
}

test("after the first layer the loop just plays: no overdub until Overdub is pressed", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await open(page);
  const frame = await firstLayer(page);
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Overdub");
  // Two passes later it is still only playing.
  await page.waitForTimeout(3_000);
  await expect(frame.locator("#status")).toHaveText("Playing");
  const { statuses } = await log(page);
  expect(statuses).not.toContain("overdubbing");
  expect(statuses.at(-1)).toBe("playing");
  expect(await frame.locator("#layers > *").count()).toBe(1);
});

test("Overdub counts in a bar, then records from the top of the loop; the click stops while it records", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await open(page, false);
  const frame = await firstLayer(page);
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText(/Overdub in [1-4]/, {
    timeout: 5_000,
  });
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Cancel overdub");
  await expect(frame.locator("#status")).toHaveText("Overdubbing", {
    timeout: 5_000,
  });
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 5_000,
  });
  await expect(frame.locator("#layers > *")).toHaveCount(2);
  const { clicks, overdub } = await log(page);
  expect(overdub).not.toBeNull();
  const { start, loopStart, length, at } = overdub!;
  // It starts at a top of the loop.
  const into = ((((start - loopStart) / 1000) % length) + length) % length;
  expect(Math.min(into, length - into)).toBeLessThan(0.03);
  // A bar of count-in clicks right before it (180 BPM: a third of a second apart)…
  const beat = 60 / 180;
  const countIn = clicks.filter(
    (c) => c.time >= at - 4 * beat - 0.03 && c.time < at - 0.03,
  );
  expect(countIn.map((c) => Math.round((at - c.time) / beat))).toEqual([
    4, 3, 2, 1,
  ]);
  // …and none while it records (no headphones).
  const during = clicks.filter(
    (c) => c.time >= at + 0.03 && c.time < at + length - 0.03,
  );
  expect(during).toEqual([]);
});

test("pressing again during the count-in cancels the overdub", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await open(page);
  const frame = await firstLayer(page);
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText(/Overdub/, {
    timeout: 5_000,
  });
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Playing");
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Overdub");
  await page.waitForTimeout(3_000);
  const { statuses } = await log(page);
  expect(statuses).not.toContain("overdubbing");
  await expect(frame.locator("#status")).toHaveText("Playing");
  expect(await frame.locator("#layers > *").count()).toBe(1);
});

test("with headphones on, the click keeps playing while the overdub records", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await open(page, true);
  const frame = await firstLayer(page);
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Overdubbing", {
    timeout: 6_000,
  });
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 5_000,
  });
  const { clicks, overdub } = await log(page);
  const { at, length } = overdub!;
  const during = clicks.filter(
    (c) => c.time >= at + 0.03 && c.time < at + length - 0.03,
  );
  expect(during.length).toBeGreaterThanOrEqual(2);
});

async function outputIs(page: Page, label: string) {
  await page.addInitScript((name) => {
    if (window.top !== window) return;
    const devices = navigator.mediaDevices;
    const real = devices.enumerateDevices.bind(devices);
    devices.enumerateDevices = async () => [
      ...(await real()).filter((d) => d.kind !== "audiooutput"),
      {
        kind: "audiooutput",
        deviceId: "default",
        groupId: "",
        label: name,
        toJSON() {
          return this;
        },
      } as MediaDeviceInfo,
    ];
  }, label);
}

test("I'm wearing headphones follows the app's headphones, and on the speaker saying so hides the tip", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await outputIs(page, "Default - MacBook Pro Speakers (Built-in)");
  const frame = await open(page);
  await firstLayer(page);
  const tip = page.getByTestId("looper-headphones-tip");
  await expect(tip).toBeVisible({ timeout: 5_000 });
  await frame.locator("#more-options summary").click();
  await expect(frame.locator("#headphones")).not.toBeChecked();
  await frame.locator("#headphones").check();
  await expect(tip).toHaveCount(0);
});

test("with headphones in, the setting starts on", async ({ page }) => {
  test.setTimeout(45_000);
  await outputIs(page, "AirPods Pro");
  const frame = await open(page);
  await firstLayer(page);
  await frame.locator("#more-options summary").click();
  await expect(frame.locator("#headphones")).toBeChecked();
  await expect(frame.locator("#headphones-note")).toContainText(
    "found headphones",
  );
});
