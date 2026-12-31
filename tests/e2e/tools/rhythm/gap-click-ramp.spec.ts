import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

// The Timing Trainer (templates/gap-click-ramp.html, public at /practice/metronome-with-silent-bars): silent
// bars, Offbeats and Tempo switch, one mode each. Gathered on 20 December 2026 from merge-gap-click-ramp,
// merge-round-2, friction-timing and ux-batch-2.

type Frame = ReturnType<typeof toolFrame>;

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Open the Advanced section (retrying, in case the tool was still starting when first clicked). */
async function openAdvanced(frame: Frame) {
  const details = frame.locator("#advanced");
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
}

/**
 * Press Play and make sure the clock started. On a busy machine audio sometimes fails to start on
 * the first press (the clock then stops itself), so press again in that case, never while running.
 */
async function start(page: Page, frame: Frame) {
  const play = frame.locator("lab-play-button button");
  await expect(async () => {
    if (!(await sandboxFrame(page).evaluate("lab.clock.running")))
      await play.click();
    await expect(play).toHaveAttribute("data-playing", "true", {
      timeout: 1_500,
    });
  }).toPass();
}

/** Every result the tool reports, as the host page receives it. */
async function collectResults(page: Page) {
  await page.addInitScript(() => {
    const results: unknown[] = [];
    (window as unknown as { results: unknown[] }).results = results;
    window.addEventListener("message", ({ data }) => {
      if (data?.type === "result") results.push(data.result);
    });
  });
}

async function openGapClick(page: Page) {
  await page.goto("/templates/gap-click-ramp/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Timing Trainer",
  );
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Opens a template in the workshop and waits for it to run. */
async function open(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

/** The mode switch's button for `mode`. */
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);

async function choose(page: Page, mode: string) {
  await modeButton(page, mode).press("Enter");
  await expect(modeButton(page, mode)).toHaveAttribute("aria-pressed", "true");
}

/** Settings as a shared link carries them (tool/settings-link.ts), the way the old addresses redirect. */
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

// ---------- Silent bars (the default mode) ----------

test("the silent-bar metronome opens on Play, tempo and a Tap the beat pad, with the rest under Advanced; tempo goes down to 30 BPM, and a phone shows no empty band under the pad before Play (pass 3 D3)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/practice/metronome-with-silent-bars");
  const frame = toolFrame(page);
  const play = frame.locator("lab-play-button button");
  await expect(play).toBeInViewport({ ratio: 1 });
  await expect(frame.getByRole("button", { name: "Tap tempo" })).toBeVisible();
  const pad = frame.locator("#pad");
  await expect(pad).toHaveText("Tap the beat: press Play first");
  await expect(pad).toBeDisabled();
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  await expect(frame.locator("#on")).toBeHidden();
  await expect(frame.locator("#results")).toBeHidden();
  // The microphone stays closed until it's chosen.
  expect(await sandboxFrame(page).evaluate("lab.mic.active")).toBe(false);

  await start(page, frame);
  await expect(play).toHaveAttribute("data-playing", "true");
  await expect(pad).toHaveText("Tap the beat (Space)");
  await expect(pad).toBeEnabled();
  await play.click();
  await expect(pad).toBeDisabled();

  // Down to 30 BPM, and the room for the result is kept from the start.
  const sandbox = sandboxFrame(page);
  await frame.locator("lab-tempo input[type=range]").fill("30");
  expect(await sandbox.evaluate("lab.clock.bpm")).toBe(30);
  const stackHeight = () =>
    sandbox.evaluate(
      "document.querySelector('.ramp > .lab-stack').getBoundingClientRect().height",
    ) as Promise<number>;
  // U7 versus D3 (orchestrator, 18 December 2026): the room for the verdict and chart is kept from the start,
  // so Play pushes nothing (U7: nothing moves on Start), and before the first result it shows an empty chart
  // that says the result goes there, not an empty band (D3). The real chart stays hidden until a result.
  expect(await stackHeight()).toBeGreaterThanOrEqual(172);
  await expect(frame.locator(".results-waiting .chart")).toBeVisible();
  await expect(frame.locator(".results-waiting")).toContainText(
    "Your timing through the silent bars shows here.",
  );
  await expect(frame.locator("#results")).toBeHidden();
  await start(page, frame);
  expect(await stackHeight()).toBeGreaterThanOrEqual(172);
});

test("the metronome clock runs and counts in, the count-in can be turned off under Advanced, and Space taps the beat while playing", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const frame = await openGapClick(page);
  const sandbox = sandboxFrame(page);
  const play = frame.locator("lab-play-button button");
  await start(page, frame);
  await expect(play).toHaveAttribute("data-playing", "true");
  await expect(frame.locator("#state")).toHaveText(/Count-in|Bar \d/);
  await expect(frame.locator("#state")).toHaveText(/Bar \d of 2/, {
    timeout: 6_000,
  });
  await expect(frame.locator("lab-beats .lab-beat.on")).toHaveCount(1);
  await play.click();
  await expect(play).toHaveAttribute("data-playing", "false");
  await expect(frame.locator("#state")).toHaveText(/Press play/);

  // The count-in can be turned off under Advanced.
  await openAdvanced(frame);
  await frame.locator("#countIn").selectOption("0");
  await expect(frame.locator("#state")).toHaveText("Press play.");
  await start(page, frame);
  await expect(frame.locator("#state")).toHaveText(/Bar \d of 2/);
  await expect(frame.locator("#state")).not.toHaveText(/Count-in/);

  // Space taps the beat while playing.
  await start(page, frame);
  await expect
    .poll(() => sandbox.evaluate("cycleBeats.length"), {
      timeout: 10_000,
      intervals: [20],
    })
    .toBeGreaterThanOrEqual(1);
  await frame.locator("#pad").press("Space");
  await expect.poll(() => sandbox.evaluate("played.length")).toBe(1);
  await expect(play).toHaveAttribute("data-playing", "true");
});

// Adapted from exposure.spec.ts: the settings now sit under Advanced.
test("the public gap click reports practice only after playback and a complete silent-bar cycle", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.addEventListener("message", ({ source, data }) => {
      const frame = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      );
      if (source !== frame?.contentWindow || data?.type !== "result") return;
      const mark = data.result.measurements?.["silent-bar cycle"];
      if (mark === 0 || mark === 1)
        document.documentElement.setAttribute(
          `data-gap-milestone-${mark}`,
          "seen",
        );
    });
  });
  await page.goto(
    "/practice/metronome-with-silent-bars?utm_source=qa&utm_medium=owned&utm_campaign=exposure_preflight",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/practice\/metronome-with-silent-bars$/,
  );
  const root = page.locator("html");
  const frame = toolFrame(page);
  const state = frame.locator("#state");
  const play = frame.locator("lab-play-button button");
  await expect(play).toBeInViewport({ ratio: 1 });
  // On a phone, Advanced waits in the Settings panel (the app's Settings button), not under the tool.
  const settings = page.getByTestId("tool-panel");
  const inSettings = async (change: () => Promise<void>) => {
    await settings.click();
    await expect(settings).toHaveAttribute("aria-expanded", "true");
    await change();
    // From the keyboard: the page under the panel keeps reflowing while the metronome runs.
    await frame.getByRole("button", { name: "Done" }).press("Enter");
    await expect(settings).toHaveAttribute("aria-expanded", "false");
  };
  await inSettings(async () => {
    await expect(frame.locator("#on input")).toHaveValue("2");
    await expect(frame.locator("#off input")).toHaveValue("2");
    await expect(frame.locator("#step input")).toHaveValue("0");
    await expect(root).not.toHaveAttribute("data-gap-milestone-0", "seen");
    await frame.locator("#on input[type=range]").fill("1");
    await frame.locator("#off input[type=range]").fill("3");
  });
  await frame.locator("lab-tempo input[type=range]").fill("210");
  await start(page, frame);
  await expect(root).toHaveAttribute("data-gap-milestone-0", "seen");
  await expect(state).toHaveText("Silent: keep the pulse going");
  await play.click();
  await expect(state).toHaveText(/Press play/);
  await expect(root).not.toHaveAttribute("data-gap-milestone-1", "seen");

  await start(page, frame);
  await expect(state).toHaveText("Silent: keep the pulse going");
  await inSettings(() => frame.locator("#off input[type=range]").fill("0"));
  await expect(state).toHaveText("Bar 1 of 1");
  await play.click();
  await expect(root).not.toHaveAttribute("data-gap-milestone-1", "seen");

  await inSettings(() => frame.locator("#step input[type=range]").fill("2"));
  await start(page, frame);
  // With no silent bars the ramp can advance a cycle, but that is not an activation.
  await expect(frame.locator("lab-tempo .lab-tempo-number")).toHaveValue("212");
  await play.click();
  await expect(root).not.toHaveAttribute("data-gap-milestone-1", "seen");

  await inSettings(async () => {
    await frame.locator("#off input[type=range]").fill("1");
    await frame.locator("#step input[type=range]").fill("0");
  });
  await start(page, frame);
  await expect(state).toHaveText("Silent: keep the pulse going");
  await expect(root).not.toHaveAttribute("data-gap-milestone-1", "seen");
  await expect(root).toHaveAttribute("data-gap-milestone-1", "seen");
  await expect(state).toHaveText("Bar 1 of 1");
  await play.click();
  // Nobody tapped, so it worked as a plain gap metronome: no landing chart.
  await expect(frame.locator("#results")).toBeHidden();
  await expect(frame.locator("#summary")).toContainText(
    "Try again with a short phrase",
  );
});

// Adapted from the retired Silent-Bar Drift Trainer's test in templates.spec.ts.
test("tapping the beat through the silence says which way you drifted and where you were when the click came back", async ({
  page,
}) => {
  await collectResults(page);
  const frame = await openGapClick(page);
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(
    "document.getElementById('on').value = 1; document.getElementById('off').value = 1",
  );
  await frame.locator("lab-tempo input[type=range]").fill("180");
  await start(page, frame);
  // One clicked bar, one silent bar, then the return beat. Taps land on the clicked beats, then 15 ms
  // earlier each silent beat, and stay 60 ms early on the return.
  await expect
    .poll(() => sandbox.evaluate("cycleBeats.length"), {
      timeout: 10_000,
      intervals: [20],
    })
    .toBeGreaterThanOrEqual(1);
  await sandbox.evaluate(`(() => {
    const t0 = cycleBeats[0].time, beat = 60 / lab.clock.bpm;
    const offsets = [0, 0, 0, 0, -15, -30, -45, -60, -60];
    offsets.forEach((ms, k) => tap(t0 + k * beat + ms / 1000));
  })()`);
  await expect(frame.locator("#state")).toHaveText(
    "Silent: keep the pulse going",
    { timeout: 6_000 },
  );
  await expect(frame.locator("#verdict")).toHaveText(
    "You were rushing by about 15 ms a beat, and were 60 ms early when the click came back.",
    { timeout: 6_000 },
  );
  await expect(frame.locator("#results")).toBeVisible();
  await expect(frame.locator("#chart .col")).toHaveCount(9);
  await expect(frame.locator("#chart .col.silent")).toHaveCount(4);
  await expect(frame.locator("#summary")).toContainText("1 cycle, 0 steady");
  // The pilot milestone is still reported alongside the drift measurements.
  const last = (await page.evaluate("results.at(-1)")) as {
    measurements: Record<string, number>;
    attempts: number;
  };
  expect(last.measurements["silent-bar cycle"]).toBe(1);
  expect(last.measurements["ms off on return"]).toBe(60);
  expect(last.attempts).toBe(1);
});

// Chromium only: the fake microphone is one of its launch flags (playwright.config.ts). Firefox and WebKit have none,
// so there this fails at the microphone, not in the tool.
test("the microphone listens only when chosen, and its onsets count as beats played", async ({
  page,
}) => {
  const frame = await openGapClick(page);
  const sandbox = sandboxFrame(page);
  expect(await sandbox.evaluate("lab.mic.active")).toBe(false);
  await openAdvanced(frame);
  await frame.locator("#input").selectOption("mic");
  await expect.poll(() => sandbox.evaluate("lab.mic.active")).toBe(true);
  await expect(frame.locator("#micHint")).toBeVisible();
  await sandbox.evaluate(
    "document.getElementById('on').value = 1; document.getElementById('off').value = 1",
  );
  // Not 120: bursts every half second would come exactly with each click, as only its echo does.
  await frame.locator("lab-tempo input[type=range]").fill("100");
  await start(page, frame);
  await expect(frame.locator("#pad")).toHaveText(
    "Listening: clap or play on every beat",
  );
  // The fake microphone plays an attack every half second; each one is taken as a beat played.
  await expect
    .poll(() => sandbox.evaluate("played.length"), { timeout: 6_000 })
    .toBeGreaterThan(0);
  await frame.locator("#input").selectOption("tap");
  await expect.poll(() => sandbox.evaluate("lab.mic.active")).toBe(false);
});

test("silent bars at random: never the first bar, at most two in a row, and the return is still scored (pass 3 D3)", async ({
  page,
}) => {
  const frame = await openGapClick(page);
  const sandbox = sandboxFrame(page);
  await openAdvanced(frame);
  await frame.locator("#placement").selectOption("0.5");
  await expect(frame.locator("#on")).toBeHidden();
  await frame.locator("#clickSound").selectOption("woodblock");
  // The count-in clicks with the tool's click.
  expect(await sandbox.evaluate("lab.clock.countInClick.sound")).toBe(
    "woodblock",
  );
  // Every draw says "silent": bar 1 still clicks, bars 2 and 3 are silent, bar 4 clicks again.
  await sandbox.evaluate("Math.random = () => 0");
  await frame.locator("lab-tempo input[type=range]").fill("180");
  await start(page, frame);
  await expect
    .poll(() => sandbox.evaluate("cycleBeats.length"), {
      timeout: 10_000,
      intervals: [20],
    })
    .toBeGreaterThanOrEqual(1);
  await sandbox.evaluate(`(() => {
    const t0 = cycleBeats[0].time, beat = 60 / lab.clock.bpm;
    for (let k = 0; k < 13; k += 1) tap(t0 + k * beat);
  })()`);
  await expect(frame.locator("#verdict")).toHaveText(
    /when the click came back\.$/,
    { timeout: 10_000 },
  );
  await expect(frame.locator("#verdict")).toContainText(
    "and you got it when the click came back",
  );
  await expect(frame.locator("#chart .col")).toHaveCount(13);
  await expect(frame.locator("#chart .col.silent")).toHaveCount(8);
});

test("a tempo typed into metronome-with-silent-bars is still there after a reload; Space on the practice page starts the tool instead of scrolling, and K stops it", async ({
  page,
}) => {
  await page.goto("/practice/metronome-with-silent-bars");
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

  // Space on the practice page (ux-batch-2, 7 December 2026).
  const play = toolFrame(page).locator("lab-play-button button");
  await expect(play).toHaveAttribute("data-playing", "false");
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
  const scrolled = await page.evaluate(() => window.scrollY);
  await page.keyboard.press("Space");
  await expect(play).toHaveAttribute("data-playing", "true");
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  // While it runs, this tool taps the beat with Space: its own use of the key wins.
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  await expect(play).toHaveAttribute("data-playing", "true");
  await page.keyboard.press("k");
  await expect(play).toHaveAttribute("data-playing", "false");
});

// ---------- The three modes (template reduction round 2, docs/plans/template-reduction-2.md) ----------

// Tools merged into one, each old tool a mode behind a switch at the top: every mode is one press away,
// switching leaves no errors and no sound running, an old tool's saved progress comes into its mode, and the
// old public address (and an old routine's settings) open the right mode.
test.describe("Timing Trainer (Gap Click Ramp, Offbeat Click Ladder and Tempo Switch Practice until 11 December 2026)", () => {
  const sandbox = (page: Page) =>
    page.frames().find((f) => f.url().includes("/run"))!;
  const running = (page: Page) => sandbox(page).evaluate("lab.clock.running");

  test("all three drills are one press away and switching leaves no errors; leaving a drill while it plays stops the click; each drill keeps its own tempo and meter", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const frame = await open(page, "gap-click-ramp");
    await expect(modeButton(page, "gaps")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(frame.locator("#state")).toHaveText(/Press play/);
    await choose(page, "offbeats");
    await expect(frame.locator("#phase")).toHaveText("Ready for count-in");
    await expect(frame.locator("lab-play-button button")).toBeVisible();
    await choose(page, "switch");
    await expect(frame.locator("#phase")).toHaveText("Ready to start");
    await expect(frame.locator("#next")).toBeEnabled();
    await choose(page, "gaps");
    await expect(frame.locator("#pad")).toBeVisible();
    await noErrors(page);

    // Leaving a drill while it plays stops the click.
    await frame.locator("lab-play-button button").press("Enter");
    await expect.poll(() => running(page)).toBe(true);
    await choose(page, "offbeats");
    await expect.poll(() => running(page)).toBe(false);
    await expect(frame.locator("#phase")).toHaveText("Ready for count-in");
    await frame.locator("lab-play-button button").press("Enter");
    await expect.poll(() => running(page)).toBe(true);
    await choose(page, "switch");
    await expect.poll(() => running(page)).toBe(false);

    // Each drill keeps its own tempo and meter. Silent bars in 3; Offbeats and Tempo switch count in 4.
    await choose(page, "gaps");
    await frame.locator("#advanced summary").press("Enter");
    await frame.locator("#meter").selectOption("3");
    await expect
      .poll(() => sandbox(page).evaluate("lab.clock.meter.beats"))
      .toBe(3);
    await choose(page, "offbeats");
    await expect
      .poll(() => sandbox(page).evaluate("lab.clock.meter.beats"))
      .toBe(4);
    await frame.locator("#bpm").fill("132");
    await frame.locator("#bpm").press("Tab");
    // The clock can read a tempo back a hair off (131.99999999999997).
    await expect
      .poll(() => sandbox(page).evaluate("Math.round(lab.clock.bpm)"))
      .toBe(132);
    await choose(page, "gaps");
    await expect
      .poll(() => sandbox(page).evaluate("Math.round(lab.clock.bpm)"))
      .toBe(70);
    await expect(frame.locator("#meter")).toHaveValue("3");
    await choose(page, "offbeats");
    await expect(frame.locator("#bpm")).toHaveValue("132");
    // Until 20 December 2026 leaving a drill while it played, then changing meter and tempo, logged
    // "Cannot set properties of null (setting 'hidden')".
    await noErrors(page);
  });

  test("the old tools' saved settings come into their drills", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const save = (id: string, data: unknown) =>
        localStorage.setItem(
          `practice-lab:progress:${id}`,
          JSON.stringify(data),
        );
      save("offbeat-click-ladder", {
        bpm: 104,
        bars: 4,
        position: "e",
        guide: "off",
      });
      save("tempo-switch-practice", {
        target: 100,
        spread: 8,
        bars: 3,
        click: "count-in",
      });
    });
    const frame = await open(page, "gap-click-ramp");
    await choose(page, "offbeats");
    await expect(frame.locator("#bpm")).toHaveValue("104");
    await expect(frame.locator("#bars")).toHaveValue("4");
    await expect(frame.locator("#position")).toHaveValue("e");
    await choose(page, "switch");
    await expect(frame.locator("#target")).toHaveValue("100");
    await expect(frame.locator("#bars")).toHaveValue("3");
    await expect(frame.locator("#click")).toHaveValue("count-in");
  });

  test("an old address opens its drill, with an old routine's settings", async ({
    page,
  }) => {
    // Where /practice/tempo-switch-practice now redirects (firebase.json), with an old routine's tempo.
    await page.goto(
      `/practice/metronome-with-silent-bars?settings=${settingsParam({ drill: "switch", target: 120, switchBars: 4 })}`,
    );
    await expect(modeButton(page, "switch")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    const frame = toolFrame(page);
    await expect(frame.locator("#target")).toHaveValue("120");
    await expect(frame.locator("#bars")).toHaveValue("4");
    await page.goto(
      `/practice/metronome-with-silent-bars?settings=${settingsParam({ drill: "offbeats" })}`,
    );
    await expect(modeButton(page, "offbeats")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    await expect(frame.locator("#bpm")).toHaveValue("70");
  });

  test("an address that names only the drill keeps the musician's own settings, in every drill", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const save = (id: string, data: unknown) =>
        localStorage.setItem(
          `practice-lab:progress:${id}`,
          JSON.stringify(data),
        );
      save("offbeat-click-ladder", { bpm: 104, bars: 4, position: "e" });
      save("tempo-switch-practice", { target: 100, bars: 3 });
    });
    // Where /practice/offbeat-click-ladder now redirects (firebase.json): the old tool's settings come over.
    await page.goto(
      `/practice/metronome-with-silent-bars?settings=${settingsParam({ drill: "offbeats" })}`,
    );
    await expect(modeButton(page, "offbeats")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    const frame = toolFrame(page);
    await expect(frame.locator("#bpm")).toHaveValue("104");
    await expect(frame.locator("#position")).toHaveValue("e");
    await choose(page, "switch");
    await expect(frame.locator("#target")).toHaveValue("100");
    // A setting the address does change wins, in its own drill only.
    await page.goto(
      `/practice/metronome-with-silent-bars?settings=${settingsParam({ drill: "offbeats", offbeatBpm: 120 })}`,
    );
    await expect(modeButton(page, "offbeats")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    await expect(frame.locator("#bpm")).toHaveValue("120");
    await choose(page, "switch");
    await expect(frame.locator("#target")).toHaveValue("100");
  });
});

// The first screen of the Tempo switch and Offbeats modes (separate tools until 11 December 2026): their Start
// must be visible without scrolling. (The default mode's first screen is in usability.spec.ts; phone fit in
// phone-fit.spec.ts.)
const FIRST_SCREENS: { mode: string; primary: string }[] = [
  { mode: "switch", primary: "#next" },
  { mode: "offbeats", primary: "lab-play-button button" },
];

for (const { mode, primary } of FIRST_SCREENS) {
  test(`gap-click-ramp:${mode}: the first screen shows Start without scrolling, and Advanced closed`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/templates/gap-click-ramp");
    const frame = toolFrame(page);
    await choose(page, mode);
    const target = frame.locator(primary);
    await expect(target).toBeVisible({ timeout: 15_000 });
    const box = (await target.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(800);
    await expect(frame.locator("details#advanced[open]")).toHaveCount(0);
  });
}

// Replaces the test of the same title in metronomes.spec.ts ("Tempo difference" is now "How far apart").
test("tempo switch shuffles three speeds, accepts retries, and leaves an aborted take unscored; settings changed during a take apply from the next take (batch 9 step 2)", async ({
  page,
}) => {
  test.setTimeout(60_000);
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

  // Settings changed during a take apply from the next take (batch 9 step 2). A new target draws new
  // tempos, so Start attempt comes back; only the clicks from here on are counted.
  const before = (await clicks()).length;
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
  expect((await clicks()).slice(before)).toHaveLength(4); // the count-in only, one bar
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
  expect((await clicks()).slice(before)).toHaveLength(4 + 4 + 8);
});
