import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { parseToolFile } from "../../packages/protocol/src/index";
import { consolePanel, status, toolFrame } from "./helpers";

const TEMPLATE_DIR = join(import.meta.dirname, "..", "..", "templates");
const TITLES = readdirSync(TEMPLATE_DIR)
  .filter((file) => file.endsWith(".html"))
  .map((file) => parseToolFile(readFileSync(join(TEMPLATE_DIR, file), "utf8")).manifest.title);

async function openTemplate(page: Page, title: string) {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: title, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

for (const title of TITLES) {
  test(`template "${title}" loads without errors or warnings`, async ({ page }) => {
    await openTemplate(page, title);
    await page.waitForTimeout(500);
    await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
  });
}

test("the metronome clock runs and counts in", async ({ page }) => {
  const frame = await openTemplate(page, "Gap Click Ramp");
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
  const frame = await openTemplate(page, "Note Reader");
  await expect(frame.locator("lab-staff svg")).toBeVisible();
  await frame.locator("lab-keyboard .lab-key").first().dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(/Yes|Try again/);
});

test("the drone starts, paces long tones and stops", async ({ page }) => {
  const frame = await openTemplate(page, "Intonation Drone");
  const play = frame.locator("lab-play-button button");
  await play.click();
  await expect(frame.locator("#orb")).toHaveClass(/playing/);
  await expect(frame.locator("#phase")).toHaveText(/Hold/);
  await frame.locator("#add").selectOption("fifth");
  await expect(frame.locator("#extra")).toHaveText("+ fifth");
  await play.click();
  await expect(frame.locator("#phase")).toHaveText(/Press play/);
});

test("the chord play-along follows the progression and flags bad symbols", async ({ page }) => {
  const frame = await openTemplate(page, "Chord Play-Along");
  await frame.locator("#progression").fill("C Q7 G");
  await expect(frame.locator("#error")).toHaveText("Not recognized: Q7");
  await expect(frame.locator(".chip.invalid")).toHaveText("Q7");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#current")).toHaveText("C", { timeout: 6_000 });
  await expect(frame.locator(".chip.current")).toHaveText("C");
});

test("the practice timer counts down and counts reps", async ({ page }) => {
  const frame = await openTemplate(page, "Focused Practice Timer");
  await expect(frame.locator("#time")).toHaveText("10:00");
  await frame.locator("#start").click();
  await expect(frame.locator("#time")).toHaveText(/9:5\d/, { timeout: 4_000 });
  await frame.locator("#plus").click();
  await frame.locator("body").press("Space");
  await expect(frame.locator("#reps")).toHaveText("2");
  await frame.locator("#start").click();
  await expect(frame.locator("#start")).toHaveText("Resume");
});
