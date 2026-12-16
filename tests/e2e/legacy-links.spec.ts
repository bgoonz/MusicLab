import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

// K-2: the dev server (like the iPhone app) has no Hosting redirects, so the router sends old addresses on.

test("an old practice address opens the tool it was merged into, not Not found", async ({
  page,
}) => {
  await page.goto("/practice/pitch-matching-practice?ref=old");
  await expect(page).toHaveURL(
    /\/practice\/sing-back-intervals-melodies\?ref=old$/,
  );
  await expect(page.getByRole("heading", { name: "Not found" })).toHaveCount(0);
  await expect(toolFrame(page).locator("body")).not.toBeEmpty({
    timeout: 15_000,
  });
});

test("an old template address opens the merged tool with its preset", async ({
  page,
}) => {
  await page.goto("/templates/intonation-drone");
  await expect(page).toHaveURL(
    /\/templates\/chromatic-tuner\?settings=eyJ0b29sIjoiZHJvbmUifQ$/,
  );
  await expect(
    toolFrame(page).locator('#stage[data-tool="drone"]'),
  ).toBeAttached({
    timeout: 15_000,
  });
});

test("a removed tool's address goes to the templates", async ({ page }) => {
  await page.goto("/practice/twelve-tone-matrix");
  await expect(page).toHaveURL(/\/templates$/);
});
