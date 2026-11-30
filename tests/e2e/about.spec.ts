import { expect, test } from "@playwright/test";

test("the About page explains the app and is linked from the footer", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("app-footer").getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { level: 1, name: "About Practice Lab" })).toBeVisible();
  await expect(page).toHaveTitle("About Practice Lab | Practice Lab");
  await expect(page.getByRole("heading", { name: "Your data" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Get in touch" })).toBeVisible();
});
