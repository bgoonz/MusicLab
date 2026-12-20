import { expect, test } from "@playwright/test";

test("each page has a tip that explains it and links what it works with", async ({
  page,
}) => {
  await page.goto("/");
  const tip = page.getByTestId("page-tip");
  await expect(tip).toHaveAttribute("data-tip", "library");
  await tip.getByTestId("page-tip-toggle").click();
  await expect(tip.getByRole("link", { name: "Calendar" })).toBeVisible();

  // The tip follows the page.
  await tip.getByRole("link", { name: "Calendar" }).click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.getByTestId("page-tip")).toHaveAttribute(
    "data-tip",
    "calendar",
  );

  // "How it fits together" explains the whole site.
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-start").click();
  await expect(page).toHaveURL(/\/guides$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "How Practice Lab fits together",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Can AI build a custom metronome drill?",
    }),
  ).toBeVisible();
  await expect(page.getByTestId("workflow-daily")).toBeVisible();
});

test("tips can be hidden one page at a time, brought back, or turned off", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-hide").click();
  await expect(page.getByTestId("page-tip")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("page-tip")).toHaveCount(0);
  await page.goto("/lessons");
  await expect(page.getByTestId("page-tip")).toBeVisible();

  await page.goto("/settings");
  await page.getByTestId("pref-tips-reset").click();
  await page.goto("/calendar");
  await expect(page.getByTestId("page-tip")).toBeVisible();

  await page.goto("/settings");
  await page.getByTestId("pref-page-tips").uncheck();
  await page.goto("/calendar");
  await expect(page.getByTestId("page-tip")).toHaveCount(0);
});

test("Guides show how it fits together without beta features, and one button tries them", async ({
  page,
}) => {
  await page.goto("/guides");
  await expect(page.locator("main")).toContainText("Make a routine");
  await expect(page.locator("main")).not.toContainText("Plan your week");
  await page.getByTestId("test-beta").click();
  await expect(
    page.getByRole("heading", { name: "Beta features are on" }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText("Plan your week");
  await expect(page.locator("main")).toContainText(
    "Get the most out of lessons",
  );

  // They are on in Settings too, where each can be turned off.
  await page.getByRole("link", { name: "Change in Settings" }).click();
  await expect(page).toHaveURL(/\/settings#beta$/);
  for (const box of await page
    .getByTestId("beta-features")
    .getByRole("checkbox")
    .all())
    await expect(box).toBeChecked();
});

test("with No AI on, the tips and the overview leave AI out", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByTestId("pref-ai-off").check();
  await page.goto("/");
  await page.getByTestId("page-tip-toggle").click();
  await expect(page.getByTestId("page-tip")).not.toContainText(/\bAI\b/);
  await page.goto("/start");
  await expect(page.getByTestId("workflow-make")).toHaveCount(0);
  await expect(
    page.getByRole("heading", {
      name: "Can AI build a custom metronome drill?",
    }),
  ).toHaveCount(0);
  await expect(page.getByTestId("workflow-daily")).not.toContainText("planner");
});

test("Guides' words match the app: the glossary, and Sign in where Good to know says it is", async ({
  page,
}) => {
  await page.goto("/guides");
  await page.getByTestId("glossary-fold").locator("summary").click();
  await page.getByTestId("good-to-know").locator("summary").click();
  const glossary = page.getByTestId("glossary");
  for (const term of ["Tool", "Template", "Routine", "Drill", "Session"])
    await expect(
      glossary.getByRole("term").filter({ hasText: new RegExp(`^${term}$`) }),
    ).toBeVisible();

  // Good to know says Sign in is at the bottom of the sidebar: it is, below every page link.
  await expect(page.getByText("(bottom of the sidebar)")).toBeVisible();
  const sidebar = page
    .getByRole("complementary")
    .filter({ has: page.getByRole("navigation", { name: "Main" }) });
  const signIn = sidebar.getByRole("button", { name: "Sign in" });
  test.skip(
    !(await signIn.isVisible()),
    "Accounts aren't configured here, so there's no Sign in button.",
  );
  const links = await sidebar
    .getByRole("link")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom));
  const button = (await signIn.boundingBox())!;
  expect(button.y).toBeGreaterThanOrEqual(Math.max(...links) - 1);
});
