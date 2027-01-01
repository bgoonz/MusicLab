import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

// The Ear Trainer: Intervals, Chords, Scales and Progressions (Chord Quality, Scale & Mode and Chord
// Progression Ear Trainers until 11 December 2026).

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

/** The mode switch's button for `mode`. */
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);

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

/**
 * Opens the template page at 1280x800 in `mode` and checks its first screen: Start is the one filled
 * button, and what stays hidden until it can do something. `startOnScreen` also checks Start is on the
 * first screen (the usability sweep does that for the default mode).
 */
async function firstScreen(
  page: Page,
  {
    mode,
    primary,
    hidden,
    startOnScreen,
  }: {
    mode?: string;
    primary: string;
    hidden: string[];
    startOnScreen: boolean;
  },
) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/templates/interval-ear");
  const frame = toolFrame(page);
  if (mode) await choose(frame, mode);
  const target = frame.locator(primary);
  await expect(target).toBeVisible({ timeout: 15_000 });
  // Start is the SDK's <lab-play-button kind>, with its words (U3).
  await expect(target).toHaveClass(/lab-play-words/);
  if (startOnScreen) {
    const box = (await target.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(800);
  }
  await expect(
    frame.locator("button.lab-primary:visible, lab-play-button button:visible"),
  ).toHaveCount(1);
  for (const selector of hidden)
    await expect(frame.locator(selector)).toBeHidden();
  // Advanced (where there is one) starts closed.
  await expect(frame.locator("details#advanced[open]")).toHaveCount(0);
  // Every select has a name a screen reader and a sighted player can both find.
  const unlabelled = await sandboxFrame(page).evaluate(() =>
    [...document.querySelectorAll("select")]
      .filter((s) => !s.labels?.length && !s.getAttribute("aria-label"))
      .map((s) => s.id),
  );
  expect(unlabelled).toEqual([]);
  return frame;
}

test("the ear trainer, intervals: the first screen has one filled Start and labels every select; the trainer starts on fourths, fifths and the octave, and shows Replay once something played", async ({
  page,
}) => {
  const frame = await firstScreen(page, {
    primary: "#start button",
    hidden: ["#replay", "#next"],
    startOnScreen: false,
  });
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

test("the ear trainer, chords: the first screen shows Start without scrolling and labels every select; the trainer starts on major and minor, broken, and offers the sevenths up front", async ({
  page,
}) => {
  const frame = await firstScreen(page, {
    mode: "chords",
    primary: "#start button",
    hidden: ["#replay", "#next"],
    startOnScreen: true,
  });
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

test("the ear trainer, scales: the first screen shows Start without scrolling and labels every select; the trainer starts on major, Dorian and Mixolydian over a drone, with more scales in its menu", async ({
  page,
}) => {
  const frame = await firstScreen(page, {
    mode: "scales",
    primary: "#start button",
    hidden: ["#replay", "#next"],
    startOnScreen: true,
  });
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

test("the ear trainer, progressions: the first screen shows Play without scrolling and labels every select; the trainer starts on jazz, with its two settings on the page", async ({
  page,
}) => {
  const frame = await firstScreen(page, {
    mode: "progressions",
    primary: "#play button",
    hidden: ["#next"],
    startOnScreen: true,
  });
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
  // By keyboard: a click just after a scroll can miss the tool (docs/gotchas/testing.md).
  await frame.locator("#play button").press("Enter");
  await expect(frame.locator("#play button")).toHaveText("Stop");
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

// ---- The merge of the four ear trainers (template reduction round 2, docs/plans/template-reduction-2.md) ----

test("all four modes are on the first screen, on a laptop and a phone, without opening Settings", async ({
  page,
}) => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 393, height: 852 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/templates/interval-ear");
    for (const mode of ["intervals", "chords", "scales", "progressions"])
      await expect(modeButton(page, mode)).toBeInViewport({
        timeout: 20_000,
      });
  }
});

test("the old tools' saved progress comes into their modes; each mode asks its own question; leaving a mode while its question plays stops the sound; and switching leaves no errors", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const sandbox = sandboxFrame;
  await page.goto("/");
  await page.evaluate(() => {
    const save = (id: string, data: unknown) =>
      localStorage.setItem(`practice-lab:progress:${id}`, JSON.stringify(data));
    save("chord-quality-ear", { best: 9, mode: "block" });
    save("scale-ear", { best: 6 });
    save("pop-schema-ear", { best: 4 });
  });
  await page.goto("/templates/interval-ear/edit");
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  const frame = toolFrame(page);
  await expect(modeButton(page, "intervals")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // The old tools' saved progress.
  await choose(frame, "chords");
  await expect(frame.locator("#best")).toHaveText("9");
  await expect(frame.locator("#mode")).toHaveValue("block");
  await choose(frame, "scales");
  await expect(frame.locator("#best")).toHaveText("6");
  await choose(frame, "progressions");
  await expect(frame.locator("#best")).toHaveText("4");

  // What each mode is asking: an interval, a chord quality, a scale, a progression.
  const asks = {
    intervals: "current.interval.name",
    chords: "current.quality.name",
    scales: "current.scale.name",
    progressions: "current.schema.name",
  };
  for (const [mode, question] of Object.entries(asks)) {
    await choose(frame, mode);
    const go = mode === "progressions" ? "#play button" : "#start button";
    await frame.locator(go).press("Enter");
    await expect
      .poll(() => sandbox(page).evaluate(`typeof (${question})`))
      .toBe("string");
    expect(
      await frame.locator("#choices button").count(),
      mode,
    ).toBeGreaterThan(1);
  }
  await choose(frame, "intervals");

  // Leaving a mode while its question plays stops the sound.
  await choose(frame, "progressions");
  await frame.locator("#play button").press("Enter");
  await expect
    .poll(() => sandbox(page).evaluate("lab.clock.running"))
    .toBe(true);
  await choose(frame, "chords");
  await expect
    .poll(() => sandbox(page).evaluate("lab.clock.running"))
    .toBe(false);
  await expect(frame.locator("#play")).toHaveCount(0);
  await noErrors(page);
});

test("an old address opens its mode", async ({ page }) => {
  // Where /practice/chord-ear-training now redirects (firebase.json), with an old routine's chord types.
  await page.goto(
    `/practice/interval-ear-training?settings=${settingsParam({ hear: "chords", types: "sevenths" })}`,
  );
  await expect(modeButton(page, "chords")).toHaveAttribute(
    "aria-pressed",
    "true",
    { timeout: 20_000 },
  );
  await expect(toolFrame(page).locator("#start")).toBeVisible();
  await page.goto(
    `/practice/interval-ear-training?settings=${settingsParam({ hear: "progressions" })}`,
  );
  await expect(modeButton(page, "progressions")).toHaveAttribute(
    "aria-pressed",
    "true",
    { timeout: 20_000 },
  );
  await expect(toolFrame(page).locator("#play")).toBeVisible();
});

// ---- The practice page (UX research of 7 December 2026, ux-research/RANKED.md, sections A and E) --------

test("on its practice page, a skip link takes the keyboard straight to the tool, the quiz answers with number keys pressed on the page, and full screen exits as Exit full screen", async ({
  page,
}) => {
  await page.goto("/practice/interval-ear-training");
  const frame = toolFrame(page);
  await expect(frame.locator("body")).not.toBeEmpty();
  await page.keyboard.press("Tab");
  const skip = page.getByTestId("skip-link");
  await expect(skip).toBeFocused();
  await expect(skip).toHaveText("Skip to the tool");
  await page.keyboard.press("Enter");
  await expect(page.locator('iframe[data-testid="tool-iframe"]')).toBeFocused();

  // Number keys pressed on the page answer the quiz.
  await expect(frame.locator("#start")).toBeVisible();
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
  await page.keyboard.press("Space");
  await expect(frame.locator("#replay")).toBeVisible();
  await expect(frame.locator("#choices button").first()).toBeEnabled();
  await page.keyboard.press("1");
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|Not quite)/);

  await page.getByTestId("tool-full-screen").click();
  await expect(page.getByTestId("full-page-exit")).toHaveText(
    "Exit full screen",
  );
});
