import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

// Play It as Written (Sight-Reading Practice): notes turn green while you play, the metronome clicks
// the whole time, and its sound coming back through the microphone isn't judged. The microphone is
// faked as the app's pitch readings and attacks posted to the tool (as in sight-reading-listen.spec),
// so nothing is heard. Buttons are pressed by keyboard: the frame resizes as the tool redraws.

async function open(page: Page) {
  await page.goto("/templates/sight-reading-listen/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Play It as Written",
  );
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#score svg").first()).toBeVisible();
  await sandboxFrame(page).evaluate("lab.mic.start = async () => {}");
  return frame;
}

/** The tool's own frame (where its scripts run), to read its globals. */
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openSettings(frame: FrameLocator) {
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#advanced")).toHaveAttribute("open", "");
}

type Sound = { at: number; midi: number; seconds: number; level: number };

/**
 * Sounds into the fake microphone, each at `at` seconds after `origin` (a performance.now() value):
 * an attack of `level`, then pitch readings 40 times a second for `seconds`, then silence. A click's
 * echo is a quiet attack and a few readings of the beep's own pitch.
 */
async function sound(page: Page, sounds: Sound[], origin: number) {
  await page.evaluate(
    async ({ sounds, origin }) => {
      const tool = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      )!.contentWindow!;
      const at = () => performance.timeOrigin + performance.now();
      const send = (event: unknown) =>
        tool.postMessage({ type: "input", event }, "*");
      const sleep = (ms: number) =>
        new Promise((resolve) => setTimeout(resolve, ms));
      // Every message in time order, so overlapping sounds (a click during a note) interleave.
      const messages: { time: number; event: Record<string, unknown> }[] = [];
      for (const s of sounds) {
        messages.push({ time: s.at, event: { kind: "onset", level: s.level } });
        const hz = 440 * 2 ** ((s.midi - 69) / 12);
        for (let t = 0.01; t < s.seconds; t += 0.025)
          messages.push({
            time: s.at + t,
            event: { kind: "pitch", hz, clarity: 0.95 },
          });
        if (s.level > 0.2)
          messages.push({ time: s.at + s.seconds, event: { kind: "silence" } });
      }
      messages.sort((a, b) => a.time - b.time);
      for (const m of messages) {
        const wait = origin + m.time * 1000 - performance.now();
        if (wait > 0) await sleep(wait);
        send({ ...m.event, at: at() });
      }
    },
    { sounds, origin },
  );
}

/**
 * Start with the beat and wait for the count-in: returns the seconds from `origin` (now, in page
 * time) to the first beat, the beat's length, and the written notes' starts and pitches.
 */
async function startWithTheBeat(page: Page, frame: FrameLocator) {
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(`window.countInAt = 0;
    lab.clock.onBeat(({ time, beat, bpm, countingIn }) => {
      if (countingIn && beat === 0) window.countInAt = time + lab.clock.meter.beats * 60 / bpm;
    }, { duringCountIn: true });`);
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#start button")).toHaveText("Stop");
  await expect
    .poll(() => sandbox.evaluate("countInAt"), { intervals: [20] })
    .toBeGreaterThan(0);
  const [lead, bpm, starts, pitches] = (await sandbox.evaluate(
    "[countInAt - lab.clock.inputTime(), lab.clock.bpm * lab.clock.speed, written.map((w) => w.start), written.map((w) => w.pitch)]",
  )) as [number, number, number[], number[]];
  const origin = await page.evaluate(() => performance.now());
  return { lead, beat: 60 / bpm, starts, pitches, origin };
}

const marks = (kind: string) =>
  `document.querySelectorAll('#score .lab-score-${kind}').length`;

test("each note turns green as you play it, while the metronome clicks the whole time and isn't judged", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await frame.locator("#tune").selectOption("eine-kleine");
  await openSettings(frame);
  await expect(frame.locator("#metronome")).toBeChecked(); // on by default
  await frame.locator("#speed").selectOption("120");
  const { lead, beat, starts, pitches, origin } = await startWithTheBeat(
    page,
    frame,
  );
  // The player: each note on time (+30 ms), held for most of an eighth.
  const sounds: Sound[] = pitches.map((midi, i) => ({
    at: lead + starts[i]! * beat + 0.03,
    midi,
    seconds: beat * 0.4,
    level: 0.5,
  }));
  // The metronome through a speaker: on every beat from the count-in to the end, a quiet attack (an
  // accent louder) and its beep's pitch (A6 on the bar, D6 otherwise).
  const lastBeat = Math.ceil(starts.at(-1)! + 1);
  for (let k = -4; k <= lastBeat; k++) {
    const accent = ((k % 4) + 4) % 4 === 0;
    sounds.push({
      at: lead + k * beat + 0.005,
      midi: accent ? 93 : 86,
      seconds: 0.06,
      level: accent ? 0.06 : 0.036,
    });
  }
  const playing = sound(page, sounds, origin);
  // Green as you go: several notes are green while it's still listening.
  await expect
    .poll(() => sandbox.evaluate(marks("good")), { timeout: 8_000 })
    .toBeGreaterThanOrEqual(4);
  await expect(frame.locator("#start button")).toHaveText("Stop");
  expect(await sandbox.evaluate(marks("bad"))).toBe(0);
  await playing;
  await expect(frame.locator("#feedback")).toHaveText(/^Well played: 100%/, {
    timeout: 10_000,
  });
  expect(
    await sandbox.evaluate(
      "[lastResult.right, lastResult.total, lastResult.extra]",
    ),
  ).toEqual([pitches.length, pitches.length, 0]);
  // The metronome clicked on every beat of the passage, not only the count-in.
  const beats = (await sandbox.evaluate(
    "clicks.filter((c) => c.time >= firstBeat - 0.01).length",
  )) as number;
  expect(beats).toBeGreaterThanOrEqual(16);
  await expect(frame.locator("#start button")).toHaveText("Try again");
});

test("a wrong note turns red at once; a missed one only once it's past", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await openSettings(frame);
  await frame.locator("#speed").selectOption("120"); // Ode to Joy, 108 BPM
  const { lead, beat, starts, pitches, origin } = await startWithTheBeat(
    page,
    frame,
  );
  // The first six notes: the third a semitone sharp, the fifth left out. Then stop.
  const sounds: Sound[] = pitches
    .slice(0, 6)
    .map((midi, i) => ({
      at: lead + starts[i]! * beat + 0.02,
      midi: i === 2 ? midi + 1 : midi,
      seconds: beat * 0.7,
      level: 0.5,
    }))
    .filter((_, i) => i !== 4);
  const playing = sound(page, sounds, origin);
  await expect
    .poll(() => sandbox.evaluate(marks("bad")), { timeout: 6_000 })
    .toBeGreaterThanOrEqual(1);
  // When the wrong note is marked, the missed fifth (not due yet) isn't.
  const early = (await sandbox.evaluate(
    "[...document.querySelectorAll('#score .lab-score-bad')].map((e) => e.getAttribute('data-title'))",
  )) as string[];
  expect(early.every((t) => t?.startsWith("Played"))).toBe(true);
  await playing;
  await expect
    .poll(
      () =>
        sandbox.evaluate(
          "[...document.querySelectorAll('#score .lab-score-bad')].map((e) => e.getAttribute('data-title'))",
        ),
      { timeout: 5_000 },
    )
    .toContain("Missed");
  await frame.locator("#start button").press("Enter"); // Stop
  await expect(frame.locator("#feedback")).toHaveText(
    "Stopped before the end, so it isn't scored.",
  );
});

test("at your own pace: green as you play, and the next note lit", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await openSettings(frame);
  await frame.locator("#timing").selectOption("free");
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#start button")).toHaveText("Done");
  const ode = [64, 64, 65, 67, 67];
  const origin = await page.evaluate(() => performance.now());
  await sound(
    page,
    ode.map((midi, i) => ({
      at: 0.1 + i * 0.35,
      midi,
      seconds: 0.25,
      level: 0.5,
    })),
    origin,
  );
  await expect.poll(() => sandbox.evaluate(marks("good"))).toBe(5);
  expect(await sandbox.evaluate(marks("active"))).toBe(1);
  await expect(frame.locator("#start button")).toHaveText("Done");
});

test("the metronome can be turned off: only the count-in clicks", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await openSettings(frame);
  await frame.locator("#metronome").press("Space");
  await expect(frame.locator("#metronome")).not.toBeChecked();
  await frame.locator("#speed").selectOption("120");
  await startWithTheBeat(page, frame);
  await expect
    .poll(() =>
      sandbox.evaluate(
        "lab.clock.running && firstBeat > 0 && lab.clock.now() - firstBeat > 1.5",
      ),
    )
    .toBe(true);
  expect(await sandbox.evaluate("clicks.length")).toBe(4);
  await frame.locator("#start button").press("Enter");
  // And it stays off next time.
  await page.reload();
  const again = toolFrame(page);
  await expect(again.locator("#score svg").first()).toBeVisible();
  await expect(again.locator("#metronome")).not.toBeChecked();
});

test("Hear it plays the metronome under the passage", async ({ page }) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(`window.clickCount = 0;
    const click = lab.sound.click.bind(lab.sound);
    lab.sound.click = (...args) => { clickCount += 1; return click(...args); };`);
  await frame.locator("#hear").press("Enter");
  await expect(frame.locator("#hear")).toHaveText("Stop");
  // Ode to Joy is 8 bars of 4: a click on each of its 32 beats.
  expect(await sandbox.evaluate("clickCount")).toBe(32);
  await frame.locator("#hear").press("Enter");
});

test("on a phone, Start is the big button and the first screen holds everything to play", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/templates/sight-reading-listen");
  const frame = toolFrame(page);
  await expect(frame.locator("#score svg").first()).toBeVisible({
    timeout: 15_000,
  });
  const start = await frame.locator("#start button").boundingBox();
  const hear = await frame.locator("#hear").boundingBox();
  expect(start!.height).toBeGreaterThanOrEqual(44);
  expect(start!.width).toBeGreaterThan(hear!.width * 1.5);
  expect(start!.x).toBeLessThan(hear!.x); // first
  for (const id of ["#tune", "#speed", "#score", "#feedback"])
    await expect(frame.locator(id)).toBeVisible();
  const sandbox = sandboxFrame(page);
  await expect
    .poll(() =>
      sandbox.evaluate("document.documentElement.scrollHeight - innerHeight"),
    )
    .toBeLessThanOrEqual(1);
});
