import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { parseToolFile } from "../../packages/protocol/src/index";
import { consolePanel, openCode, status, toolFrame } from "./helpers";

// Chromatic Tuner with Tuner & Long Tones merged in (6 December 2026): one Start/Stop, the instrument
// picker and the meter up front; the long-tone hold timer behind "Hold a note"; the rest under Advanced.

const TEMPLATE_DIR = join(import.meta.dirname, "..", "..", "templates");
const TITLE = parseToolFile(
  readFileSync(join(TEMPLATE_DIR, "chromatic-tuner.html"), "utf8"),
).manifest.title;

async function openTuner(page: Page) {
  await page.goto("/templates/chromatic-tuner/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITLE);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

test("the tuner's first screen is Start listening, the instrument and the meter, with Advanced closed", async ({
  page,
}) => {
  const frame = await openTuner(page);
  const listen = frame.getByRole("button", { name: "Start listening" });
  await expect(listen).toBeVisible();
  await expect(listen).toHaveClass(/lab-primary/);
  // One Start: the tuner's own button is hidden, and ours sits above the meter.
  await expect(frame.locator("lab-tuner .lab-tuner-start")).toBeHidden();
  const listenBox = (await listen.boundingBox())!;
  const meterBox = (await frame.locator("lab-tuner").boundingBox())!;
  expect(listenBox.y).toBeLessThan(meterBox.y);
  await expect(frame.getByLabel("Instrument")).toBeVisible();
  await expect(frame.getByLabel("Hold a note")).not.toBeChecked();
  await expect(frame.locator("#hold-card")).toBeHidden();
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  await expect(frame.locator("#advanced lab-slider#reference")).toBeHidden();
  // Play reference is never disabled: on Chromatic it plays A4, on a guitar the open strings.
  await expect(frame.locator("#play")).toBeEnabled();
  await expect(frame.locator("#play")).toHaveText("Play A4");
  await frame.getByLabel("Instrument").selectOption("guitar");
  await expect(frame.locator("#play")).toHaveText("Play open strings");
  await expect(frame.locator("#tuning")).toHaveText(
    "E2 · A2 · D3 · G3 · B3 · E4",
  );
  await frame.locator("#play").click();
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#advanced lab-slider#reference")).toBeVisible();
  await openCode(page);
  await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
});

test("the tuner hears the fake microphone's A4, counts time in tune, and Stop listening stops it", async ({
  page,
}) => {
  const frame = await openTuner(page);
  await expect(page.getByTestId("permissions")).toHaveText(
    "Uses the microphone",
  );
  await frame.getByRole("button", { name: "Start listening" }).click();
  await expect(page.getByTestId("listening")).toBeVisible();
  const stop = frame.getByRole("button", { name: "Stop listening" });
  await expect(stop).toBeVisible();
  await expect(frame.locator("lab-tuner .lab-tuner-note strong")).toHaveText(
    "A4",
    { timeout: 8_000 },
  );
  await expect
    .poll(
      async () =>
        parseFloat((await frame.locator("#session").textContent()) ?? "0"),
      { timeout: 8_000 },
    )
    .toBeGreaterThan(0.5);
  await stop.click();
  await expect(page.getByTestId("listening")).toBeHidden();
  await expect(
    frame.getByRole("button", { name: "Start listening" }),
  ).toBeVisible();
});

test("Hold a note times the long tone on a target, with the history strip (from Tuner & Long Tones)", async ({
  page,
}) => {
  const frame = await openTuner(page);
  await frame.getByLabel("Hold a note").check();
  await expect(frame.locator("#hold-card")).toBeVisible();
  // Any note and nothing heard yet: Play reference still plays something (A4) instead of sitting disabled.
  await expect(frame.locator("#play")).toBeEnabled();
  await expect(frame.locator("#play")).toHaveText("Play A4");
  await frame.getByLabel("Target note").selectOption("A4");
  await expect(frame.locator("#play")).toHaveText("Play A4");
  await frame.getByLabel("Target note").selectOption("C4");
  await expect(frame.locator("#play")).toHaveText("Play C4");
  await frame.getByLabel("Target note").selectOption("A4");
  await frame.getByRole("button", { name: "Start listening" }).click();
  await expect(page.getByTestId("listening")).toBeVisible();
  await expect(frame.locator("lab-tuner .lab-tuner-note strong")).toHaveText(
    "A4",
  );
  await expect(frame.locator("lab-tuner .lab-tuner-status")).toHaveText(
    "In tune",
    { timeout: 8_000 },
  );
  // The bursts' 0.2 s gaps are shorter than the hold timer's grace period, so the hold keeps growing.
  await expect
    .poll(
      async () =>
        parseFloat((await frame.locator("#held").textContent()) ?? "0"),
      { timeout: 8_000 },
    )
    .toBeGreaterThan(1);
  // The pitch-history strip draws the last seconds and sums them up for screen readers.
  const strip = frame.locator("lab-tuner .lab-tuner-history");
  await expect(strip).toBeVisible();
  await expect(strip.locator("polyline").first()).toBeAttached();
  await expect(strip).toHaveAttribute(
    "aria-label",
    /^Pitch history, last 8 seconds: in tune \d+% of the time/,
  );
  // Stopping ends the hold and keeps the best.
  await frame.getByRole("button", { name: "Stop listening" }).click();
  await expect(frame.locator("#held")).toHaveText("0.0 s");
  await expect(frame.locator("#best")).toHaveText(/^Best: \d+\.\d s$/);
});

test("the A4 reference is shared: either mode's change is the other's, after a reload too (I-2)", async ({
  page,
}) => {
  const frame = await openTuner(page);
  const reference = (mode: string) =>
    frame.locator(
      `#stage[data-tool="${mode}"] lab-slider#reference input[type=range]`,
    );
  await frame.locator("#advanced summary").press("Enter");
  // A press before the saved settings arrive is undone by them (as before I-2), so press until it holds.
  await expect(async () => {
    await frame.locator('[data-a4="442"]').click();
    await expect(reference("tuner")).toHaveValue("442", { timeout: 1_000 });
  }).toPass();
  await frame.locator('#tool-switch [data-switch="drone"]').press("Enter");
  await expect(reference("drone")).toHaveValue("442");
  // The drone's slider: one step down, as a hand would.
  await reference("drone").evaluate((input: HTMLInputElement) => {
    input.value = "441";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await frame.locator('#tool-switch [data-switch="tuner"]').press("Enter");
  await expect(reference("tuner")).toHaveValue("441");
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(
    toolFrame(page).locator(
      '#stage[data-tool="tuner"] lab-slider#reference input[type=range]',
    ),
  ).toHaveValue("441");
});
