import { expect, test } from "@playwright/test";

// Opening a page whose code isn't here yet with no network. The app used to reload to get it, which left the
// browser's own blank offline page. Now it stays, says so, and opens the page once the network is back
// (app/chunk-recovery.ts). offline-page-webkit.spec.ts is the same in Safari's engine.

test("offline, a page that isn't loaded yet says it needs a connection, and opens by itself after", async ({
  page,
  context,
}) => {
  let loads = 0;
  page.on("load", () => void (loads += 1));
  await page.goto("/");
  await expect(page.getByTestId("home-popular")).toBeAttached();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page
    .getByTestId("app-footer")
    .getByRole("link", { name: "Guides" })
    .click();
  await expect(page.getByTestId("needs-connection")).toHaveText(
    "This page needs a connection. It opens by itself when you're back online.",
  );
  await expect(page).toHaveURL(/\/guides$/);
  await expect(page.getByTestId("page-updated")).toHaveCount(0);
  expect(loads).toBe(1);

  // The rest of the app still works.
  await page.goBack();
  await expect(page.getByTestId("hero-prompt")).toBeVisible();
  await page.goForward();
  await expect(page.getByTestId("needs-connection")).toBeVisible();

  await context.setOffline(false);
  await expect(
    page.getByRole("heading", {
      name: "How Practice Lab fits together",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByTestId("needs-connection")).toHaveCount(0);
  // Browsers remember a module that failed to load, so the page is opened afresh: once.
  expect(loads).toBe(2);
});

test("offline, page help says it needs a connection, and leaves the page alone", async ({
  page,
  context,
}) => {
  let loads = 0;
  page.on("load", () => void (loads += 1));
  // Page help is behind the "help" feature flag.
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:features", "help"),
  );
  await page.goto("/calendar");
  await expect(page.getByTestId("page-tip-toggle")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-question").fill("How do I plan Thursday?");
  await page.getByTestId("page-tip-ask-send").click();
  const banner = page.getByTestId("update-banner");
  await expect(banner).toHaveText(
    "This part needs a connection. Reload when you're back online to open it.",
  );
  await expect(page.getByTestId("page-tip-toggle")).toBeVisible();
  await context.setOffline(false);
  await expect(banner.getByRole("button", { name: "Reload" })).toBeVisible();
  expect(loads).toBe(1);
});
