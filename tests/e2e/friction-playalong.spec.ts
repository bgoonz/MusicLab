import {
  expect,
  test,
  type FrameLocator,
  type Locator,
  type Page,
} from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

// Friction pass, play-along group: Improv Jam Tracks, Looper Pedal and Wait-Mode Play-Along open on one
// obvious primary action near the top, with the rest of their settings under one closed section.

/** The tool's own frame (where its scripts run), to read and call its globals. */
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;
const toolRealm = sandboxFrame;
const looperState = (page: Page) =>
  toolRealm(page).evaluate(() => {
    const state = window.lab.looper.state;
    return {
      status: state.status,
      length: state.length,
      bars: state.bars,
      recording: state.recording,
      layers: state.layers.map((l) => ({ muted: l.muted, peak: l.peak })),
      redo: state.redo,
      speed: state.speed,
      reverse: state.reverse,
      input: state.input,
    };
  });

async function openTemplate(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Open a closed <details> section (retrying, in case the tool was still starting when first clicked). */
async function openDetails(frame: FrameLocator, selector: string) {
  const details = frame.locator(selector);
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
}

/** The control is on the first screen of the page: no scrolling needed to see all of it. */
async function expectAboveFold(page: Page, control: Locator) {
  await expect(control).toBeVisible();
  const box = (await control.boundingBox())!;
  const height = page.viewportSize()!.height;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
}

async function expectNoSidewaysScroll(page: Page) {
  // Polled: just after a resize the tool frame can still be at its old width for a moment.
  await expect
    .poll(() =>
      sandboxFrame(page).evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
}

/** Play notes on a MIDI keyboard: post note-on messages to the tool frame the way the app forwards them. */
async function playMidi(page: Page, notes: number[], gapMs = 30) {
  await page.evaluate(
    async ({ notes, gapMs }) => {
      const tool = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      )!.contentWindow!;
      for (const midi of notes) {
        const at = performance.timeOrigin + performance.now();
        tool.postMessage(
          {
            type: "input",
            event: {
              kind: "midi",
              type: "note-on",
              midi,
              velocity: 0.8,
              channel: 1,
              input: "Test keyboard",
              at,
            },
          },
          "*",
        );
        tool.postMessage(
          {
            type: "input",
            event: {
              kind: "midi",
              type: "note-off",
              midi,
              velocity: 0,
              channel: 1,
              input: "Test keyboard",
              at: at + 10,
            },
          },
          "*",
        );
        await new Promise((resolve) => setTimeout(resolve, gapMs));
      }
    },
    { notes, gapMs },
  );
}

// ---- Improv Jam Tracks ------------------------------------------------------------------------------

test("the jam tracks open on Play, tempo and the vamp, with the rest under Advanced", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openTemplate(
    page,
    "improv-jam-tracks",
    "Improv Jam Tracks in 12 Keys",
  );
  await expectAboveFold(page, frame.locator("lab-play-button button"));
  await expect(frame.locator("#vamp")).toBeVisible();
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  for (const id of [
    "#feel",
    "#order",
    "#times",
    "#start",
    "#show",
    "#pentatonic",
  ])
    await expect(frame.locator(id)).toBeHidden();
  await expect(frame.locator("#coming")).toHaveText(
    "Press play: one bar of count-in, then the band.",
  );
  // The defaults match the instructions: the cycle of fourths.
  await expect(frame.locator("#order-row span").nth(1)).toHaveText("F");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(frame.locator("lab-play-button button")).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test("the jam tracks move through the keys on the bar and show each key's scale", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "improv-jam-tracks",
    "Improv Jam Tracks in 12 Keys",
  );
  const sandbox = sandboxFrame(page);
  await frame.locator("#vamp").selectOption("dorian");
  // Everything but the vamp and the tempo is under Advanced now.
  await openDetails(frame, "#advanced");
  await frame.locator("#times").selectOption("1");
  await frame.locator("#order").selectOption("fourths");
  await frame.locator("#start").selectOption("C");
  await expect(frame.locator("#scale")).toHaveText("C dorian: C D E♭ F G A B♭");
  await expect(frame.locator("#order-row span")).toHaveText([
    "C",
    "F",
    "B♭",
    "E♭",
    "G♯",
    "C♯",
    "F♯",
    "B",
    "E",
    "A",
    "D",
    "G",
  ]);
  // The whole jam is one chord list: two bars of i7–IV7 in each key, spelled in that key.
  expect(await sandbox.evaluate("band.options.chords.slice(0, 6)")).toEqual([
    "Cm7",
    "F7",
    "Fm7",
    "Bb7",
    "Bbm7",
    "Eb7",
  ]);
  expect(await sandbox.evaluate("band.options.chords.length")).toBe(24);
  // A feel from lab.patterns.styles replaces the vamp's own groove, comping and bass.
  await frame.locator("#feel").selectOption("gospel");
  expect(
    await sandbox.evaluate(
      "[band.options.groove, band.options.comping, band.options.bass]",
    ),
  ).toEqual(["gospel", "gospel", "roots"]);
  await frame.locator("#feel").selectOption("vamp");
  expect(
    await sandbox.evaluate("[band.options.groove, band.options.comping]"),
  ).toEqual(["funk", "funk"]);
  await expect(frame.locator("lab-keyboard .lab-key.active")).not.toHaveCount(
    0,
  );
  expect(
    await frame.locator("lab-keyboard .lab-key.hint").count(),
  ).toBeGreaterThanOrEqual(7);
  await frame.locator("lab-tempo input[type=range]").fill("240");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#chord")).toHaveText("Cm7", { timeout: 6_000 });
  await expect(frame.locator("#coming")).toHaveText(
    /^(F in 2 bars|Next bar: F)$/,
  );
  await expect(frame.locator("#key")).toHaveText("Fm", { timeout: 6_000 });
  await expect(frame.locator("#scale")).toHaveText(
    "F dorian: F G A♭ B♭ C D E♭",
  );
  await expect(frame.locator("#order-row .current")).toHaveText("F");
  await expect(frame.locator("#key")).toHaveText("B♭m", { timeout: 6_000 });
  await frame.locator("#show").selectOption("fretboard");
  await expect(frame.locator("lab-fretboard .lab-fret.active")).not.toHaveCount(
    0,
  );
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#key")).toHaveText("Cm");
});

// ---- Looper Pedal -----------------------------------------------------------------------------------

test("the looper opens on a filled Record pedal, the click a quiet switch, and setup under Advanced", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openTemplate(page, "looper", "Looper Pedal");
  await expect(frame.locator("#hint")).not.toBeEmpty();
  const record = frame.getByRole("button", { name: "Record" });
  await expectAboveFold(page, record);
  // The pedal is the one filled control: the click switch (on) and the chosen mode are not.
  const fill = (locator: Locator) =>
    locator.evaluate((el) => getComputedStyle(el).backgroundColor);
  const accent = await frame
    .locator("#pedal")
    .evaluate((el) =>
      getComputedStyle(el).getPropertyValue("--lab-accent").trim(),
    );
  expect(accent).not.toBe("");
  const pedalFill = await fill(frame.locator("#pedal"));
  const click = frame.getByRole("button", { name: "Click", exact: true });
  await expect(click).toHaveAttribute("aria-pressed", "true");
  expect(await fill(click)).not.toBe(pedalFill);
  expect(await fill(frame.locator("#mode-click + span"))).not.toBe(pedalFill);
  // Three setup choices up front (how to loop, tempo with Tap tempo, length); count-in is under Advanced.
  await expect(frame.getByRole("button", { name: "Tap tempo" })).toHaveText(
    "Tap tempo",
  );
  await expect(frame.getByLabel("Count in one bar")).toBeHidden();
  await expect(frame.locator("#more-options")).not.toHaveAttribute("open", "");
  await expect(frame.locator("#more-options summary")).toHaveText("Advanced");
  await expect(frame.locator("#input-details")).not.toHaveAttribute("open", "");

  // Beats in a bar (once hidden behind a duplicate id) now changes the loop's bar.
  await openDetails(frame, "#more-options");
  await frame.getByLabel("Beats in a bar").fill("3");
  await frame.getByLabel("Beats in a bar").press("Tab");
  await expect(frame.locator("#numbers")).toContainText("of 3");
  await expect(frame.locator("#beats i")).toHaveCount(3);
  await frame.getByLabel("Beats in a bar").fill("4");
  await frame.getByLabel("Beats in a bar").press("Tab");
  await expect(frame.locator("#numbers")).toContainText("of 4");
});

test("the looper hides its keyboard shortcuts on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const frame = await openTemplate(page, "looper", "Looper Pedal");
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await expect(frame.getByRole("button", { name: "Record" })).toBeVisible();
  await expect(frame.locator(".keys")).toBeHidden();
  await expect(frame.locator("#pedal-small")).not.toContainText("Space");
  await expect(frame.locator("#hint")).not.toContainText("Space");
  await expectNoSidewaysScroll(page);
});

test("Looper Pedal records a loop in bars, overdubs, mutes, undoes, saves a WAV and keeps takes", async ({
  page,
}) => {
  test.setTimeout(60_000);
  // Tall enough that the page never scrolls to reach a control: a press sent into the tool's frame
  // (another process) just after the page moved is sometimes lost.
  await page.setViewportSize({ width: 1280, height: 2400 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  // The template's script has run (it writes the hint), so clicks land on live buttons.
  await expect(frame.locator("#hint")).not.toBeEmpty();
  // The input settings are folded away until asked for.
  await expect(frame.getByRole("group", { name: "Input source" })).toBeHidden();
  await frame.locator("#input-details summary").click();
  await expect(
    frame.getByRole("group", { name: "Input source" }),
  ).toBeVisible();
  // The page settles as the permission check answers; retry if the first click landed mid-move.
  await expect(async () => {
    await frame.getByRole("button", { name: "MIDI" }).click();
    await expect(frame.getByRole("button", { name: "MIDI" })).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 1_000 },
    );
  }).toPass({ timeout: 8_000 });
  await expect(
    frame.getByText("Notes you play on a MIDI keyboard"),
  ).toBeVisible();
  const mic = frame.getByRole("button", { name: "Microphone", exact: true });
  await expect(async () => {
    await mic.click();
    await expect(mic).toHaveAttribute("aria-pressed", "true", {
      timeout: 1_000,
    });
  }).toPass({ timeout: 8_000 });
  const allow = frame.getByRole("button", { name: "Allow microphone" });
  await expect(async () => {
    if (await allow.isVisible()) await allow.click();
    await expect(frame.getByLabel("Audio input")).toBeVisible({
      timeout: 1_500,
    });
  }).toPass({ timeout: 10_000 });
  // An interface's input, and a level check before recording: the app shows its own sign meanwhile.
  await frame.getByLabel("Input channel").selectOption("1");
  await frame.getByRole("button", { name: "Check input" }).click();
  await expect(page.getByTestId("looper-recording")).toContainText(
    "checking the input",
  );
  await expect
    .poll(
      () =>
        frame
          .locator("#check-level")
          .evaluate((m) => (m as HTMLMeterElement).value),
      { timeout: 5_000 },
    )
    .toBeGreaterThan(0);
  await frame.getByRole("button", { name: "Stop checking" }).click();
  await expect(page.getByTestId("looper-recording")).toHaveCount(0);
  expect((await looperState(page)).input).toMatchObject({ channel: 1 });
  // The app answers a tool at most 10 requests a second. Setting up the input took most of them, faster
  // than a person could, and the settings below each save: let those clear, or Record is refused.
  await page.waitForTimeout(1_100);
  // One bar of 4 at 120 BPM: a two-second loop, with no count-in to keep the test short.
  await expect(
    frame.getByRole("radio", { name: "With a click" }),
  ).toBeChecked();
  await frame.getByLabel("Tempo (BPM)").fill("120");
  await frame.getByLabel("Tempo (BPM)").press("Tab");
  await frame.getByRole("radio", { name: "1 bar" }).check();
  // Count in is under Advanced now.
  await openDetails(frame, "#more-options");
  await frame.getByLabel("Count in one bar").uncheck();
  const click = frame.getByRole("button", { name: "Click", exact: true });
  await click.click();
  await expect(click).toHaveAttribute("aria-pressed", "false");

  await frame.getByRole("button", { name: "Record" }).click();
  await expect(page.getByTestId("looper-recording")).toContainText(
    "Looper recording",
  );
  await expect(frame.locator("#status")).toHaveText("Recording the loop");
  await expect(frame.getByRole("button", { name: "Stop early" })).toBeVisible();
  // The loop closes and waits for Play.
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 6_000,
  });
  await expect(page.getByTestId("looper-recording")).toHaveCount(0);
  await expect(
    frame.getByRole("button", { name: "Stop", exact: true }),
  ).toBeDisabled();
  // Play, then Pause on the same button; Stop apart.
  await frame.getByRole("button", { name: "Play" }).click();
  await expect(frame.locator("#status")).toHaveText("Playing");
  await frame.getByRole("button", { name: "Pause" }).click();
  await expect(frame.locator("#status")).toHaveText("Paused");
  await frame.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(frame.locator("#status")).toHaveText("Stopped");
  await expect(
    frame.getByRole("button", { name: "Stop", exact: true }),
  ).toBeDisabled();
  await frame.getByRole("button", { name: "Play" }).click();
  await expect(frame.locator("#status")).toHaveText("Playing");
  await expect(frame.getByLabel("Tempo (BPM)")).toBeHidden();
  await expect(frame.locator("#numbers")).toContainText("120 BPM");
  let state = await looperState(page);
  expect(state.length).toBeCloseTo(2, 2);
  expect(state.layers).toHaveLength(1);
  // The fake microphone's bursts are in the layer.
  expect(state.layers[0]!.peak).toBeGreaterThan(0.05);
  await expect(
    frame.getByRole("img", { name: "Layer 1 waveform" }),
  ).toBeVisible();

  // An overdub records one pass over the playing loop. (The app answers at most 10 requests a second:
  // let Play, Pause, Stop and Play clear first.)
  await page.waitForTimeout(1_100);
  await frame.getByRole("button", { name: "Overdub" }).click();
  await expect(page.getByTestId("looper-recording")).toContainText(
    "overdubbing layer 2",
  );
  await expect(frame.getByRole("listitem")).toHaveCount(2, { timeout: 6_000 });
  await expect(frame.locator("#status")).toHaveText("Playing");

  await frame.getByRole("button", { name: "Mute Layer 1" }).click();
  await expect(
    frame.getByRole("button", { name: "Mute Layer 1" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect((await looperState(page)).layers.map((l) => l.muted)).toEqual([
    true,
    false,
  ]);

  await frame.getByRole("button", { name: "Undo" }).click();
  await expect(frame.getByRole("listitem")).toHaveCount(1);
  await frame.getByRole("button", { name: "Redo" }).click();
  await expect(frame.getByRole("listitem")).toHaveCount(2);

  // The notes in the loop as it sounds (layer 2; layer 1 is muted): the test microphone's A4 bursts.
  await frame.getByRole("button", { name: "Show the notes" }).press("Enter");
  await expect(frame.locator("#heard-chords")).toContainText("A4", {
    timeout: 60_000,
  });
  await expect(frame.locator("#heard-notes")).toContainText("lowest A4");

  await frame.getByRole("button", { name: "Half speed" }).click();
  await expect(
    frame.getByRole("button", { name: "Half speed" }),
  ).toHaveAttribute("aria-pressed", "true");
  await frame.getByRole("button", { name: "Reverse" }).click();
  state = await looperState(page);
  expect(state).toMatchObject({ speed: 0.5, reverse: true });
  await frame.getByRole("button", { name: "Half speed" }).click();
  await frame.getByRole("button", { name: "Reverse" }).click();

  await expect
    .poll(async () => {
      const now = await looperState(page);
      return `${now.speed} ${now.reverse}`;
    })
    .toBe("1 false");
  // The app answers at most 10 requests a second; let the presses above clear first.
  await page.waitForTimeout(1_100);
  // Saving goes through the app's own question.
  const dialog = page.getByTestId("confirm-dialog");
  await frame.getByRole("button", { name: "Save as WAV" }).click();
  await expect(dialog.getByRole("heading")).toHaveText(
    "Save Loop at 120 BPM.wav?",
  );
  const download = page.waitForEvent("download");
  await page.getByTestId("confirm-ok").click();
  expect((await download).suggestedFilename()).toBe("Loop at 120 BPM.wav");
  await expect(frame.locator("#message")).toHaveText(
    "Saved Loop at 120 BPM.wav.",
  );

  // Keeping the loop puts the mix and each layer in the takes list under the tool.
  // From the keyboard too: a press just as the app's question closes can miss the frame.
  await expect(dialog).toHaveCount(0);
  await frame.getByRole("button", { name: "Keep as takes" }).press("Enter");
  await expect(frame.locator("#message")).toContainText(
    "Kept the mix and 2 layers",
  );
  await expect(
    page.getByTestId("takes-panel").getByTestId("take-row"),
  ).toHaveCount(3);

  // The takes list is still arriving under the tool, and the frame shrinks as the row goes, so press
  // these two from the keyboard rather than at a position.
  await frame.getByRole("button", { name: "Delete Layer 1" }).press("Enter");
  await expect(frame.getByRole("listitem")).toHaveCount(1);
  await frame.getByRole("button", { name: "Clear" }).press("Enter");
  await expect(frame.locator("#status")).toHaveText("Ready to record");
  await expect(page.getByTestId("looper-panel")).toHaveCount(0);
});

// ---- Wait-Mode Play-Along ---------------------------------------------------------------------------

test("the wait-mode play-along opens on Start above the music, with the extras under Advanced", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openTemplate(
    page,
    "wait-mode-play-along",
    "Wait-Mode Play-Along",
  );
  await expectAboveFold(page, frame.locator("#go"));
  await expect(frame.locator("#go")).toHaveText("Start");
  await expect(frame.locator("#stop")).toBeHidden();
  for (const id of ["#passage", "#hand", "#mode"])
    await expect(frame.locator(id)).toBeVisible();
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  for (const id of ["#accompany", "#hints", "#midiSound"])
    await expect(frame.locator(id)).toBeHidden();
  // One status line, not the instructions again.
  await expect(frame.locator("#phase")).toHaveText(
    /^\d+ steps, each waiting for you\.$/,
  );
  await expect(frame.locator("#midi-status")).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(frame.locator("#go")).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test("the wait-mode play-along's Start becomes Stop, and Resume carries on from the same step", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "wait-mode-play-along",
    "Wait-Mode Play-Along",
  );
  const sandbox = sandboxFrame(page);
  await frame.locator("#passage").selectOption("ode");
  await frame.locator("#hand").selectOption("right");
  await expect
    .poll(() => sandbox.evaluate("steps.length"), { timeout: 8_000 })
    .toBe(15);
  const melody = (await sandbox.evaluate(
    "steps.map((s) => s.pitches[0])",
  )) as number[];
  // Played on a MIDI keyboard here (the microphone is the default; wait-mode-mic.spec.ts covers it).
  await frame.locator("#advanced summary").click();
  await frame.locator("#input").selectOption("keys");
  await frame.locator("#advanced summary").click();
  await frame.locator("#go").click();
  await expect(frame.locator("#go")).toBeHidden();
  await expect(frame.locator("#stop")).toBeVisible();
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  // What's being scored is locked while it runs (it used to half-apply: batch 9).
  for (const id of ["#passage", "#hand", "#mode"])
    await expect(frame.locator(id)).toBeDisabled();
  await expect(frame.getByText("Stop to change these.")).toBeVisible();
  await playMidi(page, melody.slice(0, 3));
  await expect(frame.locator("#step")).toHaveText("4 / 15");

  await frame.locator("#stop").click();
  await expect(frame.locator("#phase")).toHaveText("Stopped at step 4 of 15.");
  for (const id of ["#passage", "#hand", "#mode"])
    await expect(frame.locator(id)).toBeEnabled();
  await expect(frame.getByText("Stop to change these.")).toBeHidden();
  await expect(frame.locator("#go")).toHaveText("Resume");
  await expect(frame.getByRole("button", { name: "Start over" })).toBeVisible();
  // Notes played while stopped don't count.
  await playMidi(page, [30]);
  await expect(frame.locator("#wrong")).toHaveText("0");

  await frame.locator("#go").click();
  await expect(frame.locator("#step")).toHaveText("4 / 15");
  await expect(frame.locator("#phase")).toHaveText(/^Play /);
  await playMidi(page, melody.slice(3));
  await expect(frame.locator("#verdict")).toHaveText(
    /^15 of 15 right first try \(100%\), 0 wrong notes, \d+ s\./,
  );
  await expect(frame.locator("#go")).toHaveText("Start");
  await expect(frame.locator("#stop")).toBeHidden();

  // Start over goes back to the first step.
  await frame.locator("#go").click();
  await playMidi(page, melody.slice(0, 2));
  await expect(frame.locator("#step")).toHaveText("3 / 15");
  await frame.locator("#stop").click();
  await frame.getByRole("button", { name: "Start over" }).click();
  await expect(frame.locator("#step")).toHaveText("1 / 15");
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  await frame.locator("#stop").click();
});
