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
  /** The most layers the loop ever had, and how many layers finished recording. */
  most: number;
  finished: number;
  /** Each click: its audio-clock time and the looper's status when it was scheduled. */
  clicks: { time: number; status: string }[];
  /** The overdub's start (wall-clock ms) and the loop's start and length then. */
  overdub: {
    start: number;
    loopStart: number;
    length: number;
    /** The same start on the audio clock (lab.sound's times), as the tool planned it. */
    at: number;
  } | null;
}

/** Log the looper's statuses, every click, and when the overdub was set to begin. */
async function watch(page: Page) {
  await toolRealm(page).evaluate(() => {
    const log: Log = {
      statuses: [],
      most: 0,
      finished: 0,
      clicks: [],
      overdub: null,
    };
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
      log.most = Math.max(log.most, state.layers.length);
      if (state.finished) log.finished += 1;
      if (
        !log.overdub &&
        state.layers.length > 0 &&
        state.recording?.endsAt &&
        state.start !== null
      ) {
        // One pass: it ends a loop's length after it starts.
        log.overdub = {
          start: state.recording.endsAt - state.length * 1000,
          loopStart: state.start,
          length: state.length,
          at: NaN,
        };
      }
    });
  });
  // The template's own plan (its top-level `overdub`, read where the template's script can see it):
  // when the count-in's clicks were meant to lead to. Working it out from the wall clock instead
  // came out a whole pass off whenever the check fell just before a loop's top.
  await toolRealm(page).evaluate(`lab.looper.onChange(() => {
    const log = window.__log;
    if (log.overdub && Number.isNaN(log.overdub.at) && overdub) log.overdub.at = overdub.at;
  })`);
}
const log = (page: Page) =>
  toolRealm(page).evaluate(() => (window as unknown as { __log: Log }).__log);
/** The app's looper as the tool hears it: status and passes since it began playing. */
const looper = (page: Page) =>
  toolRealm(page).evaluate(() => ({
    status: window.lab.looper.state.status,
    pass: window.lab.looper.state.pass,
  }));

async function open(page: Page, headphones?: boolean, bpm = 180) {
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  await frame.locator("#bpm").fill(String(bpm));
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
  expect(overdub!.at).not.toBeNaN();
  const { start, loopStart, length, at } = overdub!;
  // It starts at a top of the loop.
  const into = ((((start - loopStart) / 1000) % length) + length) % length;
  expect(Math.min(into, length - into)).toBeLessThan(0.03);
  // A bar of count-in clicks right before it (180 BPM: a third of a second apart)…
  const beat = 60 / 180;
  // (From half a beat before: the clock's own beat just before the count-in must not flam with it.)
  const countIn = clicks.filter(
    (c) => c.time >= at - 4.5 * beat && c.time < at - 0.03,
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
  // Every step waits for the looper's state, not for time, so a slow machine only makes it longer.
  // 90 BPM: a count-in of 2.7 s, plenty of room to press during it.
  test.setTimeout(90_000);
  await open(page, undefined, 90);
  const frame = await firstLayer(page);
  // Past the moment a late press is taken as meant for the first layer: the loop has come round.
  await expect
    .poll(async () => (await looper(page)).pass, { timeout: 15_000 })
    .toBeGreaterThanOrEqual(1);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Cancel overdub");
  // Press again during the count-in. The page presses the moment the looper says it's counting in
  // (or at once if it already is): on a loaded machine a click from the test, or a check from it,
  // can come seconds later, after the top, when a press finishes the overdub instead (as it should).
  // The press may come while the tool is still waiting for the app to answer the first one: it
  // cancels then too.
  const pressed = await toolRealm(page).evaluate(
    () =>
      new Promise<string>((resolve) => {
        const lab = window.lab;
        let stop = () => {};
        const press = (status: string) => {
          if (status === "waiting") {
            stop();
            document.getElementById("pedal")!.click();
            resolve("during the count-in");
          } else if (status === "overdubbing") {
            stop();
            resolve("too late: the overdub had begun");
          }
        };
        stop = lab.looper.onChange((state) => press(state.status));
        press(lab.looper.state.status);
      }),
  );
  expect(pressed).toBe("during the count-in");
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 15_000,
  });
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Overdub");
  // Two more passes: well past the top where the overdub would have begun.
  const cancelledAt = (await looper(page)).pass;
  await expect
    .poll(async () => (await looper(page)).pass, { timeout: 20_000 })
    .toBeGreaterThanOrEqual(cancelledAt + 2);
  // No second layer, ever. On a loaded machine the press can reach the app just after the loop's top:
  // the overdub has then begun for a moment and the cancel throws it away, so the status may have
  // read "overdubbing" briefly; the musician still gets no layer.
  const { statuses, most, finished } = await log(page);
  expect(statuses).toContain("waiting");
  expect(statuses.at(-1)).toBe("playing");
  expect(most).toBe(1);
  expect(finished).toBe(1);
  await expect(frame.locator("#status")).toHaveText("Playing");
  await expect(frame.locator("#layers > *")).toHaveCount(1);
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
  expect(overdub!.at).not.toBeNaN();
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
