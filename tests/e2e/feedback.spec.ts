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
  await expect(page.getByTestId("feedback-issue")).toBeVisible();
});

test("a GitHub issue is filed even when the email service refuses", async ({ page }) => {
  await page.route("https://formspree.io/**", (route) => route.fulfill({ status: 422, json: { errors: [{ message: "over quota" }] } }));
  await page.route("**/feedback", async (route) => {
    if (route.request().method() !== "POST" || route.request().url().startsWith(APP_ORIGIN)) return route.fallback();
    await route.fulfill({ json: { ok: true, issue: 42 } });
  });
  await page.goto("/feedback");
  const message = page.getByTestId("feedback-message");
  test.skip(!(await message.isVisible().catch(() => false)), "No Formspree form configured for this build");

  await message.fill("Please track this");
  await page.getByTestId("feedback-send").click();
  await expect(page.getByTestId("feedback-issue")).toContainText("GitHub issue #42");
  await expect(page.getByTestId("feedback-issue")).toContainText("over quota");
  await expect(page.getByTestId("feedback-sent")).toHaveCount(0);
});

test("the promotion's feedback form asks a signed-out visitor to sign in first", async ({ page }) => {
  await page.goto("/feedback?reward");
  await expect(page.getByRole("heading", { name: "Brutal, actionable feedback" })).toBeVisible();
  const signIn = page.getByTestId("reward-sign-in");
  test.skip(!(await signIn.isVisible().catch(() => false)), "No Worker address configured for this build");
  await expect(page.getByText("$5 of free credits (500)")).toBeVisible();
  await expect(page.getByTestId("reward-message")).toHaveCount(0);
  // The plain feedback form is unchanged.
  await page.goto("/feedback");
  await expect(page.getByRole("heading", { name: "Send feedback" })).toBeVisible();
});

test("the promotion banner stays up, opens the reward form, and stays dismissed", async ({ page }) => {
  // No database here: the banner comes from the copy this browser saw last, and must not flash away.
  await page.route(/firestore\.googleapis\.com/, (route) => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem("practice-lab:banner:promotion", JSON.stringify({ text: "Brutal feedback wanted.", linkText: "Give feedback", active: true, updatedAt: 7 }));
  });
  await page.goto("/templates");
  const banner = page.getByTestId("promotion");
  await expect(banner).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("button", { name: "More" })).toHaveCount(0);

  await banner.getByTestId("promotion-link").click();
  await expect(page).toHaveURL(/\/feedback\?reward$/);
  await expect(page.getByRole("heading", { name: "Brutal, actionable feedback" })).toBeVisible();
  // Not on the form it links to.
  await expect(page.getByTestId("promotion")).toHaveCount(0);

  await page.goto("/templates");
  await page.getByRole("button", { name: "Dismiss promotion" }).click();
  await expect(page.getByTestId("promotion")).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("promotion")).toHaveCount(0);
});

test("an announcement can carry a button to the feedback form", async ({ page }) => {
  await page.route(/firestore\.googleapis\.com/, (route) => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem("practice-lab:banner:announcement", JSON.stringify({ text: "Help test the site.", tone: "info", until: null, updatedAt: 9, linkText: "Give feedback", link: "/feedback?reward" }));
  });
  await page.goto("/templates");
  await page.getByTestId("announcement-link").click();
  await expect(page).toHaveURL(/\/feedback\?reward$/);
  await expect(page.getByRole("heading", { name: "Brutal, actionable feedback" })).toBeVisible();
  // On the page it opens, the banner stays but the button doesn't repeat it.
  await expect(page.getByTestId("announcement")).toBeVisible();
  await expect(page.getByTestId("announcement-link")).toHaveCount(0);
});

test("a new signed-out visitor sees the promotion, and its button asks them to sign in, then opens the form", async ({ page }) => {
  // Nothing saved by an admin (and no database here): the default promotion shows.
  await page.route(/firestore\.googleapis\.com/, (route) => route.abort());
  await page.goto("/community");
  const banner = page.getByTestId("promotion");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("brutal but actionable feedback");
  // Google's sign-in pop-up opens from the click; closing it still lands on the form, which offers sign-in again.
  const popup = page.waitForEvent("popup", { timeout: 5_000 }).catch(() => null);
  await banner.getByTestId("promotion-link").click();
  await (await popup)?.close();
  await expect(page).toHaveURL(/\/feedback\?reward$/);
  await expect(page.getByRole("heading", { name: "Brutal, actionable feedback" })).toBeVisible();
});
