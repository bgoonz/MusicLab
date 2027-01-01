import { devices, expect, test, type Page } from "@playwright/test";
import { MUTE_SCRIPT } from "../../../mute";
import { toolFrame } from "../../helpers";

// Bryan, 10 December: on his iPhone the Looper's "With a click" Record and the Polyrhythm Trainer's play
// did nothing. lab.clock.start() never sent a beat in WebKit. A clock tool must count in and run here.
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(MUTE_SCRIPT); // WebKit has no mute switch (tests/mute.ts).
});

test("Standard Metronome's clock starts and runs in WebKit", async ({
  page,
}) => {
  await page.goto("/templates/standard-metronome");
  const view = toolFrame(page);
  await view.getByRole("button", { name: "Play" }).click();
  await expect(view.locator("#status")).toContainText("Bar 2", {
    timeout: 10_000,
  });
  await view.getByRole("button", { name: "Stop" }).click();
});

test("the Polyrhythm Trainer counts in and plays in WebKit", async ({
  page,
}) => {
  await page.goto("/templates/polyrhythm-trainer");
  const view = toolFrame(page);
  await view.locator("lab-play-button button").click();
  await expect(view.getByText(/Cycle \d/).first()).toBeVisible({
    timeout: 10_000,
  });
});

/** The tool's own page (the sandbox frame), where lab lives. */
const realm = (page: Page) =>
  page.frames().find((frame) => frame.url().includes("/run"))!;

test("Chord Play-Along's band starts and keeps time in WebKit", async ({
  page,
}) => {
  await page.goto("/templates/chord-play-along");
  const view = toolFrame(page);
  await expect(view.locator("lab-play-button button")).toBeVisible();
  await realm(page).evaluate(() => {
    const w = window as unknown as {
      __beats: number;
      lab: { clock: { onBeat(cb: () => void): unknown } };
    };
    w.__beats = 0;
    w.lab.clock.onBeat(() => {
      w.__beats += 1;
    });
  });
  await view.locator("lab-play-button button").click();
  await expect
    .poll(
      () =>
        realm(page).evaluate(
          () => (window as unknown as { __beats: number }).__beats,
        ),
      {
        timeout: 10_000,
      },
    )
    .toBeGreaterThan(4);
});

/** A microphone that plays a quiet tone: WebKit has no fake capture device. In the app page only. */
const FAKE_MIC = () => {
  if (window.top !== window) return;
  // An own property doesn't take in WebKit: replace it on the prototype.
  const fake = async () => {
    const context = new AudioContext();
    const tone = context.createOscillator();
    const level = context.createGain();
    level.gain.value = 0.1;
    const out = context.createMediaStreamDestination();
    tone.connect(level).connect(out);
    tone.start();
    void context.resume();
    return out.stream;
  };
  Object.defineProperty(MediaDevices.prototype, "getUserMedia", {
    configurable: true,
    writable: true,
    value: fake,
  });
  // And the browser says it's allowed, as it does once the musician has said yes.
  const permissions = navigator.permissions;
  const query = permissions.query.bind(permissions);
  const granted = {
    state: "granted",
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
  } as unknown as PermissionStatus;
  try {
    Object.defineProperty(permissions, "query", {
      configurable: true,
      value: (descriptor: PermissionDescriptor) =>
        descriptor.name === ("microphone" as PermissionName)
          ? Promise.resolve(granted)
          : query(descriptor),
    });
  } catch {
    /* then the first press asks, and the second records */
  }
};

test('the Looper\'s "With a click" Record counts in and records in WebKit', async ({
  page,
}) => {
  await page.addInitScript(FAKE_MIC);
  await page.goto("/templates/looper");
  const view = toolFrame(page);
  const pedal = view.locator("#pedal");
  const status = view.locator("#status");
  await expect(status).toHaveText("Ready to record");
  await pedal.click();
  // The first press may only ask for the microphone: then one more press starts it.
  const started = /Get ready|Recording/;
  await expect(async () => {
    const text = (await status.textContent()) ?? "";
    if (!started.test(text)) {
      const hint = (await view.locator("body").textContent()) ?? "";
      if (/Press Record again/.test(hint)) await pedal.click();
    }
    await expect(status).toHaveText(started, { timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(status).toHaveText(/Recording|Stopped/, { timeout: 10_000 });
  await expect(status).toHaveText("Stopped", { timeout: 15_000 });
  // The loop is kept on the device: it is there again after a reload, and plays (bug hunt, round 13).
  await page.reload();
  await expect(status).toHaveText("Stopped", { timeout: 15_000 });
  await view.locator("#play").click();
  await expect(status).toHaveText("Playing", { timeout: 10_000 });
});

/**
 * Listen to what the app page sends to its speakers (the Looper's loop; the tool's clicks are in the
 * tool's own frame): every 25 ms, the loudest sample of the last few milliseconds, with the wall time.
 */
const LISTEN = () => {
  if (window.top !== window) return;
  const w = window as unknown as {
    __heard: { t: number; peak: number }[];
  };
  w.__heard = [];
  const taps: AnalyserNode[] = [];
  const connect = AudioNode.prototype.connect as (
    this: AudioNode,
    target: AudioNode | AudioParam,
    ...rest: number[]
  ) => AudioNode | void;
  AudioNode.prototype.connect = function (
    this: AudioNode,
    target: AudioNode | AudioParam,
    ...rest: number[]
  ) {
    if (
      target instanceof AudioDestinationNode &&
      !(this instanceof AnalyserNode)
    ) {
      const tap = target.context.createAnalyser();
      tap.fftSize = 512;
      connect.call(this, tap);
      taps.push(tap);
    }
    return connect.call(this, target, ...rest);
  } as typeof AudioNode.prototype.connect;
  const block = new Float32Array(512);
  setInterval(() => {
    let peak = 0;
    for (const tap of taps) {
      if ((tap.context as AudioContext).state !== "running") continue;
      tap.getFloatTimeDomainData(block);
      for (const sample of block) peak = Math.max(peak, Math.abs(sample));
    }
    w.__heard.push({ t: performance.timeOrigin + performance.now(), peak });
  }, 25);
};

// Bryan, 10 December (1.0 (6)): "When I click overdub... It should count in one bar of metronome
// alone... then the metronome should cut out and I should be able to hear the existing tracks...
// Right now when I am overdubbing I can't hear what I already recorded."
test("the Looper's overdub counts in with the loop silent, then the loop is heard while it records", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.addInitScript(FAKE_MIC);
  await page.addInitScript(LISTEN);
  await page.goto("/templates/looper");
  const view = toolFrame(page);
  const pedal = view.locator("#pedal");
  const status = view.locator("#status");
  await expect(status).toHaveText("Ready to record");
  await pedal.click();
  await expect(async () => {
    const text = (await status.textContent()) ?? "";
    if (!/Get ready|Recording/.test(text)) {
      const hint = (await view.locator("body").textContent()) ?? "";
      if (/Press Record again/.test(hint)) await pedal.click();
    }
    await expect(status).toHaveText(/Get ready|Recording/, { timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(status).toHaveText("Stopped", { timeout: 30_000 });
  await expect(pedal).toHaveAccessibleName("Overdub");
  // Play, then overdub over the playing loop.
  await view.locator("#play").click();
  await expect(status).toHaveText("Playing", { timeout: 10_000 });
  // Once the loop has come round (a press just after the layer closes is taken as meant for it).
  await expect
    .poll(() => realm(page).evaluate(() => window.lab.looper.state.pass), {
      timeout: 20_000,
    })
    .toBeGreaterThanOrEqual(1);
  // Held as long as a real press, on the words: they were written again 20 times a second, and WebKit sends
  // no click when the text pressed on has been replaced by the time the button is let go (29 December).
  const held = { delay: 150 };
  const mute = view.locator("#layers .mute").first();
  await mute.click(held);
  await expect(mute).toHaveText("Unmute");
  await mute.click(held);
  await expect(mute).toHaveText("Mute");
  // Where the overdub begins, in wall ms, and the loop's beat: from the looper's state once it waits.
  const plan = realm(page).evaluate(
    () =>
      new Promise<{
        start: number;
        length: number;
        beat: number;
        beats: number;
      }>((resolve) => {
        const lab = window.lab;
        const stop = lab.looper.onChange((state) => {
          if (state.layers.length && state.recording?.endsAt) {
            stop();
            resolve({
              start: state.recording.endsAt - state.length * 1000,
              length: state.length,
              beat: 60 / (state.bpm ?? 120),
              beats: state.beatsPerBar ?? 4,
            });
          }
        });
      }),
  );
  await view.locator("#pedal-big").click(held);
  await expect(pedal).toHaveAccessibleName("Cancel overdub");
  const { start, length, beat, beats } = await plan;
  await expect(status).toHaveText("Overdubbing", { timeout: 15_000 });
  await expect(status).toHaveText("Playing", { timeout: 30_000 });
  await expect(view.locator("#layers > *")).toHaveCount(2);
  await view.locator("#play").click(held);
  await expect(status).toHaveText("Paused");
  const heard = await page.evaluate(
    () =>
      (window as unknown as { __heard: { t: number; peak: number }[] }).__heard,
  );
  const within = (from: number, to: number) =>
    heard.filter((h) => h.t >= from && h.t <= to).map((h) => h.peak);
  // Up to the count-in the loop plays (from the press too: it drops out on the count-in's first beat).
  const before = within(
    start - (beats * beat + 1.2) * 1000,
    start - (beats * beat + 0.15) * 1000,
  );
  expect(before.length).toBeGreaterThan(10);
  expect(Math.max(...before)).toBeGreaterThan(0.01);
  // The count-in: the loop is silent (the clicks are the tool's own).
  const countIn = within(start - (beats - 1) * beat * 1000, start - 100);
  expect(countIn.length).toBeGreaterThan(5);
  expect(Math.max(...countIn)).toBeLessThan(0.002);
  // The overdub: the loop is heard throughout.
  const during = within(start + 100, start + length * 1000 - 100);
  expect(during.length).toBeGreaterThan(10);
  const loud = during.filter((peak) => peak > 0.01).length;
  expect(loud / during.length).toBeGreaterThan(0.9);
});
