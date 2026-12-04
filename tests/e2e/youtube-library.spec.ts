import { expect, test } from "@playwright/test";
import { openFromSidebar } from "./helpers";

test("save and categorize YouTube videos, then attach them to a lesson", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/status", (route) => route.fulfill({ json: { configured: false } }));
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await openFromSidebar(page, "YouTube library");
  await expect(page.getByRole("heading", { name: "YouTube library" })).toBeVisible();
  const add = page.getByRole("region", { name: "Save a video" });
  const saved = page.getByRole("region", { name: "Saved videos" });

  await add.getByLabel("YouTube link").fill("https://tiktok.com/video/123456789");
  await add.getByLabel("Title").fill("Barre chords");
  await add.getByRole("button", { name: "Save video" }).click();
  await expect(add.getByRole("alert")).toHaveText("Paste a valid YouTube video link.");
  await add.getByLabel("YouTube link").fill("https://youtu.be/M7lc1UVf-VE?t=10");
  await add.getByLabel("Category (optional)").fill("Guitar");
  await add.getByRole("button", { name: "Save video" }).click();
  const guitar = saved.getByRole("listitem").filter({ hasText: "Barre chords" });
  const watchUrl = "https://www.youtube.com/watch?v=M7lc1UVf-VE";
  await expect(guitar.getByRole("link")).toHaveAttribute("href", watchUrl);

  await add.getByLabel("YouTube link").fill(watchUrl);
  await add.getByLabel("Title").fill("A duplicate");
  await add.getByRole("button", { name: "Save video" }).click();
  await expect(add.getByRole("alert")).toHaveText("This video is already in your library.");

  await add.getByLabel("YouTube link").fill("https://www.youtube.com/shorts/dQw4w9WgXcQ");
  await add.getByLabel("Title").fill("Warm-up");
  await add.getByLabel("Category (optional)").fill("Voice");
  await add.getByRole("button", { name: "Save video" }).click();
  await saved.getByLabel("Filter by category").selectOption({ label: "Guitar" });
  await expect(saved.getByRole("listitem")).toHaveCount(1);

  await guitar.getByRole("button", { name: "Edit" }).click();
  await saved.getByLabel("Category (optional)").fill("Technique");
  await saved.getByRole("button", { name: "Save changes" }).click();
  await expect(guitar).toContainText("Technique");
  await page.reload();
  await expect(guitar).toContainText("Technique");
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390);

  await page.goto("/lessons/new");
  await page.getByTestId("lesson-title").fill("Guitar practice");
  await page.getByTestId("lesson-transcript").fill("Practice the changes slowly.");
  await page.getByTestId("lesson-save-raw").click();
  await expect(page.getByRole("heading", { name: "Guitar practice" })).toBeVisible();
  const lessonUrl = page.url();
  const section = page.getByRole("region", { name: "YouTube videos" });
  await section.getByRole("button", { name: "Add a saved video" }).click();
  await section.getByLabel("Saved video").selectOption({ label: "Barre chords (Technique)" });
  await section.getByRole("button", { name: "Add to lesson" }).click();
  await expect(section.getByRole("link", { name: "Barre chords" })).toHaveAttribute("href", watchUrl);
  await expect(section.getByRole("button", { name: "Add a saved video" })).toHaveAttribute("aria-expanded", "false");

  await section.getByRole("link", { name: "YouTube library" }).click();
  await guitar.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Remove video" }).click();
  await expect(guitar).toHaveCount(0);

  await page.goto(lessonUrl);
  await expect(section.getByRole("link", { name: "Barre chords" })).toHaveAttribute("href", watchUrl);
  await section.getByRole("button", { name: "Remove from lesson" }).click();
  await expect(section.getByText("No videos attached.")).toBeVisible();
  await expect(section.getByRole("button", { name: "Remove from lesson" })).toHaveCount(0);
  await page.reload();
  await expect(section.getByText("No videos attached.")).toBeVisible();
});
