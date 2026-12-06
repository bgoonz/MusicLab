import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

test("each built-in tool has a public practice page that plays without an account", async ({ page }) => {
  await page.goto("/templates");
  await expect(page).toHaveTitle("Free Music Practice Templates · Practice Lab Music");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/templates$/);
  await page.getByRole("link", { name: /Interval Ear Trainer/ }).click();
  await expect(page).toHaveURL(/\/practice\/interval-ear-training$/);
  await expect(page).toHaveTitle("Interval Ear Training · Practice Lab Music");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /name the interval/);
  await expect(toolFrame(page).getByRole("button", { name: "perfect 5th" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "What it trains" })).toBeVisible();

  // A related page (sharing the most skills) is one click away.
  await page.getByRole("link", { name: /Sing-Back Ear Training/ }).click();
  await expect(page.getByTestId("practice-title")).toHaveText(/Sing-Back Ear Training/);
  await page.getByRole("link", { name: "Customize with AI" }).click();
  await expect(page).toHaveURL(/\/templates\/sing-back\/edit$/);
  await expect(page).toHaveTitle("Build a tool | Practice Lab"); // the next page sets its own title
});

test("the polyrhythm artwork stays on the template card preview", async ({ page }) => {
  await page.goto("/templates?q=polyrhythm");
  await expect(page.getByRole("img", { name: /screenshots of a drum machine/i })).toHaveAttribute("src", "/social/template-catalog.jpg");
  const preview = page.getByRole("link", { name: /Polyrhythm Trainer/ });
  await expect(preview.locator("img")).toHaveAttribute("src", /^\/social\/thumbs\/polyrhythm-trainer\.webp\?v=\d+$/);

  await preview.click();
  await expect(page).toHaveURL(/\/practice\/polyrhythm-trainer$/);
  await expect(page.getByTestId("practice-title")).toHaveText(/Polyrhythm Trainer/);
  await expect(page.getByRole("main").locator('img[src^="/social/"]')).toHaveCount(0);
  await expect(toolFrame(page).locator("lab-play-button button")).toBeInViewport({ ratio: 1 });
});

test("an unknown practice page says so", async ({ page }) => {
  await page.goto("/practice/nope");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});

test("signed out, you can still pick a rating out of 10, and posting asks you to sign in", async ({ page }) => {
  await page.goto("/practice/interval-ear-training");
  const eight = page.getByRole("radio", { name: "8 out of 10" });
  await expect(eight).toBeVisible();
  // Big enough to tap comfortably.
  const box = await eight.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(36);
  await eight.click();
  await expect(eight).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("save-review")).toHaveText("Sign in to post");
});

test("moving between pages in the app updates the canonical link and share tags", async ({ page }) => {
  await page.goto("/practice/interval-ear-training");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/practice\/interval-ear-training$/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Interval Ear Training/);
  await page.getByRole("link", { name: /Sing-Back Ear Training/ }).click();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/practice\/sing-back-intervals-melodies$/);
  await page.getByRole("link", { name: "Practice Lab", exact: true }).first().click();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/$/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "Practice Lab Music · AI Builds Your Practice Tool");
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "Practice Lab Music");
});

test("the admin page is only for admins", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Admins only" })).toBeVisible();
});
