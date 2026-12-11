import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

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

/** Open a tool's public page, the way a visitor lands on it. */
async function openPractice(page: Page, slug: string) {
  await page.goto(`/practice/${slug}`);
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

  test("the sight-reading level test opens on Start, clef and how you play, with the rest under Advanced", async ({
    page,
  }) => {
    const frame = await openPractice(page, "sight-reading-level-test");
    const start = frame.locator("#play");
    await expect(start).toHaveText("Start");
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(frame.getByLabel("Clef")).toBeVisible();
    await expect(frame.getByLabel("How you play")).toBeVisible();
    await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
    for (const id of ["#startLevel", "#pass", "#bars", "#speed", "#test"])
      await expect(frame.locator(id)).toBeHidden();
    // Nothing to restart yet; the levels sit on one line.
    await expect(frame.locator("#restart")).toBeHidden();
    const levels = await frame.locator("#levels").boundingBox();
    expect(levels!.height).toBeLessThan(40);
    await expect(frame.locator(".lab-primary:visible")).toHaveCount(1);
  });

  test("the flashcards open with Start session near the top and the boxes on one line", async ({
    page,
  }) => {
    const frame = await openPractice(page, "music-theory-flashcards");
    const start = frame.locator("#start");
    await expect(start).toHaveText("Start session");
    await expect(start).toBeInViewport({ ratio: 1 });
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
    const frame = await openPractice(page, "guitar-fretboard-notes");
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
  const frame = await openPractice(page, "guitar-fretboard-notes");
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
    "fretboard-finder",
    "Fretboard Finder",
  );
  const sandbox = sandboxFrame(page);
  await expect(frame.locator("#feedback")).toHaveText("What note is this?");
  const right = (await sandbox.evaluate("NAMES[current.midi % 12]")) as string;
  await frame
    .locator("#names button")
    .filter({ hasNotText: new RegExp(`^${right.replace("#", "\\#")}$`) })
    .first()
    .click();
  await expect(frame.locator("#feedback")).toHaveText(
    `That was ${right}. Here is every ${right} on the neck.`,
  );
  await page.waitForTimeout(3_000);
  await expect(frame.locator("#feedback")).toContainText(`That was ${right}`);
  await frame.locator("#next").click();
  await expect(frame.locator("#feedback")).toHaveText("What note is this?");
  await expect(frame.locator("#next")).toBeHidden();
  // The fret range is under Advanced and still asks only within it.
  await openAdvanced(frame);
  await expect(frame.locator("#maxFret")).toBeVisible();
});

test("the sight-reading placement test moves up on a pass and places you after two misses", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "sight-reading-placement",
    "Sight-Reading Placement Test",
  );
  const sandbox = sandboxFrame(page);
  await openAdvanced(frame);
  await frame.locator("#bars").selectOption("2");
  await expect(frame.locator("#level-name")).toHaveText(
    "Level 1: Five-note melodies",
  );
  await expect(frame.locator("#score svg")).toBeVisible();
  // The same test number gives the same passage.
  await frame.locator("#test").fill("7");
  await frame.locator("#test").dispatchEvent("change");
  const abc = await frame.locator("#score").getAttribute("abc");
  await sandbox.evaluate("restart()");
  await expect(frame.locator("#score")).toHaveAttribute("abc", abc!);
  // Faster levels keep the test short.
  await sandbox.evaluate(
    "LEVELS.forEach((level) => { level.bpm = 200; }); preparePassage()",
  );
  await frame.locator("#play").click();
  await expect(frame.locator("#play")).toHaveText("Stop");
  await expect
    .poll(() => sandbox.evaluate("expected.length"), {
      timeout: 6_000,
      intervals: [20],
    })
    .toBeGreaterThan(0);
  await sandbox.evaluate("for (const e of expected) tap(e.time + 0.01)");
  await expect(frame.locator("#verdict")).toHaveText(
    /^Score 100: passed level 1 \(\d+ of \d+ notes, 10 ms off on average\)\.$/,
    { timeout: 8_000 },
  );
  // The marks stay on the music until the next passage is asked for.
  await expect(frame.locator("#score .lab-score-good")).not.toHaveCount(0);
  await expect(frame.locator("#levels li.passed")).toHaveCount(1);
  await expect(frame.locator("#play")).toHaveText("Next passage (level 2)");
  await expect(frame.locator("#restart")).toBeVisible();
  await frame.locator("#play").click();
  await expect(frame.locator("#level-name")).toHaveText(
    "Level 2: Whole notes and rests",
  );
  await expect(frame.locator("#score .lab-score-good")).toHaveCount(0);
  await expect(frame.locator("#play")).toHaveText("Start");
  // Nothing played, twice: the test ends at level 1.
  await frame.locator("#play").click();
  await expect(frame.locator("#verdict")).toHaveText(
    /^Score 0: below 80 .* One more try at level 2/,
    { timeout: 8_000 },
  );
  await frame.locator("#play").click();
  await frame.locator("#play").click();
  await expect(frame.locator("#verdict")).toHaveText(
    /Below 80 twice at level 2\.$/,
    { timeout: 8_000 },
  );
  await expect(frame.locator("#placement")).toHaveText(
    "Your sight-reading level: 1 of 8 (five-note melodies)",
  );
  await expect(frame.locator("#history")).toContainText("level 1 (");
  await expect(frame.locator("#play")).toHaveText("Take the test again");
  await expect(frame.locator("#restart")).toBeHidden();
});

test("the sight-reading test's Start becomes Stop, and stopping doesn't score the passage", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "sight-reading-placement",
    "Sight-Reading Placement Test",
  );
  const sandbox = sandboxFrame(page);
  const play = frame.locator("#play");
  await expect(async () => {
    if (!(await sandbox.evaluate("lab.clock.running"))) await play.click();
    await expect(play).toHaveText("Stop", { timeout: 1_500 });
  }).toPass();
  await play.click();
  await expect(play).toHaveText("Start");
  await expect(frame.locator("#phase")).toHaveText(
    "Stopped before the end, so it isn't scored. Press Start to try it again.",
  );
  await expect(frame.locator("#verdict")).toHaveText("");
  expect(await sandbox.evaluate("passages")).toBe(0);
});

test("the flashcards wait for Next after a miss, and a session can be ended early", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "spaced-repetition-quiz",
    "Spaced-Repetition Theory Quiz",
  );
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
