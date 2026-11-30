import { expect, test } from "@playwright/test";
import { consolePanel, openCode, runTool, toolFile, toolFrame } from "./helpers";

// Chromium's fake microphone plays A4 bursts (see playwright.config.ts).

const LISTENER = `
  <button id="listen">Listen</button>
  <output id="pitch">–</output>
  <output id="onsets">0</output>
  <output id="error"></output>
  <script>
    let onsets = [];
    document.getElementById("listen").addEventListener("click", async () => {
      try {
        await lab.mic.start();
        lab.mic.onPitch((p) => { document.getElementById("pitch").textContent = p.note + " " + p.cents; });
        lab.mic.onOnset((o) => {
          onsets.push(o.time);
          document.getElementById("onsets").textContent = String(onsets.length);
          if (onsets.length > 1) document.getElementById("onsets").dataset.gap = (onsets.at(-1) - onsets.at(-2)).toFixed(3);
        });
      } catch (error) {
        document.getElementById("error").textContent = error.message;
      }
    });
  </script>`;

test("a tool with the microphone permission hears pitch and attacks in the sandbox", async ({ page }) => {
  await runTool(page, toolFile("mic-check", LISTENER, { permissions: ["microphone"] }));
  const frame = toolFrame(page);
  await frame.locator("#listen").click();
  await expect(frame.locator("#error")).toHaveText("");
  await expect(frame.locator("#pitch")).toHaveText(/^A4 -?[0-5]$/, { timeout: 8_000 });
  await expect.poll(async () => Number(await frame.locator("#onsets").textContent()), { timeout: 8_000 }).toBeGreaterThanOrEqual(3);
  // Bursts start every 0.5 s.
  const gap = Number(await frame.locator("#onsets").getAttribute("data-gap"));
  expect(Math.abs(gap - 0.5)).toBeLessThan(0.03);
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
});

test("the app shows when it's listening, and its stop button stops the tool's input", async ({ page }) => {
  await runTool(page, toolFile("mic-indicator", `${LISTENER}
    <output id="active">off</output>
    <script>lab.mic.onChange((on) => { document.getElementById("active").textContent = on ? "on" : "off"; });</script>`, { permissions: ["microphone"] }));
  await expect(page.getByTestId("permissions")).toHaveText("Uses the microphone");
  await expect(page.getByTestId("listening")).toHaveCount(0);
  const frame = toolFrame(page);
  await frame.locator("#listen").click();
  await expect(frame.locator("#active")).toHaveText("on");
  await expect(page.getByTestId("listening")).toContainText("Listening to the microphone");
  await page.getByRole("button", { name: "Stop mic" }).click();
  await expect(page.getByTestId("listening")).toHaveCount(0);
  await expect(frame.locator("#active")).toHaveText("off");
});

test("a tool can't get input by skipping the SDK and asking the app directly", async ({ page }) => {
  await runTool(page, toolFile("mic-sneaky", `
    <script>
      setTimeout(() => window.parent.postMessage({ type: "request", id: 999, method: "input.start", params: { source: "microphone" } }, "*"), 200);
    </script>`));
  await page.waitForTimeout(1_500);
  await expect(page.getByTestId("listening")).toHaveCount(0);
});

test("without the permission in its manifest, a tool can't use the microphone", async ({ page }) => {
  await runTool(page, toolFile("mic-denied", LISTENER));
  const frame = toolFrame(page);
  await frame.locator("#listen").click();
  await expect(frame.locator("#error")).toHaveText(/needs "microphone" in its manifest permissions/);
  // Even calling getUserMedia directly fails: the iframe wasn't given the microphone.
  const direct = await page.frames().find((f) => f.url().endsWith("/run.html"))!.evaluate(() =>
    navigator.mediaDevices.getUserMedia({ audio: true }).then(() => "granted", (e: Error) => e.name));
  expect(direct).not.toBe("granted");
});

test("lab.midi explains what's missing instead of failing silently", async ({ page }) => {
  await runTool(page, toolFile("midi-check", `
    <output id="result">…</output>
    <script>
      lab.midi.start().then(() => "started: " + lab.midi.inputs.length + " inputs", (e) => "error: " + e.message)
        .then((text) => { document.getElementById("result").textContent = text; });
    </script>`));
  await expect(toolFrame(page).locator("#result")).toHaveText(/needs "midi" in its manifest permissions/);
});
