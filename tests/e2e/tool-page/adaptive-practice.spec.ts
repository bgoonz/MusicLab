import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import { status, toolFrame } from "../helpers";

// Adaptive practice in Play It as Written (plan rank 2, 19 December 2026): after a take with the beat,
// the weakest bar loops slower, a miss is retried, two clean takes speed it up, and Back to the whole
// piece returns. The microphone is faked as pitch readings and attacks posted to the tool (as in
// sight-reading-live.spec), so nothing is heard. Buttons are pressed by keyboard: the frame resizes.

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function open(page: Page) {
  await page.goto("/templates/sight-reading-listen/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#score svg").first()).toBeVisible();
  await sandboxFrame(page).evaluate("lab.mic.start = async () => {}");
  return frame;
}

/** One take with the beat: each written note played on time, `pitchOf` choosing what's played. */
async function take(
  page: Page,
  frame: FrameLocator,
  pitchOf: (pitch: number, i: number) => number,
) {
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(`window.countInAt = 0;
    window.offCount?.();
    window.offCount = lab.clock.onBeat(({ time, beat, bpm, countingIn }) => {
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
  const beat = 60 / bpm;
  const sounds = pitches.map((pitch, i) => ({
    at: lead + starts[i]! * beat + 0.02,
    midi: pitchOf(pitch, i),
    seconds: beat * 0.4,
  }));
  await page.evaluate(
    async ({ sounds, origin }) => {
      const tool = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      )!.contentWindow!;
      const send = (event: unknown) =>
        tool.postMessage(
          {
            type: "input",
            event: { ...(event as object), at: performance.timeOrigin + performance.now() },
          },
          "*",
        );
      const messages: { time: number; event: Record<string, unknown> }[] = [];
      for (const s of sounds) {
        messages.push({ time: s.at, event: { kind: "onset", level: 0.5 } });
        const hz = 440 * 2 ** ((s.midi - 69) / 12);
        for (let t = 0.01; t < s.seconds; t += 0.025)
          messages.push({ time: s.at + t, event: { kind: "pitch", hz, clarity: 0.95 } });
        messages.push({ time: s.at + s.seconds, event: { kind: "silence" } });
      }
      messages.sort((a, b) => a.time - b.time);
      for (const m of messages) {
        const wait = origin + m.time * 1000 - performance.now();
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        send(m.event);
      }
    },
    { sounds, origin },
  );
  // Scored a moment after the clock's last beat.
  await expect(frame.locator("#start button")).not.toHaveText("Stop", { timeout: 10_000 });
}

test("loops the weakest bar slower, retries a miss, speeds up after two clean takes, then returns", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await frame.locator("#tune").selectOption("eine-kleine"); // four bars at 90 BPM
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#speed").selectOption("100");
  const wholeNotes = (await sandbox.evaluate("written.length")) as number;
  const inBar2 = (await sandbox.evaluate(
    "written.map((w) => w.start >= 4 && w.start < 8)",
  )) as boolean[];

  // The whole tune with every note of bar 2 a whole step out: bar 2 is offered, at 70%.
  await take(page, frame, (pitch, i) => (inBar2[i] ? pitch + 2 : pitch));
  await expect(frame.locator("#loop")).toBeVisible();
  await expect(frame.locator("#loop")).toHaveText("Loop bar 2 at 70%");
  expect(await sandbox.evaluate("loopOffer")).toEqual({ from: 1, to: 1 });

  await frame.locator("#loop").press("Enter");
  await expect(frame.locator("#about")).toHaveText("Looping bar 2 at 63 BPM");
  await expect(frame.locator("#loop")).toHaveText("Back to the whole piece");
  const loopNotes = (await sandbox.evaluate("written.length")) as number;
  expect(loopNotes).toBe(inBar2.filter(Boolean).length);

  // A miss on the loop: same speed, try again.
  await take(page, frame, (pitch) => pitch + 2);
  await expect(frame.locator("#feedback")).toHaveText(/Listen, then again at 70%\.$/);
  // The retry, clean: one of two.
  await take(page, frame, (pitch) => pitch);
  await expect(frame.locator("#feedback")).toHaveText("Clean at 70% (1 of 2). Again.");
  // Clean again: a step faster.
  await take(page, frame, (pitch) => pitch);
  await expect(frame.locator("#feedback")).toHaveText("Clean twice. Bar 2 now at 80%.");
  await expect(frame.locator("#about")).toHaveText("Looping bar 2 at 72 BPM");
  expect(await sandbox.evaluate("[drill.speed, drill.takes]")).toEqual([80, 3]);

  // Back to the whole piece at the musician's own speed.
  await frame.locator("#loop").press("Enter");
  await expect(frame.locator("#loop")).toBeHidden();
  await expect(frame.locator("#about")).toBeHidden();
  await expect(frame.locator("#speed option:checked")).toHaveText("90 BPM");
  expect(await sandbox.evaluate("[written.length, drill]")).toEqual([wholeNotes, null]);
});
