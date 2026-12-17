import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Opens a template in the workshop; "file:mode" then presses that mode of a merged tool. */
async function openTemplate(page: Page, entry: string) {
  const [file, mode] = entry.split(":");
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  if (mode) await choose(frame, mode);
  return frame;
}

async function choose(frame: ReturnType<typeof toolFrame>, mode: string) {
  const button = frame.locator(`[data-switch="${mode}"]`);
  await button.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** The first screen of each ear trainer: its one filled button, and what stays hidden (or, where hiding it
 *  would make the row jump on a phone, disabled) until it can do something. */
const FIRST_SCREENS: {
  file: string;
  primary: string;
  hidden: string[];
  disabled?: string[];
}[] = [
  {
    file: "interval-ear",
    primary: "#start button",
    hidden: ["#replay", "#next"],
  },
  // The Ear Trainer's other modes (separate tools until 11 December 2026).
  {
    file: "interval-ear:chords",
    primary: "#start button",
    hidden: ["#replay", "#next"],
  },
  {
    file: "interval-ear:scales",
    primary: "#start button",
    hidden: ["#replay", "#next"],
  },
  {
    file: "interval-ear:progressions",
    primary: "#play button",
    hidden: ["#next"],
  },
];

for (const { file, primary, hidden, disabled = [] } of FIRST_SCREENS) {
  test(`${file}: the first screen shows Start without scrolling, labels every select, and fits a phone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const [name, mode] = file.split(":");
    await page.goto(`/templates/${name}`);
    const frame = toolFrame(page);
    if (mode) await choose(frame, mode);
    const target = frame.locator(primary);
    await expect(target).toBeVisible({ timeout: 15_000 });
    // Start is the SDK's <lab-play-button kind>, with its words (U3).
    await expect(target).toHaveClass(/lab-play-words/);
    const box = (await target.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(800);
    await expect(
      frame.locator(
        "button.lab-primary:visible, lab-play-button button:visible",
      ),
    ).toHaveCount(1);
    for (const selector of hidden)
      await expect(frame.locator(selector)).toBeHidden();
    for (const selector of disabled)
      await expect(frame.locator(selector)).toBeDisabled();
    // Advanced (where there is one) starts closed.
    await expect(frame.locator("details#advanced[open]")).toHaveCount(0);
    // Every select has a name a screen reader and a sighted player can both find.
    const unlabelled = await sandboxFrame(page).evaluate(() =>
      [...document.querySelectorAll("select")]
        .filter((s) => !s.labels?.length && !s.getAttribute("aria-label"))
        .map((s) => s.id),
    );
    expect(unlabelled).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() =>
        sandboxFrame(page).evaluate(
          "document.documentElement.scrollWidth - document.documentElement.clientWidth",
        ),
      )
      .toBeLessThanOrEqual(0);
  });
}

test("the interval ear trainer starts on fourths, fifths and the octave, and shows Replay once something played", async ({
  page,
}) => {
  const frame = await openTemplate(page, "interval-ear");
  await expect(frame.locator("#focus")).toHaveValue("perfect");
  await expect(frame.locator("#choices button:not([hidden])")).toHaveCount(3);
  await expect(frame.locator("#replay")).toBeHidden();
  // By keyboard: Start shows Replay and the question, the frame grows, and a click can land beside the answer.
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#replay")).toBeVisible();
  const answer = frame.locator("#choices button:not([hidden])").first();
  await expect(answer).toBeEnabled();
  await answer.press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|Not quite)/);
});

test("the chord quality ear trainer starts on major and minor, broken, and offers the sevenths up front", async ({
  page,
}) => {
  const frame = await openTemplate(page, "interval-ear:chords");
  await expect(frame.locator("#set")).toHaveValue("major-minor");
  await expect(frame.locator("#mode")).toHaveValue("broken");
  await expect(frame.locator("#choices button")).toHaveText(["Major", "Minor"]);
  await expect(frame.locator("#set option")).toContainText(["Seventh chords"]);
  await frame.locator("#set").selectOption("sevenths");
  await expect(frame.locator("#choices button")).toHaveText([
    "Major 7th",
    "Dominant 7th",
    "Minor 7th",
    "Half-diminished",
  ]);
  // Choosing your own opens Advanced, and ticking a box there shows as "Choose your own…".
  await frame.locator("#set").selectOption("custom");
  await expect(frame.locator("details#advanced")).toHaveAttribute("open", "");
  const major = frame
    .locator("#types label")
    .filter({ hasText: "Major" })
    .first()
    .locator("input");
  await major.press("Space"); // by keyboard: the frame grows as Advanced opens, so a click can miss
  await expect(major).toBeChecked();
  await expect(frame.locator("#set")).toHaveValue("custom");
  await expect(frame.locator("#choices button")).toHaveCount(5);
  // The frame grows as Advanced opens (and the tool's fonts load), so a click can miss: press Enter instead.
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#replay")).toBeVisible();
  await frame.locator("#choices button").first().press("Enter"); // a click can miss while the frame grows
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|Not quite)/);
  await expect(frame.locator("#choices .lab-correct")).toHaveCount(1);
});

test("the scale ear trainer starts on major, Dorian and Mixolydian over a drone, with more scales in its menu", async ({
  page,
}) => {
  const frame = await openTemplate(page, "interval-ear:scales");
  await expect(frame.locator("#set")).toHaveValue("bright-modes");
  await expect(frame.locator("#drone")).toBeChecked();
  await expect(frame.locator("#choices button")).toHaveText([
    "Major",
    "Dorian",
    "Mixolydian",
  ]);
  await frame.locator("#set").selectOption("modes");
  await expect(frame.locator("#choices button")).toHaveCount(7);
  await expect(frame.locator("#direction")).toBeHidden();
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#direction")).toBeVisible();
  await expect(frame.locator("#types input:checked")).toHaveCount(7);
  await frame.locator("#start button").press("Enter"); // by keyboard: the frame has just grown
  await expect(frame.locator("#replay")).toBeVisible();
  await expect(frame.locator("#choices button").first()).toBeEnabled();
  await frame.locator("#choices button").first().press("Enter"); // a click can miss while the frame grows
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|Not quite)/);
});

test("the chord progression ear trainer starts on jazz with a labelled genre and its other settings under Advanced", async ({
  page,
}) => {
  const frame = await openTemplate(page, "interval-ear:progressions");
  await expect(frame.locator("#set")).toHaveValue("jazz");
  await expect(frame.getByLabel("Genre")).toBeVisible();
  for (const id of ["#start", "#swaps", "#style"])
    await expect(frame.locator(id)).toBeHidden();
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.getByLabel("Where the loop starts")).toBeVisible();
  await expect(frame.getByLabel("Substitutions")).toBeVisible();
  await expect(frame.getByLabel("Band style")).toBeVisible();
  // The legend lists the six jazz progressions before you play.
  await expect(frame.locator("#choices button")).toHaveCount(6);
  await frame.locator("#play button").press("Enter");
  await expect(frame.locator("#play button")).toHaveText("Stop");
  await expect(frame.locator("#next")).toBeHidden(); // until the answer
  // The numerals under a marked answer are as readable as its name.
  const item = (await sandboxFrame(page).evaluate(
    "current.schema.name",
  )) as string;
  await frame.locator(`#choices button[data-name="${item}"]`).press("Enter");
  const colors = await frame
    .locator("#choices .lab-correct")
    .evaluate((button) => [
      getComputedStyle(button).color,
      getComputedStyle(button.querySelector("small")!).color,
    ]);
  expect(colors[1]).toBe(colors[0]);
  await expect(frame.locator("#next")).toBeVisible();
  await frame.locator("#play button").press("Enter");
  await expect(frame.locator("#play button")).toHaveText("Play");
});

// Updated copy of templates.spec.ts's test: the default genre is now Jazz, so pick All genres first.
test("the chord progression ear trainer names a progression from several genres", async ({
  page,
}) => {
  const frame = await openTemplate(page, "interval-ear:progressions");
  const sandbox = sandboxFrame(page);
  await frame.locator("#set").selectOption("all");
  await frame.locator("#play button").click();
  await expect(frame.locator("#bars .bar strong").first()).toHaveText("?");
  await expect(frame.locator("#choices button")).toHaveCount(4);
  expect(await sandbox.evaluate("lab.clock.running")).toBe(true);
  const item = (await sandbox.evaluate(
    "({ name: current.schema.name, numerals: current.numerals, chords: current.chords })",
  )) as { name: string; numerals: string[]; chords: string[] };
  expect(item.chords).toHaveLength(item.numerals.length);
  // The bars redraw every bar, so press the buttons rather than aim a click (see docs/gotchas/testing.md).
  await frame
    .locator(`#choices button[data-name="${item.name}"]`)
    .press("Enter");
  await expect(frame.locator("#feedback")).toContainText("Correct");
  await expect(frame.locator("#bars .bar strong").first()).not.toHaveText("?");
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  // Pop shows every progression in that genre. A wrong answer names the right one.
  await frame.locator("#set").selectOption("pop");
  await frame.locator("#next").press("Enter");
  await expect(frame.locator("#choices button")).toHaveCount(7);
  const pop = (await sandbox.evaluate(
    "({ name: current.schema.name, chords: current.chords })",
  )) as { name: string; chords: string[] };
  expect([
    "Doo-wop",
    "Singer/songwriter",
    "Hopscotch",
    "Puff",
    "Chromatic puff",
    "Royal road",
    "Pentatonic loop",
  ]).toContain(pop.name);
  expect(pop.chords).toHaveLength(4);
  await frame
    .locator(`#choices button:not([data-name="${pop.name}"])`)
    .first()
    .press("Enter");
  await expect(frame.locator("#feedback")).toContainText(
    `Not quite. It's ${pop.name}`,
  );
  // Blues is a twelve-bar or an eight-bar, not another four-chord loop.
  await frame.locator("#set").selectOption("blues");
  await frame.locator("#next").press("Enter");
  await expect(frame.locator("#choices button")).toHaveCount(3);
  const blues = (await sandbox.evaluate(
    "({ name: current.schema.name, chords: current.chords, numerals: current.numerals })",
  )) as { name: string; chords: string[]; numerals: string[] };
  expect(["Twelve-bar blues", "Minor blues", "Eight-bar blues"]).toContain(
    blues.name,
  );
  expect(blues.chords).toHaveLength(blues.numerals.length);
  expect([8, 12]).toContain(blues.chords.length);
  // Stop pauses the loop and Play carries on from the same place.
  const play = frame.locator("#play button");
  await expect(play).toHaveText("Stop");
  await play.press("Enter");
  expect(await sandbox.evaluate("lab.clock.running")).toBe(false);
  await expect(play).toHaveText("Play");
  const pausedAt = (await sandbox.evaluate(
    "lab.clock.position().bar",
  )) as number;
  await play.press("Enter");
  await expect.poll(() => sandbox.evaluate("lab.clock.running")).toBe(true);
  await expect(play).toHaveText("Stop");
  expect(
    await sandbox.evaluate("lab.clock.position().bar"),
  ).toBeGreaterThanOrEqual(pausedAt);
  await play.press("Enter");
  expect(await sandbox.evaluate("lab.clock.running")).toBe(false);
});
