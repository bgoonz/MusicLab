import { fileURLToPath } from "node:url";
import { devices, expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

/**
 * <lab-shelf> on a phone (templates/README.md Conventions, REFERENCE.md Phones): Score Player's
 * "Your scores" is not part of playing, so it goes into the Settings panel, and the tool still fits one
 * screen once scores are kept.
 */
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

const fixture = (name: string) =>
  fileURLToPath(
    new URL(`../../apps/web/src/excerpts/fixtures/${name}`, import.meta.url),
  );

test("Score Player keeps Your scores in the Settings panel on a phone, and still fits", async ({
  page,
}) => {
  await page.goto("/templates/score-player");
  const iframe = page.locator('iframe[data-testid="tool-iframe"]');
  await expect(iframe).toBeVisible({ timeout: 15_000 });
  const frame = toolFrame(page);
  for (const name of ["trio.musicxml", "melody.musicxml"]) {
    await frame
      .locator('lab-sheet input[type="file"]')
      .setInputFiles(fixture(name));
    await expect(frame.locator("lab-sheet svg").first()).toBeVisible({
      timeout: 20_000,
    });
  }
  await expect(frame.locator("lab-shelf .lab-shelf-item")).toHaveCount(2);
  // Not on the tool's screen: inside the closed panel.
  await expect(frame.locator(".lab-panel #library")).toHaveCount(1);
  await expect(frame.locator("#library")).not.toBeInViewport();

  // The frame ends above the bottom of the first screen once its height settles.
  let last = -1;
  await expect
    .poll(
      async () => {
        const height = Math.round((await iframe.boundingBox())?.height ?? 0);
        const settled = height > 80 && height === last;
        last = height;
        return settled;
      },
      { intervals: [400], timeout: 15_000 },
    )
    .toBe(true);
  const below = await page.evaluate(() => {
    const rect = document
      .querySelector('iframe[data-testid="tool-iframe"]')!
      .getBoundingClientRect();
    return Math.round(rect.bottom + scrollY - innerHeight);
  });
  expect(below).toBeLessThanOrEqual(0);

  // Settings opens the panel with the scores, Open and Rename at least 44px tall.
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const shelf = frame.locator(".lab-panel lab-shelf");
  await expect(shelf).toBeVisible();
  await expect(shelf).toContainText("Trio");
  await expect(shelf).toContainText("Little Tune");
  for (const button of [
    shelf.locator(".lab-shelf-open").first(),
    shelf.getByRole("button", { name: "Rename" }).first(),
  ]) {
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  // Opening a kept score from the panel loads it.
  await shelf.locator(".lab-shelf-open", { hasText: "Trio" }).click();
  await expect(frame.locator("#note")).toContainText("Trio");
});
