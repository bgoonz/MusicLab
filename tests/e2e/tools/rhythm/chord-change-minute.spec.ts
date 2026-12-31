import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// Chord-Change Minute: one minute of changes between two chord shapes, counted by taps.

type Frame = ReturnType<typeof toolFrame>;

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openTool(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Open the Advanced section (retrying, in case the tool was still starting when first clicked). */
async function openAdvanced(frame: Frame) {
  const details = frame.locator("#advanced");
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
}

test("the chord-change minute opens with Advanced closed, starts and stops from one button, in the count-in and in the minute, and its pace click turns on and off mid-minute without stopping it (batch 9)", async ({
  page,
}) => {
  const frame = await openTool(
    page,
    "chord-change-minute",
    "Chord-Change Minute",
  );
  const start = frame.locator("#start");
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  await expect(frame.locator("#pairs")).toBeHidden();
  await start.click();
  await expect(start).toHaveText("Stop");
  await expect(frame.locator("#prompt")).toHaveText(/^Hold C… /);
  await expect(frame.locator("#chordA")).toBeDisabled();
  // Stop during the count-in: nothing starts afterwards.
  await start.click();
  await expect(start).toHaveText("Start");
  await expect(frame.locator("#chordA")).toBeEnabled();
  await page.waitForTimeout(2_500);
  await expect(frame.locator("#prompt")).toHaveText(
    "Press Start, then change and tap",
  );
  await expect(frame.locator("#pad")).toBeDisabled();
  // Stop during the minute: the count is shown but not saved as a best.
  await start.click();
  await expect(frame.locator("#prompt")).toHaveText("Change, then tap", {
    timeout: 4_000,
  });
  for (let i = 0; i < 2; i++)
    await frame.locator("#pad").dispatchEvent("pointerdown");
  await start.click();
  await expect(start).toHaveText("Start");
  await expect(frame.locator("#verdict")).toHaveText(
    "Stopped at 2 changes. Not saved: let the time run out to count it.",
  );
  await expect(frame.locator("#best")).toHaveText("–");
  await expect(frame.locator("#pad")).toBeDisabled();

  // The pace click (batch 9).
  const sandbox = sandboxFrame(page);
  const toggle = (on: boolean) =>
    frame.locator("#click").evaluate((element, on) => {
      (element as HTMLInputElement).checked = on;
      element.dispatchEvent(new Event("change", { bubbles: true }));
    }, on);
  await frame.locator("#start").click();
  await expect(frame.locator("#prompt")).toHaveText("Change, then tap", {
    timeout: 4_000,
  });
  await frame.locator("#pad").dispatchEvent("pointerdown");
  expect(await sandbox.evaluate("lab.clock.running")).toBe(false);
  await toggle(true);
  await expect.poll(() => sandbox.evaluate("lab.clock.running")).toBe(true);
  await toggle(false);
  await expect.poll(() => sandbox.evaluate("lab.clock.running")).toBe(false);
  // Still the same minute, with its count.
  await expect(frame.locator("#start")).toHaveText("Stop");
  await expect(frame.locator("#count")).toHaveText("1");
  await expect(frame.locator("#pad")).toBeEnabled();
  // The pair and the length stay locked, with a note saying why; Stop unlocks them.
  await expect(frame.locator("#seconds")).toBeDisabled();
  await expect(frame.getByText("Stop to change these.")).toBeVisible();
  await frame.locator("#start").click();
  await expect(frame.locator("#seconds")).toBeEnabled();
  await expect(frame.getByText("Stop to change these.")).toBeHidden();
});

// Replaces templates.spec.ts "the chord-change minute shows both shapes, counts changes and keeps a best per pair":
// the common pairs moved under Advanced.
test("the chord-change minute shows both shapes, counts changes and keeps a best per pair", async ({
  page,
}) => {
  const frame = await openTool(
    page,
    "chord-change-minute",
    "Chord-Change Minute",
  );
  const sandbox = sandboxFrame(page);
  await frame.locator("#chordB").fill("Q7");
  await expect(frame.locator("#error")).toHaveText(
    `No guitar shape for "Q7": write a chord symbol like C, Am, G7 or Dm7.`,
  );
  await expect(frame.locator("#start")).toBeDisabled();
  await openAdvanced(frame);
  await frame.locator("#pairs").selectOption("C G");
  await expect(frame.locator("#error")).toHaveText("");
  await expect(frame.locator("#frets-a")).toHaveText("x32010");
  await expect(
    frame.locator("#view-a lab-fretboard .lab-fret.active"),
  ).toHaveCount(5);
  await frame.locator("#seconds").selectOption("30");
  // Enter, not a click: the frame may still be growing after Advanced opened.
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#prompt")).toHaveText("Change, then tap", {
    timeout: 4_000,
  });
  await expect(frame.locator("#now")).toHaveText("G");
  for (let i = 0; i < 3; i++)
    await frame.locator("#pad").dispatchEvent("pointerdown");
  await expect(frame.locator("#count")).toHaveText("3");
  await expect(frame.locator("#now")).toHaveText("C");
  await expect(frame.locator("#shape-a")).toHaveClass(/next/);
  await sandbox.evaluate("endsAt = 0");
  await expect(frame.locator("#verdict")).toHaveText(
    "3 changes between C and G in 0:30 (6 a minute). A new best!",
  );
  await expect(frame.locator("#start")).toHaveText("Start");
  await expect(frame.locator("#best")).toHaveText("3");
  await expect(frame.locator("#history span")).toHaveCount(1);
  // The same pair the other way round is the same record.
  await frame.locator("#swap").click();
  await expect(frame.locator("#best")).toHaveText("3");
  await frame.locator("#instrument").selectOption("ukulele");
  await expect(frame.locator("#frets-b")).toHaveText("0003");
  await frame.locator("#instrument").selectOption("keyboard");
  await expect(
    frame.locator("#view-a lab-keyboard .lab-key.active"),
  ).toHaveCount(3);
});

// Replaces templates.spec.ts "the chord-change minute hears a chord from the microphone and keeps nothing":
// the common pairs moved under Advanced, so the chords are typed.
test("the chord-change minute hears a chord from the microphone and keeps nothing", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const frame = await openTool(
    page,
    "chord-change-minute",
    "Chord-Change Minute",
  );
  await frame.locator("#chordA").fill("A");
  await frame.locator("#chordB").fill("D");
  await frame.getByRole("button", { name: "Check my A chord" }).press("Enter");
  await expect(page.getByTestId("listening")).toBeVisible();
  await expect(frame.locator("#heard")).toHaveText(/Heard A\. Listen for C# E/);
  // Another chord uses the same open microphone. The player can stop from either surface.
  await frame.getByRole("button", { name: "Check my D chord" }).click();
  await expect(frame.locator("#heard")).toHaveText(/Heard A\. Listen for D F#/);
  await frame.getByRole("button", { name: "Stop listening" }).click();
  await expect(page.getByTestId("listening")).toHaveCount(0);
  await frame.getByRole("button", { name: "Check my A chord" }).click();
  await page.getByRole("button", { name: "Stop mic" }).click();
  await expect(frame.locator("#heard")).toHaveText("Listening stopped.");
  await expect(
    frame.getByRole("button", { name: "Stop listening" }),
  ).toBeHidden();
  await expect(page.getByText("Your takes")).toHaveCount(0);
});

test("the chord-change minute takes back a mistaken tap, offers the weakest pair, and its numbers grow without moving anything (pass 3)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const frame = await openTool(
    page,
    "chord-change-minute",
    "Chord-Change Minute",
  );
  const sandbox = sandboxFrame(page);
  // The count-in, if any, clicks like the pace click.
  expect(await sandbox.evaluate("lab.clock.countInClick")).toEqual({
    sound: "wood",
    volume: 0.4,
  });
  // With the tool's top on screen, Start is in view.
  await frame
    .locator(".minute")
    .evaluate((el) => el.scrollIntoView({ block: "start" }));
  await expect(frame.locator("#start")).toBeInViewport({ ratio: 1 });
  const fontSize = (selector: string) =>
    frame
      .locator(selector)
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  for (const label of await frame.locator(".lab-stats .lab-label").all())
    expect(
      await label.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ).toBeGreaterThanOrEqual(12);
  const undo = frame.locator("#undo");
  await expect(undo).toBeHidden();
  // Layout boxes (not on-screen ones: the pad shrinks for a moment on each tap, and the page may scroll).
  const box = (selector: string) =>
    frame
      .locator(selector)
      .evaluate((el: HTMLElement) => [
        el.offsetTop,
        el.offsetLeft,
        el.offsetWidth,
        el.offsetHeight,
      ]);
  const padBox = await box("#pad");
  const shapesBox = await box(".shapes");
  const idleSize = await fontSize("#count");
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#prompt")).toHaveText("Change, then tap", {
    timeout: 4_000,
  });
  expect(await fontSize("#count")).toBeGreaterThan(idleSize * 1.5);
  expect(await fontSize("#left")).toBeGreaterThan(idleSize * 1.5);
  await frame.locator("#pad").dispatchEvent("pointerdown");
  await frame.locator("#pad").dispatchEvent("pointerdown");
  await expect(undo).toBeVisible();
  // Nothing moved when the minute began or Undo appeared.
  expect(await box("#pad")).toEqual(padBox);
  expect(await box(".shapes")).toEqual(shapesBox);
  await expect(frame.locator("#count")).toHaveText("2");
  await expect(frame.locator("#now")).toHaveText("G");
  await undo.press("Enter");
  await expect(frame.locator("#count")).toHaveText("1");
  await expect(frame.locator("#now")).toHaveText("C");
  await frame.locator("#pad").press("z");
  await expect(frame.locator("#count")).toHaveText("0");
  await expect(undo).toBeHidden();
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#start")).toHaveText("Start");
});

test("the chord-change minute offers the weakest saved pair under Advanced (pass 3)", async ({
  page,
}) => {
  const frame = await openTool(
    page,
    "chord-change-minute",
    "Chord-Change Minute",
  );
  const sandbox = sandboxFrame(page);
  await expect(frame.locator("#weakest")).toBeHidden();
  // What was saved can come later than "running" on a busy computer, and would replace the pairs below. Answers
  // come in order: after this one, the tool has its own.
  await sandbox.evaluate("lab.load().then(() => {})");
  // Two saved pairs: the weakest is one press away under Advanced.
  await sandbox.evaluate(`records = {
    "C ↔ G · 60 s · guitar": { best: 21, last: [21] },
    "Am ↔ E · 30 s · guitar": { best: 8, last: [8] },
  }; showShapes();`);
  await openAdvanced(frame);
  await expect(frame.locator("#weakest")).toHaveText(
    "Practice my weakest pair: Am ↔ E (best 8 in 0:30)",
  );
  await frame.locator("#weakest").press("Enter");
  await expect(frame.locator("#chordA")).toHaveValue("Am");
  await expect(frame.locator("#chordB")).toHaveValue("E");
  await expect(frame.locator("#seconds")).toHaveValue("30");
  await expect(frame.locator("#best")).toHaveText("8");
});
