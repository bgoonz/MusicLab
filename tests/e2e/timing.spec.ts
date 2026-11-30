import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// Performance matching and microphone latency calibration. Chromium's fake microphone plays A4
// bursts every 0.5 s and can't hear the speakers, so a real measurement can't succeed here: these
// tests check that the flow fails clearly, that manual values reach tools, and matching via
// simulated input.

const sandbox = (page: Page) => page.frames().find((f) => f.url().includes("/run"))!;

test("Settings explains microphone timing and fails clearly when it can't hear the clicks", async ({ page }) => {
  await page.goto("/settings");
  const panel = page.getByTestId("latency-settings");
  await expect(panel).toContainText("Headphones won't work");
  await expect(page.getByTestId("latency-current")).toContainText("Not measured");
  await page.getByTestId("latency-measure").click();
  await expect(page.getByTestId("latency-status")).toContainText("Listening… click");
  // The fake microphone's steady bursts don't line up with the irregular clicks.
  await expect(page.getByTestId("latency-status")).toContainText(/hard to pick out|didn't hear the clicks/, { timeout: 15_000 });
  await expect(page.getByTestId("latency-current")).toContainText("Not measured");
  await expect(page.getByTestId("latency-measure")).toBeVisible();
});

test("a latency set by hand is kept for the device and given to tools that listen", async ({ page }) => {
  await page.goto("/settings");
  await page.getByTestId("latency-input").fill("42");
  await page.getByTestId("latency-input").press("Enter");
  await expect(page.getByTestId("latency-current")).toContainText("42 ms, set by hand");
  await page.reload();
  await expect(page.getByTestId("latency-current")).toContainText("42 ms, set by hand");

  const probe = `<output id="latency">…</output><script>document.getElementById("latency").textContent = String(Math.round(lab.mic.latency * 1000));</script>`;
  await runTool(page, toolFile("latency-probe", probe, { permissions: ["microphone"] }));
  await expect(toolFrame(page).locator("#latency")).toHaveText("42");
  // A tool that doesn't listen isn't told.
  await runTool(page, toolFile("latency-probe-quiet", probe));
  await expect(toolFrame(page).locator("#latency")).toHaveText("0");

  await page.goto("/settings");
  await page.getByTestId("latency-reset").click();
  await expect(page.getByTestId("latency-current")).toContainText("Not measured");
});

test("lab.mic.calibrate runs the app's measurement, shows the listening indicator and reports failure", async ({ page }) => {
  await runTool(page, toolFile("calibrate-check", `
    <button id="go">Measure</button><output id="out">…</output>
    <script>
      document.getElementById("go").addEventListener("click", async () => {
        try {
          const r = await lab.mic.calibrate();
          document.getElementById("out").textContent = r.ok ? "ok " + r.latencyMs : r.reason + " " + r.heard + "/" + r.clicks;
        } catch (e) { document.getElementById("out").textContent = "error " + e.message; }
      });
    </script>`, { permissions: ["microphone"] }));
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(page.getByTestId("listening")).toContainText("Listening to the microphone");
  await expect(frame.locator("#out")).toHaveText(/^(inconsistent|not-heard) \d+\/8$/, { timeout: 20_000 });
  await expect(page.getByTestId("listening")).toHaveCount(0);
  // Nothing was saved for the device.
  expect(await sandbox(page).evaluate(() => (window as unknown as { lab: { mic: { latency: number } } }).lab.mic.latency)).toBe(0);
});

test("lab.mic.calibrate needs the microphone permission", async ({ page }) => {
  await runTool(page, toolFile("calibrate-denied", `
    <output id="out">…</output>
    <script>lab.mic.calibrate().catch((e) => { document.getElementById("out").textContent = e.message; });</script>`));
  await expect(toolFrame(page).locator("#out")).toHaveText(/needs "microphone" in its manifest permissions/);
});

test("lab.score.match scores simulated input in the sandbox, applying the latency offset", async ({ page }) => {
  await runTool(page, toolFile("match-check", `
    <output id="out">…</output>
    <script>
      const expected = [{ beat: 0 }, { beat: 1 }, { beat: 2, pitch: "E4" }, { beat: 4 }];
      const played = [10.01, { time: 10.56 }, { time: 11.03, midi: 64 }, 13.5];
      const r = lab.score.match(expected, played, { bpm: 120, start: 10, latencyMs: 10 });
      document.getElementById("out").textContent = JSON.stringify({
        offsets: r.results.map((n) => n.offsetMs), ratings: r.results.map((n) => n.rating),
        extra: r.extra, bars: r.bars.map((b) => [b.bar, b.score]), score: r.score, windows: lab.score.windows,
      });
    </script>`));
  const out = JSON.parse((await toolFrame(page).locator("#out").textContent())!);
  expect(out).toEqual({
    offsets: [0, 50, 20, null],
    ratings: ["good", "ok", "good", "missed"],
    extra: 1,
    bars: [[0, 92], [1, 0]],
    score: 56,
    windows: { goodMs: 35, okMs: 75, missMs: 150 },
  });
});
