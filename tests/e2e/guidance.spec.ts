import { expect, test } from "@playwright/test";

test("each page has a tip that explains it and links what it works with", async ({ page }) => {
  await page.goto("/");
  const tip = page.getByTestId("page-tip");
  await expect(tip).toHaveAttribute("data-tip", "library");
  await tip.getByTestId("page-tip-toggle").click();
  await expect(tip.getByRole("link", { name: "Calendar" })).toBeVisible();

  // The tip follows the page.
  await tip.getByRole("link", { name: "Calendar" }).click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.getByTestId("page-tip")).toHaveAttribute("data-tip", "calendar");

  // "How it fits together" explains the whole site.
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-start").click();
  await expect(page).toHaveURL(/\/guides$/);
  await expect(page.getByRole("heading", { level: 1, name: "How Practice Lab fits together" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "How do I turn lesson notes into a practice routine?" })).toBeVisible();
  await expect(page.getByTestId("workflow-daily")).toBeVisible();
});

test("tips can be hidden one page at a time, brought back, or turned off", async ({ page }) => {
  await page.goto("/calendar");
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-hide").click();
  await expect(page.getByTestId("page-tip")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("page-tip")).toHaveCount(0);
  await page.goto("/lessons");
  await expect(page.getByTestId("page-tip")).toBeVisible();

  await page.goto("/settings");
  await page.getByTestId("pref-tips-reset").click();
  await page.goto("/calendar");
  await expect(page.getByTestId("page-tip")).toBeVisible();

  await page.goto("/settings");
  await page.getByTestId("pref-page-tips").uncheck();
  await page.goto("/calendar");
  await expect(page.getByTestId("page-tip")).toHaveCount(0);
});

test("with No AI on, the tips and the overview leave AI out", async ({ page }) => {
  await page.goto("/settings");
  await page.getByTestId("pref-ai-off").check();
  await page.goto("/");
  await page.getByTestId("page-tip-toggle").click();
  await expect(page.getByTestId("page-tip")).not.toContainText(/\bAI\b/);
  await page.goto("/start");
  await expect(page.getByTestId("workflow-make")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Can AI build a custom metronome drill?" })).toHaveCount(0);
  await expect(page.getByTestId("workflow-daily")).not.toContainText("planner");
});
