import { expect, test } from "@playwright/test";
import { runTool, toolFile } from "./helpers";

// Phase 20 "Find and resume" and "Before you start a tool": the Library brings back what you were
// doing, finds tools, and says where each came from; tool pages say what a tool uses before it runs.

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

test("a first visit offers templates; later the Library continues the last tool", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("resume")).toHaveCount(0);
  await expect(page.getByTestId("browse-templates")).toBeVisible();
  // The prompt is labelled by the question, not by its example text.
  await expect(page.getByTestId("hero-prompt")).toHaveAccessibleName("What do you want to practice?");

  await page.goto("/practice/interval-ear-training");
  await page.locator("main h1").first().waitFor();
  await page.goto("/");
  const resume = page.getByTestId("continue");
  await expect(resume).toContainText("Interval Ear");
  await expect(resume).toHaveAttribute("href", "/practice/interval-ear-training");
  // The template card says when it was last practiced.
  await expect(page.getByRole("link", { name: /Interval Ear/ }).filter({ hasText: "Practiced" })).toHaveCount(1);
});

test("today's planned routine is offered above the prompt", async ({ page }) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  await expect(page).toHaveURL(/\/routines\/[^/]+\/play$/);
  await page.goto("/calendar");
  await page.getByTestId(`add-${today()}`).click();
  await page.getByRole("menuitem", { name: "10-minute warm-up · 10 min" }).click();
  await expect(page.getByTestId(`day-${today()}`)).toContainText("10-minute warm-up");

  await page.goto("/");
  const routine = page.getByTestId("today-routine");
  await expect(routine).toContainText("10-minute warm-up");
  await routine.click();
  await expect(page).toHaveURL(/\/routines\/[^/]+\/play$/);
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
  await page.goto("/new");
  await expect(page.getByTestId("ai-create")).toHaveText("Build tool");
  await expect(page.getByTestId("ai-refine")).toHaveCount(0);
  await expect(page.getByTestId("ai-model")).toBeHidden();
  await page.getByTestId("ai-advanced").locator("summary").click();
  await expect(page.getByTestId("ai-model")).toBeVisible();

  await page.goto("/templates/gap-click-ramp/edit");
  await expect(page.getByTestId("ai-refine")).toHaveText("Change this tool");
  await expect(page.getByTestId("ai-refine")).toHaveClass(/primary/);
  await expect(page.getByTestId("ai-create")).toHaveText("Build a new tool instead");
});
