import { expect, test, type Page } from "@playwright/test";

// The admin page's Home, Money and Setup (docs/proposals/admin-panel.md) on the dev-only /dev/admin
// page with made-up numbers: Admin itself needs a staff sign-in this suite doesn't have. Screenshots
// go to ADMIN_SHOTS when set.

const shot = async (page: Page, name: string) => {
  const dir = process.env.ADMIN_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
};

const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test("admin Home lists what needs attention, worst first, and the limits", async ({ page }) => {
  await page.goto("/dev/admin");
  const attention = page.getByTestId("admin-attention").getByRole("listitem");
  await expect(attention.first()).toContainText("1 refund request");
  await expect(attention.nth(1)).toContainText("1 card dispute");
  await expect(attention.nth(2)).toContainText("Free AI is 83% used");
  await expect(page.getByTestId("admin-attention").getByRole("link", { name: /open reports/ })).toHaveAttribute("href", "/admin/people");
  await expect(page.getByTestId("admin-limits")).toContainText("$300.00 total limit, expires 2027-05-31");
  await expect(page.getByTestId("admin-limits")).toContainText("$142.50 of $300.00 left");
  await expect(page.getByTestId("admin-limits")).not.toContainText("bug-hunt");
  await expect(page.getByTestId("admin-log")).toContainText("Warned a publisher");
});

for (const [name, size] of [["phone", { width: 375, height: 812 }], ["desktop", { width: 1280, height: 900 }]] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`admin groups fit a ${name} screen in ${scheme}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/dev/admin");
      await expect(page.getByTestId("admin-numbers")).toContainText("41");
      await noSidewaysScroll(page);
      await shot(page, `home-${name}-${scheme}`);

      await page.getByRole("link", { name: "Money" }).click();
      await expect(page.getByTestId("money-refunds")).toContainText("Open");
      await expect(page.getByTestId("money-purchases").getByRole("link", { name: "Stripe" }).first()).toHaveAttribute("href", /dashboard\.stripe\.com\/payments\/pi_/);
      await expect(page.getByTestId("money-refunds").getByRole("link", { name: "Refund in Stripe" })).toHaveAttribute("href", "https://dashboard.stripe.com/payments/pi_3Test1");
      await expect(page.getByTestId("money-refunds").getByRole("button", { name: "Mark refunded" })).toBeVisible();
      await expect(page.getByTestId("money-disputes")).toContainText("Open");
      await noSidewaysScroll(page);
      await shot(page, `money-${name}-${scheme}`);

      await page.getByRole("link", { name: "People" }).click();
      await expect(page.getByTestId("account-results").getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/admin/people/u1aaaaaaaaaaaaaaaaaaaa");
      await expect(page.getByTestId("account-page")).toContainText("Free builds used");
      await expect(page.getByTestId("account-entries")).toContainText("Bought");
      await noSidewaysScroll(page);
      await shot(page, `account-${name}-${scheme}`);

      await page.getByRole("link", { name: "System" }).click();
      await expect(page.getByTestId("admin-setup")).toContainText("Not set");
      await noSidewaysScroll(page);
      await shot(page, `setup-${name}-${scheme}`);
    });
  }
}
