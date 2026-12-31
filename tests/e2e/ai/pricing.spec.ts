import { expect, test } from "@playwright/test";

test("the About page's free FAQ links to the pricing page, which shows the free and paid options", async ({
  page,
}) => {
  // The Worker's offer, when this build has a Worker address: two free Opus builds and three packs.
  await page.route(/\/free\/offer$/, (route) =>
    route.fulfill({
      json: {
        limit: 2,
        tiers: [
          { model: "anthropic/claude-opus-5.5", effort: "high", builds: 2 },
        ],
        assists: {
          model: "deepseek/deepseek-v4.1-flash",
          effort: "medium",
          builds: 10,
        },
        packs: [
          { id: "small", priceCents: 500, creditMicro: 3_571_429 },
          { id: "medium", priceCents: 1000, creditMicro: 7_142_857 },
        ],
      },
    }),
  );
  await page.goto("/about");
  await page.getByTestId("about-pricing").click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Pricing" }),
  ).toBeVisible();
  const plans = page.getByTestId("pricing-plans");
  await expect(
    plans.getByRole("heading", { name: "Free, no account" }),
  ).toBeVisible();
  await expect(
    plans.getByRole("heading", { name: "Free account" }),
  ).toBeVisible();
  await expect(
    plans.getByRole("heading", { name: "Credit packs" }),
  ).toBeVisible();
  // Never "$X of AI": packs show a price, credits and builds.
  await expect(page.getByText(/of AI/)).toHaveCount(0);
  if (
    await page
      .getByTestId("pricing-packs")
      .isVisible()
      .catch(() => false)
  ) {
    await expect(page.getByTestId("pricing-packs")).toContainText(
      "500 credits",
    );
    await expect(page.getByTestId("pricing-free-builds")).toContainText(
      "2 free AI tool builds",
    );
  }
});
