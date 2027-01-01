import { expect, test } from "@playwright/test";

/**
 * Sign-in links from the app (docs/plans/phone-apps/app-to-web-sign-in.md): the website takes the one-time code
 * out of the address before anything else runs, so it never shows in history or a copied link, and
 * never goes to a server in an address.
 */
const CODE = "Zx9".repeat(14) + "q";

test("the website removes a sign-in code from the address at once", async ({
  page,
}) => {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto(`/?from=app#handoff=${CODE}`);
  await expect(page).toHaveURL(/\/\?from=app$/);
  await expect(page.getByRole("main")).toBeVisible();
  expect(await page.evaluate(() => location.hash)).toBe("");
  expect(urls.filter((url) => url.includes(CODE))).toEqual([]);
  // Back doesn't bring the code back: the address was replaced, not added to.
  const before = await page.evaluate(() => history.length);
  await page.goto(`/about#handoff=${CODE}`);
  await expect(page).toHaveURL(/\/about$/);
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
});

test("an address with another fragment keeps it", async ({ page }) => {
  await page.goto(`/about#x=1&handoff=${CODE}`);
  await expect(page).toHaveURL(/\/about#x=1$/);
});
