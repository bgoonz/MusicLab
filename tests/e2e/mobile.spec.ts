import { expect, test } from "@playwright/test";

// Phones on a music stand are a main way to practice (docs/ideation/ui-improvements.md).
test.use({ viewport: { width: 360, height: 780 }, hasTouch: true });

const ROUTES = ["/", "/calendar", "/lessons", "/lessons/new", "/new", "/practice/interval-ear-training"];

test("main pages fit a 360px screen without sideways scrolling", async ({ page }) => {
  for (const route of ROUTES) {
    await page.goto(route);
    // Pages with ratings keep a database connection open, so wait for the content, not the network.
    await page.locator("main h1").first().waitFor();
    await page.waitForTimeout(800);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, route).toBeLessThanOrEqual(0);
  }
});

test("the header collapses its navigation into a menu", async ({ page }) => {
  await page.goto("/");
  const today = page.getByRole("link", { name: "Calendar", exact: true });
  await expect(today).toBeHidden();
  const menu = page.getByTestId("menu-button");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await today.click();
  await expect(page).toHaveURL(/\/calendar$/);
  // Navigating closes the menu again.
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(today).toBeHidden();
});
