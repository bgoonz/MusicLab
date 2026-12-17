import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { runTool, status, toolFrame } from "./helpers";

// Friction pass on the reading group: Sight-Reading Level Test, Music Theory Flashcards, Fretboard
// Finder and the Random Chord Progression. Each opens on one obvious action, with the rest under Advanced.

type Frame = ReturnType<typeof toolFrame>;

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Open a template in the workshop, where the tests can reach the tool's own script. */
async function openTemplate(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Fretboard Shapes in Find notes (Fretboard Finder until 11 December 2026), as its old address opens it. */
const FINDER =
  "guitar-fretboard-intervals-chords?settings=eyJ0b29sIjoiZmluZGVyIn0";

/** Open a tool's public page, the way a visitor lands on it. */
async function openPractice(page: Page, slug: string) {
  await page.goto(`/practice/${slug}`);
  return toolFrame(page);
}

/**
 * The Spaced-Repetition Theory Quiz, run in the workshop from the AI builder's copy: it left the Library on
 * 12 December 2026 (template reduction round 3), but the builder still shows it as an example, so it must
 * keep working.
 */
async function openQuiz(page: Page) {
  await runTool(
    page,
    readFileSync(
      fileURLToPath(
        new URL(
          "../../packages/generator/examples/spaced-repetition-quiz.html",
          import.meta.url,
        ),
      ),
      "utf8",
    ),
  );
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

test.describe("first screens at 1280x800", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  // In the workshop, under the code, since the quiz left the Library: Start session first, the boxes on one line.
  test("the flashcards open with Start session first and the boxes on one line", async ({
    page,
  }) => {
    const frame = await openQuiz(page);
    const start = frame.locator("#start");
    await expect(start).toHaveText("Start session");
    await expect(frame.locator("#box-0")).toContainText("new");
    const boxes = await frame.locator("#boxes").boundingBox();
    expect(boxes!.height).toBeLessThan(40);
    await expect(frame.getByLabel("Deck")).toBeVisible();
    await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
    await expect(frame.locator("#perSession")).toBeHidden();
    await expect(frame.locator("#end")).toBeHidden();
  });

  test("the fretboard finder opens on the question, the neck and the answers", async ({
    page,
  }) => {
    // The old address, guitar-fretboard-notes, redirects here (firebase.json).
    const frame = await openPractice(page, FINDER);
    await expect(frame.locator("#feedback")).toHaveText("What note is this?");
    await expect(frame.locator("#feedback")).toBeInViewport();
    await expect(frame.locator("#names button")).toHaveCount(12);
    await expect(frame.locator("#names button").first()).toBeInViewport({
      ratio: 1,
    });
    await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
    await expect(frame.locator("#maxFret")).toBeHidden();
  });

  test("the chord randomizer opens on Play as its one main button, with four settings and the rest under Advanced", async ({
    page,
  }) => {
    const frame = await openPractice(page, "random-chord-progression");
    const play = frame.locator("#play");
    await expect(play).toHaveText("Play");
    await expect(play).toBeInViewport({ ratio: 1 });
    await expect(frame.locator(".lab-primary:visible")).toHaveCount(1);
    await expect(frame.locator("#status")).toHaveText(/^Roll \d+$/);
    for (const id of ["#key", "#mode", "#level", "#bpm"])
      await expect(frame.locator(id)).toBeVisible();
    await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
    for (const id of ["#bars", "#subdivision", "#density", "#passage", "#mute"])
      await expect(frame.locator(id)).toBeHidden();
    // The Lock the instructions talk about is on every chord.
    await expect(frame.locator("#chords .lock")).toHaveText([
      "Lock",
      "Lock",
      "Lock",
      "Lock",
    ]);
  });
});

test("the fretboard finder fits a phone: the whole neck, the question and no sideways scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // The old address, guitar-fretboard-notes, redirects here (firebase.json).
  const frame = await openPractice(page, FINDER);
  const neck = frame.locator("#neck");
  await expect(neck.locator(".lab-fret")).toHaveCount(78);
  expect(
    await neck.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  expect(
    await frame
      .locator("body")
      .evaluate(
        (el) =>
          el.ownerDocument.documentElement.scrollWidth -
          el.ownerDocument.documentElement.clientWidth,
      ),
  ).toBeLessThanOrEqual(0);
  // The twelfth fret is on screen.
  await expect(
    neck.locator('.lab-fret[data-string="5"][data-fret="12"]'),
  ).toBeInViewport();
});

test("the fretboard finder waits for Next after a wrong answer", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "fretboard-shapes",
    "Fretboard Shapes",
  );
  await frame.locator('[data-switch="finder"]').press("Enter");
  const sandbox = sandboxFrame(page);
  await expect(frame.locator("#feedback")).toHaveText("What note is this?");
  const right = (await sandbox.evaluate("NAMES[current.midi % 12]")) as string;
  await frame
    .locator("#names button")
    .filter({ hasNotText: new RegExp(`^${right.replace("#", "\\#")}$`) })
    .first()
    .click();
  await expect(frame.locator("#feedback")).toHaveText(
    `Not quite. It's ${right}. Here is every ${right} on the neck.`,
  );
  await page.waitForTimeout(3_000);
  await expect(frame.locator("#feedback")).toContainText(
    `Not quite. It's ${right}`,
  );
  await frame.locator("#next").click();
  await expect(frame.locator("#feedback")).toHaveText("What note is this?");
  await expect(frame.locator("#next")).toBeHidden();
  // The fret range is under Advanced and still asks only within it.
  await openAdvanced(frame);
  await expect(frame.locator("#maxFret")).toBeVisible();
});

test("the flashcards wait for Next after a miss, and a session can be ended early", async ({
  page,
}) => {
  const frame = await openQuiz(page);
  const sandbox = sandboxFrame(page);
  // A click while the frame is still sizing itself to the tool can miss, so retry until the session starts.
  await expect(async () => {
    if ((await frame.locator("#start").textContent()) === "Start session")
      await frame.locator("#start").click();
    await expect(
      frame.locator("#choices button:not(.placeholder)"),
    ).toHaveCount(4, { timeout: 1_000 });
  }).toPass();
  await expect(frame.locator("#start")).toHaveText("Next");
  await expect(frame.locator("#start")).toBeDisabled();
  await expect(frame.locator("#end")).toBeVisible();
  // The deck can't change mid-session.
  await expect(frame.locator("#deck")).toBeDisabled();
  // With a note, under Advanced, saying why (batch 9).
  await expect(frame.locator("#locked")).toHaveJSProperty("hidden", false);
  const right = (await sandbox.evaluate("card.answer")) as string;
  await frame
    .locator("#choices button:not(.placeholder)")
    .filter({ hasNotText: new RegExp(`^${right}$`) })
    .first()
    .click();
  await expect(frame.locator("#feedback")).toHaveText(
    `It's ${right}. You'll see it again this session.`,
  );
  await page.waitForTimeout(3_000);
  await expect(frame.locator("#feedback")).toContainText(`It's ${right}`);
  await expect(frame.locator("#start")).toBeEnabled();
  await frame.locator("#end").click();
  await expect(frame.locator("#feedback")).toHaveText(
    /^Session done: 0 right out of 1 answers\./,
  );
  await expect(frame.locator("#start")).toHaveText("Start session");
  await expect(frame.locator("#end")).toBeHidden();
  await expect(frame.locator("#deck")).toBeEnabled();
  await expect(frame.locator("#locked")).toHaveJSProperty("hidden", true);
  await expect(frame.locator("#box-1 strong")).toHaveText("1");
});

test("the chord randomizer shows Lock on each chord, keeps a locked chord when rolling, and Play becomes Stop", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "practice-randomizer",
    "Random Chord Progression and Rhythm",
  );
  const sandbox = sandboxFrame(page);
  await expect(frame.locator("#chords button")).toHaveCount(4);
  const first = frame.locator("#chords button").first();
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(first.locator(".lock")).toHaveText("Locked");
  const numeral = (await sandbox.evaluate(
    "current.progression.chords[0].numeral",
  )) as string;
  await frame.locator("#roll").click();
  await expect(frame.locator("#status")).toHaveText("Roll 2");
  expect(await sandbox.evaluate("current.progression.chords[0].numeral")).toBe(
    numeral,
  );
  await expect(
    frame.locator("#chords button").first().locator(".lock"),
  ).toHaveText("Locked");
  // New chords and New rhythm sit by what they change.
  await frame.locator("#roll-rhythm").click();
  await expect(frame.locator("#status")).toHaveText("Roll 3");
  await frame.locator("#play").click();
  await expect(frame.locator("#play")).toHaveText("Stop");
  await frame.locator("#play").click();
  await expect(frame.locator("#play")).toHaveText("Play");
  // The rest of the settings are under Advanced, and still roll.
  await openAdvanced(frame);
  await frame.locator("#bars").selectOption("2");
  await expect(frame.locator("#chords button")).toHaveCount(2);
});
