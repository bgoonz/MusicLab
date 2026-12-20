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

/** The first screen of each tool: its Start must be visible without scrolling. */
const FIRST_SCREENS: { file: string; primary: string }[] = [
  // The Timing Trainer's Tempo switch and Offbeats (separate tools until 11 December 2026).
  { file: "gap-click-ramp:switch", primary: "#next" },
  { file: "trade-fours", primary: "#play button" },
  { file: "gap-click-ramp:offbeats", primary: "lab-play-button button" },
];

for (const { file, primary } of FIRST_SCREENS) {
  test(`${file}: the first screen shows Start without scrolling, Advanced closed, and fits a phone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const [name, mode] = file.split(":");
    await page.goto(`/templates/${name}`);
    const frame = toolFrame(page);
    if (mode) await choose(frame, mode);
    const target = frame.locator(primary);
    await expect(target).toBeVisible({ timeout: 15_000 });
    const box = (await target.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(800);
    await expect(frame.locator("details#advanced[open]")).toHaveCount(0);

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

interface Click {
  time: number;
  accent: boolean;
  sound: string;
}

/** Opens a public page; "slug:mode" then presses that mode of a merged tool (the Timing Trainer's). */
async function openMetronome(page: Page, entry: string) {
  const [slug, mode] = entry.split(":");
  await page.goto(`/practice/${slug}`);
  const view = toolFrame(page);
  if (mode) {
    const button = view.locator(`[data-switch="${mode}"]`);
    await button.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
  await expect(
    view.getByRole("group", { name: "Metronome settings" }),
  ).toBeEnabled();
  const iframe = await page.getByTestId("tool-iframe").elementHandle();
  const frame = (await iframe!.contentFrame())!;
  await frame.evaluate(() => {
    const recorded: Click[] = [];
    Object.assign(window, { metronomeClicks: recorded });
    const click = window.lab.sound.click;
    window.lab.sound.click = (time, options) => {
      if (time !== undefined)
        recorded.push({
          time,
          accent: options?.accent ?? false,
          sound: options?.sound ?? "beep",
        });
      click(time, options);
    };
  });
  return {
    view,
    clicks: () => frame.evaluate<Click[]>("window.metronomeClicks"),
  };
}

// Replaces the test of the same title in metronomes.spec.ts ("Tempo difference" is now "How far apart").
test("tempo switch shuffles three speeds, accepts retries, and leaves an aborted take unscored", async ({
  page,
}) => {
  const { view, clicks } = await openMetronome(
    page,
    "metronome-with-silent-bars:switch",
  );
  await expect(view.locator("#phase")).toHaveText("Ready to start");
  await view.getByLabel("Target tempo (BPM)").fill("185");
  await view.getByLabel("How far apart (± BPM)").fill("5");
  await view.getByLabel("Phrase length (bars)").fill("1");
  await view
    .getByRole("combobox", { name: /^Clicks/ })
    .selectOption("count-in");

  async function playAndRate(button: string, rating: string) {
    await view
      .getByRole("button", { name: button, exact: true })
      .press("Enter");
    const phase = view.locator("#phase");
    await expect(phase).toHaveText(/^How was \d+ BPM\?$/);
    const bpm = Number((await phase.textContent())?.match(/\d+/)?.[0]);
    await view
      .getByRole("button", { name: rating, exact: true })
      .press("Enter");
    return bpm;
  }

  const first = await playAndRate("Start attempt", "Clean");
  expect(await clicks()).toHaveLength(4);
  const retry = `Repeat ${first} BPM`;
  await view.getByRole("button", { name: retry, exact: true }).press("Enter");
  await view.getByRole("button", { name: "Stop attempt" }).press("Enter");
  await expect(view.locator("#phase")).toHaveText("Attempt stopped");
  expect(await playAndRate(retry, "Needs work")).toBe(first);
  const result = view
    .locator("#tempos div")
    .filter({ hasText: `${first} BPM` })
    .locator("dd");
  await expect(result).toHaveText("1 / 2");

  const second = await playAndRate("Next tempo", "Clean");
  const third = await playAndRate("Next tempo", "Clean");
  expect([first, second, third].sort()).toEqual([180, 185, 190]);
});

test("tempo switch: settings changed during a take apply from the next take (batch 9 step 2)", async ({
  page,
}) => {
  const { view, clicks } = await openMetronome(
    page,
    "metronome-with-silent-bars:switch",
  );
  await view.getByLabel("Target tempo (BPM)").fill("60");
  await view.getByLabel("How far apart (± BPM)").fill("5");
  await view.getByLabel("Phrase length (bars)").fill("1");
  await view
    .getByRole("combobox", { name: /^Clicks/ })
    .selectOption("count-in");
  await view
    .getByRole("button", { name: "Start attempt", exact: true })
    .press("Enter");
  await expect(view.locator("#phase")).toHaveText(/^Count-in/);
  // Mid-take: faster tempos, a longer phrase, clicks through it. The take keeps going as it started.
  await view.getByLabel("Target tempo (BPM)").fill("185");
  await view.getByLabel("Target tempo (BPM)").press("Tab");
  await view.getByLabel("Phrase length (bars)").fill("2");
  await view.getByLabel("Phrase length (bars)").press("Tab");
  await view
    .getByRole("combobox", { name: /^Clicks/ })
    .selectOption("throughout");
  await expect(
    view.getByRole("button", { name: "Stop attempt", exact: true }),
  ).toBeVisible();
  await expect(view.locator("#tempos dt")).toHaveText([
    "180 BPM",
    "185 BPM",
    "190 BPM",
  ]);
  await expect(view.locator("#phase")).toHaveText(
    /^How was (55|60|65) BPM\?$/,
    { timeout: 15_000 },
  );
  expect(await clicks()).toHaveLength(4); // the count-in only, one bar
  await view.getByRole("button", { name: "Clean", exact: true }).press("Enter");
  // The old tempo isn't offered again; the next take uses the new settings.
  await expect(view.locator("#retry")).toBeHidden();
  await view
    .getByRole("button", { name: "Start attempt", exact: true })
    .press("Enter");
  await expect(view.locator("#phase")).toHaveText(
    /^How was (180|185|190) BPM\?$/,
    { timeout: 10_000 },
  );
  // Count-in, then clicks through both bars of the phrase.
  expect(await clicks()).toHaveLength(4 + 4 + 8);
});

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
    "It plays 1 bar, starting on C. You play it back.",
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
  await play.click();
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

test("trade fours: an 8-bar passage is eight bars of call", async ({ page }) => {
  const frame = await openTemplate(page, "trade-fours");
  const play = frame.locator("#play button");
  await frame.locator("#bars").selectOption("8");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await play.press("Enter");
  await expect(frame.locator("#what")).toHaveText("Listen", { timeout: 10_000 });
  await expect(frame.locator("#detail")).toHaveText("Bar 1 of 8");
  expect(await sandboxFrame(page).evaluate("phrase.beats")).toBe(32);
  await play.press("Enter");
  await expect(play).toHaveAccessibleName("Start");
});

test("trade fours: the difficulty changes from the next call, playing on (batch 9)", async ({
  page,
}) => {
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
  await expect(frame.locator("#what")).not.toHaveText("Your turn: tap it back", {
    timeout: 10_000,
  });
  await expect(frame.locator("#what")).toHaveText("Your turn: tap it back", {
    timeout: 10_000,
  });
  expect(await sandboxFrame(page).evaluate("lab.clock.running")).toBe(true);
  await play.click();
  await expect(play).toHaveAccessibleName("Start");
});
