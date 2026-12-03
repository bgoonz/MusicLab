import { expect, test } from "@playwright/test";
import { runTool, toolFile } from "./helpers";

// Phase 20 "Find and resume" and "Before you start a tool": the Library finds tools and says where each
// came from; tool pages say what a tool uses before it runs.

test("a first visit offers templates, and the Templates page says when each was last practiced", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("browse-templates")).toBeVisible();
  // The prompt is labelled by the question, not by its example text.
  await expect(page.getByTestId("hero-prompt")).toHaveAccessibleName("What do you want to practice?");

  await page.goto("/practice/interval-ear-training");
  await page.locator("main h1").first().waitFor();
  await page.goto("/");
  await page.getByTestId("all-templates-link").click();
  await expect(page).toHaveURL(/\/templates$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Templates");
  await expect(page.getByRole("link", { name: /Interval Ear/ }).filter({ hasText: "Practiced" })).toHaveCount(1);
  await page.getByTestId("template-search").fill("chord");
  await expect(page).toHaveURL(/\/templates\?q=chord$/);
  await expect(page.getByTestId("all-templates")).not.toContainText("Interval Ear");
  await expect(page.getByTestId("all-templates")).toContainText("Chord Quality Ear Trainer");
});

test("the Library lists four of your tools and shows the rest on request", async ({ page }) => {
  for (const n of [1, 2, 3, 4, 5, 6]) {
    await runTool(page, toolFile(`shelf-drill-${n}abc123`, `<p>${n}</p>`, { title: `Shelf Drill ${n}`, category: "Rhythm" }));
  }
  await page.goto("/");
  const shelf = page.getByTestId("my-tools");
  await expect(shelf.getByTestId("tool-card")).toHaveCount(4);
  const more = page.getByTestId("show-more-tools");
  await expect(more).toHaveText(/Show 2 more/);
  await more.click();
  await expect(shelf.getByTestId("tool-card")).toHaveCount(6);
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await more.click();
  await expect(shelf.getByTestId("tool-card")).toHaveCount(4);
  // A search shows every match.
  await page.getByTestId("library-search").fill("shelf");
  await expect(shelf.getByTestId("tool-card")).toHaveCount(6);
  await expect(more).toHaveCount(0);
});

test("search filters your tools and templates; cards show source, practice and a ⋯ menu", async ({ page }) => {
  await runTool(page, toolFile("my-drill-abc123", `<p>a</p>`, { title: "Quokka Drill", category: "Rhythm" }));
  await page.goto("/");
  const card = page.getByTestId("tool-card").filter({ hasText: "Quokka Drill" });
  await expect(card.getByTestId("card-practiced")).toHaveText("Not practiced on this device yet");
  await expect(card.getByTestId("card-source")).toHaveCount(0);

  await page.getByTestId("library-search").fill("quokka");
  await expect(page.getByTestId("tool-card")).toHaveCount(1);
  await expect(page.getByText("No templates match “quokka”.")).toBeVisible();
  await page.getByTestId("library-search").fill("interval");
  await expect(page.getByText("None of your tools match “interval”.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Interval Ear/ })).toBeVisible();
  await page.getByTestId("library-search").fill("");

  await card.getByTestId("card-menu").click();
  await expect(card.getByRole("menuitem")).toHaveText(["Change with AI or see versions", "Publish to the community…", "Export tool file"]);
  await card.getByRole("menuitem", { name: "Change with AI or see versions" }).click();
  await expect(page).toHaveURL(/\/t\/my-drill-abc123\/edit$/);

  await page.goto("/t/my-drill-abc123");
  await page.getByTestId("tool-title").waitFor();
  await page.goto("/");
  await expect(page.getByTestId("tool-card").filter({ hasText: "Quokka Drill" }).getByTestId("card-practiced")).toHaveText("Practiced just now");
});

test("a template copy is labelled, and tools with the same title show when each was made", async ({ page }) => {
  // Customizing by hand saves a copy based on the template.
  await page.goto("/templates/gap-click-ramp/edit");
  await page.getByTestId("show-code").click();
  const source = page.getByTestId("source");
  await source.fill((await source.inputValue()).replace('"description": "', '"description": "Mine. '));
  await page.getByTestId("run").click();
  await expect(page).toHaveURL(/\/t\/[^/]+\/edit$/);
  await runTool(page, toolFile("other-click-abc123", `<p>b</p>`, { title: "Gap Click Ramp", category: "Rhythm" }));
  await page.goto("/");
  const cards = page.getByTestId("tool-card").filter({ hasText: "Gap Click Ramp" });
  await expect(cards).toHaveCount(2);
  await expect(cards.getByTestId("card-source")).toHaveText(["Template copy"]);
  await expect(cards.first()).toContainText("Made ");
});

test("tool pages say what a tool uses before it runs, and fold the instructions", async ({ page }) => {
  await page.goto("/practice/pitch-matching-practice");
  await expect(page.getByTestId("permission-notes")).toContainText("never audio");
  const howTo = page.getByTestId("how-to");
  await expect(howTo).not.toHaveAttribute("open");
  await howTo.locator("summary").click();
  await expect(howTo.locator("p")).toBeVisible();
});

test("the Workshop's main action is Build when empty and Change when there is a tool", async ({ page }) => {
  await page.route("**/api/status", (route) => route.fulfill({ json: { configured: false, defaultModel: "anthropic/claude-opus-5.5", defaultEffort: "high" } }));
  await page.goto("/new");
  await expect(page.getByTestId("ai-create")).toHaveText("Build tool");
  await expect(page.getByTestId("ai-refine")).toHaveCount(0);
  // No key here: no model names or effort in the Workshop (they're in Settings › AI).
  await expect(page.getByTestId("ai-advanced")).toHaveCount(0);

  await page.goto("/templates/gap-click-ramp/edit");
  await expect(page.getByTestId("ai-refine")).toHaveText("Change this tool");
  await expect(page.getByTestId("ai-refine")).toHaveClass(/primary/);
  await expect(page.getByTestId("ai-create")).toHaveText("Build a new tool instead");
});
