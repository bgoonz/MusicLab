import {
  expect,
  test,
  type FrameLocator,
  type Locator,
  type Page,
} from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { runTool, status, toolFile, toolFrame } from "../../helpers";

// lab.looper: the app records the (fake) microphone into a loop on its own AudioContext and plays the
// layers back; the tool sees only the state. The fake microphone plays bursts of A4 (playwright.config.ts).

/** The tool's own frame, for reading lab.looper's state. */
const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;
const looperState = (page: Page) =>
  toolRealm(page).evaluate(() => {
    const state = window.lab.looper.state;
    return {
      status: state.status,
      length: state.length,
      bars: state.bars,
      recording: state.recording,
      layers: state.layers.map((l) => ({
        muted: l.muted,
        peak: l.peak,
        number: l.number,
      })),
      redo: state.redo,
      speed: state.speed,
      reverse: state.reverse,
      input: state.input,
    };
  });

const PROBE = (permissions: string[]) =>
  toolFile(
    `looper-${permissions.join("-") || "none"}`,
    `
  <button id="record">Record</button>
  <pre id="out"></pre>
  <script>
    const out = (value) => { document.getElementById("out").textContent = value; };
    // Not from a press: the app refuses.
    lab.looper.record({ bars: 1, bpm: 120 }).then(() => out("recorded without a press"), (error) => out("error: " + error.message));
    document.getElementById("record").onclick = () => lab.looper.record({ bars: 1, bpm: 240 }).then((r) => out("started " + r.id), (error) => out("error: " + error.message));
  </script>`,
    { permissions },
  );

test("a tool needs the record permission for the looper", async ({ page }) => {
  await runTool(page, PROBE([]));
  await expect(toolFrame(page).locator("#out")).toContainText(
    'needs "record" in its manifest permissions to use lab.looper',
  );
  await expect(page.getByTestId("looper-panel")).toHaveCount(0);
});

test("the looper records only from a press inside the tool", async ({
  page,
}) => {
  await runTool(page, PROBE(["record"]));
  const frame = toolFrame(page);
  await expect(frame.locator("#out")).toContainText(
    "Start recording from a button the musician presses",
  );
  await expect(page.getByTestId("looper-recording")).toHaveCount(0);
  await frame.getByRole("button", { name: "Record" }).click();
  await expect(frame.locator("#out")).toContainText("started layer-");
  // The app's own sign while the microphone is open, then the loop strip once it plays.
  await expect(page.getByTestId("looper-recording")).toBeVisible();
  await expect(page.getByTestId("looper-recording")).toHaveCount(0, {
    timeout: 5_000,
  });
  await expect(page.getByTestId("looper-panel")).toContainText("1 layer");
  await page
    .getByTestId("looper-panel")
    .getByRole("button", { name: "Stop loop" })
    .click();
  await expect(page.getByTestId("looper-panel")).toContainText("stopped");
});

test("Looper Pedal's free loop waits for the musician to play, and has no tempo of its own", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.getByRole("radio", { name: "Free: starts when I play" }).check();
  await expect(frame.locator("#hint")).toContainText("just start playing");
  // No click to follow: the tempo, the lengths and the click are out of the way.
  await expect(frame.getByLabel("Tempo (BPM)")).toBeHidden();
  await expect(
    frame.getByRole("button", { name: "Click", exact: true }),
  ).toBeDisabled();
  await frame.getByRole("button", { name: "Record" }).click();
  // The test microphone's bursts start the loop; until then it listens.
  await expect(frame.getByRole("button", { name: "Finish loop" })).toBeVisible({
    timeout: 8_000,
  });
  await expect(frame.locator("#status")).toHaveText("Recording the loop");
  expect((await looperState(page)).recording).not.toMatchObject({
    sound: true,
  });
  await page.waitForTimeout(1_600);
  await frame.getByRole("button", { name: "Finish loop" }).click();
  // The loop closes and waits for Play (Bryan, 10 December).
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 4_000,
  });
  const state = await looperState(page);
  expect(state.bars).toBeNull();
  expect(state.length).toBeGreaterThan(1);
  await expect(frame.locator("#numbers")).not.toContainText("BPM");
  await expect(frame.getByRole("button", { name: "Overdub" })).toBeVisible();
  // Number keys mute layers.
  await frame.locator("#status").click();
  await frame.locator("body").press("1");
  await expect
    .poll(async () => (await looperState(page)).layers[0]?.muted)
    .toBe(true);
  await frame.getByRole("button", { name: "Clear" }).press("Enter");
  await expect(frame.locator("#status")).toHaveText("Ready to record");
});

test("Looper Pedal keeps its level meter in settings, and its pedal stays put while recording", async ({
  page,
}) => {
  // Bryan, 10 December: meters and mixing controls belong in settings, never on the main screen.
  await page.setViewportSize({ width: 390, height: 844 });
  // The tool's own page, as a phone opens it (on /edit the editor pushes the pedal below the fold).
  await page.goto("/practice/online-looper-pedal");
  const frame = toolFrame(page);
  const pedal = frame.locator("#pedal");
  await expect(pedal).toBeVisible();
  // The template has drawn its first state (its handlers are in place).
  await expect(frame.locator("#hint")).not.toBeEmpty();
  const before = (await pedal.boundingBox())!;
  await pedal.click();
  await expect(frame.locator("#status")).toHaveText("Recording the loop", {
    timeout: 8_000,
  });
  await expect(frame.locator("meter:visible")).toHaveCount(0);
  // The pedal stays under the finger that pressed it.
  expect(await pedal.boundingBox()).toEqual(before);
  // The level still reaches settings' Check input meter (the test microphone plays bursts of A4).
  await expect
    .poll(() =>
      frame
        .locator("#check-level")
        .evaluate((m) => (m as HTMLMeterElement).value),
    )
    .toBeGreaterThan(0);
  await frame
    .getByRole("button", { name: "Clear" })
    .first()
    .press("Enter")
    .catch(() => {});
});

test("a tool that stops responding stops its loop: the app's AudioContexts close", async ({
  page,
}) => {
  // The app's own contexts (the page, not the tool's frame), to see the loop has stopped playing.
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const contexts: AudioContext[] = [];
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        contexts.push(this);
      }
    };
    (window as unknown as { runningContexts: () => number }).runningContexts =
      () => contexts.filter((context) => context.state !== "closed").length;
  });
  const runningContexts = () =>
    page.evaluate(() =>
      (
        window as unknown as { runningContexts: () => number }
      ).runningContexts(),
    );
  await runTool(
    page,
    toolFile(
      "looper-freeze",
      `
    <button id="record">Record</button>
    <button id="freeze">Freeze</button>
    <pre id="out"></pre>
    <script>
      document.getElementById("record").onclick = () => lab.looper.record({ bars: 1, bpm: 240 }).then(() => { document.getElementById("out").textContent = "started"; });
      document.getElementById("freeze").onclick = () => setTimeout(() => { while (true) {} }, 200);
    </script>`,
      { permissions: ["record"] },
    ),
  );
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Record" }).click();
  await expect(frame.locator("#out")).toHaveText("started");
  await expect(page.getByTestId("looper-panel")).toContainText("1 layer", {
    timeout: 8_000,
  });
  expect(await runningContexts()).toBeGreaterThan(0);
  await frame.getByRole("button", { name: "Freeze" }).click();
  await expect(page.getByRole("alert")).toContainText("stopped responding", {
    timeout: 15_000,
  });
  // The loop's Stop is hidden with the tool, so the loop must stop too.
  await expect.poll(runningContexts, { timeout: 5_000 }).toBe(0);
});

// ---- The Looper Pedal template's first screen and a whole session (friction pass, play-along group) ----
// Chord Play-Along, Looper Pedal and Wait-Mode Play-Along open on one obvious primary action near the top,
// with the rest of their settings under one closed section.

/** Open a template; "file:mode" then presses that mode's switch button. */
async function openTemplate(page: Page, entry: string, title: string) {
  const [file, mode] = entry.split(":");
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  if (mode) {
    const button = frame.locator(`[data-switch="${mode}"]`);
    await button.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
  return frame;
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

test("the looper opens on a filled Record pedal, the click a quiet switch, and setup under Advanced", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openTemplate(page, "looper", "Looper Pedal");
  await expect(frame.locator("#hint")).not.toBeEmpty();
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
  await expect(frame.locator("#more-options summary")).toHaveText("Settings");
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
  await frame.getByRole("button", { name: "Check input" }).press("Enter");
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
  // Layers are named by what is there (Bryan, 21 December): the one left is now Layer 1.
  await expect(frame.getByRole("listitem").locator("strong")).toHaveText(
    "Layer 1",
  );
  await expect(
    frame.getByRole("button", { name: "Delete Layer 1" }),
  ).toHaveCount(1);
  expect((await looperState(page)).layers.map((l) => l.number)).toEqual([1]);
  await frame.getByRole("button", { name: "Clear" }).press("Enter");
  await expect(frame.locator("#status")).toHaveText("Ready to record");
  await expect(page.getByTestId("looper-panel")).toHaveCount(0);
});

// ---- The Looper's findings from the 10 December improvement round (docs/plans/bug-hunt-2026-12-10.md) ----
// Headless and muted, with Chromium's fake microphone (playwright.config.ts). Moved from looper-bug-hunt.spec.ts.

const looper = (page: Page) =>
  toolRealm(page).evaluate(() => ({
    status: window.lab.looper.state.status,
    layers: window.lab.looper.state.layers.length,
    endsAt: window.lab.looper.state.recording?.endsAt,
  }));

async function open(page: Page, bpm = 240) {
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  await frame.locator("#bpm").fill(String(bpm));
  await frame.locator("#bpm").press("Tab");
  return frame;
}

/** Record the one-bar loop: it stops when it closes. */
async function recordStopped(page: Page) {
  const frame = toolFrame(page);
  await frame.locator("#pedal").press("Enter");
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  // A press within 0.7 s of a layer closing is taken as meant for that layer and ignored.
  await page.waitForTimeout(1_000);
  return frame;
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 2000 } });

  // Looper plan B1 (11 December): a press counts from the finger landing, not lifting.
  test("B1: pointerdown on the pedal while recording closes the loop before the finger lifts", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const frame = await open(page, 40); // one bar = 6 s, a bar of count-in first
    await frame.locator("#pedal").press("Enter");
    await expect(frame.locator("#status")).toHaveText("Recording the loop", {
      timeout: 10_000,
    });
    await page.waitForTimeout(1_000);
    const box = (await frame.locator("#pedal").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect
      .poll(async () => (await looper(page)).status, { timeout: 1_500 })
      .toBe("stopped");
    // The finger is still down, 5 s before the bar would end: the layer is kept (a bar loop keeps
    // its length; the rest of the bar is silent).
    expect((await looper(page)).layers).toBe(1);
    await page.mouse.up();
    // The click that follows is the same press: it doesn't arm an overdub.
    await page.waitForTimeout(800);
    await expect(frame.locator("#pedal")).toHaveAccessibleName("Overdub");
    expect((await looper(page)).status).toBe("stopped");
  });

  // I: after a mouse click on a button, the letter and number keys did nothing and Space pressed that
  // button again (the key handler skipped any focused button). The keyboard half runs first, before any
  // mouse click on the page.
  test("I: a button reached with the keyboard keeps Space for itself; keys still work after a mouse click on a button, and Space presses the pedal, not the button", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const frame = await open(page);
    await recordStopped(page);
    const mute = frame.locator(".layers li .mute").first();
    const clickSwitch = frame.locator("#click");
    const pedal = frame.locator("#pedal");

    // Reached with Tab from the button before it: shown focused, so Space presses it and not the pedal.
    await frame.locator("#undo").focus();
    await page.keyboard.press("Tab");
    const focused = await toolRealm(page).evaluate(
      () => document.activeElement?.id,
    );
    // Was a test.skip of its own test: when Tab lands elsewhere, only this half is left out.
    if (focused !== "redo" && focused !== "click")
      test.info().annotations.push({
        type: "skipped",
        description: `keyboard half: focus went to ${focused}`,
      });
    else {
      if (focused !== "click") await page.keyboard.press("Tab");
      await expect(clickSwitch).toBeFocused();
      const before = await clickSwitch.getAttribute("aria-pressed");
      await page.keyboard.press("Space");
      await expect(clickSwitch).not.toHaveAttribute("aria-pressed", before!);
      await expect(pedal).toHaveAccessibleName("Overdub");
      expect((await looper(page)).status).toBe("stopped");
    }

    // A mouse click on Mute leaves it focused; 1 still unmutes, C still toggles the click.
    await mute.click();
    await expect(mute).toHaveAttribute("aria-pressed", "true");
    await expect(mute).toBeFocused();
    await page.keyboard.press("1");
    await expect(mute).toHaveAttribute("aria-pressed", "false");
    const clickBefore = await clickSwitch.getAttribute("aria-pressed");
    await page.keyboard.press("c");
    await expect(clickSwitch).not.toHaveAttribute("aria-pressed", clickBefore!);

    // A mouse click on the Click switch, then Space: the pedal arms an overdub and the switch stays put.
    await clickSwitch.click();
    await expect(clickSwitch).toBeFocused();
    const switchNow = await clickSwitch.getAttribute("aria-pressed");
    await page.keyboard.press("Space");
    await expect(pedal).toHaveAccessibleName("Cancel overdub");
    await expect(clickSwitch).toHaveAttribute("aria-pressed", switchNow!);
    // Space again cancels it (once: not the switch as well).
    await page.keyboard.press("Space");
    await expect(pedal).toHaveAccessibleName("Overdub", { timeout: 10_000 });
    await expect(clickSwitch).toHaveAttribute("aria-pressed", switchNow!);
    await expect.poll(async () => (await looper(page)).status).toBe("stopped");

    // Z after a mouse click on Mute: Undo takes the layer away.
    await page.waitForTimeout(1_000);
    await mute.click();
    await page.keyboard.press("z");
    await expect.poll(async () => (await looper(page)).layers).toBe(0);
  });

  // Looper plan B3 (11 December): the device's overdub timing, where it can be seen and measured. Then
  // finding H, in the same Advanced section.
  test("B3: Advanced shows the overdub timing, and Measure changes it; H: an overdub set to 'Until I press again' goes on past 8 passes until pressed", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const frame = await open(page, 240); // one bar = 1 s, so 8 passes = 8 s
    await frame.locator("#more-options summary").click();
    const line = frame.locator("#timing");
    await expect(line).toHaveText(
      /^Overdub timing: (measured, \d+ ms|not measured on this device)$/,
    );
    const measure = frame.locator("#measure");
    await expect(measure).toBeEnabled();
    await measure.click();
    await expect(line).toHaveText("Overdub timing: measuring…");
    await expect(measure).toBeDisabled();
    // Measure runs the app's automatic sound check (apps/web/src/sandbox/sound-check/sound-check.ts). Chromium's fake
    // microphone plays its own tone and never hears the chirps, so after the first rounds the check asks for
    // one side of the headphones at the microphone; left alone it gives up after about 30 s. Skip ends it at
    // once, and the line and the button come back.
    const cover = page.getByTestId("sound-check");
    await expect(cover).toBeVisible();
    await expect(cover).toContainText("Hold one side to the microphone", {
      timeout: 15_000,
    });
    await page.getByTestId("sound-check-skip").click();
    await expect(cover).toHaveCount(0);
    await expect(line).not.toHaveText("Overdub timing: measuring…", {
      timeout: 5_000,
    });
    await expect(frame.locator("#message")).toHaveText(
      /Overdub timing measured: \d+ ms\.|\S/,
    );
    await expect(frame.locator("#message")).not.toContainText(
      "listening for 8",
    );
    await expect(measure).toBeEnabled();

    // H: Advanced is open already.
    await frame.locator("#passes").selectOption("8");
    await recordStopped(page);
    await frame.locator("#pedal").press("Enter");
    await expect(frame.locator("#status")).toHaveText("Overdubbing", {
      timeout: 10_000,
    });
    expect((await looper(page)).endsAt).toBeNull();
    await page.waitForTimeout(10_000);
    expect(await looper(page)).toMatchObject({
      status: "overdubbing",
      endsAt: null,
    });
    await frame.locator("#pedal").press("Enter");
    await expect
      .poll(() => looper(page), { timeout: 10_000 })
      .toMatchObject({ status: "playing", layers: 2 });
  });
});

// J: on a 393px phone, Other was a clipped circle on its own row, and Play overlapped Stop by about 8px.
test.describe("phone", () => {
  test.use({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
  });

  test("J: Other sits on the lengths row, and Play and Stop don't overlap", async ({
    page,
  }) => {
    test.setTimeout(45_000);
    await page.goto("/templates/looper/edit");
    await expect(status(page)).toHaveText("running");
    const frame = toolFrame(page);
    await expect(frame.locator("#hint")).not.toBeEmpty();
    const chip = (await frame.locator(".lengths .chip").first().boundingBox())!;
    const other = (await frame.locator(".lengths .other").boundingBox())!;
    expect(Math.abs(other.y - chip.y)).toBeLessThan(1);
    expect(Math.abs(other.width - chip.width)).toBeLessThan(2);
    expect(Math.abs(other.height - chip.height)).toBeLessThan(2);

    const apart = async () => {
      const play = (await frame.locator("#play").boundingBox())!;
      const stop = (await frame.locator("#stop").boundingBox())!;
      const deck = (await frame.locator(".deck > .transport").boundingBox())!;
      expect(play.x + play.width).toBeLessThanOrEqual(stop.x + 0.5);
      expect(stop.x + stop.width).toBeLessThanOrEqual(
        deck.x + deck.width + 0.5,
      );
    };
    await frame.locator("#pedal").tap();
    await expect(frame.locator("#play")).toBeVisible({ timeout: 10_000 });
    await apart();
    await expect(frame.locator("#status")).toHaveText("Stopped", {
      timeout: 15_000,
    });
    await apart();
  });
});
