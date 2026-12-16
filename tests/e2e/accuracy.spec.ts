import { expect, test } from "@playwright/test";

test("the accuracy page shows its tables and its limits, signed out", async ({
  page,
}) => {
  await page.goto("/accuracy");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "How accurate Practice Lab is",
    }),
  ).toBeVisible();
  await expect(page).toHaveTitle(/How accurate Practice Lab is/);

  for (const id of [
    "accuracy-tuner-table",
    "accuracy-timing-table",
    "accuracy-measure-table",
    "accuracy-lights-table",
  ]) {
    const table = page.getByTestId(id);
    await expect(table.locator("caption")).not.toBeEmpty();
    await expect(table.locator("tbody tr").first()).toBeVisible();
    await expect(table.locator("tbody tr th[scope=row]").first()).toBeVisible();
    await expect(table.locator("thead th[scope=col]").first()).toBeVisible();
  }
  // One row for each simulated output.
  await expect(
    page.getByTestId("accuracy-timing-table").locator("tbody tr"),
  ).toHaveCount(5);

  await expect(
    page.getByRole("heading", { name: "How we measure" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What these numbers don't tell you" }),
  ).toBeVisible();
  expect(
    await page.getByTestId("accuracy-limits").locator("li").count(),
  ).toBeGreaterThanOrEqual(5);
  await expect(page.getByTestId("accuracy-limits")).toContainText("simulated");

  const tools = page.getByTestId("accuracy-tools");
  await expect(
    tools.getByRole("link", { name: "Tuner and Drone" }),
  ).toHaveAttribute("href", "/practice/chromatic-tuner");
  await expect(
    tools.getByRole("link", { name: "Timing Trainer" }),
  ).toHaveAttribute("href", "/practice/metronome-with-silent-bars");
  await expect(
    tools.getByRole("link", { name: "Rhythm Reading" }),
  ).toHaveAttribute("href", "/practice/rhythm-reading-practice");
});

test("the page never scrolls sideways on a phone; its tables scroll inside themselves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/accuracy");
  await expect(page.getByTestId("accuracy-timing-table")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("About, the tuner and the timing tools link to the accuracy page", async ({
  page,
}) => {
  await page.goto("/about");
  await page.getByTestId("about-accuracy").click();
  await expect(page).toHaveURL(/\/accuracy$/);

  await page.goto("/practice/metronome-with-silent-bars");
  await page.getByTestId("accuracy-link").getByRole("link").click();
  await expect(page).toHaveURL(/\/accuracy$/);

  await page.goto("/practice/chromatic-tuner");
  await expect(page.getByTestId("accuracy-link")).toBeVisible();

  // A tool the page does not cover has no link.
  await page.goto("/practice/interval-ear-training");
  await expect(page.getByTestId("practice-title")).toBeVisible();
  await expect(page.getByTestId("accuracy-link")).toHaveCount(0);
});
