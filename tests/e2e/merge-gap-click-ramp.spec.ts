import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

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

test("the silent-bar metronome opens on Play, tempo and a Tap the beat pad, with the rest under Advanced", async ({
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
});

test("the metronome clock runs and counts in", async ({ page }) => {
  const frame = await openGapClick(page);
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
});

test("the count-in can be turned off under Advanced", async ({ page }) => {
  const frame = await openGapClick(page);
  await openAdvanced(frame);
  await frame.locator("#countIn").selectOption("0");
  await expect(frame.locator("#state")).toHaveText("Press play.");
  await start(page, frame);
  await expect(frame.locator("#state")).toHaveText(/Bar \d of 2/);
  await expect(frame.locator("#state")).not.toHaveText(/Count-in/);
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

test("Space taps the beat while playing", async ({ page }) => {
  const frame = await openGapClick(page);
  const sandbox = sandboxFrame(page);
  await start(page, frame);
  await expect
    .poll(() => sandbox.evaluate("cycleBeats.length"), {
      timeout: 10_000,
      intervals: [20],
    })
    .toBeGreaterThanOrEqual(1);
  await frame.locator("#pad").press("Space");
  await expect.poll(() => sandbox.evaluate("played.length")).toBe(1);
  await expect(frame.locator("lab-play-button button")).toHaveAttribute(
    "data-playing",
    "true",
  );
});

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
  await frame.locator("lab-tempo input[type=range]").fill("120");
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
  await expect(frame.locator("#verdict")).toContainText("dead on");
  await expect(frame.locator("#chart .col")).toHaveCount(13);
  await expect(frame.locator("#chart .col.silent")).toHaveCount(8);
});

test("tempo goes down to 30 BPM, and a phone shows no empty band under the pad before Play (pass 3 D3)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const frame = await openGapClick(page);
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
  await expect(frame.locator(".results-waiting")).toContainText("Your timing through the silent bars shows here.");
  await expect(frame.locator("#results")).toBeHidden();
  await start(page, frame);
  expect(await stackHeight()).toBeGreaterThanOrEqual(172);
});
