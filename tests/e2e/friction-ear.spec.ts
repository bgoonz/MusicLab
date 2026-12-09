import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openTemplate(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** The first screen of each ear trainer: its one filled button, and what stays hidden (or, where hiding it
 *  would make the row jump on a phone, disabled) until it can do something. */
const FIRST_SCREENS: {
  file: string;
  primary: string;
  hidden: string[];
  disabled?: string[];
}[] = [
  { file: "interval-ear", primary: "#start", hidden: ["#replay"] },
  { file: "chord-quality-ear", primary: "#start", hidden: ["#replay"] },
  { file: "scale-ear", primary: "#start", hidden: ["#replay"] },
  {
    file: "functional-ear",
    primary: "#start",
    hidden: [],
    disabled: ["#replay", "#cadence-again"],
  },
  { file: "echo-phrase", primary: "#start", hidden: ["#replay", "#pad"] },
  { file: "pop-schema-ear", primary: "#next", hidden: ["#stop"] },
];

for (const { file, primary, hidden, disabled = [] } of FIRST_SCREENS) {
  test(`${file}: the first screen shows Start without scrolling, labels every select, and fits a phone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/templates/${file}`);
    const frame = toolFrame(page);
    const target = frame.locator(primary);
    await expect(target).toBeVisible({ timeout: 15_000 });
    await expect(target).toHaveClass(/lab-primary/);
    const box = (await target.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(800);
    await expect(frame.locator("button.lab-primary:visible")).toHaveCount(1);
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
  await frame.locator("#start").click();
  await expect(frame.locator("#replay")).toBeVisible();
  await frame.locator("#choices button:not([hidden])").first().click();
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|That was)/);
});

test("the chord quality ear trainer starts on major and minor, broken, and offers the sevenths up front", async ({
  page,
}) => {
  const frame = await openTemplate(page, "chord-quality-ear");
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
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#replay")).toBeVisible();
  await frame.locator("#choices button").first().press("Enter"); // a click can miss while the frame grows
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|That was)/);
  await expect(frame.locator("#choices .lab-correct")).toHaveCount(1);
});

test("the scale ear trainer starts on major, Dorian and Mixolydian over a drone, with more scales in its menu", async ({
  page,
}) => {
  const frame = await openTemplate(page, "scale-ear");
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
  await frame.locator("#start").press("Enter"); // by keyboard: the frame has just grown
  await expect(frame.locator("#replay")).toBeVisible();
  await expect(frame.locator("#choices button").first()).toBeEnabled();
  await frame.locator("#choices button").first().press("Enter"); // a click can miss while the frame grows
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|That was)/);
});

test("the functional ear trainer starts on 1, 3 and 5 and shows the key it will play", async ({
  page,
}) => {
  const frame = await openTemplate(page, "functional-ear");
  const sandbox = sandboxFrame(page);
  await expect(frame.locator("#degrees")).toHaveValue("triad");
  await expect(frame.locator("#choices button")).toHaveCount(3);
  // Mode, cadence and instrument wait under Advanced.
  for (const id of ["#mode", "#cadence", "#sound"])
    await expect(frame.locator(id)).toBeHidden();
  await expect(frame.locator("#key-name")).toHaveText(
    /^Key: [A-G][♭♯]? major$/,
  );
  const before = await frame.locator("#key-name").textContent();
  await frame.locator("#start").click();
  await expect(frame.locator("#key-name")).toHaveText(before!);
  await expect(frame.locator("#replay")).toBeVisible();
  await expect(frame.locator("#cadence-again")).toBeVisible();
  const name = (await sandbox.evaluate("current.degrees[0].name")) as string;
  await frame.locator(`#choices button[data-name="${name}"]`).click();
  await expect(frame.locator("#feedback")).toHaveText(
    new RegExp(`^Correct: ${name} `),
  );
  // A fixed key shows at once.
  await frame.locator("#key").selectOption("Eb");
  await expect(frame.locator("#key-name")).toHaveText("Key: E♭ major");
});

test("echo a phrase: Start becomes Stop, the pad doesn't move the page, and the rhythm score stays up", async ({
  page,
}) => {
  const frame = await openTemplate(page, "echo-phrase");
  // Inside the tool, so a site banner arriving above the frame doesn't count as the tool moving.
  const keysTop = () =>
    frame
      .locator("lab-keyboard")
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top + document.scrollingElement!.scrollTop,
      );
  const top = await keysTop();
  await expect(frame.locator("#rhythm")).toHaveText("–");
  // Presses by keyboard: the frame can move under a mouse click while the tool resizes.
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#start")).toHaveText("Stop");
  await expect(frame.locator("#replay")).toBeHidden();
  await expect(frame.locator("#phase")).toHaveText(/Your turn/, {
    timeout: 12_000,
  });
  await expect(frame.locator("#pad")).toBeVisible();
  expect(await keysTop()).toBe(top);
  await frame.locator("#pad").dispatchEvent("pointerdown");
  // Rhythm then pitches: the score shows and stays while you find the notes.
  await expect(frame.locator("#phase")).toHaveText("Now the notes", {
    timeout: 12_000,
  });
  await expect(frame.locator("#rhythm")).toHaveText(/^\d+$/);
  await expect(frame.locator("#feedback")).toHaveText(
    /^Rhythm: \d+ .*Now play the notes in order\.$/,
  );
  await expect(frame.locator("#pad")).toBeHidden();
  expect(await keysTop()).toBe(top);
  await expect(frame.locator("#start")).toHaveText("Next phrase");
  await expect(frame.locator("#replay")).toHaveText("Hear it again");
  // Hear it again replays the same phrase; Next phrase makes a new one.
  const phrase = await frame.locator("#answer").textContent();
  await frame.locator("#replay").press("Enter");
  await expect(frame.locator("#answer")).toHaveText(phrase!);
  await expect(frame.locator("#phase")).toHaveText("Now the notes");
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#start")).toHaveText("Stop");
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#phase")).toHaveText("Stopped.");
  await expect(frame.locator("#start")).toHaveText("Next phrase");
});

test("echo a phrase keeps a wrong note's answer in words", async ({ page }) => {
  const frame = await openTemplate(page, "echo-phrase");
  await frame.locator("#step").selectOption("pitches");
  await frame.locator("#start").click();
  const first = ((await frame.locator("#answer").textContent()) ?? "")
    .trim()
    .split(/\s+/)[0]!;
  const LETTER: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };
  const wrong = 60 + ((LETTER[first[0]!]! + 1) % 12);
  await frame
    .locator(`lab-keyboard .lab-key[data-midi="${wrong}"]`)
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(
    /^That note was [A-G][♯♭]?\d\.$/,
  );
  await expect(frame.locator("#feedback")).toHaveText(
    /^That note was [A-G][♯♭]?\d\. Now note 2 of 3\.$/,
    { timeout: 3_000 },
  );
});

test("the chord progression ear trainer starts on jazz with a labelled genre and its other settings under Advanced", async ({
  page,
}) => {
  const frame = await openTemplate(page, "pop-schema-ear");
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
  await frame.locator("#next").press("Enter");
  await expect(frame.locator("#next")).toHaveText("Next");
  await expect(frame.locator("#stop")).toBeVisible();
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
  await frame.locator("#stop").press("Enter");
});

// Updated copy of templates.spec.ts's test: the default genre is now Jazz, so pick All genres first.
test("the chord progression ear trainer names a progression from several genres", async ({
  page,
}) => {
  const frame = await openTemplate(page, "pop-schema-ear");
  const sandbox = sandboxFrame(page);
  await frame.locator("#set").selectOption("all");
  await frame.locator("#next").click();
  await expect(frame.locator("#bars .bar strong").first()).toHaveText("?");
  await expect(frame.locator("#choices button")).toHaveCount(4);
  expect(await sandbox.evaluate("lab.clock.running")).toBe(true);
  const item = (await sandbox.evaluate(
    "({ name: current.schema.name, numerals: current.numerals, chords: current.chords })",
  )) as { name: string; numerals: string[]; chords: string[] };
  expect(item.chords).toHaveLength(item.numerals.length);
  // The bars redraw every bar, so press the buttons rather than aim a click (see the handoff notes).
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
    `That was ${pop.name}`,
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
  // Stop pauses and becomes Resume, which carries on from the same place.
  await expect(frame.locator("#stop")).toHaveText("Stop");
  await frame.locator("#stop").press("Enter");
  expect(await sandbox.evaluate("lab.clock.running")).toBe(false);
  await expect(frame.locator("#stop")).toHaveText("Resume");
  await expect(frame.locator("#stop")).toBeEnabled();
  const pausedAt = (await sandbox.evaluate(
    "lab.clock.position().bar",
  )) as number;
  await frame.locator("#stop").press("Enter");
  await expect.poll(() => sandbox.evaluate("lab.clock.running")).toBe(true);
  await expect(frame.locator("#stop")).toHaveText("Stop");
  expect(
    await sandbox.evaluate("lab.clock.position().bar"),
  ).toBeGreaterThanOrEqual(pausedAt);
  await frame.locator("#stop").press("Enter");
  expect(await sandbox.evaluate("lab.clock.running")).toBe(false);
});
