import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// Small usability fixes from the UX research of 7 December 2026 (ux-research/RANKED.md, section E).

test("<lab-tempo>: type a tempo, hold + to repeat, and tap tempo counts on press", async ({ page }) => {
  await runTool(page, toolFile("tempo-quick", `<lab-tempo id="t" value="100" min="40" max="240"></lab-tempo>`));
  const frame = toolFrame(page);
  const number = frame.locator("#t .lab-tempo-number");
  await expect(number).toHaveValue("100");
  // Typed: takes effect on Enter, clamped to the range; Escape puts the value back.
  await number.fill("132");
  await number.press("Enter");
  await expect(number).toHaveValue("132");
  await number.fill("999");
  await number.press("Enter");
  await expect(number).toHaveValue("240");
  await number.fill("55");
  await number.press("Escape");
  await expect(number).toHaveValue("240");
  // A click on − steps once; a held + keeps going.
  await frame.getByRole("button", { name: "Slower" }).click();
  await expect(number).toHaveValue("239");
  await number.fill("100");
  await number.press("Enter");
  const faster = frame.getByRole("button", { name: "Faster" });
  await faster.hover();
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await page.mouse.up();
  expect(Number(await number.inputValue())).toBeGreaterThan(105);
  // Tap tempo: presses 500 ms apart read as 120 from the third.
  const tap = frame.getByRole("button", { name: "Tap tempo" });
  await number.fill("80");
  await number.press("Enter");
  await tap.hover();
  for (let i = 0; i < 4; i++) {
    await page.mouse.down();
    await page.mouse.up();
    if (i < 3) await page.waitForTimeout(500);
  }
  expect(Math.abs(Number(await number.inputValue()) - 120)).toBeLessThanOrEqual(10);
});

test("<lab-play-button> says Play or Stop without a pressed state; pads keep focus and name accents", async ({ page }) => {
  await runTool(page, toolFile("play-pads", `<lab-play-button id="p"></lab-play-button><lab-pads id="pads" rows="Snare" steps="4"></lab-pads>`));
  const frame = toolFrame(page);
  const play = frame.locator("#p button");
  await expect(play).toHaveAttribute("aria-label", "Play");
  await expect(play).not.toHaveAttribute("aria-pressed", /.*/);
  const pad = frame.getByRole("button", { name: "Snare step 1" });
  await pad.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  const accent = frame.getByRole("button", { name: "Snare step 1, accent" });
  await expect(accent).toBeFocused();
  await expect(accent).toHaveAttribute("aria-pressed", "true");
});

test("a skip link takes the keyboard straight to the tool, and full screen exits as Exit full screen", async ({ page }) => {
  await page.goto("/practice/interval-ear-training");
  await expect(toolFrame(page).locator("body")).not.toBeEmpty();
  await page.keyboard.press("Tab");
  const skip = page.getByTestId("skip-link");
  await expect(skip).toBeFocused();
  await expect(skip).toHaveText("Skip to the tool");
  await page.keyboard.press("Enter");
  await expect(page.locator('iframe[data-testid="tool-iframe"]')).toBeFocused();
  await page.getByTestId("tool-full-screen").click();
  await expect(page.getByTestId("full-page-exit")).toHaveText("Exit full screen");
});
