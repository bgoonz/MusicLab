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

/** The first screen of each tool: its Start must be visible without scrolling. */
const FIRST_SCREENS: { file: string; primary: string }[] = [
  { file: "metric-modulation-metronome", primary: "lab-play-button button" },
  { file: "tempo-switch-practice", primary: "#next" },
  { file: "trade-fours", primary: "#play button" },
  { file: "practice-timer", primary: "#start" },
  { file: "offbeat-click-ladder", primary: "lab-play-button button" },
];

for (const { file, primary } of FIRST_SCREENS) {
  test(`${file}: the first screen shows Start without scrolling, Advanced closed, and fits a phone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/templates/${file}`);
    const frame = toolFrame(page);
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

test("metric modulation explains the change in plain words and keeps the guide clicks under Advanced", async ({
  page,
}) => {
  const frame = await openTemplate(page, "metric-modulation-metronome");
  await expect(frame.locator("#relationship")).toHaveText(
    "The new beat lasts 1½ old beats (a dotted quarter), so 90 BPM becomes 60.",
  );
  await frame.getByLabel("New beat length").selectOption("eighth");
  await expect(frame.locator("#relationship")).toHaveText(
    "The new beat lasts half an old beat (an eighth note), so 90 BPM becomes 180.",
  );
  // Three settings in view; the guide is under Advanced, closed.
  await expect(frame.locator("#settings").getByRole("spinbutton")).toHaveCount(
    2,
  );
  await expect(frame.locator("#settings").getByRole("combobox")).toHaveCount(1);
  await expect(frame.locator("#guide")).toBeHidden();
  await frame.locator("#advanced summary").press("Enter");
  await expect(
    frame.getByLabel("Guide clicks before the change"),
  ).toBeEnabled();
  await frame.getByLabel("Guide clicks before the change").selectOption("off");
  // While it plays the tempo settings are locked, and the guide stays open to change (batch 9).
  // (Enter, not a click: the frame is still growing after Advanced opened.)
  await frame.getByRole("button", { name: "Play" }).press("Enter");
  await expect(frame.getByLabel("New beat length")).toBeDisabled();
  await expect(
    frame.getByLabel("Guide clicks before the change"),
  ).toBeEnabled();
  await frame.getByRole("button", { name: "Stop" }).press("Enter");
  await expect(
    frame.getByLabel("Guide clicks before the change"),
  ).toBeEnabled();
});

interface Click {
  time: number;
  accent: boolean;
  sound: string;
}

async function openMetronome(page: Page, slug: string) {
  await page.goto(`/practice/${slug}`);
  const view = toolFrame(page);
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
  const { view, clicks } = await openMetronome(page, "tempo-switch-practice");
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
  const { view, clicks } = await openMetronome(page, "tempo-switch-practice");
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

test("trade fours: Start in words, three settings in view, and one trade counted as one", async ({
  page,
}) => {
  const frame = await openTemplate(page, "trade-fours");
  const play = frame.locator("#play button");
  // The label is shown as text beside the icon (drawn from the button's name).
  const shown = () =>
    play.evaluate((button) => getComputedStyle(button, "::after").content);
  await expect(play).toHaveAccessibleName("Start");
  expect(await shown()).toBe('"Start"');
  await expect(frame.locator("#what")).toHaveText("Press Start");
  // Mode, length and input in view; sound choices under Advanced; no empty Trades card.
  for (const id of ["#mode", "#bars", "#input"])
    await expect(frame.locator(id)).toBeVisible();
  for (const id of ["#level", "#groove", "#call"])
    await expect(frame.locator(id)).toBeHidden();
  await expect(frame.locator(".trades")).toBeHidden();
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.getByLabel("Bandmate plays")).toBeVisible();

  await frame.locator("lab-tempo input[type=range]").fill("160");
  await play.click();
  await expect(play).toHaveAccessibleName("Stop");
  expect(await shown()).toBe('"Stop"');
  await expect(frame.locator("#what")).toHaveText("Echo it", {
    timeout: 10_000,
  });
  await sandboxFrame(page).evaluate(
    "for (const e of expected.filter((e) => e.pass === 0)) tap(e.time + 0.02)",
  );
  await expect(frame.locator("#trades li")).toHaveCount(1, { timeout: 6_000 });
  await expect(frame.locator(".trades")).toBeVisible();
  await play.click();
  await expect(frame.locator("#detail")).toHaveText("1 trade so far");
  await expect(play).toHaveAccessibleName("Start");
});

test("trade fours: the rhythms' level changes from the next call, playing on (batch 9)", async ({
  page,
}) => {
  const frame = await openTemplate(page, "trade-fours");
  const play = frame.locator("#play button");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#level").selectOption("1");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  await play.click();
  await expect(frame.locator("#what")).toHaveText("Echo it", {
    timeout: 10_000,
  });
  await frame.locator("#level").selectOption("3");
  await expect(play).toHaveAccessibleName("Stop");
  expect(await sandboxFrame(page).evaluate("lab.clock.running")).toBe(true);
  // The next call comes, from the new level's cells (makePhrase reads it each time).
  await expect(frame.locator("#what")).not.toHaveText("Echo it", {
    timeout: 10_000,
  });
  await expect(frame.locator("#what")).toHaveText("Echo it", {
    timeout: 10_000,
  });
  expect(await sandboxFrame(page).evaluate("lab.clock.running")).toBe(true);
  await play.click();
  await expect(play).toHaveAccessibleName("Start");
});

test("the practice timer names its reset, shows it only when there's something to reset, and turns check-ins off by default", async ({
  page,
}) => {
  const frame = await openTemplate(page, "practice-timer");
  await expect(frame.locator("#reset")).toBeHidden();
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.getByLabel("Check-in chime")).toHaveValue("0");
  await expect(
    frame.getByLabel("Check-in chime").locator("option:checked"),
  ).toHaveText("Off");
  await frame.getByLabel("Check-in chime").selectOption("5");

  // Presses by keyboard: the frame can move under a mouse click while the tool resizes.
  await frame.locator("#start").press("Enter");
  await expect(
    frame.getByRole("button", { name: "Reset timer" }),
  ).toBeVisible();
  await expect(frame.locator("#time")).toHaveText(/9:5\d/, { timeout: 4_000 });
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#start")).toHaveText("Resume");
  await frame.getByRole("button", { name: "Reset timer" }).press("Enter");
  await expect(frame.locator("#time")).toHaveText("10:00");
  await expect(frame.locator("#start")).toHaveText("Start");
  await expect(frame.locator("#reset")).toBeHidden();
});
