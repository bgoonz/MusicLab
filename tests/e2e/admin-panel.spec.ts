import { expect, test, type Page } from "@playwright/test";

// The admin page's Home, Money and Setup (docs/proposals/admin-panel.md) on the dev-only /dev/admin
// page with made-up numbers: Admin itself needs a staff sign-in this suite doesn't have. Screenshots
// go to ADMIN_SHOTS when set.

const shot = async (page: Page, name: string) => {
  const dir = process.env.ADMIN_SHOTS;
  if (dir)
    await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
};

const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);

test("admin Home lists what needs attention, worst first, and the limits", async ({
  page,
}) => {
  await page.goto("/dev/admin");
  const attention = page.getByTestId("admin-attention").getByRole("listitem");
  await expect(attention.first()).toContainText("1 refund request");
  await expect(attention.nth(1)).toContainText("1 card dispute");
  await expect(attention.nth(2)).toContainText("Free AI is 83% used");
  await expect(
    page
      .getByTestId("admin-attention")
      .getByRole("link", { name: /open reports/ }),
  ).toHaveAttribute("href", "/admin/people");
  await expect(page.getByTestId("admin-limits")).toContainText(
    "$300.00 total limit, expires 2027-05-31",
  );
  await expect(page.getByTestId("admin-limits")).toContainText(
    "$142.50 of $300.00 left",
  );
  await expect(page.getByTestId("admin-limits")).not.toContainText("bug-hunt");
  await expect(page.getByTestId("admin-log")).toContainText(
    "Warned a publisher",
  );
  const welcome = page.getByTestId("admin-welcome-email");
  await expect(welcome).toContainText(
    "On. Each new account gets one email; at most 90 a day.",
  );
  await expect(welcome).toContainText("42");
  await expect(welcome).toContainText("3 today");
});

test("admin change log is a paged, searchable table with each commit's message on request", async ({
  page,
}) => {
  // The real git history of this checkout, read when the dev server built the page.
  // It's on Home, open to start with.
  await page.goto("/dev/admin");
  const table = page.getByTestId("changelog-table");
  const summary = table.locator(".ag-paging-row-summary-panel");
  await expect(summary).toContainText(/1 to 25 of \d+/);
  await table.getByRole("button", { name: "Next Page" }).click();
  await expect(summary).toContainText(/26 to \d+ of \d+/);

  // Search narrows to one commit by its hash.
  const hash = (
    await table.getByRole("gridcell").locator("code").first().innerText()
  ).trim();
  await table.getByRole("searchbox").fill(hash);
  await expect(table.getByRole("gridcell").locator("code")).toHaveCount(1);
  await expect(summary).toContainText("1 to 1 of 1");

  // Details opens the message under the table; Close hides it.
  await table.getByRole("searchbox").fill("");
  const details = table.getByRole("button", { name: "Details" }).first();
  await details.click();
  await expect(page.getByTestId("changelog-body")).toBeVisible();
  await table.getByRole("button", { name: "Close" }).click();
  await expect(page.getByTestId("changelog-body")).toBeHidden();
});

for (const [name, size] of [
  ["phone", { width: 375, height: 812 }],
  ["desktop", { width: 1280, height: 900 }],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`admin groups fit a ${name} screen in ${scheme}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/dev/admin");
      await expect(page.getByTestId("admin-numbers")).toContainText("41");
      await expect(
        page
          .getByTestId("changelog-table")
          .locator(".ag-paging-row-summary-panel"),
      ).toContainText(/1 to 25 of \d+/);
      await noSidewaysScroll(page);
      await shot(page, `home-${name}-${scheme}`);

      await page.getByRole("link", { name: "Money", exact: true }).click();
      await expect(page.getByTestId("money-refunds")).toContainText("Open");
      await expect(
        page
          .getByTestId("money-purchases")
          .getByRole("link", { name: "Stripe" })
          .first(),
      ).toHaveAttribute("href", /dashboard\.stripe\.com\/payments\/pi_/);
      await expect(
        page
          .getByTestId("money-refunds")
          .getByRole("link", { name: "Refund in Stripe" }),
      ).toHaveAttribute(
        "href",
        "https://dashboard.stripe.com/payments/pi_3Test1",
      );
      await expect(
        page
          .getByTestId("money-refunds")
          .getByRole("button", { name: "Mark refunded" }),
      ).toBeVisible();
      await expect(page.getByTestId("money-disputes")).toContainText("Open");
      await noSidewaysScroll(page);
      await shot(page, `money-${name}-${scheme}`);

      await page.getByRole("link", { name: "People", exact: true }).click();
      await expect(
        page
          .getByTestId("account-results")
          .getByRole("link", { name: "Ada Lovelace" }),
      ).toHaveAttribute("href", "/admin/people/u1aaaaaaaaaaaaaaaaaaaa");
      await expect(page.getByTestId("account-page")).toContainText(
        "Free builds used",
      );
      await expect(page.getByTestId("account-entries")).toContainText("Bought");
      await noSidewaysScroll(page);
      await shot(page, `account-${name}-${scheme}`);

      await page.getByRole("link", { name: "System", exact: true }).click();
      await expect(page.getByTestId("admin-setup")).toContainText("Not set");
      await noSidewaysScroll(page);
      await shot(page, `setup-${name}-${scheme}`);
    });
  }
}
