import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { runTool, status, toolFile, toolFrame } from "./helpers";

// Transcribe by Ear now also holds the Speed Trainer for Your Recordings (merged 6 December 2026).

async function openTemplate(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Loop a Passage in My recording (Transcribe by Ear until 12 December 2026, template reduction round 3). */
async function openRecording(page: Page) {
  const frame = await openTemplate(page, "video-loop-practice");
  const mode = frame.locator('[data-switch="recording"]');
  await mode.press("Enter");
  await expect(mode).toHaveAttribute("aria-pressed", "true");
  return frame;
}

/** The tool's own frame, for calling lab.* directly. */
const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;
// The 4-second A4 test signal the microphone tests use.
const wav = () =>
  readFileSync(
    fileURLToPath(
      new URL("../../.cache/test-audio/a4-bursts.wav", import.meta.url),
    ),
  );

async function openFile(page: Page, name: string) {
  const frame = await openRecording(page);
  await frame.getByRole("button", { name: "Open a recording" }).click();
  const panel = page.getByTestId("media-panel");
  await panel
    .getByTestId("media-panel-file")
    .setInputFiles({ name, mimeType: "audio/wav", buffer: wav() });
  await expect(frame.locator("#file")).toHaveText(name);
  return { frame, panel };
}

test("Transcribe by Ear starts with one action, and shows the practice controls only once a recording is open", async ({
  page,
}) => {
  const frame = await openRecording(page);
  await expect(
    frame.getByRole("button", { name: "Open a recording" }),
  ).toBeVisible();
  for (const hidden of [
    "#work",
    "#find",
    "#advanced",
    "lab-keyboard",
    "#notes",
  ])
    await expect(frame.locator(hidden)).toBeHidden();
  await expect(frame.getByRole("button", { name: "Play" })).toBeHidden();

  await frame.getByRole("button", { name: "Open a recording" }).click();
  const panel = page.getByTestId("media-panel");
  await panel
    .getByTestId("media-panel-file")
    .setInputFiles({ name: "solo.wav", mimeType: "audio/wav", buffer: wav() });
  await expect(frame.locator("#file")).toHaveText("solo.wav");
  await expect(
    frame.getByRole("button", { name: "Open a recording" }),
  ).toBeHidden();
  await expect(frame.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(frame.getByLabel("Speed up each pass")).not.toBeChecked();
  await expect(frame.locator("#speed")).toHaveText("75%");
  await expect(frame.locator("#advanced")).toBeVisible();
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open");
  await expect(frame.getByLabel("Speed up to (%)")).toBeHidden();
  // The player above has Speed, Transpose and Hear; the tool doesn't repeat them.
  for (const label of ["Transpose", "Hear", "Mirror"])
    await expect(frame.getByLabel(label, { exact: true })).toHaveCount(0);
  await expect(frame.getByRole("combobox")).toHaveCount(0);
  await expect(panel.getByLabel("Speed")).toHaveValue("0.75");

  // Play becomes Stop, and Stop stops it.
  await frame.getByRole("button", { name: "Play" }).click();
  await expect(frame.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.playing"))
    .toBe(true);
  await frame.getByRole("button", { name: "Stop" }).click();
  await expect(frame.getByRole("button", { name: "Play" })).toBeVisible();
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.playing"))
    .toBe(false);
});

// Adapted from media.spec.ts "the transcribing template marks a phrase and loops it slowed down".
test("the transcribing template marks a phrase and loops it slowed down", async ({
  page,
}) => {
  const { frame, panel } = await openFile(page, "solo.wav");
  await toolRealm(page).evaluate("lab.media.seek(1.2)");
  await frame.getByRole("button", { name: "Add marker" }).click();
  await expect(frame.locator("#markers li")).toHaveCount(1);
  await frame.locator("#markers button.phrase").first().click();
  await expect(frame.locator("#status")).toContainText(
    "Looping Phrase 1 at 75%",
  );
  await expect(frame.locator("#markers button.phrase").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(panel.getByLabel("Speed")).toHaveValue("0.75");
  // The phrase runs from its marker to the end of the file (there's no next marker).
  await expect
    .poll(() =>
      toolRealm(page).evaluate("[lab.media.state.start, lab.media.state.loop]"),
    )
    .toEqual([1.2, true]);
  await expect(frame.getByRole("button", { name: "Stop" })).toBeVisible();
});

// Adapted from media.spec.ts "the musician's own file plays in the app's player and the speed trainer speeds up each pass".
test("the musician's own file plays in the app's player and speeds up each pass", async ({
  page,
}) => {
  const { frame, panel } = await openFile(page, "lick.wav");
  await expect(panel.getByRole("slider", { name: "Position" })).toBeVisible();
  // Peaks reached the tool, so it can draw its own waveform.
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.peaks.length"))
    .toBeGreaterThan(100);

  // Start slower than the default, in the player above.
  await panel.getByLabel("Speed").selectOption("0.6");
  await expect(frame.locator("#speed")).toHaveText("60%");
  await toolRealm(page).evaluate(
    "lab.media.set({ start: 0, end: 0.6, gap: 0 })",
  );
  await frame.getByLabel("Speed up each pass").check();
  await frame.getByRole("button", { name: "Play" }).click();
  await expect(frame.locator("#status")).toHaveText(
    /Speeding up from 60% to 100%/,
  );
  await expect(panel).toContainText("Speed trainer: 60% → 100%, +5% a pass");
  // Each pass (0.6 s of audio at 60–70%) finishes in about a second and raises the speed by 5%.
  await expect(frame.locator("#speed")).toHaveText(/6[5-9]%|7\d%/, {
    timeout: 6_000,
  });
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.passes"), {
      timeout: 6_000,
    })
    .toBeGreaterThan(0);
  await expect(frame.locator("#best")).toHaveText(/\d+%/);
  await frame.getByRole("button", { name: "Stop" }).click();
  await expect(panel).not.toContainText("Speed trainer");
  // Back at the start speed for the next run up.
  await expect(frame.locator("#speed")).toHaveText("60%");
  await expect(panel.getByLabel("Speed")).toHaveValue("0.6");

  // The target and step are under Advanced.
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Speed up to (%)").fill("80");
  await frame.getByLabel("Speed-up per pass (%)").fill("10");
  await frame.getByLabel("Speed-up per pass (%)").dispatchEvent("change");
  // By keyboard: Advanced has just opened and the frame is still growing, so a click can land beside Play.
  await frame.getByRole("button", { name: "Play" }).press("Enter");
  await expect(panel).toContainText("Speed trainer: 60% → 80%, +10% a pass");
  await frame.getByRole("button", { name: "Stop" }).click();
});

// Adapted from media.spec.ts "markers belong to the recording: a tool adds them, the panel shows, renames and loops them,
// and another tool sees them" (the tool no longer renames: the player above does; the other tool is a small media tool of its own,
// since Song Chord Map was merged into Transcribe by Ear on 10 December 2026).
test("markers belong to the recording: a tool adds them, the panel shows, renames and loops them, and another tool sees them", async ({
  page,
}) => {
  const { frame, panel } = await openFile(page, "tune.wav");
  const markers = panel.getByTestId("markers");
  await expect(markers).toContainText("Mark the intro");

  await toolRealm(page).evaluate("lab.media.seek(1)");
  await frame.getByRole("button", { name: "Add marker" }).click();
  await toolRealm(page).evaluate('lab.media.addMarker("Ending", 3)');
  await expect(panel.getByTestId("marker-tick")).toHaveCount(2);
  await expect(
    markers.getByRole("button", { name: /^Jump to Phrase 1 at 0:01\.0/ }),
  ).toBeVisible();
  await expect(frame.locator("#markers li")).toHaveCount(2);

  // Renamed in the panel; the tool hears it.
  await markers.getByRole("button", { name: "Rename Phrase 1" }).click();
  await markers.getByLabel("New name for Phrase 1").fill("Head");
  await markers.getByLabel("New name for Phrase 1").press("Enter");
  await expect(frame.locator("#markers button.phrase").first()).toContainText(
    "Head",
  );

  // The panel's Loop button loops from one marker to the next.
  await markers.getByRole("button", { name: "Loop Head to Ending" }).click();
  await expect(panel).toContainText("0:01.0 – 0:03.0");
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "[lab.media.state.start, lab.media.state.end, lab.media.state.loop]",
      ),
    )
    .toEqual([1, 3, true]);
  await toolRealm(page).evaluate("lab.media.pause()");
  // A tool's named loop, by marker name, to the end of the file.
  await toolRealm(page).evaluate('lab.media.loopBetween("ending")');
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.start"))
    .toBe(3);
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "lab.media.state.end - lab.media.state.duration",
      ),
    )
    .toBeCloseTo(0, 2);
  // Jumping goes to the marker.
  await markers.getByRole("button", { name: /^Jump to Head/ }).click();
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.time"))
    .toBeCloseTo(1, 1);

  // Another tool opening the same file finds the markers there.
  await runTool(
    page,
    toolFile(
      "other-media-tool",
      `<button id="open">Open a recording</button><script>document.getElementById("open").onclick = () => lab.media.offer({ prompt: "Open", kind: "any" });</script>`,
      { permissions: ["media"] },
    ),
  );
  await toolFrame(page)
    .getByRole("button", { name: "Open a recording" })
    .press("Enter");
  await page
    .getByTestId("media-panel")
    .getByTestId("media-panel-file")
    .setInputFiles({ name: "tune.wav", mimeType: "audio/wav", buffer: wav() });
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "lab.media.markers.map((m) => [m.name, m.time])",
      ),
    )
    .toEqual([
      ["Head", 1],
      ["Ending", 3],
    ]);
  // One batched request replaces them all; removing works by name.
  await toolRealm(page).evaluate(
    'lab.media.set({ markers: [{ time: 0.5, name: "Count-in" }, { time: 2, name: "B" }] })',
  );
  await expect(page.getByTestId("marker-tick")).toHaveCount(2);
  await toolRealm(page).evaluate('lab.media.removeMarker("B")');
  await expect
    .poll(() =>
      toolRealm(page).evaluate("lab.media.markers.map((m) => m.name)"),
    )
    .toEqual(["Count-in"]);
  // A different file has its own (none).
  await page
    .getByTestId("media-panel")
    .getByTestId("media-panel-file")
    .setInputFiles({ name: "other.wav", mimeType: "audio/wav", buffer: wav() });
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.name"))
    .toBe("other.wav");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.markers.length"))
    .toBe(0);
});
