import { expect, test } from "@playwright/test";

test("the About page explains the app and is linked from the footer", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("app-footer").getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { level: 1, name: "About Practice Lab" })).toBeVisible();
  await expect(page).toHaveTitle("About Practice Lab Music");
  await expect(page.getByRole("heading", { name: "Is Practice Lab Music free?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where is my practice data kept?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your data" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Get in touch" })).toBeVisible();
});

test("the AI switch leaves room for the footer links on phones and desktops", async ({ page }) => {
  await page.goto("/about");
  const footer = page.getByTestId("app-footer");
  const ribbon = page.getByTestId("ai-off-ribbon");
  const privacy = footer.getByRole("link", { name: "Privacy policy" });

  for (const width of [360, 720, 1024]) {
    await page.setViewportSize({ width, height: 780 });
    await privacy.scrollIntoViewIfNeeded();
    const rightmostLink = await footer.getByRole("link").evaluateAll((links) =>
      Math.max(...links.map((link) => link.getBoundingClientRect().right)),
    );
    const ribbonBox = await ribbon.boundingBox();
    expect(rightmostLink, `footer links at ${width}px`).toBeLessThan(ribbonBox!.x);
  }

  await ribbon.click();
  await expect(ribbon).toHaveAttribute("aria-checked", "true");
  await privacy.click();
  await expect(page).toHaveURL(/\/privacy$/);
});
