import { expect, test, type Page } from "@playwright/test";

// The admin dashboard's grids (AG Grid Community) on the dev-only /dev/grids page, with made-up
// rows: Admin itself needs a staff sign-in this suite doesn't have. Screenshots go to the test's
// output folder, or to GRID_SHOTS when set.

const shot = async (page: Page, name: string) => {
  const dir = process.env.GRID_SHOTS;
  if (dir)
    await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
};

const rowsOf = (page: Page, testId: string) =>
  page.getByTestId(testId).locator(".ag-row");

test("admin grids sort, link, and their buttons act on the right row", async ({
  page,
}) => {
  await page.goto("/dev/grids");

  // Page help: three periods, sortable by a number column.
  const help = page.getByTestId("help-stats-grid");
  await expect(help).toContainText("1,204");
  await help.getByRole("columnheader", { name: "Questions" }).click();
  await expect(rowsOf(page, "help-stats-grid").first()).toContainText("4");

  // Analytics: the four key/value blocks are one filterable grid; by day shows every counter.
  const totals = page.getByTestId("analytics-totals");
  await expect(totals).toContainText("Sessions finished");
  await totals.getByRole("searchbox").fill("AI generation");
  // Started, finished, failed, delivered, stopped before delivery, time, cost, lessons cleaned.
  await expect(rowsOf(page, "analytics-totals")).toHaveCount(8);
  await expect(page.getByTestId("analytics-days")).toContainText(
    "Tools opened",
  );

  // Accounts: newest activity first; Details opens the panel under the grid.
  await expect(rowsOf(page, "accounts-grid").first()).toContainText(
    "Cleo Strings",
  );
  await page
    .getByTestId("accounts-grid")
    .getByRole("button", { name: "Details" })
    .first()
    .click();
  await expect(page.getByTestId("user-detail")).toContainText("Cleo Strings");
  await expect(
    page.getByTestId("accounts-grid").getByRole("button", { name: "Hide" }),
  ).toHaveCount(1);

  // Admins: only added admins can be removed.
  await expect(
    page.getByTestId("admin-emails").getByRole("button", { name: "Remove" }),
  ).toHaveCount(1);
  await page
    .getByTestId("admin-emails")
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(page.getByTestId("grid-log")).toHaveText(
    "remove helper@example.com",
  );

  // Moderation: links to the community page, and each button names its own row.
  const reports = page.getByTestId("reports-grid");
  await expect(
    reports.getByRole("link", { name: "Interval Ear" }),
  ).toHaveAttribute("href", "/community/t2");
  await expect(reports).toContainText("(already unpublished)");
  await expect(reports.getByRole("button", { name: "Unpublish" })).toHaveCount(
    1,
  );
  await reports.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByTestId("grid-log")).toHaveText("unpublish t2 for r1");
  const publishedGrid = page.getByTestId("published-grid");
  await publishedGrid.getByRole("searchbox").fill("odd meter");
  await expect(rowsOf(page, "published-grid")).toHaveCount(1);
  await publishedGrid.getByRole("button", { name: "Ban…" }).click();
  await expect(page.getByTestId("grid-log")).toHaveText("ban Cleo Strings");
  // A former member's tool (account deleted) can only be unpublished.
  await publishedGrid.getByRole("searchbox").fill("chord flash");
  await expect(rowsOf(page, "published-grid")).toHaveCount(1);
  await expect(publishedGrid).toContainText("Former member");
  await expect(
    publishedGrid.getByRole("button", { name: /Warn|Ban/ }),
  ).toHaveCount(0);
  await publishedGrid.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByTestId("grid-log")).toHaveText("unpublish t4");
  await page
    .getByTestId("moderation-records")
    .getByRole("button", { name: "Lift" })
    .click();
  await expect(page.getByTestId("grid-log")).toHaveText("lift Cleo Strings");

  // Feedback rewards: Read opens the whole message under the grid.
  await expect(page.getByTestId("reward-table")).toContainText("500 credits");
  await page.getByTestId("reward-open").first().click();
  await expect(page.getByTestId("reward-full")).toContainText(
    "A slower needle option",
  );

  // Services: the search box filters every column.
  const servicesGrid = page.getByTestId("services-grid");
  await servicesGrid.getByRole("searchbox").fill("refunds");
  await expect(rowsOf(page, "services-grid")).toHaveCount(1);
  await expect(
    servicesGrid.getByRole("link", { name: "Logs" }),
  ).toHaveAttribute("target", "_blank");
});

for (const [name, size] of [
  ["phone", { width: 375, height: 812 }],
  ["desktop", { width: 1280, height: 900 }],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`admin grids fit a ${name} screen in ${scheme}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/dev/grids");
      await expect(page.getByTestId("services-grid")).toContainText("Stripe");
      await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);

      // No sideways scroll for the page: wide grids scroll inside their own box.
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      // The grid takes its colours from the design system's tokens.
      const colours = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const grid = document.querySelector(".ag-root-wrapper")!;
        const probe = document.createElement("div");
        probe.style.color = root.getPropertyValue("--surface");
        document.body.append(probe);
        const surface = getComputedStyle(probe).color;
        probe.remove();
        return { grid: getComputedStyle(grid).backgroundColor, surface };
      });
      expect(colours.grid).toBe(colours.surface);

      if (name === "phone") {
        // Narrow grids hide their less important columns and pin the first one.
        await expect(
          page
            .getByTestId("accounts-grid")
            .getByRole("columnheader", { name: "Last practiced" }),
        ).toHaveCount(0);
        await expect(
          page
            .getByTestId("accounts-grid")
            .locator(".ag-cell-last-left-pinned")
            .filter({ hasText: "Ada Player" }),
        ).toBeVisible();
      } else {
        await expect(
          page
            .getByTestId("accounts-grid")
            .getByRole("columnheader", { name: "Last practiced" }),
        ).toBeVisible();
        // On a desktop every grid fits its card: no column (and no button) hidden off to the right.
        const wide = await page.locator(".data-grid").evaluateAll((grids) =>
          grids
            .filter((g) => {
              const v = g.querySelector(
                ".ag-grid-viewport, .ag-body-viewport",
              ) as HTMLElement | null;
              return v && v.scrollWidth > v.clientWidth + 1;
            })
            .map((g) => g.getAttribute("data-testid")),
        );
        expect(wide).toEqual([]);
        await page.getByTestId("reward-open").first().scrollIntoViewIfNeeded();
        await expect(page.getByTestId("reward-open").first()).toBeInViewport({
          ratio: 1,
        });
      }
      await shot(page, `grids-${name}-${scheme}`);
    });
  }
}
