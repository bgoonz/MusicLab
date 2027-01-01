import { expect, test, type Page } from "@playwright/test";

/** Mark the shimmer now on the page, so a later check can tell a fresh one (a new sweep) from it. */
const mark = (page: Page) =>
  page
    .getByTestId("page-shimmer")
    .evaluate((el) => el.setAttribute("data-seen", "yes"));

test("the shimmer sweeps when a page opens, again on the next page, and every five minutes", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  const shimmer = page.getByTestId("page-shimmer");
  await expect(shimmer).toBeAttached();
  // Decoration only: it takes no clicks, and a screen reader skips it.
  await expect(shimmer).toHaveCSS("pointer-events", "none");
  await expect(shimmer).toHaveAttribute("aria-hidden", "true");

  // A new page starts a new sweep.
  await mark(page);
  await page.getByRole("link", { name: "All tools" }).click();
  await expect(page).toHaveURL(/\/templates$/);
  await expect(shimmer).not.toHaveAttribute("data-seen");

  // Staying on the page: nothing for four minutes, then a new sweep at five.
  await mark(page);
  await page.clock.fastForward(4 * 60_000);
  await expect(shimmer).toHaveAttribute("data-seen", "yes");
  await page.clock.fastForward(60_000);
  await expect(shimmer).not.toHaveAttribute("data-seen");
});

test("on a wide screen the page area has no colour of its own over the shimmer", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/");
  await expect(page.getByTestId("page-shimmer")).toBeVisible();
  // The rail's colour is painted by .app; beside the rail it must stay clear, or it hides the shimmer.
  const appBackground = await page
    .locator(".app")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(appBackground).toMatch(/rgba\(0, 0, 0, 0\) 236px\)$/);
});

test("reduced motion shows no shimmer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("page-shimmer")).toBeHidden();
});

test("no shimmer on a page with a tool: its animation made Chromium misroute clicks meant for the tool", async ({
  page,
}) => {
  await page.goto("/practice/online-metronome");
  await expect(page.locator('iframe[data-testid="tool-iframe"]')).toBeAttached();
  await expect(page.getByTestId("page-shimmer")).toBeHidden();
});
