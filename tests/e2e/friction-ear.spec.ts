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
  // Choosing your own shows the whole list on the page, and ticking a box there stays "Choose your own…".
  await expect(frame.locator("#types")).toBeHidden();
  await frame.locator("#set").selectOption("custom");
  await expect(frame.locator("#types")).toBeVisible();
  const major = frame
    .locator("#types label")
    .filter({ hasText: "Major" })
    .first()
    .locator("input");
  await major.press("Space"); // by keyboard: the frame grows with the list, so a click can miss
  await expect(major).toBeChecked();
  await expect(frame.locator("#set")).toHaveValue("custom");
  await expect(frame.locator("#choices button")).toHaveCount(5);
  // The frame has just grown, so a click can miss: press Enter instead.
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
  // Every setting is on the page (19 December 2026); the list shows for a set of your own.
  await expect(frame.locator("#advanced")).toHaveCount(0);
  await expect(frame.locator("#direction")).toBeVisible();
  await expect(frame.locator("#types")).toBeHidden();
  await frame.locator("#set").selectOption("custom");
  await expect(frame.locator("#types input:checked")).toHaveCount(7);
  await frame.locator("#start button").press("Enter"); // by keyboard: the frame has just grown
  await expect(frame.locator("#replay")).toBeVisible();
  await expect(frame.locator("#choices button").first()).toBeEnabled();
  await frame.locator("#choices button").first().press("Enter"); // a click can miss while the frame grows
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|Not quite)/);
});

test("the chord progression ear trainer starts on jazz, with its two settings on the page", async ({
  page,
}) => {
  const frame = await openTemplate(page, "interval-ear:progressions");
  await expect(frame.locator("#set")).toHaveValue("jazz");
  await expect(frame.getByLabel("Style")).toBeVisible();
  await expect(frame.getByLabel("Slower")).toBeVisible();
  // A style brings its own band and tempo, so nothing else is asked (19 December 2026).
  await expect(frame.locator("#stage select")).toHaveCount(1);
  await expect(frame.locator("#advanced")).toHaveCount(0);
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

/** What the Progressions mode is asking: its name, style and how many bars and chords it has. */
const asked = (page: Page) =>
  sandboxFrame(page).evaluate(
    "({ name: current.schema.name, style: current.style, bars: current.numerals.length, chords: current.chords.flat() })",
  ) as Promise<{
    name: string;
    style: string;
    bars: number;
    chords: string[];
  }>;

test("the chord progression ear trainer names a progression from several styles", async ({
  page,
}) => {
  const frame = await openTemplate(page, "interval-ear:progressions");
  const sandbox = sandboxFrame(page);
  const bar = frame.locator("#bars > * > strong").first();
  await frame.locator("#set").selectOption("all");
  await frame.locator("#play button").click();
  await expect(bar).toHaveText("?");
  await expect.poll(() => sandbox.evaluate("lab.clock.running")).toBe(true);
  const item = await asked(page);
  // The answers are that style's own.
  await expect(
    frame.locator(`#choices button[data-name="${item.name}"]`),
  ).toBeEnabled();
  // The bars redraw every bar, so press the buttons rather than aim a click (see docs/gotchas/testing.md).
  await frame
    .locator(`#choices button[data-name="${item.name}"]`)
    .press("Enter");
  await expect(frame.locator("#feedback")).toContainText("Correct");
  await expect(bar).not.toHaveText("?");
  await expect(frame.locator("#score")).toHaveText("1 / 1");

  // Choosing a style while the band plays asks one of its progressions at once. A wrong answer names the
  // right one, and any answer then plays, in the same key, to compare.
  await frame.locator("#set").selectOption("pop");
  await expect(frame.locator("#feedback")).toHaveText(
    "Which progression is this?",
  );
  await expect(frame.locator("#choices button")).toHaveCount(6);
  const pop = await asked(page);
  expect(pop.style).toBe("pop");
  expect(pop.chords).toHaveLength(4);
  const wrong = frame
    .locator(`#choices button:not([data-name="${pop.name}"])`)
    .first();
  await wrong.press("Enter");
  await expect(frame.locator("#feedback")).toContainText(
    `Not quite. It's ${pop.name}`,
  );
  await expect(frame.locator("#score")).toHaveText("1 / 2");
  const right = await frame.locator("#bars").textContent();
  await wrong.press("Enter");
  await expect(frame.locator("#bars")).not.toHaveText(right!);
  await expect(frame.locator("#score")).toHaveText("1 / 2");
  expect(await sandbox.evaluate("lab.clock.running")).toBe(true);

  // Blues forms are twelve or eight bars, and twelve places show either way, so the count gives nothing away.
  await frame.locator("#set").selectOption("blues");
  await expect(frame.locator("#choices button")).toHaveCount(5);
  await expect(frame.locator("#bars > *")).toHaveCount(12);
  const blues = await asked(page);
  expect(blues.style).toBe("blues");
  expect([8, 12]).toContain(blues.bars);

  // Stop ends the sound; Play asks the same loop again from its first bar.
  const play = frame.locator("#play button");
  await expect(play).toHaveText("Stop");
  await play.press("Enter");
  expect(await sandbox.evaluate("lab.clock.running")).toBe(false);
  await expect(play).toHaveText("Play");
  await play.press("Enter");
  await expect.poll(() => sandbox.evaluate("lab.clock.running")).toBe(true);
  await expect(play).toHaveText("Stop");
  expect((await asked(page)).name).toBe(blues.name);
  await play.press("Enter");
  expect(await sandbox.evaluate("lab.clock.running")).toBe(false);
});

test("a genre the chord progressions no longer have opens the style it joined", async ({
  page,
}) => {
  for (const [old, now] of [
    ["rock", "pop"],
    ["latin", "bossa"],
    ["groove", "gospel"],
    ["nonsense", "jazz"],
  ]) {
    await page.addInitScript(
      ([set]) =>
        localStorage.setItem(
          "practice-lab:progress:interval-ear",
          JSON.stringify({
            hear: "progressions",
            slots: {
              progressions: { best: 4, set, start: "any", style: "pop" },
            },
          }),
        ),
      [old],
    );
    await page.goto("/templates/interval-ear");
    const frame = toolFrame(page);
    await expect(frame.locator("#set")).toHaveValue(now!);
    await expect(frame.locator("#best")).toHaveText("4");
  }
});
