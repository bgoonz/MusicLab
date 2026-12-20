import { expect, test } from "@playwright/test";

test("the About page explains the app and is linked from the footer", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByTestId("app-footer")
    .getByRole("link", { name: "About" })
    .click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "About Practice Lab" }),
  ).toBeVisible();
  await expect(page).toHaveTitle("About Practice Lab Music");
  await expect(
    page.getByRole("heading", { name: "Is Practice Lab Music free?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Where is my practice data kept?" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your data" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Get in touch" }),
  ).toBeVisible();
});

test("About and the guest home page lead straight to free tools", async ({
  page,
}) => {
  await page.goto("/about");
  await expect(page.getByTestId("about-start-drill")).toHaveAttribute(
    "href",
    "/practice/metronome-with-silent-bars",
  );
  const aboutTools = page.getByTestId("about-popular").getByRole("link");
  await expect(aboutTools.first()).toBeVisible();
  await aboutTools.first().click();
  await expect(page).toHaveURL(/\/practice\/metronome-with-silent-bars$/);

  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "What is Practice Lab Music?" }),
  ).toBeVisible();
  await page.getByTestId("home-intro").locator("summary").click();
  await expect(page.getByTestId("home-popular").getByRole("link")).toHaveCount(
    6,
  );
});
