import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// The Polyrhythm Trainer (templates/polyrhythm-trainer.html). Gathered on 20 December 2026 from
// friction-rhythm.spec.ts (the friction pass on the rhythm tools: one primary action on the first screen and
// the flows that changed) and ux-batch-2.spec.ts. Clapping into the microphone: polyrhythm-clap.spec.ts.

async function openTemplate(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** The tool's first screen at 1280×800: Advanced closed and every select labelled (Start in view: usability.spec.ts). */
async function firstScreen(page: Page, file: string, title: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openTemplate(page, file, title);
  // Settings closed, where the tool has any (the rhythm tools show them all).
  if (await frame.locator("details#advanced").count()) {
    await expect(frame.locator("details#advanced")).not.toHaveAttribute("open");
    await expect(frame.locator("details#advanced > summary")).toHaveText(
      "Settings",
    );
  }
  // Every select has a label.
  const unlabelled = await sandboxFrame(page).evaluate(() =>
    [...document.querySelectorAll("select")]
      .filter((s) => !s.labels?.length && !s.getAttribute("aria-label"))
      .map((s) => s.id),
  );
  expect(unlabelled).toEqual([]);
  return frame;
}

test("polyrhythm first screen: Play, tempo, polyrhythm and your voice up top; the low voice by default; it plays one listening cycle, then scores the low voice from cycle 2", async ({
  page,
}) => {
  const frame = await firstScreen(
    page,
    "polyrhythm-trainer",
    "Polyrhythm Trainer",
  );
  await expect(frame.locator("#ratio")).toBeVisible();
  await expect(frame.locator("#play")).toHaveValue("b");
  await expect(frame.locator("#pad-b")).toBeVisible();
  await expect(frame.locator("#pad-a")).toBeHidden();
  // Every choice is in view, with no Settings to open.
  for (const id of ["#input", "#strictness", "#guide", "#speed-up"])
    await expect(frame.locator(id)).toBeVisible();
  await expect(frame.locator("details")).toHaveCount(0);
  await expect(frame.locator("#listen-first")).toBeChecked();

  // One listening cycle, then the low voice is scored from cycle 2.
  const sandbox = sandboxFrame(page);
  await frame.locator("lab-tempo input[type=range]").fill("120");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#state")).toHaveText(
    "Cycle 1: listen. You play the low voice next.",
    { timeout: 8_000 },
  );
  // Nothing is expected in the listening cycle; a tap there is explained, not scored.
  expect(
    await sandbox.evaluate("expected.b.filter((e) => e.pass === 0).length"),
  ).toBe(0);
  await frame.locator("#pad-b").dispatchEvent("pointerdown");
  await expect(frame.locator("#last")).toHaveText(
    "Just listen this cycle: you play from the next one.",
  );
  await expect
    .poll(
      () => sandbox.evaluate("expected.b.filter((e) => e.pass === 1).length"),
      { timeout: 8_000, intervals: [20] },
    )
    .toBe(2);
  await sandbox.evaluate(
    "for (const e of expected.b.filter((e) => e.pass === 1)) tap(e.time + 0.02, 'b')",
  );
  await expect(frame.locator("#last")).toHaveText("You got it");
  await expect(frame.locator("#cycle")).toHaveText(
    "Cycle 2: score 100 (2 of 2, on time)",
    { timeout: 6_000 },
  );
  await frame.locator("lab-play-button button").click();
});

test("polyrhythm: a saved 'Nothing: listen' from version 2 opens on the default voice", async ({
  page,
}) => {
  await openTemplate(page, "polyrhythm-trainer", "Polyrhythm Trainer");
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(
    "lab.save({ ratio: '4:3', bpm: 70, play: 'none', input: 'tap', guide: false, best: {} })",
  );
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(toolFrame(page).locator("#ratio")).toHaveValue("4:3");
  await expect(toolFrame(page).locator("#play")).toHaveValue("b");
  // Once saved by version 3, "Nothing: just listen" is a real choice and stays.
  await toolFrame(page).locator("#play").selectOption("none");
  await page.waitForTimeout(300);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(toolFrame(page).locator("#play")).toHaveValue("none");
});

// Chromium only: the fake microphone is one of its launch flags (playwright.config.ts). Firefox and WebKit have none,
// so there this fails at the microphone, not in the tool.
test("the polyrhythm trainer lays out 3 against 2 and scores the voice you play", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "polyrhythm-trainer",
    "Polyrhythm Trainer",
  );
  const sandbox = sandboxFrame(page);
  await frame.locator("#ratio").selectOption("3:2");
  // Six shared steps: both voices on 1, the high voice on 3 and 5, the low voice on 4.
  await expect(frame.locator("#grid .cell")).toHaveCount(6);
  await expect(frame.locator("#grid .cell.both")).toHaveCount(1);
  await expect(frame.locator("#grid .cell.a")).toHaveCount(2);
  await expect(frame.locator("#grid .cell.b")).toHaveCount(1);
  // Both voices can be clapped into the microphone (each clap counts for the nearest note); the
  // pads give way to it. Back to the pads for this test.
  await frame.locator("#play").selectOption("both");
  await frame.locator("#input").selectOption("mic");
  await expect(frame.locator("#input")).toHaveValue("mic");
  await expect(frame.locator("#error")).toHaveText("");
  await expect(frame.locator("#pads")).toBeHidden();
  await expect(page.getByTestId("listening")).toBeVisible();
  await frame.locator("#input").selectOption("tap");
  // The app's listening bar closes with the microphone; wait, so the page doesn't move under a click.
  await expect(page.getByTestId("listening")).toHaveCount(0);
  await expect(frame.locator("#pad-a")).toHaveText("High voice (F)");

  // Straight in, without the listening cycle. Press, not click: the bar above has just closed, and a click
  // can land on the frame's old picture.
  await frame.locator("#listen-first").press("Space");
  await expect(frame.locator("#listen-first")).not.toBeChecked();
  await frame.locator("#play").selectOption("a");
  await expect(frame.locator("#pad-b")).toBeHidden();
  await frame.locator("lab-tempo input[type=range]").fill("120");
  await frame.locator("lab-play-button button").click();
  // Play the first cycle's three high notes 20 ms late.
  await expect
    .poll(() => sandbox.evaluate("expected.a.length"), {
      timeout: 10_000,
      intervals: [20],
    })
    .toBeGreaterThanOrEqual(3);
  expect(await sandbox.evaluate("expected.b.length")).toBe(0);
  await sandbox.evaluate(
    "for (const e of expected.a.filter((e) => e.pass === 0)) tap(e.time + 0.02, 'a')",
  );
  await expect(frame.locator("#last")).toHaveText("You got it");
  await expect(frame.locator("#cycle")).toHaveText(
    "Cycle 1: score 100 (3 of 3, on time)",
    { timeout: 6_000 },
  );
  await expect(frame.locator("#session")).toContainText("1 cycle, average 100");
  await frame.locator("lab-play-button button").click();
});

test("polyrhythm Space presses receive timing scores without stopping playback", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "polyrhythm-trainer",
    "Polyrhythm Trainer",
  );
  const sandbox = sandboxFrame(page);
  await frame.locator("#play").selectOption("a");
  await frame.locator("lab-tempo input[type=range]").fill("120");
  await frame.locator("lab-play-button button").press("Enter");
  // The first cycle is for listening; the high voice's notes are expected from cycle 2.
  await expect
    .poll(() => sandbox.evaluate("expected.a.length"), {
      timeout: 10_000,
      intervals: [10],
    })
    .toBeGreaterThanOrEqual(3);
  const targets = (await sandbox.evaluate(
    "expected.a.slice(0, 3).map(e => e.time)",
  )) as number[];
  // Pressed inside the page, in the frame each note is due: a press sent from here came up to 130 ms late on a
  // busy computer, which the tool rightly called a miss.
  await sandbox.evaluate(
    (times) =>
      new Promise<void>((done) => {
        const due = [...times];
        const look = () => {
          if (window.lab.clock.inputTime() >= due[0]!) {
            due.shift();
            document.body.dispatchEvent(
              new KeyboardEvent("keydown", {
                code: "Space",
                key: " ",
                bubbles: true,
                cancelable: true,
              }),
            );
          }
          if (due.length) requestAnimationFrame(look);
          else done();
        };
        look();
      }),
    targets,
  );
  await expect(frame.locator("#last")).toHaveText(/ms (early|late)|You got it/);
  await expect(frame.locator("#cycle")).toHaveText(
    /Cycle 2: score [1-9]\d* \(3 of 3,/,
    { timeout: 6_000 },
  );
  // A real press, whenever it falls, taps and doesn't stop it.
  const taps = () => sandbox.evaluate("played.a.length");
  const before = (await taps()) as number;
  await page.keyboard.press("Space");
  await expect.poll(taps).not.toBe(before);
  expect(await sandbox.evaluate("lab.clock.running")).toBe(true);
});

test("polyrhythm: the count under the grid follows the ratio; a new ratio while it plays starts on the next downbeat, playing on (batch 9 step 2); Speed up when clean raises the tempo after 4 clean cycles (pass 3 D3)", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openTemplate(
    page,
    "polyrhythm-trainer",
    "Polyrhythm Trainer",
  );
  const sandbox = sandboxFrame(page);
  // The count line itself is unit-tested (templates/polyrhythm-trainer.test.ts); here, the select updates it.
  await frame.locator("#ratio").selectOption("4:3");
  await expect(frame.locator("#counting")).toContainText("“1-a, 2-and, 3-e”");
  await frame.locator("#ratio").selectOption("3:2");

  // A new ratio while it plays starts on the next downbeat.
  await frame.locator("lab-tempo input[type=range]").fill("120");
  await frame.locator("lab-play-button button").press("Enter");
  await expect
    .poll(() => sandbox.evaluate("cycle"), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(1);
  await frame.locator("#ratio").selectOption("4:3");
  await expect
    .poll(
      () =>
        sandbox.evaluate(
          "[...starts.values()].filter((c) => c.ratio === '4:3').length",
        ),
      { timeout: 10_000 },
    )
    .toBeGreaterThanOrEqual(2);
  // Still playing, and the screen shows 4 against 3.
  expect(await sandbox.evaluate("lab.clock.running")).toBe(true);
  await expect(frame.locator("#grid .cell")).toHaveCount(12);
  await expect(frame.locator("#name-a")).toHaveText("High: 4");
  const cycles = (await sandbox.evaluate(
    "[...starts.entries()].map(([bar, c]) => ({ bar, start: c.start, length: c.length, ratio: c.ratio }))",
  )) as { bar: number; start: number; length: number; ratio: string }[];
  await frame.locator("lab-play-button button").press("Enter");
  // Whole cycles of 3:2 (two beats at 120: 1 s), then of 4:3 (three beats: 1.5 s), each starting
  // where the one before ended, and counted on without a gap.
  expect(cycles.map((c) => c.ratio).join(" ")).toMatch(/^(3:2 )+4:3( 4:3)+$/);
  cycles.forEach((cycle, i) => {
    expect(cycle.length).toBeCloseTo(cycle.ratio === "3:2" ? 1 : 1.5, 3);
    if (!i) return;
    expect(cycle.bar).toBe(cycles[i - 1]!.bar + 1);
    expect(cycle.start - cycles[i - 1]!.start).toBeCloseTo(
      cycles[i - 1]!.length,
      3,
    );
  });

  // Speed up when clean: the step itself (cleanSpeed) is unit-tested; here, the clock follows it.
  await frame.locator("#ratio").selectOption("3:2");
  await frame.locator("#listen-first").press("Space");
  await frame.locator("#speed-up").check();
  await frame.locator("lab-tempo input[type=range]").fill("120");
  // Every low-voice note played dead on, as soon as it is scheduled.
  await sandbox.evaluate(`setInterval(() => {
    for (const e of expected.b) if (!e.tapped) { e.tapped = true; tap(e.time, "b"); }
  }, 20)`);
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#cycle")).toContainText(
    "Clean 4 in a row: 124 BPM next.",
    { timeout: 15_000 },
  );
  await expect
    .poll(() => sandbox.evaluate("Math.round(lab.clock.bpm)"), {
      timeout: 5_000,
    })
    .toBe(124);
  await frame.locator("lab-play-button button").click();
});

test.describe("polyrhythm on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("starts on the microphone, and the pads name no keys; a saved tap choice stays on the pad", async ({
    page,
  }) => {
    const frame = await openTemplate(
      page,
      "polyrhythm-trainer",
      "Polyrhythm Trainer",
    );
    await expect(frame.locator("#input")).toHaveValue("mic");
    await expect(frame.locator("#pads")).toBeHidden();
    await expect(frame.locator("#pad-b")).toBeHidden();
    await frame.locator("#input").selectOption("tap");
    await expect(frame.locator("#pad-b")).toBeVisible();
    await expect(frame.locator("#pad-b")).toHaveText("Low voice");
    await expect(frame.locator("#pad-b")).not.toContainText("Space");

    // A saved tap choice stays on the pad.
    const sandbox = sandboxFrame(page);
    await sandbox.evaluate(
      "lab.save({ ratio: '3:2', bpm: 60, play: 'b', input: 'tap', inputChosen: true, guide: false, listenFirst: true, best: {} })",
    );
    await page.reload();
    await expect(status(page)).toHaveText("running");
    await expect(toolFrame(page).locator("#input")).toHaveValue("tap");
    await expect(toolFrame(page).locator("#pad-b")).toBeVisible();
  });
});

test("a tempo typed into polyrhythm-trainer is still there after a reload", async ({
  page,
}) => {
  await page.goto(`/practice/polyrhythm-trainer`);
  const number = toolFrame(page).locator("lab-tempo .lab-tempo-number").first();
  await expect(number).toBeVisible();
  await expect(number).not.toHaveValue("97");
  await number.fill("97");
  await number.press("Enter");
  await expect(number).toHaveValue("97");
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(
    toolFrame(page).locator("lab-tempo .lab-tempo-number").first(),
  ).toHaveValue("97");
});
