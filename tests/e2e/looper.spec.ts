import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { runTool, status, toolFile, toolFrame } from "./helpers";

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
      layers: state.layers.map((l) => ({ muted: l.muted, peak: l.peak })),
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

test("Looper Pedal fits a 390 px phone without sideways scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  await expect(
    toolFrame(page).getByRole("button", { name: "Record" }),
  ).toBeVisible();
  const overflow = await toolRealm(page).evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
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
