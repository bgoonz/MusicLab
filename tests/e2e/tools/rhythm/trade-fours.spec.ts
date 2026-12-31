import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// Trade Fours (templates/trade-fours.html). Gathered from friction-timing.spec.ts on 20 December 2026; its
// first screen (Start in view, sideways scrolling) is in usability.spec.ts and phone-fit.spec.ts.

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Opens a template in the workshop and waits for it to run. */
async function openTemplate(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

test("trade fours: Start in words, every choice in view, and one trade counted as one", async ({
  page,
}) => {
  const frame = await openTemplate(page, "trade-fours");
  const play = frame.locator("#play button");
  await expect(play).toHaveAccessibleName("Start");
  await expect(play.locator(".lab-play-text")).toHaveText("Start");
  await expect(frame.locator("#what")).toHaveText("Press Start");
  await expect(frame.locator("#detail")).toHaveText(
    "It plays 1 bar. You tap it back.",
  );
  // Every choice is in view, with no Settings to open.
  for (const id of ["#mode", "#level", "#bars", "#groove", "#input"])
    await expect(frame.locator(id)).toBeVisible();
  await expect(frame.locator("details")).toHaveCount(0);
  await expect(frame.locator("#level option")).toHaveText([
    "Easy",
    "Medium",
    "Hard",
    "Very hard",
  ]);
  await expect(frame.locator("#bars option")).toHaveText([
    "1 bar",
    "2 bars",
    "4 bars",
    "8 bars",
  ]);
  // The results keep their place from the start, so nothing moves when they come.
  await expect(frame.locator("#total")).toHaveText("Results");
  await expect(frame.locator("#replay")).toBeDisabled();

  await frame.locator("lab-tempo input[type=range]").fill("160");
  await play.press("Enter");
  await expect(play).toHaveAccessibleName("Stop");
  await expect(play.locator(".lab-play-text")).toHaveText("Stop");
  await expect(frame.locator("#what")).toHaveText("Your turn: tap it back", {
    timeout: 10_000,
  });
  await sandboxFrame(page).evaluate(
    "for (const e of expected.filter((e) => e.pass === 0)) tap(e.time + 0.02)",
  );
  await expect(frame.locator("#trades li")).toHaveCount(1, { timeout: 6_000 });
  await play.press("Enter");
  await expect(frame.locator("#total")).toHaveText(/^1 trade, average \d+$/);
  await expect(frame.locator("#what")).toHaveText("Press Start");
  await expect(play).toHaveAccessibleName("Start");
});

test("trade fours: Echo the notes starts every phrase on the same note and scores the notes played back", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    // Requests to the app's API fail in tests (no Worker runs); only the tool's own errors count.
    if (
      message.type() === "error" &&
      !message.text().startsWith("Failed to load resource")
    )
      errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const frame = await openTemplate(page, "trade-fours");
  const rhythm = frame.getByRole("button", { name: "Echo the rhythm" });
  const notes = frame.getByRole("button", { name: "Echo the notes" });
  await expect(rhythm).toBeVisible();
  await expect(notes).toBeVisible();
  await expect(rhythm).toHaveAttribute("aria-pressed", "true");
  // The app's microphone itself stays off in this test.
  await sandboxFrame(page).evaluate(
    "lab.mic.start = async () => {}; window.micStops = 0; lab.mic.stop = () => { window.micStops += 1; }",
  );
  await notes.press("Enter");
  await expect(notes).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#detail")).toHaveText(
    "It plays 1 bar, starting on concert C. You play it back.",
  );
  await expect(frame.getByLabel("Starting note")).toBeVisible();
  await expect(frame.locator("#heard")).toBeVisible();
  await expect(frame.locator("#pad")).toBeHidden();
  await frame.locator("lab-tempo input[type=range]").fill("160");
  const play = frame.locator("#play button");
  await play.press("Enter");
  await expect(frame.locator("#what")).toHaveText("Your turn: play it back", {
    timeout: 10_000,
  });
  // The bandmate's phrase started on C; play it back an octave low, as a cello might.
  const first = (await sandboxFrame(page).evaluate(
    "melodies[0][0].note",
  )) as string;
  expect(first).toMatch(/^C\d$/);
  await sandboxFrame(page).evaluate(
    "for (const n of melodies[0]) heardNotes.push({ midi: n.midi - 12, time: n.time + 0.03 })",
  );
  await expect(frame.locator("#trades li").first()).toContainText("Got it", {
    timeout: 8_000,
  });
  await play.press("Enter");
  await expect(play).toHaveAccessibleName("Start");
  // A second run numbers its trades from 1 again; its first trade is scored too (bug hunt, 15 December).
  await play.press("Enter");
  await expect(frame.locator("#what")).toHaveText("Your turn: play it back", {
    timeout: 10_000,
  });
  await sandboxFrame(page).evaluate(
    "for (const n of melodies[0]) heardNotes.push({ midi: n.midi, time: n.time + 0.03 })",
  );
  await expect(
    frame.locator("#trades li").filter({ hasText: "Got it" }),
  ).toHaveCount(2, { timeout: 8_000 });
  await play.press("Enter");
  // Back to tapping: the pad returns and Echo is still the mode.
  await sandboxFrame(page).evaluate("window.micStops = 0");
  await rhythm.press("Enter");
  await expect(frame.locator("#pad")).toBeVisible();
  expect(await sandboxFrame(page).evaluate("live.mode")).toBe("echo");
  // Nothing listens while tapping the pad, so the microphone is let go.
  expect(await sandboxFrame(page).evaluate("window.micStops")).toBe(1);
  expect(errors).toEqual([]);
});

test("trade fours: mode and length changed while it plays start with the next call, and the trade played is scored as it was (bug hunt batch 9)", async ({
  page,
}) => {
  const frame = await openTemplate(page, "trade-fours");
  const tool = sandboxFrame(page);
  const play = frame.locator("#play button");
  await frame.locator("#bars").selectOption("1");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await play.press("Enter");
  await expect(frame.locator("#what")).toHaveText("Your turn: tap it back", {
    timeout: 10_000,
  });
  expect(await tool.evaluate("current")).toBe(0);
  // Echo the first phrase exactly, then ask for 2-bar answers.
  await tool.evaluate(
    "for (const e of expected.filter((e) => e.pass === 0)) tap(e.time + 0.02)",
  );
  await frame.getByRole("button", { name: "Your own answer" }).press("Enter");
  await frame.locator("#bars").selectOption("2");
  await expect(play).toHaveAccessibleName("Stop");
  expect(
    await tool.evaluate("[lab.clock.running, live.mode, live.bars]"),
  ).toEqual([true, "echo", 1]);
  // The next call is trade 2, in the new settings; trade 1 was scored as an echo.
  await expect(frame.locator("#what")).toHaveText("Your turn: answer it", {
    timeout: 10_000,
  });
  await expect(frame.locator("#detail")).toHaveText("Bar 1 of 2");
  expect(await tool.evaluate("current")).toBe(1);
  expect(await tool.evaluate("[live.mode, live.bars, phrase.beats]")).toEqual([
    "answer",
    2,
    8,
  ]);
  await expect(frame.locator("#trades li")).toHaveCount(1, { timeout: 6_000 });
  await expect(frame.locator("#trades li").first()).toContainText(
    /Trade 1.*\d+ of \d+ notes/,
  );
  // Each trade's answer starts after its call: two bars of call, then two of answer.
  const passes = (await tool.evaluate(
    "[...new Set(expected.map((e) => e.pass))]",
  )) as number[];
  expect(passes).toEqual([0, 1]);
  await play.click();
  await expect(play).toHaveAccessibleName("Start");
});

test("trade fours: the microphone opens before the count-in, and Stop meanwhile starts nothing", async ({
  page,
}) => {
  const frame = await openTemplate(page, "trade-fours");
  const tool = sandboxFrame(page);
  const play = frame.locator("#play button");
  // Stands in for the app: lab.mic.start() resolves when the test says so (the sound check takes seconds).
  await tool.evaluate(
    "window.asked = 0; lab.mic.stop = async () => {}; lab.mic.start = () => new Promise((resolve, reject) => { window.asked += 1; window.micReady = resolve; window.micRefused = reject; })",
  );
  await frame.locator("#input").selectOption("mic");
  await expect(frame.locator("#pad")).toHaveText("Clap or play");
  expect(await tool.evaluate("window.asked")).toBe(0); // asked for by Start

  // Stop while it opens: the late answer starts nothing.
  await play.press("Enter");
  await expect(play).toHaveAccessibleName("Stop");
  await expect(frame.locator("#what")).toHaveText("One moment");
  expect(await tool.evaluate("lab.clock.running")).toBe(false);
  await play.press("Enter");
  await expect(play).toHaveAccessibleName("Start");
  await tool.evaluate("window.micReady()");
  await page.waitForTimeout(300);
  expect(await tool.evaluate("lab.clock.running")).toBe(false);
  await expect(frame.locator("#what")).toHaveText("Press Start");

  // Refused: it says why, and Start is Start again.
  await play.press("Enter");
  await tool.evaluate("window.micRefused(new Error('The microphone is off.'))");
  await expect(frame.locator("#detail")).toHaveText("The microphone is off.");
  await expect(play).toHaveAccessibleName("Start");
  expect(await tool.evaluate("lab.clock.running")).toBe(false);

  // Ready: the count-in comes only then.
  await play.press("Enter");
  await tool.evaluate("window.micReady()");
  await expect(frame.locator("#what")).toHaveText("Get ready", {
    timeout: 10_000,
  });
  await expect(play).toHaveAccessibleName("Stop");
  await play.press("Enter");
  await expect(play).toHaveAccessibleName("Start");
});

test("trade fours: what was saved before version 10 still opens", async ({
  page,
}) => {
  await openTemplate(page, "trade-fours");
  await sandboxFrame(page).evaluate(
    "lab.save({ mode: 'answer', bars: '4', level: '4', groove: 'funk', call: 'drums', startNote: 'G', strictness: 'lenient', bpm: 90 })",
  );
  await page.waitForTimeout(1_000);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(
    frame.getByRole("button", { name: "Your own answer" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#detail")).toHaveText(
    "It plays 4 bars. You answer with your own rhythm.",
  );
  await expect(frame.locator("#level")).toHaveValue("4");
  await expect(frame.locator("#groove")).toHaveValue("funk");
  await expect(frame.locator("#input")).toHaveValue("tap");
});

test("trade fours: the difficulty changes from the next call, playing on (batch 9); an 8-bar passage is eight bars of call", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const frame = await openTemplate(page, "trade-fours");
  const play = frame.locator("#play button");
  await frame.locator("#level").selectOption("1");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await expect(play).toBeEnabled();
  await play.press("Enter");
  await expect(frame.locator("#what")).toHaveText("Your turn: tap it back", {
    timeout: 10_000,
  });
  await frame.locator("#level").selectOption("4");
  await expect(play).toHaveAccessibleName("Stop");
  expect(await sandboxFrame(page).evaluate("lab.clock.running")).toBe(true);
  // The next call comes, from the new level's cells (makePhrase reads it each time).
  await expect(frame.locator("#what")).not.toHaveText(
    "Your turn: tap it back",
    {
      timeout: 10_000,
    },
  );
  await expect(frame.locator("#what")).toHaveText("Your turn: tap it back", {
    timeout: 10_000,
  });
  expect(await sandboxFrame(page).evaluate("lab.clock.running")).toBe(true);
  await play.click();
  await expect(play).toHaveAccessibleName("Start");

  // An 8-bar passage is eight bars of call.
  await frame.locator("#bars").selectOption("8");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await play.press("Enter");
  await expect(frame.locator("#what")).toHaveText("Listen", {
    timeout: 10_000,
  });
  await expect(frame.locator("#detail")).toHaveText("Bar 1 of 8");
  expect(await sandboxFrame(page).evaluate("phrase.beats")).toBe(32);
  await play.press("Enter");
  await expect(play).toHaveAccessibleName("Start");
});
