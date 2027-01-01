import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { parseToolFile } from "../../../../packages/protocol/src/index";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import {
  consolePanel,
  openCode,
  press,
  status,
  toolFrame,
} from "../../helpers";

// Tuner and Drone (chromatic-tuner.html). Chromatic Tuner with Tuner & Long Tones merged in (6 December 2026):
// one Start/Stop, the instrument picker and the meter up front; the long-tone hold timer behind "Hold a note";
// the rest under Advanced. Intonation Drone (with Long Tones: Intonation Map as its Measure my notes, since
// 10 December) became its Drone mode on 12 December 2026 (template reduction round 3).

type Frame = ReturnType<typeof toolFrame>;

const TEMPLATE_DIR = join(import.meta.dirname, "../../..", "..", "templates");
const TITLE = parseToolFile(
  readFileSync(join(TEMPLATE_DIR, "chromatic-tuner.html"), "utf8"),
).manifest.title;

/** The tool's own frame (where its scripts run), to read and call its globals. */
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openTuner(page: Page) {
  await page.goto("/templates/chromatic-tuner/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITLE);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Opens a template in the workshop and waits for it to run. */
async function open(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

/** The mode switch's button for `mode`. */
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);

async function choose(page: Page, mode: string) {
  await modeButton(page, mode).press("Enter");
  await expect(modeButton(page, mode)).toHaveAttribute("aria-pressed", "true");
}

/** Settings as a shared link carries them (tool/settings/settings-link.ts), the way the old addresses redirect. */
const settingsParam = (values: Record<string, unknown>) =>
  Buffer.from(JSON.stringify(values))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function noErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
}

/** Tuner and Drone in its Drone (Intonation Drone until 12 December 2026, template reduction round 3). */
async function openDrone(page: Page) {
  const frame = await open(page, "chromatic-tuner");
  const mode = frame.locator('[data-switch="drone"]');
  await mode.press("Enter");
  await expect(mode).toHaveAttribute("aria-pressed", "true");
  return frame;
}

/** The element sits inside the 1280×800 window without scrolling. */
async function expectOnFirstScreen(frame: Frame, selector: string) {
  const box = (await frame.locator(selector).boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(800);
}

/**
 * Ticks or clears a box by keyboard. Choosing the drone (and turning measuring on or off) changes the frame's
 * height, and a click can land where the box was a moment ago ("Clicking the checkbox did not change its
 * state").
 */
async function setBox(box: ReturnType<Frame["locator"]>, on: boolean) {
  if ((await box.isChecked()) !== on) await box.press("Space");
  if (on) await expect(box).toBeChecked();
  else await expect(box).not.toBeChecked();
}

async function openAdvanced(frame: Frame) {
  const details = frame.locator("#advanced");
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
}

/**
 * Sing into a microphone tool: post pitch readings to the tool frame the way the app forwards the
 * microphone's, 40 a second. Each note is [hz, seconds, vibrato rate Hz?, vibrato cents?], followed by
 * half a second of silence.
 */
async function sing(page: Page, notes: [number, number, number?, number?][]) {
  await page.evaluate(async (notes) => {
    const tool = document.querySelector<HTMLIFrameElement>(
      'iframe[data-testid="tool-iframe"]',
    )!.contentWindow!;
    const at = () => performance.timeOrigin + performance.now();
    for (const [hz, seconds, rate = 0, cents = 0] of notes) {
      const start = performance.now();
      while (performance.now() - start < seconds * 1000) {
        const t = (performance.now() - start) / 1000;
        const f = hz * 2 ** ((cents * Math.sin(2 * Math.PI * rate * t)) / 1200);
        tool.postMessage(
          {
            type: "input",
            event: { kind: "pitch", hz: f, clarity: 0.95, at: at() },
          },
          "*",
        );
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      tool.postMessage(
        { type: "input", event: { kind: "silence", at: at() } },
        "*",
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }, notes);
}

test.describe("the tuner", () => {
  test("the tuner's first screen is Start listening, the instrument and the meter, with Advanced closed; it hears the fake microphone's A4, counts time in tune, and Stop listening stops it", async ({
    page,
  }) => {
    const frame = await openTuner(page);
    const listen = frame.getByRole("button", { name: "Start listening" });
    await expect(listen).toBeVisible();
    await expect(listen).toHaveClass(/lab-primary/);
    // One Start: the tuner's own button is hidden, and ours sits above the meter.
    await expect(frame.locator("lab-tuner .lab-tuner-start")).toBeHidden();
    const listenBox = (await listen.boundingBox())!;
    const meterBox = (await frame.locator("lab-tuner").boundingBox())!;
    expect(listenBox.y).toBeLessThan(meterBox.y);
    await expect(frame.getByLabel("Instrument")).toBeVisible();
    await expect(frame.getByLabel("Hold a note")).not.toBeChecked();
    await expect(frame.locator("#hold-card")).toBeHidden();
    await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
    await expect(frame.locator("#advanced lab-slider#reference")).toBeHidden();
    // Play reference is never disabled: on Chromatic it plays A4, on a guitar the open strings.
    await expect(frame.locator("#play")).toBeEnabled();
    await expect(frame.locator("#play")).toHaveText("Play A4");

    // Listening, on Chromatic.
    await expect(page.getByTestId("permissions")).toHaveText(
      "Uses the microphone",
    );
    await listen.click();
    await expect(page.getByTestId("listening")).toBeVisible();
    const stop = frame.getByRole("button", { name: "Stop listening" });
    await expect(stop).toBeVisible();
    await expect(frame.locator("lab-tuner .lab-tuner-note strong")).toHaveText(
      "A4",
      { timeout: 8_000 },
    );
    await expect
      .poll(
        async () =>
          parseFloat((await frame.locator("#session").textContent()) ?? "0"),
        { timeout: 8_000 },
      )
      .toBeGreaterThan(0.5);
    await stop.click();
    await expect(page.getByTestId("listening")).toBeHidden();
    await expect(
      frame.getByRole("button", { name: "Start listening" }),
    ).toBeVisible();

    // On a guitar, Play reference plays the open strings; Advanced holds the A4 reference.
    await frame.getByLabel("Instrument").selectOption("guitar");
    await expect(frame.locator("#play")).toHaveText("Play open strings");
    await expect(frame.locator("#tuning")).toHaveText(
      "E2 · A2 · D3 · G3 · B3 · E4",
    );
    await frame.locator("#play").click();
    await frame.locator("#advanced summary").press("Enter");
    await expect(frame.locator("#advanced lab-slider#reference")).toBeVisible();
    await openCode(page);
    await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(
      0,
    );
  });

  test("Hold a note times the long tone on a target, with the history strip (from Tuner & Long Tones)", async ({
    page,
  }) => {
    const frame = await openTuner(page);
    await frame.getByLabel("Hold a note").check();
    await expect(frame.locator("#hold-card")).toBeVisible();
    // Any note and nothing heard yet: Play reference still plays something (A4) instead of sitting disabled.
    await expect(frame.locator("#play")).toBeEnabled();
    await expect(frame.locator("#play")).toHaveText("Play A4");
    await frame.getByLabel("Target note").selectOption("A4");
    await expect(frame.locator("#play")).toHaveText("Play A4");
    await frame.getByLabel("Target note").selectOption("C4");
    await expect(frame.locator("#play")).toHaveText("Play C4");
    await frame.getByLabel("Target note").selectOption("A4");
    await frame.getByRole("button", { name: "Start listening" }).press("Enter");
    await expect(page.getByTestId("listening")).toBeVisible();
    await expect(frame.locator("lab-tuner .lab-tuner-note strong")).toHaveText(
      "A4",
    );
    await expect(frame.locator("lab-tuner .lab-tuner-status")).toHaveText(
      "In tune",
      { timeout: 8_000 },
    );
    // The bursts' 0.2 s gaps are shorter than the hold timer's grace period, so the hold keeps growing.
    await expect
      .poll(
        async () =>
          parseFloat((await frame.locator("#held").textContent()) ?? "0"),
        { timeout: 8_000 },
      )
      .toBeGreaterThan(1);
    // The pitch-history strip draws the last seconds and sums them up for screen readers.
    const strip = frame.locator("lab-tuner .lab-tuner-history");
    await expect(strip).toBeVisible();
    await expect(strip.locator("polyline").first()).toBeAttached();
    await expect(strip).toHaveAttribute(
      "aria-label",
      /^Pitch history, last 8 seconds: in tune \d+% of the time/,
    );
    // Stopping ends the hold and keeps the best.
    await frame.getByRole("button", { name: "Stop listening" }).click();
    await expect(frame.locator("#held")).toHaveText("0.0 s");
    await expect(frame.locator("#best")).toHaveText(/^Best: \d+\.\d s$/);
  });

  test("the A4 reference is shared: either mode's change is the other's, after a reload too (I-2)", async ({
    page,
  }) => {
    const frame = await openTuner(page);
    const reference = (mode: string) =>
      frame.locator(
        `#stage[data-tool="${mode}"] lab-slider#reference input[type=range]`,
      );
    await frame.locator("#advanced summary").press("Enter");
    // A press before the saved settings arrive is undone by them (as before I-2), so press until it holds.
    await expect(async () => {
      await frame.locator('[data-a4="442"]').click();
      await expect(reference("tuner")).toHaveValue("442", { timeout: 1_000 });
    }).toPass();
    await frame.locator('#tool-switch [data-switch="drone"]').press("Enter");
    await expect(reference("drone")).toHaveValue("442");
    // The drone's slider: one step down, as a hand would.
    await reference("drone").evaluate((input: HTMLInputElement) => {
      input.value = "441";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await frame.locator('#tool-switch [data-switch="tuner"]').press("Enter");
    await expect(reference("tuner")).toHaveValue("441");
    await page.reload();
    await expect(status(page)).toHaveText("running");
    await expect(
      toolFrame(page).locator(
        '#stage[data-tool="tuner"] lab-slider#reference input[type=range]',
      ),
    ).toHaveValue("441");
  });
});

test.describe("Tuner and Drone (Chromatic Tuner and Intonation Drone until 12 December 2026)", () => {
  test("both are one press away, switching back and forth leaves no errors, and leaving the Drone while it plays stops it", async ({
    page,
  }) => {
    const frame = await open(page, "chromatic-tuner");
    await expect(modeButton(page, "tuner")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(
      frame.getByRole("button", { name: "Start listening" }),
    ).toBeVisible();
    await choose(page, "drone");
    await expect(
      frame.getByRole("button", { name: "Start drone" }),
    ).toBeVisible();
    await expect(frame.locator("#listen")).toHaveCount(0);
    await choose(page, "tuner");
    await expect(frame.locator("#orb")).toHaveCount(0);
    await expect(
      frame.getByRole("button", { name: "Start listening" }),
    ).toBeVisible();

    // Leaving the Drone while it plays stops it.
    await choose(page, "drone");
    // Count each drone voice's stop (lab.sound is mutable; lab itself is frozen).
    await sandboxFrame(page).evaluate(`
      window.__stopped = 0;
      const real = lab.sound.drone.bind(lab.sound);
      lab.sound.drone = (...args) => new Proxy(real(...args), {
        get: (voice, key) =>
          key === "stop"
            ? (...more) => (window.__stopped++, voice.stop(...more))
            : typeof voice[key] === "function" ? voice[key].bind(voice) : voice[key],
      });`);
    await frame.getByRole("button", { name: "Start drone" }).press("Enter");
    await expect
      .poll(() => sandboxFrame(page).evaluate("drones.length"))
      .toBe(1);
    await choose(page, "tuner");
    expect(await sandboxFrame(page).evaluate("window.__stopped")).toBe(1);
    await choose(page, "drone");
    expect(await sandboxFrame(page).evaluate("drones.length")).toBe(0);
    await expect(
      frame.getByRole("button", { name: "Start drone" }),
    ).toBeVisible();
    await noErrors(page);
  });

  test("it opens on the Tuner, whichever was used last; a link or routine opens the Drone", async ({
    page,
  }) => {
    await open(page, "chromatic-tuner");
    await choose(page, "drone");
    // Opened again with nothing naming a mode (the popup in other tools, the iPhone's Tuner shortcut).
    await open(page, "chromatic-tuner");
    await expect(modeButton(page, "tuner")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // Where /practice/tuning-drone-intonation (and Long Tones' public pages) now redirect (firebase.json),
    // with an old routine's note.
    await page.goto(
      `/practice/chromatic-tuner?settings=${settingsParam({ tool: "drone", root: "D" })}`,
    );
    await expect(modeButton(page, "drone")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    await expect(toolFrame(page).locator("#root")).toHaveValue("D");
    await expect(toolFrame(page).locator("#orb")).toBeVisible();
  });

  test("Intonation Drone's saved settings come into the Drone; the tuner's stay its own", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem(
        "practice-lab:progress:intonation-drone",
        JSON.stringify({ root: "Eb", octave: "2", hold: 12, wave: "triangle" }),
      );
      localStorage.setItem(
        "practice-lab:progress:chromatic-tuner",
        JSON.stringify({ instrument: "violin", best: 7.5 }),
      );
    });
    const frame = await open(page, "chromatic-tuner");
    await expect(frame.getByLabel("Instrument")).toHaveValue("violin");
    await choose(page, "drone");
    await expect(frame.locator("#root")).toHaveValue("Eb");
    await expect(frame.locator("#octave")).toHaveValue("2");
  });

  test("the tuner popup in another tool opens the Tuner", async ({ page }) => {
    await open(page, "chromatic-tuner");
    await choose(page, "drone");
    // Trade Fours hears the instrument, so its bar offers the tuner (sandbox/sound-check/tuner-offer.ts).
    await open(page, "trade-fours");
    await page.getByTestId("open-tuner").click();
    const dialog = page.getByTestId("tuner-dialog");
    await expect(dialog).toBeVisible();
    const tuner = dialog.frameLocator("iframe").first();
    await expect(
      tuner.getByRole("button", { name: "Start listening" }),
    ).toBeVisible({ timeout: 20_000 });
  });
});

// Friction pass (6 December 2026) on Long Tones: Intonation Map (now the Drone's Measure my notes), Intonation
// Drone and the Vibrato and Range Coach: one Start near the top, a few settings, the rest under a closed
// Advanced section.
test.describe("the drone", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  // Long Tones: Intonation Map was merged into Intonation Drone on 10 December 2026: Measure my notes is its
  // microphone map. Buttons in the tool frame are pressed by keyboard.
  test("measuring, the drone's one Start runs the microphone and the drone together, and Stop stops both", async ({
    page,
  }) => {
    const frame = await openDrone(page);
    const sandbox = sandboxFrame(page);
    // Off by default: a plain drone, with no tuner, map or Drone switch.
    await expect(frame.locator("#measure-panel")).toBeHidden();
    await expect(frame.locator("#drone-toggle")).toBeHidden();
    await setBox(frame.getByLabel("Measure my notes"), true);
    await expect(frame.locator("#measure-panel")).toBeVisible();
    // One Start: the tuner's own Start listening stays out of the way.
    await expect(frame.locator("lab-tuner .lab-tuner-start")).toBeHidden();
    await expect(frame.locator("thead")).toHaveText(
      /Sharp or flat[\s\S]*Steady within/,
    );
    await expect(frame.getByLabel("Drone", { exact: true })).toBeChecked();
    const play = frame.locator("#play button");
    await expect(play).toHaveAttribute("aria-label", "Start");
    await play.press("Enter");
    await expect(page.getByTestId("listening")).toBeVisible();
    await expect(play).toHaveAttribute("aria-label", "Stop");
    await expect.poll(() => sandbox.evaluate("drones.length")).toBe(1);
    await expect(frame.locator("#last")).toHaveText(/^Listening/);
    await play.press("Enter");
    await expect(page.getByTestId("listening")).toBeHidden();
    await expect(play).toHaveAttribute("aria-label", "Start");
    expect(await sandbox.evaluate("drones.length")).toBe(0);
    // Without the drone, Start only listens; turning it on while listening starts it.
    await setBox(frame.getByLabel("Drone", { exact: true }), false);
    await play.press("Enter");
    await expect(page.getByTestId("listening")).toBeVisible();
    expect(await sandbox.evaluate("drones.length")).toBe(0);
    await setBox(frame.getByLabel("Drone", { exact: true }), true);
    await expect.poll(() => sandbox.evaluate("drones.length")).toBe(1);
    // Measuring off while it plays: the microphone stops and the drone keeps going.
    await setBox(frame.getByLabel("Measure my notes"), false);
    await expect(page.getByTestId("listening")).toBeHidden();
    expect(await sandbox.evaluate("drones.length")).toBe(1);
    await expect(play).toHaveAttribute("aria-label", "Stop drone");
    await play.press("Enter");
    expect(await sandbox.evaluate("drones.length")).toBe(0);
    await openCode(page);
    await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(
      0,
    );
  });

  // The app answers ten requests a second. The one that turns the microphone off used to be refused with the
  // rest, and nothing asked again: the microphone stayed on (30 December 2026).
  test("measuring off turns the microphone off even when the tool has used up its requests", async ({
    page,
  }) => {
    const frame = await openDrone(page);
    const sandbox = sandboxFrame(page);
    await setBox(frame.getByLabel("Measure my notes"), true);
    await frame.locator("#play button").press("Enter");
    await expect(page.getByTestId("listening")).toBeVisible();
    await expect.poll(() => sandbox.evaluate("lab.mic.active")).toBe(true);
    const refused = await sandbox.evaluate(async () => {
      const asks = Array.from({ length: 20 }, () =>
        window.lab.load().then(
          () => false,
          (error: Error) => /^Too many requests/.test(error.message),
        ),
      );
      // Answered first: a load is sent a moment after it's called, and the press must come after them all.
      const turnedAway = (await Promise.all(asks)).filter(Boolean).length;
      document.querySelector<HTMLInputElement>("#measure")!.click();
      return turnedAway;
    });
    expect(refused).toBeGreaterThan(0);
    await expect(page.getByTestId("listening")).toBeHidden();
    expect(await sandbox.evaluate("lab.mic.active")).toBe(false);
    expect(await sandbox.evaluate("drones.length")).toBe(1);
    await noErrors(page);
  });

  // From Long Tones: Intonation Map (templates.spec.ts "long tones over a drone map how sharp or flat each note sits").
  test("measuring over the drone maps how sharp or flat each note sits, named for the instrument", async ({
    page,
  }) => {
    const frame = await openDrone(page);
    const sandbox = sandboxFrame(page);
    // Only the readings posted below: the fake microphone's own A4 stays out of it.
    await sandbox.evaluate("lab.mic.start = async () => {}");
    await frame.locator("#root").selectOption("Bb");
    await setBox(frame.getByLabel("Measure my notes"), true);
    await frame.locator("#play button").press("Enter");
    await expect(frame.locator("#play button")).toHaveAttribute(
      "aria-label",
      "Stop",
    );
    await sandbox.evaluate("document.getElementById('hold').value = 2");
    // Over a B♭ drone with just tuning, an equal-tempered D (the major third) is 14 cents sharp.
    await sing(page, [[293.66, 2.6]]);
    await expect(frame.locator("#last")).toHaveText(
      /^D4: 14¢ sharp, steady within ±0¢, held 2\.\d s\.$/,
      { timeout: 4_000 },
    );
    await expect(frame.locator("#map tr td").nth(0)).toHaveText("D");
    await expect(frame.locator("#map tr td").nth(2)).toContainText("14¢ sharp");
    // A B♭ trumpet player reads that note as E; in equal temperament it's in tune.
    await openAdvanced(frame);
    await frame.locator("#transpose").selectOption("Bb");
    await expect(frame.locator("#map tr td").nth(0)).toHaveText("E");
    await frame.locator("#tuning").selectOption("equal");
    await sing(page, [[293.66, 2.6]]);
    await expect(frame.locator("#last")).toHaveText(/^E4: in tune/, {
      timeout: 4_000,
    });
    await expect(frame.locator("#session")).toContainText(
      "2 long tones, 1 within 5¢",
    );
  });

  // The second half replaces templates.spec.ts "the drone starts, paces long tones and stops".
  test("the drone's first screen is Play near the top, with the long-tone timer off and Advanced closed; it starts, paces long tones and stops", async ({
    page,
  }) => {
    const frame = await openDrone(page);
    const play = frame.locator("#play button");
    await expect(play).toBeVisible();
    await expectOnFirstScreen(frame, "#play button");
    const playBox = (await play.boundingBox())!;
    const orbBox = (await frame.locator("#orb").boundingBox())!;
    expect(playBox.y).toBeLessThan(orbBox.y);
    await expect(
      frame.getByLabel("Long-tone timer", { exact: true }),
    ).not.toBeChecked();
    await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
    await expect(frame.locator("#wave")).toBeHidden();
    await expect(frame.locator("#root")).toBeVisible();
    await expect(frame.locator("#octave")).toBeVisible();

    // It starts, paces long tones and stops.
    const playButton = frame.locator("lab-play-button button");
    await playButton.click();
    await expect(frame.locator("#orb")).toHaveClass(/playing/);
    // Just a drone until the timer is turned on.
    await expect(frame.locator("#phase")).toHaveText(
      "Drone playing: A3 · 220.0 Hz",
    );
    await setBox(frame.getByLabel("Long-tone timer", { exact: true }), true);
    await expect(frame.locator("#phase")).toHaveText(/Hold/);
    await frame.locator("#add").selectOption("fifth");
    await expect(frame.locator("#extra")).toHaveText("+ pure fifth");
    await frame.getByLabel("Long-tone timer", { exact: true }).press("Space");
    await expect(frame.locator("#phase")).toHaveText(/^Drone playing/);
    // The timer's box is far down, so the page has just scrolled back up to Stop.
    await press(playButton);
    await expect(frame.locator("#phase")).toHaveText(/Press play/);

    await openAdvanced(frame);
    await expect(frame.locator("#wave")).toBeVisible();
    await openCode(page);
    await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(
      0,
    );
  });

  test("the drone plays an instrument's sound, root and fifth alike, without an error (Bryan, 10 December)", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      // Requests to the app's API fail in tests (no Worker runs); only the tool's own errors count.
      if (
        message.type() === "error" &&
        !message.text().startsWith("Failed to load resource")
      )
        errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    const frame = await openDrone(page);
    await openAdvanced(frame);
    const tone = frame.locator("#wave");
    await expect(tone.locator("optgroup")).toHaveCount(2);
    await tone.selectOption("cello");
    await frame.locator("#add").selectOption("fifth");
    const play = frame.locator("lab-play-button button");
    await play.press("Enter");
    await expect(frame.locator("#orb")).toHaveClass(/playing/);
    await expect(frame.locator("#phase")).toHaveText(/^Drone playing/);
    // The cello's samples arrive and take over from the stand-in tone.
    await expect
      .poll(() => sandboxFrame(page).evaluate("lab.sound.isLoaded('cello')"), {
        timeout: 15_000,
      })
      .toBe(true);
    await page.waitForTimeout(1500);
    // A new sound while it plays restarts the drone with it.
    await tone.selectOption("organ");
    await expect(frame.locator("#orb")).toHaveClass(/playing/);
    await page.waitForTimeout(500);
    await play.click();
    await expect(frame.locator("#phase")).toHaveText(/Press play/);
    expect(errors).toEqual([]);
  });

  // With Advanced closed, the phone sweep (phone-fit.spec.ts, the drone mode) checks the width.
  test("the drone's Advanced, opened with the Settings panel, fits a 390-pixel phone without sideways scrolling", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const frame = await openDrone(page);
    // On a phone, Advanced is in the Settings panel (the app's Settings button), and opens with it.
    await page.getByTestId("tool-panel").click();
    await expect(frame.locator("#advanced")).toHaveAttribute("open", "");
    expect(
      await sandboxFrame(page).evaluate(
        "document.documentElement.scrollWidth <= document.documentElement.clientWidth",
      ),
      "chromatic-tuner with Advanced open",
    ).toBe(true);
    await frame.getByRole("button", { name: "Done" }).press("Enter");
  });

  test("measuring on a 375-pixel phone: Start, the tuner and the map fit without sideways scrolling", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const frame = await openDrone(page);
    // On a phone the drone's settings (Note, Octave, Add, the switches) are in the app's Settings panel.
    await page.getByTestId("tool-panel").click();
    await frame.getByLabel("Measure my notes").check();
    await frame.getByRole("button", { name: "Done" }).press("Enter");
    await expect(frame.locator("#measure-panel")).toBeVisible();
    const sandbox = sandboxFrame(page);
    expect(
      await sandbox.evaluate(
        "document.documentElement.scrollWidth <= document.documentElement.clientWidth",
      ),
    ).toBe(true);
    // Start sits above the orb, on the first screen.
    const play = (await frame.locator("#play button").boundingBox())!;
    expect(play.y + play.height).toBeLessThanOrEqual(812);
    expect((await frame.locator("#play button").boundingBox())!.y).toBeLessThan(
      (await frame.locator("#orb").boundingBox())!.y,
    );
  });
});
