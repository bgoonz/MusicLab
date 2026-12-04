import { expect, test } from "@playwright/test";

test("Share appears on About and stays hidden in Settings", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const share = page.getByRole("button", { name: "Share", exact: true });
  await page.goto("/about");
  await expect(share).toBeInViewport();
  await page.goto("/settings");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(share).toHaveCount(0);
});
