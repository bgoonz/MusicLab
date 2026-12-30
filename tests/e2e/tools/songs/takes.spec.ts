import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

// lab.takes: the app records the (fake) microphone, keeps the take on this device and plays it back.
// The fake microphone plays bursts of A4 (playwright.config.ts), so a take has a real waveform.

const RECORDER = (permissions: string[]) =>
  toolFile(
    `takes-${permissions.join("-") || "none"}`,
    `
  <button id="record">Record</button>
  <button id="stop">Stop</button>
  <button id="play">Play last</button>
  <button id="save">Save last</button>
  <button id="remove">Delete last</button>
  <pre id="out"></pre>
  <pre id="state"></pre>
  <script>
    const out = (value) => { document.getElementById("out").textContent = typeof value === "string" ? value : JSON.stringify(value); };
    const fail = (error) => out("error: " + error.message);
    let last = null;
    // Not from a press: the app refuses to start recording.
    lab.takes.record().then(() => out("recorded without a press"), fail);
    try { lab.takes.onChange((state) => { document.getElementById("state").textContent = state.status + " " + state.count; }); } catch (error) { fail(error); }
    document.getElementById("record").onclick = () => lab.takes.record({ name: "Scale run", bpm: 90 }).then((r) => out("started " + r.id), fail);
    document.getElementById("stop").onclick = async () => {
      try {
        last = await lab.takes.stop();
        const peaks = await lab.takes.peaks(last);
        const list = await lab.takes.list();
        out({ name: last.name, long: last.duration > 1, bpm: last.bpm, loud: Math.max(...peaks) > 0.05, count: list.length, keys: Object.keys(last).sort() });
      } catch (error) { fail(error); }
    };
    document.getElementById("play").onclick = () => lab.takes.play(last, { from: 0.2 }).then(() => out("playing"), fail);
    document.getElementById("save").onclick = () => lab.takes.save(last).then((r) => out(r), fail);
    document.getElementById("remove").onclick = () => lab.takes.remove(last).then((r) => out("removed " + r), fail);
  </script>`,
    { permissions },
  );

test("a tool needs the record permission for takes", async ({ page }) => {
  await runTool(page, RECORDER([]));
  await expect(toolFrame(page).locator("#out")).toContainText(
    'needs "record" in its manifest permissions',
  );
  await expect(page.getByTestId("takes-panel")).toHaveCount(0);
});

test("the app records a take on a press, shows it's recording, keeps it and plays it back", async ({
  page,
}) => {
  await runTool(page, RECORDER(["record"]));
  const frame = toolFrame(page);
  const out = frame.locator("#out");
  // Before any press, the app refuses.
  await expect(out).toContainText(
    "Start a take from a button the musician presses",
  );
  await expect(page.getByTestId("permissions")).toContainText("Records takes");

  await frame.getByRole("button", { name: "Record" }).click();
  await expect(out).toContainText("started take-");
  // The app's own sign, outside the tool's frame.
  const indicator = page.getByTestId("recording");
  await expect(indicator).toContainText("Recording a take");
  await expect(frame.locator("#state")).toHaveText(/^recording 0/);
  await page.waitForTimeout(1_800);
  await frame.getByRole("button", { name: "Stop" }).click();
  await expect(indicator).toHaveCount(0);
  await expect(out).toContainText('"name":"Scale run"');
  await expect(out).toContainText('"long":true');
  await expect(out).toContainText('"bpm":90');
  await expect(out).toContainText('"loud":true');
  await expect(out).toContainText('"count":1');
  // A tool learns about the take, never its audio.
  await expect(out).not.toContainText("blob");
  await expect(frame.locator("#state")).toHaveText("idle 1");

  // The app lists it under the tool.
  const panel = page.getByTestId("takes-panel");
  await expect(panel.getByTestId("take-row")).toHaveCount(1);
  await expect(panel).toContainText("Scale run");
  await expect(panel).toContainText("90 BPM");

  // The tool plays it in the app's player.
  await frame.getByRole("button", { name: "Play last" }).click();
  await expect(frame.locator("#state")).toHaveText("playing 1");
  await expect(panel.getByRole("button", { name: "Stop" })).toBeVisible();
  await panel.getByRole("button", { name: "Stop" }).click();
  await expect(frame.locator("#state")).toHaveText("idle 1");

  // Renaming in the app's list; saving there downloads at once (the musician pressed Save).
  await panel.getByRole("button", { name: "Rename Scale run" }).click();
  await panel.getByLabel("Name for Scale run").fill("Scale run, slower");
  await panel.getByLabel("Name for Scale run").press("Enter");
  await expect(panel).toContainText("Scale run, slower");
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Save Scale run, slower" }).click();
  expect((await download).suggestedFilename()).toMatch(
    /^Scale run, slower\.(webm|m4a)$/,
  );

  // A tool's save and delete go through the app's question.
  const dialog = page.getByTestId("confirm-dialog");
  await frame.getByRole("button", { name: "Save last" }).click();
  await expect(dialog.getByRole("heading")).toHaveText(
    /^Save Scale run, slower\.(webm|m4a)\?$/,
  );
  await page.getByTestId("confirm-cancel").click();
  await expect(out).toContainText('"saved":false');
  // After a Cancel the app won't ask again for 2 s.
  await page.waitForTimeout(3_000);
  await frame.getByRole("button", { name: "Delete last" }).click();
  await expect(dialog.getByRole("heading")).toHaveText(
    "Delete “Scale run, slower”?",
  );
  await page.getByTestId("confirm-ok").click();
  await expect(out).toHaveText("removed true");
  await expect(page.getByTestId("takes-panel")).toHaveCount(0);
});

test("the app's Stop on the recording sign ends a take the tool started", async ({
  page,
}) => {
  await runTool(page, RECORDER(["record"]));
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Record" }).click();
  const indicator = page.getByTestId("recording");
  await expect(indicator).toContainText("Recording a take");
  await page.waitForTimeout(1_000);
  await indicator.getByRole("button", { name: "Stop" }).click();
  await expect(indicator).toHaveCount(0);
  await expect(
    page.getByTestId("takes-panel").getByTestId("take-row"),
  ).toHaveCount(1);
  await expect(frame.locator("#state")).toHaveText("idle 1");
});

/** Counts the app's open microphone tracks (the page itself, not the tool's frame). */
async function watchMicrophone(page: Page) {
  await page.addInitScript(() => {
    if (window.top !== window || !navigator.mediaDevices) return;
    const tracks: MediaStreamTrack[] = [];
    const open = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await open(constraints);
      tracks.push(...stream.getTracks());
      return stream;
    };
    (window as unknown as { liveTracks: () => number }).liveTracks = () =>
      tracks.filter((track) => track.readyState === "live").length;
  });
  return () =>
    page.evaluate(() =>
      (window as unknown as { liveTracks: () => number }).liveTracks(),
    );
}

test("a tool that stops responding while recording a take lets the microphone go and keeps the take", async ({
  page,
}) => {
  const liveTracks = await watchMicrophone(page);
  await runTool(
    page,
    toolFile(
      "takes-freeze",
      `
    <button id="record">Record</button>
    <button id="freeze">Freeze</button>
    <pre id="out"></pre>
    <script>
      document.getElementById("record").onclick = () => lab.takes.record({ name: "Before the freeze" }).then(() => { document.getElementById("out").textContent = "started"; });
      document.getElementById("freeze").onclick = () => setTimeout(() => { while (true) {} }, 200);
    </script>`,
      { permissions: ["record"] },
    ),
  );
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Record" }).click();
  await expect(frame.locator("#out")).toHaveText("started");
  await expect(page.getByTestId("recording")).toContainText("Recording a take");
  expect(await liveTracks()).toBeGreaterThan(0);
  await page.waitForTimeout(1_200);
  await frame.getByRole("button", { name: "Freeze" }).click();
  await expect(page.getByRole("alert")).toContainText("stopped responding", {
    timeout: 15_000,
  });
  // The recording sign is gone with the tool, so the microphone must be too.
  await expect.poll(liveTracks, { timeout: 5_000 }).toBe(0);
  // The take so far was kept. (The browser may need a moment to tear down the frozen process.)
  await page.getByRole("button", { name: "Restart tool" }).click();
  await expect(
    page.getByTestId("takes-panel").getByTestId("take-row"),
  ).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByTestId("takes-panel")).toContainText(
    "Before the freeze",
  );
});

test("two of the app's questions at once are asked in turn, and both answer", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "takes-two-questions",
      `
    <button id="record">Record</button>
    <button id="stop">Stop</button>
    <button id="both">Export and save</button>
    <pre id="out"></pre>
    <script>
      let last = null;
      const answers = [];
      const show = () => { document.getElementById("out").textContent = answers.join(" | "); };
      document.getElementById("record").onclick = () => lab.takes.record({ name: "Run" });
      document.getElementById("stop").onclick = async () => { last = await lab.takes.stop(); answers.push("stopped"); show(); };
      document.getElementById("both").onclick = () => {
        lab.export({ name: "notes", type: "txt", data: "hi" }).then((r) => { answers.push("export " + r.saved); show(); }, (e) => { answers.push("export error " + e.message); show(); });
        lab.takes.save(last).then((r) => { answers.push("take " + r.saved); show(); }, (e) => { answers.push("take error " + e.message); show(); });
      };
    </script>`,
      { permissions: ["record", "export"] },
    ),
  );
  const frame = toolFrame(page);
  const out = frame.locator("#out");
  await frame.getByRole("button", { name: "Record" }).click();
  await expect(page.getByTestId("recording")).toContainText("Recording a take");
  await page.waitForTimeout(1_000);
  await frame.getByRole("button", { name: "Stop" }).click();
  await expect(out).toHaveText("stopped");

  await frame.getByRole("button", { name: "Export and save" }).click();
  const dialog = page.getByTestId("confirm-dialog");
  await expect(dialog.getByRole("heading")).toHaveText("Save notes.txt?");
  await page.getByTestId("confirm-cancel").click();
  await expect(out).toContainText("export false");
  // The second question waited its turn instead of replacing the first.
  await expect(dialog.getByRole("heading")).toHaveText(
    /^Save Run\.(webm|m4a)\?$/,
  );
  await page.getByTestId("confirm-cancel").click();
  await expect(out).toHaveText("stopped | export false | take false");
  await expect(dialog).toHaveCount(0);
});
