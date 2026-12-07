import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// Second batch from the UX research of 7 December 2026 (ux-research/RANKED.md, section A).

test("the count-in shows on the play button and the beat dots, then gives way to Stop", async ({ page }) => {
  await runTool(page, toolFile("count-in-show", `
<lab-beats id="dots" clock beats="4"></lab-beats>
<lab-play-button id="p" clock count-in="1"></lab-play-button>
<script>lab.clock.bpm = 60;</script>`));
  const frame = toolFrame(page);
  const play = frame.locator("#p button");
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "true");
  // One bar of 4 at 60 BPM: the count runs 1 2 3 4, a second apart.
  await expect(frame.locator("#p .lab-play-count")).toHaveText("2", { timeout: 4000 });
  await expect(frame.locator("#dots")).toHaveClass(/counting/);
  await expect(frame.locator("#dots .lab-beat.on")).toHaveText(/^[1-4]$/);
  // After the count-in: the Stop icon again, and plain dots.
  await expect(frame.locator("#p .lab-play-count")).toHaveCount(0, { timeout: 6000 });
  await expect(play).toHaveAttribute("aria-label", "Stop");
  await expect(frame.locator("#dots")).not.toHaveClass(/counting/);
  await expect(frame.locator("#dots .lab-beat.on")).toHaveText("");
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "false");
});

for (const slug of ["metronome-with-silent-bars", "rhythm-reading-practice", "jam-tracks-all-12-keys", "polyrhythm-trainer"]) {
  test(`a tempo typed into ${slug} is still there after a reload`, async ({ page }) => {
    await page.goto(`/practice/${slug}`);
    const number = toolFrame(page).locator("lab-tempo .lab-tempo-number").first();
    await expect(number).toBeVisible();
    await expect(number).not.toHaveValue("97");
    await number.fill("97");
    await number.press("Enter");
    await expect(number).toHaveValue("97");
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(toolFrame(page).locator("lab-tempo .lab-tempo-number").first()).toHaveValue("97");
  });
}
