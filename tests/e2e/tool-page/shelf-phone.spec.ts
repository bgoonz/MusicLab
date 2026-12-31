import { fileURLToPath } from "node:url";
import { devices, expect, test } from "@playwright/test";
import { toolFrame } from "../helpers";

/**
 * <lab-shelf> on a phone, on the tool's own screen: Score Player's first screen is Open a score and Your
 * scores (Bryan, 19 December 2026), and still fits one screen once scores are kept.
 */
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

const fixture = (name: string) =>
  fileURLToPath(
    new URL(`../../../apps/web/src/excerpts/fixtures/${name}`, import.meta.url),
  );

test("Score Player lists Your scores on its first screen, with room to press, and still fits", async ({
  page,
}) => {
  await page.goto("/templates/score-player");
  const iframe = page.locator('iframe[data-testid="tool-iframe"]');
  await expect(iframe).toBeVisible({ timeout: 15_000 });
  const frame = toolFrame(page);
  const shelf = frame.locator("lab-shelf");
  for (const [name, title] of [
    ["trio.musicxml", "Trio"],
    ["melody.musicxml", "Little Tune"],
  ] as const) {
    await frame.locator("#file").setInputFiles(fixture(name));
    await expect(
      shelf.locator(".lab-shelf-name", { hasText: title }),
    ).toHaveCount(1, { timeout: 20_000 });
    await frame.getByRole("button", { name: "← Your scores" }).press("Enter");
  }
  await expect(shelf.locator(".lab-shelf-item")).toHaveCount(2);
  await expect(frame.locator("#scores")).toBeInViewport();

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

  for (const button of [
    shelf.locator(".lab-shelf-open").first(),
    shelf.getByRole("button", { name: "Rename" }).first(),
  ]) {
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await shelf.locator(".lab-shelf-open", { hasText: "Trio" }).click();
  await expect(frame.locator("#title")).toHaveText("Trio");
  await expect(frame.locator("lab-sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
});
