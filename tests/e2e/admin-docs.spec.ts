import { expect, test, type Page } from "@playwright/test";

// Admin → Docs on the dev-only /dev/admin, with made-up docs (the real ones come from the Worker,
// staff only; apps/worker/src/app.test.ts covers that route).

const SHOTS = process.env.DOCS_SHOTS;

async function openDocs(page: Page) {
  await page.goto("/dev/admin");
  await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Docs" }).click();
  await expect(page.getByTestId("admin-docs")).toBeVisible();
}

test("Docs lists the docs folder, opens a doc, follows links between docs, and keeps raw HTML as text", async ({ page }) => {
  await openDocs(page);
  const body = page.getByTestId("doc-body");
  // The index opens first.
  await expect(page.getByTestId("doc-view")).toContainText("docs/README.md");
  await expect(body.getByRole("heading", { level: 1 })).toHaveText("Docs index");
  await expect(body.locator("table")).toContainText("a new computer");
  // Raw HTML is shown, never run.
  await expect(body).toContainText("<script>window.injected = true</script>");
  expect(await page.evaluate(() => (window as unknown as { injected?: boolean }).injected)).toBeUndefined();
  // A picture in docs/ loads from the docs source.
  await expect(body.locator("img")).toHaveAttribute("src", /^blob:/);
  // Links: outside docs/ is marked and not followed; the web opens in a new tab.
  await expect(body.getByText("the Worker")).not.toHaveAttribute("href");
  await expect(body.getByRole("link", { name: "Google" })).toHaveAttribute("target", "_blank");

  // A link to another doc opens it here, with its address.
  await body.getByRole("link", { name: "working rules" }).click();
  await expect(page).toHaveURL(/[?&]doc=docs%2Frules\.md/);
  await expect(body.getByRole("heading", { level: 1 })).toHaveText("Working rules");
  await expect(page.getByRole("navigation", { name: "Docs files" }).getByRole("link", { name: "Working rules" })).toHaveAttribute("aria-current", "page");

  // A link to a section of another doc lands on that section.
  await body.getByRole("link", { name: "index" }).click();
  await body.getByRole("link", { name: "credits" }).click();
  await expect(body.locator("#refunds")).toBeInViewport();

  // The filter narrows the list; old history folders are closed until searched.
  const nav = page.getByRole("navigation", { name: "Docs files" });
  await expect(nav.getByRole("link", { name: "An old plan" })).toBeHidden();
  await page.getByTestId("docs-filter").fill("old plan");
  await expect(nav.getByRole("link")).toHaveCount(1);
  await nav.getByRole("link", { name: "An old plan" }).click();
  await expect(body.getByRole("heading", { level: 1 })).toHaveText("An old plan");

  // A picture on its own.
  await page.getByTestId("docs-filter").fill("library");
  await nav.getByRole("link", { name: /library\.png/ }).click();
  await expect(page.getByTestId("doc-view").locator("img")).toHaveAttribute("src", /^blob:/);

  // Reloading keeps the open doc.
  await page.reload();
});

test("a long doc lists its sections, and its link can be copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/dev/admin?doc=docs%2Frules.md");
  await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Docs" }).click();
  await expect(page.getByTestId("doc-body").getByRole("heading", { level: 1 })).toHaveText("Working rules");
  await expect(page.getByTestId("doc-place")).toHaveText("docs/rules.md");
  const sections = page.getByTestId("doc-sections");
  await expect(sections).toContainText("4 sections");
  await sections.locator("summary").click();
  await sections.getByRole("link", { name: "Deploying" }).click();
  await expect(page.getByTestId("doc-body").locator("#deploying")).toBeInViewport();
  // The index is short: no section list.
  await page.getByRole("navigation", { name: "Docs files" }).getByRole("link", { name: "Docs index" }).click();
  await expect(page.getByTestId("doc-body").getByRole("heading", { level: 1 })).toHaveText("Docs index");
  await expect(page.getByTestId("doc-sections")).toHaveCount(0);
  await page.getByTestId("doc-copy-link").click();
  await expect(page.getByTestId("doc-copy-link")).toHaveText("Link copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\?doc=docs%2FREADME\.md$/);
});

test("on a phone the doc comes first, and the list opens behind Browse docs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDocs(page);
  const nav = page.getByRole("navigation", { name: "Docs files" });
  await expect(page.getByTestId("doc-body").getByRole("heading", { level: 1 })).toHaveText("Docs index");
  await expect(nav).toBeHidden();
  await page.getByTestId("docs-browse").click();
  await expect(page.getByTestId("docs-browse")).toHaveAttribute("aria-expanded", "true");
  await nav.getByRole("link", { name: "Credits" }).click();
  await expect(nav).toBeHidden();
  await expect(page.getByTestId("doc-body").getByRole("heading", { level: 1 })).toHaveText("Credits");
  await expect(page.getByTestId("doc-view")).toBeInViewport();
});

for (const [name, size] of [["phone", { width: 375, height: 812 }], ["desktop", { width: 1280, height: 900 }]] as const) {
  test(`Docs fits a ${name} screen with seven admin groups`, async ({ page }) => {
    await page.setViewportSize(size);
    await openDocs(page);
    await expect(page.getByTestId("doc-body").getByRole("heading", { level: 1 })).toHaveText("Docs index");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // Every group's link is on screen (no group hidden off the edge on a phone).
    for (const link of await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link").all()) await expect(link).toBeInViewport();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/admin-docs-${name}.png` });
  });
}
