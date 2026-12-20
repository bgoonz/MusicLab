import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

// Friction pass on the rhythm tools: one primary action on the first screen, everything else
// under a closed Advanced, and the flows that changed. Tests copied from templates.spec.ts keep
// their titles; they open Advanced first because their controls moved there.

async function openTemplate(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** The tool's first screen: the primary action in view at 1280×800 and Advanced closed. */
async function firstScreen(
  page: Page,
  file: string,
  title: string,
  primary: string,
) {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openTemplate(page, file, title);
  await expect(frame.locator(primary)).toBeInViewport();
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

async function noOverflowAt390(page: Page, file: string, title: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTemplate(page, file, title);
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(() => {
    const settings =
      document.querySelector<HTMLDetailsElement>("details#advanced");
    if (settings) settings.open = true;
  });
  expect(
    await sandbox.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
}

// Retried like the other specs' openAdvanced: a click that lands while the tool is still settling can leave it closed.
const openAdvanced = async (frame: ReturnType<typeof toolFrame>) => {
  const details = frame.locator("details#advanced");
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
};

// ---------- Polyrhythm Trainer ----------

test("polyrhythm first screen: Play, tempo, polyrhythm and your voice up top; the low voice by default", async ({
  page,
}) => {
  const frame = await firstScreen(
    page,
    "polyrhythm-trainer",
    "Polyrhythm Trainer",
    "lab-play-button button",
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
});

test("polyrhythm plays one listening cycle, then scores the low voice from cycle 2", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "polyrhythm-trainer",
    "Polyrhythm Trainer",
  );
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
  await expect(frame.locator("#last")).toHaveText("20 ms late");
  await expect(frame.locator("#cycle")).toHaveText(
    "Cycle 2: score 100 (2 of 2, 20 ms late on average)",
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

  // Straight in, without the listening cycle.
  await frame.locator("#listen-first").uncheck();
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
  await expect(frame.locator("#last")).toHaveText("20 ms late");
  await expect(frame.locator("#cycle")).toHaveText(
    "Cycle 1: score 100 (3 of 3, 20 ms late on average)",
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
  await frame.locator("lab-play-button button").click();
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
  for (const target of targets) {
    await sandbox.waitForFunction(
      (time) => window.lab.clock.inputTime() >= time,
      target,
      { polling: "raf" },
    );
    await page.keyboard.press("Space");
  }
  await expect(frame.locator("#last")).toHaveText(/ms (early|late)|dead on/);
  await expect(frame.locator("#cycle")).toHaveText(
    /Cycle 2: score [1-9]\d* \(3 of 3,/,
    { timeout: 6_000 },
  );
  expect(await sandbox.evaluate("lab.clock.running")).toBe(true);
});

test("polyrhythm: a new ratio while it plays starts on the next downbeat, playing on (batch 9 step 2)", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "polyrhythm-trainer",
    "Polyrhythm Trainer",
  );
  const sandbox = sandboxFrame(page);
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
});

test("polyrhythm has no horizontal overflow at 390px", async ({ page }) => {
  await noOverflowAt390(page, "polyrhythm-trainer", "Polyrhythm Trainer");
});

test.describe("polyrhythm on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("starts on the microphone, and the pads name no keys", async ({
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
  });
  test("a saved tap choice stays on the pad", async ({ page }) => {
    await openTemplate(page, "polyrhythm-trainer", "Polyrhythm Trainer");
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

// ---------- Groove Pads ----------

test("groove pads first screen: Play up top, Tap tempo named, no drop-out pad until a drop-out is chosen", async ({
  page,
}) => {
  const frame = await firstScreen(
    page,
    "groove-pads",
    "Groove Pads",
    "lab-play-button button",
  );
  await expect(frame.locator("lab-tempo .lab-tempo-tap")).toHaveText(
    "Tap tempo",
  );
  await expect(frame.locator("#save-midi")).toBeHidden();
  await expect(frame.locator("#dropout")).toHaveValue("off");
  await expect(frame.locator("#tap")).toBeHidden();
  await expect(frame.locator("#drift")).toBeHidden();
  await frame.locator("#dropout").selectOption("2-2");
  await expect(frame.locator("#tap")).toHaveText("Tap the beat (Space)");
  await expect(frame.locator("#drift")).toBeVisible();
  await frame.locator("#dropout").selectOption("off");
  await expect(frame.locator("#tap")).toBeHidden();
});

test("groove pads restores an edited pattern after loading a preset", async ({
  page,
}) => {
  const frame = await openTemplate(page, "groove-pads", "Groove Pads");
  const kick = frame.locator('.lab-pad[data-row="0"][data-step="1"]');
  const picker = frame.locator("#preset");
  const undo = frame.getByRole("button", { name: "Undo groove load" });

  await expect(undo).toBeHidden();
  // Press, not click: under load a click can reach the frame before the app page's scroll does.
  await kick.press("Enter");
  await expect(kick).toHaveAttribute("aria-pressed", "true");
  await picker.selectOption("funk");
  await expect(frame.locator("#groove-status")).toHaveText("Funk loaded.");
  await expect(kick).toHaveAttribute("aria-pressed", "false");
  await expect(picker).toHaveValue("");

  await undo.press("Enter");
  await expect(kick).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#groove-status")).toHaveText(
    "Previous pattern restored.",
  );
  await expect(picker).toBeFocused();
  await expect
    .poll(() =>
      sandboxFrame(page).evaluate(async () => {
        const saved = await window.lab.load<{ pattern: number[][] }>();
        return saved?.pattern[0]?.[1];
      }),
    )
    .toBe(1);

  await picker.selectOption("funk");
  await kick.click();
  await expect(undo).toBeHidden();
  await expect(frame.locator("#groove-status")).toBeEmpty();
});

test("groove pads: a pattern of 1, 2 or 4 bars, each shown and changed on its own", async ({
  page,
}) => {
  const frame = await openTemplate(page, "groove-pads", "Groove Pads");
  const tool = sandboxFrame(page);
  const bars = frame.locator("#bars");
  const bar = (n: number) =>
    frame.getByRole("button", { name: `Bar ${n}`, exact: true });
  const kick2 = frame.locator('.lab-pad[data-row="0"][data-step="1"]');
  const kicks = () =>
    tool.evaluate("pattern.map((rows) => rows[0][1])") as Promise<number[]>;
  await expect(bars).toHaveValue("1");
  await expect(frame.locator("#pager")).toBeHidden();

  // Longer: the new bars repeat what is there, and each is then its own.
  await kick2.press("Enter");
  await bars.selectOption("4");
  expect(await kicks()).toEqual([1, 1, 1, 1]);
  await bar(3).press("Enter");
  await expect(bar(3)).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#follow")).not.toBeChecked();
  await kick2.press("Enter"); // on to accent
  expect(await kicks()).toEqual([1, 1, 2, 1]);
  await bar(1).press("Enter");
  await expect(kick2).toHaveClass(/v1/);

  // Shorter keeps the first bars; longer again brings the changed one back.
  await bars.selectOption("2");
  await expect(bar(3)).toBeHidden();
  await bars.selectOption("4");
  expect(await kicks()).toEqual([1, 1, 2, 1]);

  // It is saved with all its bars, and opens with them.
  await expect
    .poll(() =>
      tool.evaluate(async () => {
        const saved = await window.lab.load<{
          pattern: number[][];
          moreBars: number[][][];
          bars: string;
        }>();
        return [
          saved?.bars,
          saved?.pattern[0]?.[1],
          saved?.moreBars.map((rows) => rows[0]?.[1]),
        ];
      }),
    )
    .toEqual(["4", 1, [1, 2, 1]]);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(bars).toHaveValue("4");
  await bar(3).press("Enter");
  await expect(kick2).toHaveClass(/v2/);

  // Copy puts this bar in every bar; a groove load fills them all; both can be undone.
  await openAdvanced(frame);
  await frame
    .getByRole("button", { name: "Copy Bar 3 to all bars" })
    .press("Enter");
  const after = sandboxFrame(page);
  const now = () =>
    after.evaluate("pattern.map((rows) => rows[0][1])") as Promise<number[]>;
  expect(await now()).toEqual([2, 2, 2, 2]);
  await frame.getByRole("button", { name: "Undo copy" }).press("Enter");
  expect(await now()).toEqual([1, 1, 2, 1]);
  await frame.locator("#preset").selectOption("funk");
  expect(await after.evaluate("pattern.length")).toBe(4);
  expect(await now()).toEqual([0, 0, 0, 0]);
});

test("groove pads: the pads follow the playing bar until a bar is picked", async ({
  page,
}) => {
  const frame = await openTemplate(page, "groove-pads", "Groove Pads");
  const bar = (n: number) =>
    frame.getByRole("button", { name: `Bar ${n}`, exact: true });
  await frame.locator("#bars").selectOption("2");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  const play = frame.locator("lab-play-button button");
  await play.press("Enter");
  await expect(bar(2)).toHaveClass(/playing/, { timeout: 10_000 });
  await expect(bar(2)).toHaveAttribute("aria-pressed", "true");
  await expect(bar(1)).toHaveClass(/playing/, { timeout: 5_000 });
  await expect(bar(1)).toHaveAttribute("aria-pressed", "true");
  await bar(1).press("Enter");
  await expect(bar(2)).toHaveClass(/playing/, { timeout: 5_000 });
  await expect(bar(1)).toHaveAttribute("aria-pressed", "true");
  await frame.locator("#follow").check();
  await expect(bar(2)).toHaveAttribute("aria-pressed", "true", {
    timeout: 5_000,
  });
  await play.press("Enter");
  await expect(frame.locator("#bar-pick .playing")).toHaveCount(0);
});

test("groove pads: a one-bar pattern saved before version 9 still opens", async ({
  page,
}) => {
  await openTemplate(page, "groove-pads", "Groove Pads");
  await sandboxFrame(page).evaluate(
    "lab.save({ pattern: Array.from({ length: 10 }, (_, r) => Array.from({ length: 16 }, (_, s) => (s === r ? 2 : 0))), swing: 20, bpm: 90, dropout: 'off' })",
  );
  await page.waitForTimeout(1_000);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#bars")).toHaveValue("1");
  await expect(
    frame.locator('.lab-pad[data-row="3"][data-step="3"]'),
  ).toHaveClass(/v2/);
  await frame.locator("#bars").selectOption("2");
  expect(
    await sandboxFrame(page).evaluate("sameRows(pattern[0], pattern[1])"),
  ).toBe(true);
});

test.describe("groove pads on a touch screen", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  test("every drum's steps can be shown, and nothing names Space", async ({
    page,
  }) => {
    await page.goto("/templates/groove-pads");
    const frame = toolFrame(page);
    for (const id of ["#preset", "#bars", "#swing", "#dropout"])
      await expect(frame.locator(id)).toBeVisible();
    await frame.locator("#dropout").selectOption("3-1");
    await expect(frame.locator("#tap")).toHaveText("Tap the beat");
    await frame.getByRole("button", { name: "Crash", exact: true }).tap();
    await expect(
      frame.locator('.lab-pad[data-row="9"][data-step="0"]'),
    ).toBeVisible();
  });
});

test("groove pads saves four bars as MIDI and as audio, only after the musician says Save", async ({
  page,
}) => {
  const frame = await openTemplate(page, "groove-pads", "Groove Pads");
  const dialog = page.getByTestId("confirm-dialog");
  await openAdvanced(frame);
  await frame.locator("#save-midi").click();
  await expect(dialog.getByRole("heading")).toHaveText(
    "Save Groove at 70 BPM.mid?",
  );
  await expect(dialog).toContainText("“Groove Pads” wants to save a MIDI file");
  await page.getByTestId("confirm-cancel").click();
  await expect(frame.locator("#save-status")).toHaveText("Not saved.");

  await page.waitForTimeout(2_100);
  await frame.locator("#save-midi").click();
  let download = page.waitForEvent("download");
  await page.getByTestId("confirm-ok").click();
  const midi = await download;
  expect(midi.suggestedFilename()).toBe("Groove at 70 BPM.mid");
  const midiBytes = readFileSync(await midi.path());
  expect(midiBytes.subarray(0, 4).toString("latin1")).toBe("MThd");
  await expect(frame.locator("#save-status")).toHaveText(
    "Saved Groove at 70 BPM.mid.",
  );

  await frame.locator("#save-wav").click();
  await expect(dialog.getByRole("heading")).toHaveText(
    "Save Groove at 70 BPM.wav?",
    { timeout: 20_000 },
  );
  download = page.waitForEvent("download");
  await page.getByTestId("confirm-ok").click();
  const wav = readFileSync(await (await download).path());
  expect(wav.subarray(0, 4).toString("latin1")).toBe("RIFF");
  expect(wav.subarray(8, 12).toString("latin1")).toBe("WAVE");
  // The whole groove is in it, not only its first moment: the fourth bar (from 10.3 s at 70 BPM) has sound.
  const byteRate = wav.readUInt32LE(28);
  expect(
    wav
      .subarray(44 + byteRate * 11, 44 + byteRate * 13)
      .some((byte) => byte !== 0),
  ).toBe(true);
});

test("groove pads has no horizontal overflow at 390px", async ({ page }) => {
  await noOverflowAt390(page, "groove-pads", "Groove Pads");
});

// ---------- Rhythm Reading ----------

test("rhythm reading first screen: Play, tempo, New rhythm and every choice", async ({
  page,
}) => {
  const frame = await firstScreen(
    page,
    "rhythm-reading",
    "Rhythm Reading",
    "lab-play-button button",
  );
  await expect(frame.locator("#new")).toBeInViewport();
  await expect(frame.locator("lab-tempo .lab-tempo-tap")).toHaveText(
    "Tap tempo",
  );
  // Every choice is in view, with no Settings to open.
  for (const id of ["#mode", "#level", "#input", "#strictness"])
    await expect(frame.locator(id)).toBeVisible();
  await expect(frame.locator("details")).toHaveCount(0);
  await expect(frame.locator("#pad")).toHaveText(
    "Tap the rhythm (Space, F or J)",
  );
  // First run starts at 70 BPM (16 December: every tool starts at 70 or less).
  await expect(frame.locator("lab-tempo input[type=range]")).toHaveValue("70");
  // Tapping before Play says what to do.
  await frame.locator("#pad").dispatchEvent("pointerdown");
  await expect(frame.locator("#last")).toHaveText("Press Play first.");
});

test("rhythm reading: a practice speed saved before version 8 becomes the tempo", async ({
  page,
}) => {
  const frame = await openTemplate(page, "rhythm-reading", "Rhythm Reading");
  await sandboxFrame(page).evaluate(
    "lab.save({ best: null, level: '2', bpm: 140, speed: '50', mode: 'practice', passage: 3, scan: 8, strictness: 'strict' })",
  );
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(frame.locator("lab-tempo input[type=range]")).toHaveValue("70");
  await expect(frame.locator("#level")).toHaveValue("2");
  await expect(frame.locator("#strictness")).toHaveValue("strict");
  await expect(frame.locator("#good-ms")).not.toHaveText("30");
});

test("rhythm reading: tap along through the warm-up bar, with a countdown to scoring", async ({
  page,
}) => {
  const frame = await openTemplate(page, "rhythm-reading", "Rhythm Reading");
  await expect(frame.locator("#phase")).toHaveText(
    "Press play and tap along. The first bar is a warm-up.",
  );
  const play = frame.locator("lab-play-button button");
  await expect(async () => {
    if ((await play.getAttribute("data-playing")) !== "true")
      await play.press("Enter");
    await expect(play).toHaveAttribute("data-playing", "true", {
      timeout: 1_000,
    });
  }).toPass();
  await expect(frame.locator("#phase")).toContainText("Scoring starts in", {
    timeout: 8_000,
  });
  await expect(frame.locator(".score-card")).toHaveClass(/warmup/);
  // A tap in the warm-up flashes the pad and says nothing.
  await frame.locator("#pad").dispatchEvent("pointerdown");
  await expect(frame.locator("#pad")).toHaveClass(/tap/);
  await expect(frame.locator("#last")).not.toContainText("Not yet");
  await expect(frame.locator("#phase")).toHaveText(/Your turn: bar 1/, {
    timeout: 12_000,
  });
  await expect(frame.locator(".score-card")).toHaveClass(/counting/);
  await play.press("Enter");
  await expect(frame.locator(".score-card")).not.toHaveClass(/counting/);
});

test("rhythm reading: a level picked during a practice run waits for the next rhythm (bug hunt batch 9)", async ({
  page,
}) => {
  const frame = await openTemplate(page, "rhythm-reading", "Rhythm Reading");
  const tool = sandboxFrame(page);
  await frame.locator("#level").selectOption("1");
  await tool.evaluate(() => {
    window.lab.clock.bpm = 200;
    window.lab.sound.unlock();
  });
  const abc = () => frame.locator("#staff").getAttribute("abc");
  const play = frame.locator("lab-play-button button");
  await play.press("Enter");
  await expect(frame.locator("#phase")).toHaveText(/Your turn: bar 1/, {
    timeout: 12_000,
  });
  const reading = await abc();
  await frame.locator("#level").selectOption("2");
  // The run plays on with the bar being read, and finishes by itself.
  await expect(play).toHaveAttribute("data-playing", "true");
  await expect(frame.locator("#phase")).toHaveText(/Your turn: bar 2/, {
    timeout: 6_000,
  });
  expect(await abc()).toBe(reading);
  await expect(play).toHaveAttribute("data-playing", "false", {
    timeout: 10_000,
  });
  expect(await abc()).toBe(reading);
  // The next run reads a new rhythm at the new level.
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "true");
  await expect.poll(abc).not.toBe(reading);
  await expect(frame.locator("#level")).toHaveValue("2");
  await play.press("Enter");
});

test("rhythm reading's one-take mode reads a seeded passage, plays it once and marks the notes", async ({
  page,
}) => {
  const frame = await openTemplate(page, "rhythm-reading", "Rhythm Reading");
  await frame.locator("#mode").selectOption("one-take");
  await expect(frame.locator("#play")).toBeHidden();
  await expect(frame.locator("#passage-score svg")).toBeVisible();
  const sandbox = sandboxFrame(page);
  // New passage gives another one; the same number always gives the same passage.
  const abc = await frame.locator("#passage-score").getAttribute("abc");
  await frame.locator("#new").press("Enter"); // a click can miss while the frame grows
  expect(await frame.locator("#passage-score").getAttribute("abc")).not.toBe(
    abc,
  );
  await sandbox.evaluate("passageNumber = 1; newPassage()");
  await expect(frame.locator("#passage-score")).toHaveAttribute("abc", abc!);

  await frame.locator("#scan").fill("1");
  await frame.locator("lab-tempo input[type=range]").fill("140");
  await frame.locator("#take").press("Enter"); // a click can miss while the frame grows
  await expect(frame.locator("#phase")).toHaveText("Read it: 1…");
  await expect(frame.locator("#phase")).toHaveText(/Bar 1 of 4/, {
    timeout: 6_000,
  });
  // Play the first note 15 ms late, then nothing: the beat carries on to the end.
  await expect
    .poll(() => sandbox.evaluate("expected.length"), { timeout: 4_000 })
    .toBeGreaterThan(0);
  await sandbox.evaluate("tap(expected[0].time + 0.015)");
  await expect(frame.locator("#last")).toHaveText("15 ms late");
  await expect(frame.locator("#phase")).toHaveText(/1 hits/, {
    timeout: 12_000,
  });
  await expect(frame.locator("#passage-score .lab-score-good")).not.toHaveCount(
    0,
  );
  await expect(frame.locator("#passage-score .lab-score-bad")).not.toHaveCount(
    0,
  );
  // Hear your timing plays the written rhythm with your notes over it.
  await sandbox.evaluate(
    `(() => { window.drums = []; const d = lab.sound.drum.bind(lab.sound); lab.sound.drum = (n, t, o) => { drums.push(n); d(n, t, o); }; })()`,
  );
  await frame.locator("#replay").click();
  await expect(frame.locator("#phase")).toHaveText(
    "Rim: what's written. Clap: what you played.",
  );
  const drums = (await sandbox.evaluate("drums")) as string[];
  expect(drums.filter((d) => d === "clap")).toHaveLength(1);
  expect(drums.filter((d) => d === "rim").length).toBe(
    await sandbox.evaluate("expected.length"),
  );
  // It stops when asked.
  await expect(frame.locator("#replay")).toHaveText("Stop");
  await frame.locator("#replay").click();
  await expect(frame.locator("#replay")).toHaveText("Hear your timing");
});

test("rhythm reading scores claps from the microphone", async ({ page }) => {
  const frame = await openTemplate(page, "rhythm-reading", "Rhythm Reading");
  await frame.locator("#input").selectOption("mic");
  await expect(page.getByTestId("listening")).toBeVisible();
  await frame.locator("lab-tempo input[type=range]").fill("120");
  // By keyboard: the listening sign above the tool can move it just as a mouse click lands.
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator("#phase")).toHaveText(/Your turn/, {
    timeout: 8_000,
  });
  // No taps: the fake microphone's bursts are the "claps".
  await expect(frame.locator("#last")).toHaveText(/ms|dead on|no note there/, {
    timeout: 6_000,
  });
});

test("rhythm reading: F and J tap as well as Space, never while typing in a field; the count-in clicks like the beat", async ({
  page,
}) => {
  const frame = await openTemplate(page, "rhythm-reading", "Rhythm Reading");
  const sandbox = sandboxFrame(page);
  expect(await sandbox.evaluate("lab.clock.countInClick")).toEqual({
    volume: 0.45,
  });
  for (const key of ["f", "j", "Space"]) {
    await sandbox.evaluate(() => {
      document.getElementById("last")!.textContent = "";
    });
    await frame.locator("#new").press(key); // a key with focus on a button still taps
    await expect(frame.locator("#last")).toHaveText("Press Play first.");
  }
  // In a field the keys type, and nothing taps.
  await sandbox.evaluate(() => {
    document.getElementById("last")!.textContent = "";
  });
  await frame.locator("lab-tempo .lab-tempo-number").press("f");
  await expect(frame.locator("#last")).toHaveText("");
});

test.describe("rhythm reading on a touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("the pad names no keys, and every label is 12 px or more", async ({
    page,
  }) => {
    const frame = await openTemplate(page, "rhythm-reading", "Rhythm Reading");
    await expect(frame.locator("#pad")).toHaveText("Tap the rhythm");
    const sizes = await sandboxFrame(page).evaluate(() =>
      [...document.querySelectorAll(".stats .lab-label, .tl-bar")].map((el) =>
        parseFloat(getComputedStyle(el).fontSize),
      ),
    );
    expect(sizes.length).toBeGreaterThan(4);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
  });
});

test("rhythm reading has no horizontal overflow at 390px", async ({ page }) => {
  await noOverflowAt390(page, "rhythm-reading", "Rhythm Reading");
});

test("polyrhythm: the count under the grid, and Speed up when clean raises the tempo after 4 clean cycles (pass 3 D3)", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "polyrhythm-trainer",
    "Polyrhythm Trainer",
  );
  const sandbox = sandboxFrame(page);
  await frame.locator("#ratio").selectOption("3:2");
  await expect(frame.locator("#counting")).toHaveText(
    "Count “1, 2-and, 3”: high plays each number, low plays 1 and 2-and.",
  );
  await frame.locator("#ratio").selectOption("4:3");
  await expect(frame.locator("#grid .cell")).toHaveCount(12);
  await expect(frame.locator("#counting")).toContainText("“1-a, 2-and, 3-e”");
  await frame.locator("#ratio").selectOption("3:2");
  await frame.locator("#listen-first").uncheck();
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
