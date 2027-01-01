import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// Rhythm Reading (templates/rhythm-reading.html, public at /practice/rhythm-reading-practice). Gathered on
// 20 December 2026 from friction-rhythm.spec.ts (the friction pass on the rhythm tools: one primary action on
// the first screen and the flows that changed) and ux-batch-2.spec.ts.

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

test("rhythm reading first screen: Play, tempo, New rhythm and every choice; F and J tap as well as Space, never while typing in a field; the count-in clicks like the beat", async ({
  page,
}) => {
  const frame = await firstScreen(page, "rhythm-reading", "Rhythm Reading");
  // New rhythm is on the first screen with Play (usability.spec.ts checks Play).
  await expect(frame.locator("#new")).toBeInViewport();
  await expect(frame.locator("lab-tempo .lab-tempo-tap")).toHaveText(
    "Tap tempo",
  );
  // Every choice is in view, with no Settings to open.
  for (const id of ["#mode", "#level", "#input", "#strictness"])
    await expect(frame.locator(id)).toBeVisible();
  await expect(frame.locator("details#advanced")).toHaveCount(0);
  await expect(frame.locator("#pad")).toHaveText(
    "Tap the rhythm (Space, F or J)",
  );
  // Tapping before Play says what to do.
  await frame.locator("#pad").dispatchEvent("pointerdown");
  await expect(frame.locator("#last")).toHaveText("Press Play first.");

  // F and J tap as well as Space; the count-in clicks like the beat.
  const sandbox = sandboxFrame(page);
  expect(await sandbox.evaluate("lab.clock.countInClick")).toEqual({
    volume: 0.45,
  });
  const forget = () =>
    sandbox.evaluate(() => {
      document.getElementById("last")!.textContent = "";
    });
  for (const key of ["f", "j"]) {
    await forget();
    await frame.locator("#new").press(key); // a letter with focus on a button still taps
    await expect(frame.locator("#last")).toHaveText("Press Play first.");
  }
  // Space presses the button it is on until something plays, as everywhere; on none, it taps.
  await forget();
  await frame.locator("#new").press("Space");
  await expect(frame.locator("#last")).toHaveText("");
  await sandbox.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("Space");
  await expect(frame.locator("#last")).toHaveText("Press Play first.");
  // In a field the keys type, and nothing taps.
  await sandbox.evaluate(() => {
    document.getElementById("last")!.textContent = "";
  });
  await frame.locator("lab-tempo .lab-tempo-number").press("f");
  await expect(frame.locator("#last")).toHaveText("");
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

test("rhythm reading: tap along through the warm-up bar, with a countdown to scoring; a level picked during a practice run waits for the next rhythm (bug hunt batch 9)", async ({
  page,
}) => {
  test.setTimeout(60_000);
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

  // A level picked during a practice run waits for the next rhythm.
  const tool = sandboxFrame(page);
  await frame.locator("#level").selectOption("1");
  await tool.evaluate(() => {
    window.lab.clock.bpm = 200;
    window.lab.sound.unlock();
  });
  const abc = () => frame.locator("#staff").getAttribute("abc");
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
  // Play the first note 15 ms late (close enough: no figure), then nothing: the beat carries on to the end.
  await expect
    .poll(() => sandbox.evaluate("expected.length"), { timeout: 4_000 })
    .toBeGreaterThan(0);
  await sandbox.evaluate("tap(expected[0].time + 0.015)");
  await expect(frame.locator("#last")).toHaveText("You got it");
  await expect(frame.locator("#phase")).toHaveText(/1 hit, /, {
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
  // So does a new passage: what sounds is the last one's.
  await frame.locator("#replay").click();
  await expect(frame.locator("#replay")).toHaveText("Stop");
  await frame.locator("#new").click();
  await expect(frame.locator("#replay")).toHaveText("Hear your timing");
});

test("rhythm reading: the latest take stays on screen, earlier ones fold into their own row, and the tool keeps its height", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openTemplate(page, "rhythm-reading", "Rhythm Reading");
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(() => {
    window.lab.clock.bpm = 220;
  });
  const play = frame.locator("lab-play-button button");
  const height = () =>
    sandbox.evaluate(
      () => document.querySelector(".rhythm")!.getBoundingClientRect().height,
    );
  const before = await height();
  /** One take: the first note close to its line, then nothing. */
  const take = async () => {
    await play.press("Enter");
    await expect(frame.locator("#phase")).toHaveText(/Your turn: bar 1/, {
      timeout: 12_000,
    });
    // A bar that opens with a rest has its first note a moment later.
    await expect
      .poll(() => sandbox.evaluate("expected.length"), { timeout: 4_000 })
      .toBeGreaterThan(0);
    await sandbox.evaluate("tap(expected[0].time + 0.01)");
    expect(await height()).toBe(before);
    await expect(play).toHaveAttribute("data-playing", "false", {
      timeout: 12_000,
    });
  };
  await expect(frame.locator("#earlier-count")).toHaveText("–");
  await take();
  // The take just played is the chart on screen; nothing is folded yet.
  await expect(frame.locator("#timeline .tl-dot.good")).toHaveCount(1);
  await expect(frame.locator("#takes li")).toHaveCount(0);
  await take();
  await expect(frame.locator("#timeline .tl-dot.good")).toHaveCount(1);
  await expect(frame.locator("#earlier-count")).toHaveText("1");
  expect(await height()).toBe(before);
  // Take 1 opens from its row, with its own chart.
  await frame.locator("#earlier > summary").press("Enter");
  const first = frame.locator("#takes li").first();
  await expect(first.locator("summary")).toHaveText(
    /^Take 1: score \d+, 220 BPM$/,
  );
  await expect(first.locator(".tl-dot.good")).toBeHidden();
  await first.locator("summary").press("Enter");
  await expect(first.locator(".tl-dot.good")).toBeVisible();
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
  await expect(frame.locator("#last")).toHaveText(
    /ms|You got it|no note there/,
    {
      timeout: 6_000,
    },
  );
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

test("a tempo typed into rhythm-reading-practice is still there after a reload", async ({
  page,
}) => {
  await page.goto(`/practice/rhythm-reading-practice`);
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
