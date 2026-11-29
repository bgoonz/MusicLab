import { expect, test } from "@playwright/test";
import { consolePanel, status, toolFrame } from "./helpers";

const EXAMPLES = ["Gap Click Ramp", "Interval Ear Trainer", "Note Reader", "Groove Pads", "Fretboard Finder"];

for (const title of EXAMPLES) {
  test(`example "${title}" loads without errors`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation").getByRole("button", { name: new RegExp(title) }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(status(page)).toHaveText("running");
    await page.waitForTimeout(500);
    await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
  });
}

test("the metronome clock runs and counts in", async ({ page }) => {
  await page.goto("/");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const play = frame.locator("lab-play-button button");
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#state")).toHaveText(/Count-in|Bar \d/);
  await expect(frame.locator("#state")).toHaveText(/Bar \d of 4/, { timeout: 6_000 });
  await expect(frame.locator("lab-beats .lab-beat.on")).toHaveCount(1);
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await expect(frame.locator("#state")).toHaveText(/Press play/);
});

test("the note reader renders notation and grades answers", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: /Note Reader/ }).click();
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("lab-staff svg")).toBeVisible();
  await frame.locator("lab-keyboard .lab-key").first().dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(/Yes|Try again/);
});
