import { expect, test, type Page } from "@playwright/test";

// The website's "Get the app" banner (apps/web/src/app/banners/GetAppBanner.tsx, get-app.ts): iPhone and iPad
// browsers other than Safari, which shows Apple's own Smart App Banner. The link comes from
// /app-versions.json's ios.url.
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const STORE = "https://apps.apple.com/us/app/practice-lab-music/id6845307652";

async function open(page: Page) {
  // Firestore's banners stay out of the way; the version file is the real one.
  await page.route(/firestore\.googleapis\.com/, (route) => route.abort());
  await page.goto("/templates");
  await expect(page.locator("main")).toBeVisible();
}

test.describe("iPhone Chrome", () => {
  test.use({ userAgent: IPHONE_CHROME, viewport: { width: 390, height: 844 } });

  test("shows Get the app, linked to the App Store, and closing it is remembered", async ({
    page,
  }) => {
    await open(page);
    const banner = page.getByTestId("get-app");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Practice Lab for iPhone");
    await expect(page.getByTestId("get-app-link")).toHaveAttribute(
      "href",
      STORE,
    );
    await banner.getByRole("button", { name: "Close the app banner" }).click();
    await expect(banner).toHaveCount(0);
    await page.reload();
    await expect(page.locator("main")).toBeVisible();
    // Give the version file time to arrive, as it did the first time.
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("get-app")).toHaveCount(0);
  });
});

test.describe("iPhone Safari", () => {
  test.use({ userAgent: IPHONE_SAFARI, viewport: { width: 390, height: 844 } });

  test("leaves it to Apple's Smart App Banner", async ({ page }) => {
    await open(page);
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("get-app")).toHaveCount(0);
  });
});

test("a computer never sees it", async ({ page }) => {
  await open(page);
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("get-app")).toHaveCount(0);
});
