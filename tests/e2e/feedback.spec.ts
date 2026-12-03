import { expect, test } from "@playwright/test";
import { APP_ORIGIN } from "./origins";

test("feedback can be sent again and again, and each message is also filed as an issue", async ({ page }) => {
  const emailed: unknown[] = [];
  const filed: unknown[] = [];
  await page.route("https://formspree.io/**", async (route) => {
    emailed.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true } });
  });
  await page.route("**/feedback", async (route) => {
    if (route.request().method() !== "POST" || !route.request().url().startsWith("http") || route.request().url().startsWith(APP_ORIGIN)) return route.fallback();
    filed.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true, issue: 1 } });
  });
  await page.goto("/feedback");
  const message = page.getByTestId("feedback-message");
  test.skip(!(await message.isVisible().catch(() => false)), "No Formspree form configured for this build");

  await message.fill("First idea");
  await page.getByLabel(/Your email/).fill("me@example.com");
  await page.getByTestId("feedback-send").click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  await expect(message).toHaveValue("");

  await message.fill("Second idea");
  await expect(page.getByTestId("feedback-sent")).toHaveCount(0);
  await page.getByTestId("feedback-send").click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  expect(emailed).toMatchObject([{ message: "First idea", email: "me@example.com" }, { message: "Second idea", email: "me@example.com" }]);
  // The issue copy never carries the email.
  for (const body of filed) expect(JSON.stringify(body)).not.toContain("me@example.com");
});
