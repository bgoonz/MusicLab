import { expect, test, type Frame, type Page } from "@playwright/test";
import { songChordDemo } from "../../../../scripts/sounds/scores/song-chord-demo";
import { status, toolFrame } from "../../helpers";

// A press on Open opens the file chooser at once (lab.media.offer, Song Studio 2). Intercepting it keeps
// headless Chromium from cancelling it, which would close the player before the test sets its file.
test.beforeEach(({ page }) => {
  page.on("filechooser", () => {});
});

/**
 * The iPhone's shared audio session, with `navigator.audioSession` mocked in the app page and in the
 * tool's frame (Chromium has none). On TestFlight 1.0 (2) every tap in a tool set it to "playback"
 * while the app page listened, which on an iPhone turns the microphone off: calibration heard 2 of
 * 8 clicks and Gap Click Ramp played no count-in. Now the app page asks for play-and-record while
 * any microphone is open and tells the tool (the "capture" event), whose SDK follows it
 * (services/sound/audio-session.ts, packages/sdk/src/sound/audio-session.ts).
 */

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

const TUNER = "/practice/chromatic-tuner";

/** A stand-in audioSession in every frame that keeps each type it was set to. */
async function mockAudioSession(page: Page) {
  await page.addInitScript(() => {
    const log: string[] = [];
    let type = "auto";
    Object.defineProperty(navigator, "audioSession", {
      configurable: true,
      value: {
        get type() {
          return type;
        },
        set type(value: string) {
          type = value;
          log.push(value);
        },
      },
    });
    (window as unknown as { __sessionLog: string[] }).__sessionLog = log;
  });
}

const sessionType = (target: Page | Frame) =>
  target.evaluate(
    () =>
      (navigator as unknown as { audioSession: { type: string } }).audioSession
        .type,
  );
const sessionLog = (target: Page | Frame) =>
  target.evaluate(
    () => (window as unknown as { __sessionLog: string[] }).__sessionLog,
  );

function sandbox(page: Page): Frame {
  const frame = page
    .frames()
    .find((candidate) => candidate !== page.mainFrame());
  if (!frame) throw new Error("No tool frame.");
  return frame;
}

test("listening sets play-and-record in the app and the tool, taps keep it, and stopping goes back to playback", async ({
  page,
}) => {
  await mockAudioSession(page);
  await page.goto(TUNER);
  const start = toolFrame(page).getByRole("button", {
    name: "Start listening",
  });
  await expect(start).toBeVisible({ timeout: 15_000 });

  await start.click();
  await expect(page.getByTestId("listening")).toBeVisible();
  const frame = sandbox(page);
  await expect.poll(() => sessionType(page)).toBe("play-and-record");
  await expect.poll(() => sessionType(frame)).toBe("play-and-record");

  // Taps in the tool while it listens (the 1.0 (2) bug: each one set "playback").
  const before = (await sessionLog(frame)).length;
  for (let i = 0; i < 3; i++)
    await toolFrame(page)
      .locator("body")
      .click({ position: { x: 5, y: 5 } });
  expect(await sessionType(frame)).toBe("play-and-record");
  expect((await sessionLog(frame)).slice(before)).not.toContain("playback");

  await page.getByRole("button", { name: "Stop mic" }).click();
  await expect(page.getByTestId("listening")).toHaveCount(0);
  await expect.poll(() => sessionType(page)).toBe("playback");
  await expect.poll(() => sessionType(frame)).toBe("playback");
});

test("a tap with nothing listening asks for playback, so the metronome plays through the silent switch", async ({
  page,
}) => {
  await mockAudioSession(page);
  await page.goto(TUNER);
  const frame = toolFrame(page);
  await expect(
    frame.getByRole("button", { name: "Start listening" }),
  ).toBeVisible({ timeout: 15_000 });
  await frame.locator("body").click({ position: { x: 5, y: 5 } });
  await expect.poll(() => sessionType(sandbox(page))).toBe("playback");
  expect(await sessionLog(page)).not.toContain("play-and-record");
});

// Bryan, 15 December: "sometimes no sound", always with the silent switch on. Under "auto" WebKit plays
// the app page's Web Audio as ambient sound, which the switch mutes, so the page leaves "auto" at once
// and asks for playback again before its own sound (services/sound/audio-session.ts).
test("the app page asks for playback at start-up, before any tap or microphone", async ({
  page,
}) => {
  await mockAudioSession(page);
  await page.goto(TUNER);
  await expect(
    toolFrame(page).getByRole("button", { name: "Start listening" }),
  ).toBeVisible({ timeout: 15_000 });
  expect(await sessionType(page)).toBe("playback");
  expect((await sessionLog(page))[0]).toBe("playback");
  expect(await sessionLog(page)).not.toContain("play-and-record");
});

test("a musician's own file asks for playback again when it goes through Web Audio (Loop a Passage)", async ({
  page,
}) => {
  await mockAudioSession(page);
  await page.goto("/templates/video-loop-practice/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const mode = frame.locator('[data-switch="recording"]');
  await mode.press("Enter");
  await expect(mode).toHaveAttribute("aria-pressed", "true");
  await frame.getByRole("button", { name: "Open a recording" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles({
    name: "chorus.wav",
    mimeType: "audio/wav",
    buffer: songChordDemo(),
  });
  await expect(
    frame.getByRole("button", { name: "Find the chords" }),
  ).toBeEnabled();
  // As WebKit or another frame might: a category the silent switch mutes.
  await page.evaluate(() => {
    (
      navigator as unknown as { audioSession: { type: string } }
    ).audioSession.type = "ambient";
  });
  // Transposing builds the Web Audio graph (sandbox/media/mediaGraph.ts).
  await page
    .frames()
    .find((f) => f.url().includes("/run.html"))!
    .evaluate("lab.media.setTranspose(2)");
  await expect.poll(() => sessionType(page)).toBe("playback");
});
