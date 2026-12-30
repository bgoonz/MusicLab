import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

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
    position: window.lab.looper.position(),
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

/** Record the one-bar loop (180 BPM: 1.33 s): it stops when it closes. */
async function recordStopped(page: Page) {
  const frame = toolFrame(page);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  return frame;
}

/** Record the one-bar loop, then press Play and wait for it to play. */
async function firstLayer(page: Page) {
  const frame = await recordStopped(page);
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 10_000,
  });
  return frame;
}

// Bryan, 10 December (1.0 (7)): "After recording my first loop everything should pause and I should
// be able to click play to hear it. The circle that normally says record should now say Overdub but
// it should not be active."
test("after the first layer everything stops: Overdub waits, not armed, and Play plays the loop", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await open(page);
  const frame = await recordStopped(page);
  const pedal = frame.locator("#pedal");
  await expect(pedal).toHaveAccessibleName("Overdub");
  await expect(pedal).toHaveAttribute("data-state", "ready");
  await expect(frame.locator("#play")).toBeEnabled();
  // Two passes' time later nothing has started: no playing, no overdub, no click.
  const clicksBefore = (await log(page)).clicks.length;
  await page.waitForTimeout(3_000);
  await expect(frame.locator("#status")).toHaveText("Stopped");
  const { statuses, clicks } = await log(page);
  expect(statuses).not.toContain("overdubbing");
  expect(statuses).not.toContain("playing");
  expect(clicks.length).toBe(clicksBefore);
  expect(await frame.locator("#layers > *").count()).toBe(1);
  // Play plays it; the pedal still only waits.
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText("Playing");
  await expect(pedal).toHaveAttribute("data-state", "ready");
  await expect(frame.locator("#play")).toHaveAccessibleName("Pause");
});

test("Pause stops the loop where it is and Play carries on from that bar; Stop goes back to the top", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await open(page, undefined, 120);
  // 2 bars at 120 BPM: a 4-second loop.
  await toolFrame(page)
    .locator('input[name="length"][value="2"]')
    .check({ force: true });
  const frame = await firstLayer(page);
  // Into the second bar.
  await expect
    .poll(async () => (await looper(page)).position, { timeout: 10_000 })
    .toBeGreaterThan(2.3);
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText("Paused");
  await expect(frame.locator("#stop")).toBeEnabled();
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText("Playing");
  // From the start of bar 2 (once it has begun: just before, the position still reads the loop's end).
  await expect
    .poll(
      async () => {
        const { position } = await looper(page);
        return position >= 1.95 && position < 3.4;
      },
      { timeout: 5_000 },
    )
    .toBe(true);
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText("Paused");
  await frame.locator("#stop").click();
  await expect(frame.locator("#status")).toHaveText("Stopped");
  await expect(frame.locator("#stop")).toBeDisabled();
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText("Playing");
  // From the top.
  await expect
    .poll(async () => (await looper(page)).position, { timeout: 5_000 })
    .toBeLessThan(1.5);
});

test("Overdub on the stopped loop: a bar of clicks alone, then the loop from its top under one recorded pass, then both layers play on without the click", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, false);
  const frame = await recordStopped(page);
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText(/Overdub in [1-4]/, {
    timeout: 5_000,
  });
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Cancel overdub");
  await expect(frame.locator("#play")).toBeDisabled();
  await expect(frame.locator("#status")).toHaveText("Overdubbing", {
    timeout: 6_000,
  });
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 6_000,
  });
  await expect(frame.locator("#layers > *")).toHaveCount(2);
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Overdub");
  await expect(frame.locator("#pedal")).toHaveAttribute("data-state", "ready");
  const { clicks, overdub, statuses } = await log(page);
  expect(overdub).not.toBeNull();
  const { at, length } = overdub!;
  // The loop wasn't playing before: "waiting" came straight from "stopped".
  expect(statuses.slice(0, statuses.indexOf("waiting"))).not.toContain(
    "playing",
  );
  const beat = 60 / 180;
  const countIn = clicks.filter(
    (c) => c.time >= at - 4.5 * beat && c.time < at - 0.03,
  );
  expect(countIn.map((c) => Math.round((at - c.time) / beat))).toEqual([
    4, 3, 2, 1,
  ]);
  // None while it records (no headphones), and none after: the click stops.
  expect(clicks.filter((c) => c.time >= at + 0.03)).toEqual([]);
  // It starts from the loop's top.
  const into =
    ((((overdub!.start - overdub!.loopStart) / 1000) % length) + length) %
    length;
  expect(Math.min(into, length - into)).toBeLessThan(0.03);
  // Two more passes: still two layers, still only playing (no second overdub without a press).
  const pass = (await looper(page)).pass;
  await expect
    .poll(async () => (await looper(page)).pass, { timeout: 20_000 })
    .toBeGreaterThanOrEqual(pass + 2);
  const after = await log(page);
  expect(after.most).toBe(2);
  expect(after.statuses.at(-1)).toBe("playing");
  expect(after.clicks.filter((c) => c.time >= at + 0.03)).toEqual([]);
});

test("Overdub on the stopped loop, cancelled in its count-in: the loop stays stopped with one layer", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, undefined, 90);
  const frame = await recordStopped(page);
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText(/Overdub in [1-4]/, {
    timeout: 5_000,
  });
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 5_000,
  });
  await expect(frame.locator("#message")).toHaveText("Overdub cancelled.");
  await page.waitForTimeout(3_500);
  await expect(frame.locator("#status")).toHaveText("Stopped");
  const { most, statuses } = await log(page);
  expect(most).toBe(1);
  expect(statuses).not.toContain("overdubbing");
  expect(await frame.locator("#layers > *").count()).toBe(1);
});

test("Undo during an overdub's count-in cancels the overdub, never the first layer", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, undefined, 90);
  const frame = await firstLayer(page);
  await expect
    .poll(async () => (await looper(page)).pass, { timeout: 15_000 })
    .toBeGreaterThanOrEqual(1);
  await frame.locator("#pedal").click();
  // Once it shows as armed (the hint above changes then, and the buttons move with it).
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Cancel overdub");
  await frame.locator("#undo").click();
  await expect(frame.locator("#message")).toHaveText("Overdub cancelled.");
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 5_000,
  });
  await page.waitForTimeout(3_500);
  await expect(frame.locator("#layers > *")).toHaveCount(1);
  expect((await log(page)).most).toBe(1);
});

test("Stop while overdubbing keeps the layer and stops; muting a layer during it is fine", async ({
  page,
}) => {
  test.setTimeout(60_000);
  // 4 passes: plenty of time to press during it.
  await open(page, undefined, 120);
  await toolFrame(page).locator("#more-options summary").click();
  await toolFrame(page).locator("#passes").selectOption("4");
  const frame = await recordStopped(page);
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Overdubbing", {
    timeout: 8_000,
  });
  await frame.getByRole("button", { name: "Mute Layer 1" }).click();
  await expect(
    frame.getByRole("button", { name: "Mute Layer 1" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#status")).toHaveText("Overdubbing");
  await page.waitForTimeout(600);
  await frame.locator("#stop").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 5_000,
  });
  await expect(frame.locator("#layers > *")).toHaveCount(2);
  await expect(frame.locator("#pedal")).toHaveAccessibleName("Overdub");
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

// Bryan, 18 December (TestFlight 1.0.2): "the 4,3,2,1 countin on the screen does not match the
// metronome. The countin on the screen starts first and then the countin with the metronome starts a
// bit later." The numbers changed on a timer read from the scheduler's time (0.1 s ahead) with no
// allowance for the output's delay. With 0.25 s of output delay made up here (lab.clock.inputTime is
// what the musician hears), each number must change as its click is heard, not before.
test("the overdub's count-in numbers change as each click is heard, after the output's delay", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await open(page, false, 90);
  const frame = await firstLayer(page);
  const DELAY = 0.25;
  await toolRealm(page).evaluate((delay) => {
    const clock = window.lab.clock as unknown as { inputTime(): number };
    const heard = clock.inputTime.bind(clock);
    clock.inputTime = () => heard() - delay;
    const shown: { left: number; at: number }[] = [];
    (window as unknown as { __shown: typeof shown }).__shown = shown;
    const status = document.getElementById("status")!;
    new MutationObserver(() => {
      const match = /Overdub in (\d)/.exec(status.textContent ?? "");
      const left = match ? Number(match[1]) : null;
      if (left !== null && shown.at(-1)?.left !== left)
        shown.push({ left, at: heard() - delay });
    }).observe(status, { childList: true, characterData: true, subtree: true });
  }, DELAY);
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Overdubbing", {
    timeout: 8_000,
  });
  const { clicks, overdub } = await log(page);
  const shown = await toolRealm(page).evaluate(
    () =>
      (window as unknown as { __shown: { left: number; at: number }[] })
        .__shown,
  );
  const beat = 60 / 90;
  const at = overdub!.at;
  const countIn = clicks.filter(
    (c) => c.time >= at - 4.5 * beat && c.time < at - 0.03,
  );
  expect(countIn).toHaveLength(4);
  expect(shown.map((s) => s.left)).toEqual([4, 3, 2, 1]);
  for (const [i, { at: heardAt }] of shown.entries()) {
    // Heard time when the number changed, against its click: not before it, and soon after.
    const late = heardAt - countIn[i]!.time;
    expect(late, `"${shown[i]!.left}" against its click`).toBeGreaterThan(
      -0.03,
    );
    expect(late, `"${shown[i]!.left}" against its click`).toBeLessThan(0.12);
  }
});

// Bryan, 28 December (TestFlight 1.0.2 (43), AirPods in): the first take used the phone's microphone and the
// overdub the AirPods', and the numbers still ran ahead of the clicks. The page's device list here moves the
// input in use to the front, as Safari's engine does, and an open that names no device gets the AirPods.
test("with AirPods: both takes ask for the phone's microphone by id, and it is open before the first click", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const devices = navigator.mediaDevices;
    const open = devices.getUserMedia.bind(devices);
    const input = (deviceId: string, label: string) => ({
      kind: "audioinput",
      deviceId,
      label,
      groupId: "",
    });
    let list = [
      input("airpods", "AirPods Pro"),
      input("phone", "iPhone Microphone"),
    ];
    const opens: { got: string; at: number }[] = [];
    (window as unknown as { __opens: typeof opens }).__opens = opens;
    devices.enumerateDevices = async () => list as unknown as MediaDeviceInfo[];
    devices.getUserMedia = async (constraints) => {
      const audio = constraints?.audio as MediaTrackConstraints;
      const got =
        (audio.deviceId as { exact?: string } | undefined)?.exact ?? "airpods";
      const { deviceId: _asked, ...rest } = audio;
      const stream = await open({ audio: rest });
      list = [...list].sort(
        (a, b) => Number(b.deviceId === got) - Number(a.deviceId === got),
      );
      opens.push({ got, at: performance.timeOrigin + performance.now() });
      return stream;
    };
  });
  await open(page, true, 90);
  const opens = () =>
    page.evaluate(
      () =>
        (window as unknown as { __opens: { got: string; at: number }[] })
          .__opens,
    );
  const firstClick = async () => {
    const { clicks } = await log(page);
    return toolRealm(page).evaluate(
      (time) =>
        performance.timeOrigin +
        performance.now() +
        (time - (window.lab.clock.now() - 0.1)) * 1000,
      clicks[0]!.time,
    );
  };
  const frame = await recordStopped(page);
  // The permission step opens it too: each open, that one included, names the phone's.
  const before = (await opens()).length;
  expect(before).toBeGreaterThan(0);
  await toolRealm(page).evaluate(() => {
    (window as unknown as { __log: Log }).__log.clicks = [];
  });
  // A press within 0.7 s of a layer closing is taken as meant for that layer.
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Overdubbing", {
    timeout: 10_000,
  });
  const all = await opens();
  expect(all.length).toBeGreaterThan(before);
  expect(new Set(all.map((o) => o.got))).toEqual(new Set(["phone"]));
  // The count-in began only once the microphone was open and the sound steady.
  expect((await firstClick()) - all.at(-1)!.at).toBeGreaterThan(200);
  await expect
    .poll(async () => (await log(page)).finished, { timeout: 10_000 })
    .toBe(2);
  // Both count-ins are in the report, drawn no earlier than they should have been heard; and no names.
  const report = await page.evaluate(
    () => localStorage.getItem("practice-lab:looper-report") ?? "[]",
  );
  expect(report).not.toContain("AirPods");
  const counted = (
    JSON.parse(report) as {
      what: string;
      data: {
        layer: string;
        counts: { heard: number; drawn: number }[];
      };
    }[]
  ).filter((note) => note.what === "count-in");
  expect(counted.map((note) => note.data.layer)).toEqual(["first", "overdub"]);
  for (const { data } of counted) {
    expect(data.counts).toHaveLength(4);
    for (const count of data.counts)
      expect(count.drawn - count.heard).toBeGreaterThan(-30);
  }
});

// Bryan, 21 December (TestFlight 1.0.2 (42)): "the visual count-in finishes before the metronome clicks
// even start". When the microphone opens, the phone pauses its sound a moment and the audio clock stands
// still; the numbers ran on their own timers and finished first. Here every audio context (the tool's
// and the app's looper, one audio session on a phone) is held suspended for 1.2 s just after the press:
// the numbers must still change only as each click is heard.
test("the overdub's count-in numbers wait with the clicks while the phone pauses the sound", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.addInitScript(() => {
    const contexts = new Set<BaseAudioContext>();
    (window as unknown as { __contexts: typeof contexts }).__contexts =
      contexts;
    const connect = AudioNode.prototype.connect as (
      ...args: unknown[]
    ) => unknown;
    AudioNode.prototype.connect = function (
      this: AudioNode,
      ...args: unknown[]
    ) {
      if (args[0] instanceof AudioDestinationNode)
        contexts.add(args[0].context);
      return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;
  });
  await open(page, false, 90);
  const frame = await firstLayer(page);
  await toolRealm(page).evaluate(() => {
    const clock = window.lab.clock as unknown as { inputTime(): number };
    const shown: { left: number; at: number }[] = [];
    (window as unknown as { __shown: typeof shown }).__shown = shown;
    const status = document.getElementById("status")!;
    new MutationObserver(() => {
      const match = /Overdub in (\d)/.exec(status.textContent ?? "");
      const left = match ? Number(match[1]) : null;
      if (left !== null && shown.at(-1)?.left !== left)
        shown.push({ left, at: clock.inputTime() });
    }).observe(status, { childList: true, characterData: true, subtree: true });
  });
  await page.waitForTimeout(800);
  await frame.locator("#pedal").click();
  // The phone pauses the sound as the microphone opens: the audio clocks stand still for 1.2 s.
  const hold = async () => {
    const contexts = [
      ...(window as unknown as { __contexts: Set<AudioContext> }).__contexts,
    ].filter((context) => context.state === "running");
    await Promise.all(
      contexts.map(async (context) => {
        const resume = context.resume.bind(context);
        context.resume = () => Promise.resolve();
        await context.suspend();
        setTimeout(() => {
          context.resume = resume;
          void resume();
        }, 1_200);
      }),
    );
    return contexts.length;
  };
  const held = await Promise.all([
    toolRealm(page).evaluate(hold),
    page.evaluate(hold),
  ]);
  expect(held[0]).toBeGreaterThan(0);
  expect(held[1]).toBeGreaterThan(0);
  await expect(frame.locator("#status")).toHaveText("Overdubbing", {
    timeout: 10_000,
  });
  const { clicks, overdub } = await log(page);
  const shown = await toolRealm(page).evaluate(
    () =>
      (window as unknown as { __shown: { left: number; at: number }[] })
        .__shown,
  );
  const beat = 60 / 90;
  const at = overdub!.at;
  const countIn = clicks.filter(
    (c) => c.time >= at - 4.5 * beat && c.time < at - 0.03,
  );
  expect(countIn).toHaveLength(4);
  expect(shown.map((s) => s.left)).toEqual([4, 3, 2, 1]);
  for (const [i, { at: heardAt }] of shown.entries()) {
    const late = heardAt - countIn[i]!.time;
    expect(late, `"${shown[i]!.left}" against its click`).toBeGreaterThan(
      -0.03,
    );
    expect(late, `"${shown[i]!.left}" against its click`).toBeLessThan(0.12);
  }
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
    const output = window as unknown as { __output: string };
    output.__output = name;
    devices.enumerateDevices = async () => [
      ...(await real()).filter((d) => d.kind !== "audiooutput"),
      {
        kind: "audiooutput",
        deviceId: "default",
        groupId: "",
        label: output.__output,
        toJSON() {
          return this;
        },
      } as MediaDeviceInfo,
    ];
  }, label);
}

test("I'm wearing headphones follows the app's headphones, and on the speaker the headphones line is there until it is ticked", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await outputIs(page, "Default - MacBook Pro Speakers (Built-in)");
  const frame = await open(page);
  // On the main screen before anything is recorded, and still there, in its place, with a loop.
  const line = frame.locator("#wear");
  await expect(line).toBeVisible({ timeout: 5_000 });
  await expect(line).toContainText("Use headphones for clean layers");
  await firstLayer(page);
  await expect(line).toBeVisible();
  // The app doesn't say it a second time under the tool.
  await expect(page.getByTestId("looper-headphones-tip")).toHaveCount(0);
  const pedal = frame.locator("#pedal");
  const before = await pedal.evaluate((el) => el.getBoundingClientRect().top);
  // Keys, not clicks: the frame grows as More options opens, and a click there can miss (testing gotchas).
  await frame.locator("#more-options summary").press("Enter");
  await expect(frame.locator("#headphones")).not.toBeChecked();
  await frame.locator("#headphones").press("Space");
  await expect(frame.locator("#headphones")).toBeChecked();
  await expect(line).toBeHidden();
  expect(await pedal.evaluate((el) => el.getBoundingClientRect().top)).toBe(
    before,
  );
});

test.describe("in German", () => {
  test.use({ locale: "de-DE" });
  test("the headphones line is in the app's language", async ({ page }) => {
    await outputIs(page, "Default - MacBook Pro Speakers (Built-in)");
    const frame = await open(page);
    await expect(frame.locator("#wear")).toContainText("Nimm Kopfhörer");
  });
});

test("with headphones in, the setting starts on", async ({ page }) => {
  test.setTimeout(45_000);
  await outputIs(page, "AirPods Pro");
  const frame = await open(page);
  await expect(frame.locator("#wear")).toBeHidden({ timeout: 5_000 });
  await firstLayer(page);
  await frame.locator("#more-options summary").click();
  await expect(frame.locator("#headphones")).toBeChecked();
  await expect(frame.locator("#headphones-note")).toContainText(
    "found headphones",
  );
  // Taken off with a loop there: the line would move everything, so the app says it under the tool.
  const tip = page.getByTestId("looper-headphones-tip");
  await expect(tip).toHaveCount(0);
  await page.evaluate(() => {
    (window as unknown as { __output: string }).__output =
      "Default - MacBook Pro Speakers (Built-in)";
    navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
  });
  await expect(frame.locator("#headphones")).not.toBeChecked({
    timeout: 5_000,
  });
  await expect(tip).toBeVisible();
  await expect(frame.locator("#wear")).toBeHidden();
});
