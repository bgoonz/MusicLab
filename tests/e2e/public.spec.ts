import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

test("each built-in tool has a public practice page that plays without an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Interval Ear Trainer/ }).click();
  await expect(page).toHaveURL(/\/practice\/interval-ear-training$/);
  await expect(page).toHaveTitle("Interval Ear Training – Name the Distance Between Notes | Practice Lab");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /name the interval/);
  await expect(toolFrame(page).getByRole("button", { name: "perfect 5th" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "What it trains" })).toBeVisible();

  await page.getByRole("link", { name: /Chord Ear Training/ }).click();
  await expect(page.getByTestId("practice-title")).toHaveText(/Chord Ear Training/);
  await page.getByRole("link", { name: "Customize with AI" }).click();
  await expect(page).toHaveURL(/\/templates\/chord-quality-ear\/edit$/);
  await expect(page).toHaveTitle(/^Practice Lab/); // the page title resets when leaving
});

test("an unknown practice page says so", async ({ page }) => {
  await page.goto("/practice/nope");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});
