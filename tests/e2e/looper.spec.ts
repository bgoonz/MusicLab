import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { runTool, status, toolFile, toolFrame } from "./helpers";

// lab.looper: the app records the (fake) microphone into a loop on its own AudioContext and plays the
// layers back; the tool sees only the state. The fake microphone plays bursts of A4 (playwright.config.ts).

/** The tool's own frame, for reading lab.looper's state. */
const toolRealm = (page: Page) => page.frames().find((f) => f.url().includes("/run.html"))!;
const looperState = (page: Page) => toolRealm(page).evaluate(() => {
  const state = window.lab.looper.state;
  return { status: state.status, length: state.length, bars: state.bars, recording: state.recording, layers: state.layers.map((l) => ({ muted: l.muted, peak: l.peak })), redo: state.redo, speed: state.speed, reverse: state.reverse, input: state.input };
});

const PROBE = (permissions: string[]) => toolFile(`looper-${permissions.join("-") || "none"}`, `
  <button id="record">Record</button>
  <pre id="out"></pre>
  <script>
    const out = (value) => { document.getElementById("out").textContent = value; };
    // Not from a press: the app refuses.
    lab.looper.record({ bars: 1, bpm: 120 }).then(() => out("recorded without a press"), (error) => out("error: " + error.message));
    document.getElementById("record").onclick = () => lab.looper.record({ bars: 1, bpm: 240 }).then((r) => out("started " + r.id), (error) => out("error: " + error.message));
  </script>`, { permissions });

test("a tool needs the record permission for the looper", async ({ page }) => {
  await runTool(page, PROBE([]));
  await expect(toolFrame(page).locator("#out")).toContainText('needs "record" in its manifest permissions to use lab.looper');
  await expect(page.getByTestId("looper-panel")).toHaveCount(0);
});

test("the looper records only from a press inside the tool", async ({ page }) => {
  await runTool(page, PROBE(["record"]));
  const frame = toolFrame(page);
  await expect(frame.locator("#out")).toContainText("Start recording from a button the musician presses");
  await expect(page.getByTestId("looper-recording")).toHaveCount(0);
  await frame.getByRole("button", { name: "Record" }).click();
  await expect(frame.locator("#out")).toContainText("started layer-");
  // The app's own sign while the microphone is open, then the loop strip once it plays.
  await expect(page.getByTestId("looper-recording")).toBeVisible();
  await expect(page.getByTestId("looper-recording")).toHaveCount(0, { timeout: 5_000 });
  await expect(page.getByTestId("looper-panel")).toContainText("1 layer");
  await page.getByTestId("looper-panel").getByRole("button", { name: "Stop loop" }).click();
  await expect(page.getByTestId("looper-panel")).toContainText("stopped");
});

test("Looper Pedal records a loop in bars, overdubs, mutes, undoes, saves a WAV and keeps takes", async ({ page }) => {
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
  await expect(frame.getByRole("group", { name: "Input source" })).toBeVisible();
  // The page settles as the permission check answers; retry if the first click landed mid-move.
  await expect(async () => {
    await frame.getByRole("button", { name: "MIDI" }).click();
    await expect(frame.getByRole("button", { name: "MIDI" })).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 8_000 });
  await expect(frame.getByText("Notes you play on a MIDI keyboard")).toBeVisible();
  const mic = frame.getByRole("button", { name: "Microphone", exact: true });
  await expect(async () => {
    await mic.click();
    await expect(mic).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 8_000 });
  const allow = frame.getByRole("button", { name: "Allow microphone" });
  await expect(async () => {
    if (await allow.isVisible()) await allow.click();
    await expect(frame.getByLabel("Audio input")).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 10_000 });
  // An interface's input, and a level check before recording: the app shows its own sign meanwhile.
  await frame.getByLabel("Input channel").selectOption("1");
  await frame.getByRole("button", { name: "Check input" }).click();
  await expect(page.getByTestId("looper-recording")).toContainText("checking the input");
  await expect.poll(() => frame.locator("#check-level").evaluate((m) => (m as HTMLMeterElement).value), { timeout: 5_000 }).toBeGreaterThan(0);
  await frame.getByRole("button", { name: "Stop checking" }).click();
  await expect(page.getByTestId("looper-recording")).toHaveCount(0);
  expect((await looperState(page)).input).toMatchObject({ channel: 1 });
  // The app answers a tool at most 10 requests a second. Setting up the input took most of them, faster
  // than a person could, and the settings below each save: let those clear, or Record is refused.
  await page.waitForTimeout(1_100);
  // One bar of 4 at 120 BPM: a two-second loop, with no count-in to keep the test short.
  await expect(frame.getByRole("radio", { name: "With a click" })).toBeChecked();
  await frame.getByLabel("Tempo (BPM)").fill("120");
  await frame.getByLabel("Tempo (BPM)").press("Tab");
  await frame.getByRole("radio", { name: "1 bar" }).check();
  await frame.getByLabel("Count in one bar").uncheck();
  const click = frame.getByRole("button", { name: "Click", exact: true });
  await click.click();
  await expect(click).toHaveAttribute("aria-pressed", "false");

  await frame.getByRole("button", { name: "Record" }).click();
  await expect(page.getByTestId("looper-recording")).toContainText("Looper recording");
  await expect(frame.locator("#status")).toHaveText("Recording the loop");
  await expect(frame.getByRole("button", { name: "Stop early" })).toBeVisible();
  await expect(frame.locator("#status")).toHaveText("Playing", { timeout: 6_000 });
  await expect(page.getByTestId("looper-recording")).toHaveCount(0);
  // Stop and Play, separate buttons.
  await expect(frame.getByRole("button", { name: "Play" })).toBeDisabled();
  await frame.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(frame.locator("#status")).toHaveText("Stopped");
  await expect(frame.getByRole("button", { name: "Stop", exact: true })).toBeDisabled();
  await frame.getByRole("button", { name: "Play" }).click();
  await expect(frame.locator("#status")).toHaveText("Playing");
  await expect(frame.getByLabel("Tempo (BPM)")).toBeHidden();
  await expect(frame.locator("#numbers")).toContainText("120 BPM");
  let state = await looperState(page);
  expect(state.length).toBeCloseTo(2, 2);
  expect(state.layers).toHaveLength(1);
  // The fake microphone's bursts are in the layer.
  expect(state.layers[0]!.peak).toBeGreaterThan(0.05);
  await expect(frame.getByRole("img", { name: "Layer 1 waveform" })).toBeVisible();

  // An overdub records one pass over the playing loop.
  await frame.getByRole("button", { name: "Overdub" }).click();
  await expect(page.getByTestId("looper-recording")).toContainText("overdubbing layer 2");
  await expect(frame.getByRole("listitem")).toHaveCount(2, { timeout: 6_000 });
  await expect(frame.locator("#status")).toHaveText("Playing");

  await frame.getByRole("button", { name: "Mute Layer 1" }).click();
  await expect(frame.getByRole("button", { name: "Mute Layer 1" })).toHaveAttribute("aria-pressed", "true");
  expect((await looperState(page)).layers.map((l) => l.muted)).toEqual([true, false]);

  await frame.getByRole("button", { name: "Undo" }).click();
  await expect(frame.getByRole("listitem")).toHaveCount(1);
  await frame.getByRole("button", { name: "Redo" }).click();
  await expect(frame.getByRole("listitem")).toHaveCount(2);

  // The notes in the loop as it sounds (layer 2; layer 1 is muted): the test microphone's A4 bursts.
  await frame.getByRole("button", { name: "Show the notes" }).press("Enter");
  await expect(frame.locator("#heard-chords")).toContainText("A4", { timeout: 60_000 });
  await expect(frame.locator("#heard-notes")).toContainText("lowest A4");

  await frame.getByRole("button", { name: "Half speed" }).click();
  await expect(frame.getByRole("button", { name: "Half speed" })).toHaveAttribute("aria-pressed", "true");
  await frame.getByRole("button", { name: "Reverse" }).click();
  state = await looperState(page);
  expect(state).toMatchObject({ speed: 0.5, reverse: true });
  await frame.getByRole("button", { name: "Half speed" }).click();
  await frame.getByRole("button", { name: "Reverse" }).click();

  await expect.poll(async () => { const now = await looperState(page); return `${now.speed} ${now.reverse}`; }).toBe("1 false");
  // The app answers at most 10 requests a second; let the presses above clear first.
  await page.waitForTimeout(1_100);
  // Saving goes through the app's own question.
  const dialog = page.getByTestId("confirm-dialog");
  await frame.getByRole("button", { name: "Save as WAV" }).click();
  await expect(dialog.getByRole("heading")).toHaveText("Save Loop at 120 BPM.wav?");
  const download = page.waitForEvent("download");
  await page.getByTestId("confirm-ok").click();
  expect((await download).suggestedFilename()).toBe("Loop at 120 BPM.wav");
  await expect(frame.locator("#message")).toHaveText("Saved Loop at 120 BPM.wav.");

  // Keeping the loop puts the mix and each layer in the takes list under the tool.
  // From the keyboard too: a press just as the app's question closes can miss the frame.
  await expect(dialog).toHaveCount(0);
  await frame.getByRole("button", { name: "Keep as takes" }).press("Enter");
  await expect(frame.locator("#message")).toContainText("Kept the mix and 2 layers");
  await expect(page.getByTestId("takes-panel").getByTestId("take-row")).toHaveCount(3);

  // The takes list is still arriving under the tool, and the frame shrinks as the row goes, so press
  // these two from the keyboard rather than at a position.
  await frame.getByRole("button", { name: "Delete Layer 1" }).press("Enter");
  await expect(frame.getByRole("listitem")).toHaveCount(1);
  await frame.getByRole("button", { name: "Clear" }).press("Enter");
  await expect(frame.locator("#status")).toHaveText("Ready to record");
  await expect(page.getByTestId("looper-panel")).toHaveCount(0);
});

test("Looper Pedal's free loop waits for the musician to play, and has no tempo of its own", async ({ page }) => {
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
  await expect(frame.getByRole("button", { name: "Click", exact: true })).toBeDisabled();
  await frame.getByRole("button", { name: "Record" }).click();
  // The test microphone's bursts start the loop; until then it listens.
  await expect(frame.getByRole("button", { name: "Finish loop" })).toBeVisible({ timeout: 8_000 });
  await expect(frame.locator("#status")).toHaveText("Recording the loop");
  expect((await looperState(page)).recording).not.toMatchObject({ sound: true });
  await page.waitForTimeout(1_600);
  await frame.getByRole("button", { name: "Finish loop" }).click();
  await expect(frame.locator("#status")).toHaveText("Playing", { timeout: 4_000 });
  const state = await looperState(page);
  expect(state.bars).toBeNull();
  expect(state.length).toBeGreaterThan(1);
  await expect(frame.locator("#numbers")).not.toContainText("BPM");
  await expect(frame.getByRole("button", { name: "Overdub" })).toBeVisible();
  // Number keys mute layers.
  await frame.locator("#status").click();
  await frame.locator("body").press("1");
  await expect.poll(async () => (await looperState(page)).layers[0]?.muted).toBe(true);
  await frame.getByRole("button", { name: "Clear" }).press("Enter");
  await expect(frame.locator("#status")).toHaveText("Ready to record");
});

test("Looper Pedal fits a 390 px phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  await expect(toolFrame(page).getByRole("button", { name: "Record" })).toBeVisible();
  const overflow = await toolRealm(page).evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
