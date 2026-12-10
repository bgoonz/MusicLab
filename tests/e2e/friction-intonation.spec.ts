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

/** The element sits inside the 1280×800 window without scrolling. */
async function expectOnFirstScreen(frame: Frame, selector: string) {
  const box = (await frame.locator(selector).boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(800);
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
  const frame = await openTool(page, "intonation-drone");
  const sandbox = sandboxFrame(page);
  // Off by default: a plain drone, with no tuner, map or Drone switch.
  await expect(frame.locator("#measure-panel")).toBeHidden();
  await expect(frame.locator("#drone-toggle")).toBeHidden();
  await frame.getByLabel("Measure my notes").check();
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
  await frame.getByLabel("Drone", { exact: true }).uncheck();
  await play.press("Enter");
  await expect(page.getByTestId("listening")).toBeVisible();
  expect(await sandbox.evaluate("drones.length")).toBe(0);
  await frame.getByLabel("Drone", { exact: true }).check();
  await expect.poll(() => sandbox.evaluate("drones.length")).toBe(1);
  // Measuring off while it plays: the microphone stops and the drone keeps going.
  await frame.getByLabel("Measure my notes").uncheck();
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
  const frame = await openTool(page, "intonation-drone");
  const sandbox = sandboxFrame(page);
  // Only the readings posted below: the fake microphone's own A4 stays out of it.
  await sandbox.evaluate("lab.mic.start = async () => {}");
  await frame.locator("#root").selectOption("Bb");
  await frame.getByLabel("Measure my notes").check();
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

test("Long Tones' old address opens Intonation Drone", async ({ page }) => {
  const frame = await openTool(page, "intonation-long-tones");
  await expect(frame.locator("#measure")).toBeVisible();
  await expect(frame.locator("#orb")).toBeVisible();
});

test("the drone's first screen is Play near the top, with the long-tone timer off and Advanced closed", async ({
  page,
}) => {
  const frame = await openTool(page, "intonation-drone");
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
  const frame = await openTool(page, "intonation-drone");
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

test("the vibrato coach's first screen is Play my note with plain labels, and the settings wait under Advanced", async ({
  page,
}) => {
  const frame = await openTool(page, "vibrato-range-coach");
  const play = frame.getByRole("button", { name: "Play my note" });
  await expect(play).toHaveClass(/lab-primary/);
  await expectOnFirstScreen(frame, "#go");
  await expect(frame.locator(".meters")).not.toContainText("Wobble");
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open");
  await expect(frame.locator("#names option[value=solfege]")).not.toHaveText(
    /Fixed do/,
  );
  await play.click();
  await expect(page.getByTestId("listening")).toBeVisible();
});

test("the vibrato coach plays the note, then judges the held note's vibrato and tuning, and finds the singer's range", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openTool(page, "vibrato-range-coach");
  await sandboxFrame(page).evaluate("lab.sound.unlock()");
  // The fake microphone's own A4 bursts stay out of it: only sing() is heard.
  await sandboxFrame(page).evaluate("lab.mic.start = async () => {}");
  const prompt = frame.locator("#prompt");
  // The first note is the middle voice's A3: the piano plays it, then the coach listens.
  await expect(frame.locator("#target")).toHaveText("A3");
  await frame.locator("#go").click();
  await expect(prompt).toHaveText(/^Listen: A3/);
  await expect(prompt).toHaveText(/^Now sing A3/, { timeout: 4_000 });
  // A3 with a 6-a-second vibrato 40 cents wide, held past the 3 seconds.
  await sing(page, [[220, 3.6, 6, 40]]);
  await expect(frame.locator("#verdict")).toHaveText(
    "A3: even vibrato, on the note.",
    { timeout: 4_000 },
  );
  await expect(frame.locator("#m-rate strong")).toHaveText(
    /^even: [56](\.\d)? a second$/,
  );
  await expect(frame.locator("#m-tune strong")).toHaveText(/^on it/);

  // Next note goes up a half step; a short try says why it wasn't measured.
  await expect(frame.locator("#go")).toHaveText("Next note: A#3");
  await frame.locator("#go").click();
  await expect(prompt).toHaveText(/^Now sing A#3/, { timeout: 4_000 });
  await sing(page, [[233.08, 1.2]]);
  await expect(prompt).toHaveText(/^That was 1\.\d seconds\. Hold A#3 for 3/);
  // 30 cents sharp, with vibrato.
  await sing(page, [[237.15, 3.6, 6, 40]]);
  await expect(frame.locator("#verdict")).toHaveText(
    /^A#3: even vibrato, 3\d¢ sharp\.$/,
    { timeout: 4_000 },
  );

  // The wrong note is named, not scored.
  await frame.locator("#again").click();
  await expect(prompt).toHaveText(/^Now sing A#3/, { timeout: 4_000 });
  await sing(page, [[261.63, 3.6]]);
  await expect(frame.locator("#verdict")).toHaveText(
    "You sang C4; the note was A#3.",
    { timeout: 4_000 },
  );

  // Find my range: slide down, then up; the first note sits a third of the way up.
  await frame.locator("#find").click();
  await expect(prompt).toHaveText(/^Slide down/);
  await sing(page, [[130.81, 0.8]]);
  await frame.locator("#done").click();
  await expect(prompt).toHaveText(/^Now slide up/);
  await sing(page, [[523.25, 0.8]]);
  await frame.locator("#done").click();
  await expect(frame.locator("#range")).toHaveText("C3 – C5");
  await expect(frame.locator("#span")).toHaveText("24 semitones");
  await expect(frame.locator("#target")).toHaveText("G#3");
  await openAdvanced(frame);
  await frame.locator("#names").selectOption("solfege");
  await expect(frame.locator("#range")).toHaveText("Do3 – Do5");
  await frame.locator("#names").selectOption("letter");

  // A straight-tone goal flags the vibrato, and calls a straight note steady in plain words.
  await frame.getByText("Straight tone", { exact: true }).click();
  await expect(frame.locator("#m-steady")).toBeVisible();
  await expect(frame.locator("#m-rate")).toBeHidden();
  await frame.locator("#go").click();
  await expect(prompt).toHaveText(/^Now sing G#3/, { timeout: 4_000 });
  await sing(page, [[207.65, 3.6, 6, 40]]);
  await expect(frame.locator("#verdict")).toHaveText(
    /^G#3: some vibrato crept in, on the note\.$/,
    { timeout: 4_000 },
  );
  await frame.locator("#again").click();
  await expect(prompt).toHaveText(/^Now sing G#3/, { timeout: 4_000 });
  await sing(page, [[207.65, 3.6]]);
  await expect(frame.locator("#verdict")).toHaveText(
    "G#3: steady, straight tone, on the note.",
    { timeout: 4_000 },
  );
});

test("both fit a 390-pixel phone without sideways scrolling, Advanced open or closed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const file of ["intonation-drone", "vibrato-range-coach"]) {
    const frame = await openTool(page, file);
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
  const frame = await openTool(page, "intonation-drone");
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
