import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { consolePanel, openCode, status, toolFrame } from "./helpers";

// Friction pass (6 December 2026) on Long Tones: Intonation Map (now Intonation Drone's Measure my notes), Intonation Drone and the Vibrato and
// Range Coach: one Start near the top, a few settings, the rest under a closed Advanced section.

type Frame = ReturnType<typeof toolFrame>;

test.use({ viewport: { width: 1280, height: 800 } });

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openTool(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Tuner and Drone in its Drone (Intonation Drone until 12 December 2026, template reduction round 3). */
async function openDrone(page: Page) {
  const frame = await openTool(page, "chromatic-tuner");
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

// Long Tones: Intonation Map was merged into Intonation Drone on 10 December 2026: Measure my notes is its
// microphone map. These replace its three tests here. Buttons in the tool frame are pressed by keyboard.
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
  await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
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

test("Long Tones' old address opens Tuner and Drone, and its redirect the Drone", async ({
  page,
}) => {
  const frame = await openTool(page, "intonation-long-tones");
  await expect(frame.locator('[data-switch="drone"]')).toBeVisible();
  // Where /practice/tuning-drone-intonation (and Long Tones' public pages) redirect (firebase.json).
  await page.goto(
    `/practice/chromatic-tuner?settings=${Buffer.from('{"tool":"drone"}').toString("base64url")}`,
  );
  await expect(toolFrame(page).locator("#measure")).toBeAttached({
    timeout: 20_000,
  });
  await expect(toolFrame(page).locator("#orb")).toBeVisible();
});

test("the drone's first screen is Play near the top, with the long-tone timer off and Advanced closed", async ({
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
  await openAdvanced(frame);
  await expect(frame.locator("#wave")).toBeVisible();
  await openCode(page);
  await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
});

// Replaces templates.spec.ts "the drone starts, paces long tones and stops".
test("the drone starts, paces long tones and stops", async ({ page }) => {
  const frame = await openDrone(page);
  const play = frame.locator("lab-play-button button");
  await play.click();
  await expect(frame.locator("#orb")).toHaveClass(/playing/);
  // Just a drone until the timer is turned on.
  await expect(frame.locator("#phase")).toHaveText(
    "Drone playing: A3 · 220.0 Hz",
  );
  await frame.getByLabel("Long-tone timer", { exact: true }).check();
  await expect(frame.locator("#phase")).toHaveText(/Hold/);
  await frame.locator("#add").selectOption("fifth");
  await expect(frame.locator("#extra")).toHaveText("+ pure fifth");
  await frame.getByLabel("Long-tone timer", { exact: true }).uncheck();
  await expect(frame.locator("#phase")).toHaveText(/^Drone playing/);
  await play.click();
  await expect(frame.locator("#phase")).toHaveText(/Press play/);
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

test("the drone fits a 390-pixel phone without sideways scrolling, Advanced open or closed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const file of ["chromatic-tuner"]) {
    const frame = await openDrone(page);
    await expect(
      frame.locator("button.lab-primary, lab-play-button button").first(),
    ).toBeVisible();
    const fits = () =>
      sandboxFrame(page).evaluate(
        "document.documentElement.scrollWidth <= document.documentElement.clientWidth",
      );
    expect(await fits(), file).toBe(true);
    // On a phone, Advanced is in the Settings panel (the app's Settings button), and opens with it.
    await page.getByTestId("tool-panel").click();
    await expect(frame.locator("#advanced")).toHaveAttribute("open", "");
    expect(await fits(), `${file} with Advanced open`).toBe(true);
    await frame.getByRole("button", { name: "Done" }).press("Enter");
  }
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
