import { expect, test, type Page } from "@playwright/test";

// The admin page's Home, Money and Setup (docs/proposals/operations/admin-panel.md) on the dev-only /dev/admin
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

test("admin Home shows what needs attention and the limits, and its change log is a paged, searchable table", async ({
  page,
}) => {
  await page.goto("/dev/admin");
  // What needs attention, with the way to the reports. Its order (worst first) is apps/web/src/admin/home.test.ts's.
  const attention = page.getByTestId("admin-attention").getByRole("listitem");
  await expect(attention.first()).toContainText("1 refund request");
  await expect(
    page
      .getByTestId("admin-attention")
      .getByRole("link", { name: /open reports/ }),
  ).toHaveAttribute("href", "/admin/people#moderation");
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

  // The change log: the real git history of this checkout, read when the dev server built the page.
  // It's on Home, open to start with.
  const table = page.getByTestId("changelog-table");
  const summary = table.locator(".ag-paging-row-summary-panel");
  await expect(summary).toContainText(/1 to 25 of \d+/);
  await table.getByRole("button", { name: "Next Page" }).click();
  await expect(summary).toContainText(/26 to \d+ of \d+/);

  // Details opens the message under the table; Close hides it. Only a commit with more than a title has it, and a
  // page of this checkout's own history may hold none: then on to the next page.
  const details = table.getByRole("button", { name: "Details" }).first();
  const found = () =>
    details.waitFor({ timeout: 2_000 }).then(
      () => true,
      () => false,
    );
  for (let first = 51; !(await found()); first += 25) {
    await table.getByRole("button", { name: "Next Page" }).click();
    await expect(summary).toContainText(`${first} to `);
  }
  await details.click();
  await expect(page.getByTestId("changelog-body")).toBeVisible();
  await table.getByRole("button", { name: "Close" }).click();
  await expect(page.getByTestId("changelog-body")).toBeHidden();

  // Search narrows to one commit by its hash.
  const hash = (
    await table.getByRole("gridcell").locator("code").first().innerText()
  ).trim();
  await table.getByRole("searchbox").fill(hash);
  await expect(table.getByRole("gridcell").locator("code")).toHaveCount(1);
  await expect(summary).toContainText("1 to 1 of 1");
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

test("Money shows the free builds paid with Anthropic credit apart from the OpenRouter budgets", async ({
  page,
}) => {
  await page.goto("/dev/admin");
  await page.getByRole("link", { name: "Money", exact: true }).click();
  const pool = page.getByTestId("admin-pool");
  await expect(pool).toContainText("$40.40 of $95.00");
  await expect(pool).toContainText("$54.60 left. Renews January 12.");
  await expect(pool).toContainText("41 without an account");
});

test("System opens with searchable dashboards and jumps directly to Setup", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dev/admin");
  await expect(page.getByRole("link", { name: "Dashboards" })).toHaveAttribute(
    "href",
    "/admin/system#services",
  );
  await expect(
    page.getByRole("link", { name: /1 card dispute/ }),
  ).toHaveAttribute("href", "/admin/money#disputes");
  await page.getByRole("link", { name: "System", exact: true }).click();
  const dashboards = page.getByRole("region", { name: "Dashboards" });
  const modal = dashboards.getByRole("link", { name: "Modal", exact: true });
  await expect(modal).toBeInViewport();
  await expect(modal).toHaveAttribute("href", "https://modal.com/apps");
  await expect(modal).toHaveAttribute("rel", "noreferrer");
  await expect(modal).toHaveAttribute("target", "_blank");
  await expect(
    dashboards.getByRole("link", { name: "Usage and billing" }),
  ).toHaveAttribute("href", "https://modal.com/settings/usage");
  await expect(dashboards).toContainText("Notes 15/day");
  const search = dashboards.getByRole("searchbox");
  await search.fill("MuScriptor");
  await expect(modal).toBeVisible();
  await expect(dashboards).toContainText("practice-lab-notes");
  await expect(dashboards.getByRole("link", { name: "Stripe" })).toHaveCount(0);
  await search.fill("testflight");
  await expect(
    dashboards.getByRole("link", { name: "App Store Connect" }),
  ).toHaveAttribute("href", "https://appstoreconnect.apple.com/apps");
  await search.fill("webhooks");
  await expect(
    dashboards.getByRole("link", { name: "Webhooks" }),
  ).toHaveAttribute("href", "https://dashboard.stripe.com/webhooks");
  await search.fill("unknown service");
  await dashboards.getByRole("button", { name: "Clear search" }).click();
  await expect(modal).toBeVisible();
  const jump = page.getByRole("combobox", { name: "Jump to section" });
  await jump.selectOption("setup");
  await expect(page.getByTestId("admin-setup")).toBeFocused();
  await expect(
    page.getByRole("heading", { name: "Setup", exact: true }),
  ).toBeInViewport();
  const bar = page.getByRole("navigation", { name: "Admin sections" });
  const header = await page.getByTestId("app-header").boundingBox();
  const nav = await bar.boundingBox();
  expect(nav!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
  const heading = await page.locator("#setup-title").boundingBox();
  expect(heading!.y).toBeGreaterThanOrEqual(nav!.y + nav!.height);
  await jump.selectOption("services");
  await expect(modal).toBeInViewport();
  await noSidewaysScroll(page);
});

test("a pictures file replaces the ticked Community pictures and puts them back", async ({
  page,
}) => {
  await page.goto("/dev/admin");
  await page.getByRole("link", { name: "People", exact: true }).click();
  const panel = page.getByTestId("picture-swaps");
  const cards = page.getByTestId("picture-swaps-cards");
  const file = (text: string) =>
    panel.getByTestId("picture-swaps-file").setInputFiles({
      name: "pictures.json",
      mimeType: "application/json",
      buffer: Buffer.from(text),
    });
  const NEW = "engraving1;640 400;iM0 0L10 0L10 10Z";
  const ONE = "data:image/jpeg;base64,AAAA";
  const TWO = "data:image/jpeg;base64,BBBB";

  await file("{}");
  await expect(panel).toContainText("That isn't a pictures file.");
  await expect(panel.getByRole("checkbox")).toHaveCount(0);

  await file(
    JSON.stringify({
      format: "practice-lab-pictures-1",
      pictures: [
        { id: "sample-one", title: "One", original: ONE, replacement: NEW },
        { id: "sample-two", title: "Two", original: TWO, replacement: NEW },
      ],
    }),
  );
  await panel.getByRole("checkbox", { name: "2. Two" }).uncheck();
  await panel.getByRole("button", { name: "Replace 1" }).click();
  await expect(panel).toContainText("Changed (1): One");
  await expect(cards).toHaveText(`sample-one ${NEW}\nsample-two ${TWO}`);

  await panel.getByRole("button", { name: "Put 1 back" }).click();
  await expect(cards).toHaveText(`sample-one ${ONE}\nsample-two ${TWO}`);

  await panel.getByRole("checkbox", { name: "2. Two" }).check();
  await panel.getByRole("button", { name: "Replace 2" }).click();
  await expect(panel).toContainText("another account's");
  await expect(cards).toHaveText(`sample-one ${NEW}\nsample-two ${NEW}`);
});
