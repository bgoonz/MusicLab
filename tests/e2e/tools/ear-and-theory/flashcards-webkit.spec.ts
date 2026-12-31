import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { devices, expect, test } from "@playwright/test";
import { runTool, toolFrame } from "../../helpers";

/**
 * Flashcards in iPhone Safari (WebKit) at 390 px: Start session becomes Next in place, and stays there
 * after an answer, whatever the deck. Before 8 December a long answer ("C up to A♭", "B♭ D♭ F A♭")
 * wrapped in WebKit and pushed Next down (fixed by two answers to a row, `fbf7e353`). ux-batch-2 checks
 * the same in Chromium with the default deck. Since 12 December 2026 (template reduction round 3) the quiz
 * is an AI builder example, not a Library tool, so its kept copy runs in the workshop.
 */
const QUIZ = readFileSync(
  fileURLToPath(
    new URL(
      "../../../../packages/generator/examples/spaced-repetition-quiz.html",
      import.meta.url,
    ),
  ),
  "utf8",
);
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
// The config's Chromium flags (fake microphone) mean nothing to WebKit.
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

for (const deck of ["keys", "intervals", "chords", "degrees"]) {
  test(`in WebKit at 390 px, Flashcards keeps Start/Next in place (${deck} deck)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await runTool(page, QUIZ);
    const frame = toolFrame(page);
    const start = frame.locator("#start");
    await expect(start).toBeEnabled();
    // The deck may sit in the phone Settings panel; set it directly.
    await frame
      .locator("#deck")
      .evaluate((select: HTMLSelectElement, value) => {
        select.value = value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }, deck);
    await frame.locator("body").evaluate(() => document.fonts.ready);
    const iframe = page.locator('iframe[data-testid="tool-iframe"]');
    // Measured inside the tool frame, so the app's own bar can't count.
    const y = async () =>
      (await start.boundingBox())!.y - (await iframe.boundingBox())!.y;
    const before = await y();

    await start.tap();
    await expect(start).toHaveText("Next");
    await expect(
      frame.locator("#choices button:not(.placeholder)"),
    ).toHaveCount(4);
    expect(Math.abs((await y()) - before)).toBeLessThanOrEqual(3);

    await frame.locator("#choices button").first().tap();
    await expect(frame.locator("#feedback")).not.toHaveText("");
    expect(Math.abs((await y()) - before)).toBeLessThanOrEqual(3);
  });
}
