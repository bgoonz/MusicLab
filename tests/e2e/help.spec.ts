import { expect, test } from "@playwright/test";

// Page help (docs/plans/page-help-chat.md) is behind the "help" feature flag; preview it here.
const previewHelp = (page: import("@playwright/test").Page) =>
  page.addInitScript(() =>
    localStorage.setItem("practice-lab:features", "help"),
  );

test("the ? offers page help only when the feature is on", async ({ page }) => {
  await page.goto("/calendar");
  await page.getByTestId("page-tip-toggle").click();
  await expect(page.getByTestId("page-tip-ask")).toHaveCount(0);

  await previewHelp(page);
  await page.reload();
  await page.getByTestId("page-tip-toggle").click();
  await expect(page.getByTestId("page-tip-ask")).toBeVisible();
});

test("asking from the ? opens the panel; signed out, it says how to get page help", async ({
  page,
}) => {
  await previewHelp(page);
  await page.goto("/calendar");
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-question").fill("How do I plan Thursday?");
  await page.getByTestId("page-tip-ask-send").click();

  const panel = page.getByTestId("help-panel");
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId("help-question")).toHaveText(
    "How do I plan Thursday?",
  );
  // Locally there's no Worker, and signed out there are no credits: either way, a card, never an answer.
  await expect(panel.locator("[data-testid^='help-card-']")).toBeVisible();
  await expect(panel.getByTestId("help-answer")).toHaveCount(0);

  // Moving to another page keeps the conversation and marks the change at the next question.
  await page.goto("/");
  await expect(panel).toHaveCount(0); // a reload closes the panel; the conversation is kept for the tab
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-question").fill("And here?");
  await page.getByTestId("page-tip-ask-send").click();
  await expect(page.getByTestId("help-divider")).toBeVisible();
  await expect(page.getByTestId("help-question")).toHaveCount(2);

  await page.getByTestId("help-clear").click();
  await expect(page.getByTestId("help-question")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByTestId("help-input").press("Escape");
  await expect(page.getByTestId("help-panel")).toHaveCount(0);
});

test("What's shared shows the page outline: controls yes, typed text no", async ({
  page,
}) => {
  await previewHelp(page);
  await page.goto("/");
  await page
    .getByRole("textbox", {
      name: "Need something specific? Describe it, and AI builds the tool.",
    })
    .fill("my secret practice idea sk-or-v1-abcdef123456");
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-ask-send").click();
  await page.getByTestId("help-what").click();
  const outline = page.getByTestId("help-shared");
  await expect(outline).toContainText("Page title:");
  await expect(outline).toContainText('button "Build tool"');
  await expect(outline).toContainText("characters typed");
  await expect(outline).not.toContainText("secret practice idea");
  await expect(outline).not.toContainText("sk-or-v1");
  // The help panel and the tip don't describe themselves.
  await expect(outline).not.toContainText("Ask about this page");
});

test("No AI removes page help", async ({ page }) => {
  await previewHelp(page);
  await page.goto("/settings");
  await page.getByTestId("pref-ai-off").check();
  await page.goto("/calendar");
  await page.getByTestId("page-tip-toggle").click();
  await expect(page.getByTestId("page-tip")).toBeVisible();
  await expect(page.getByTestId("page-tip-ask")).toHaveCount(0);
});

test("the panel is a bottom sheet on phones", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await previewHelp(page);
  await page.goto("/calendar");
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-ask-send").click();
  const box = await page.getByTestId("help-panel").boundingBox();
  expect(box!.width).toBeGreaterThan(380);
  expect(box!.y + box!.height).toBeGreaterThan(840);
  expect(box!.y).toBeGreaterThan(200);
});

test("What's shared leaves out lesson notes and transcripts, and the key field", async ({
  page,
}) => {
  await previewHelp(page);
  await page.goto("/lessons/new");
  await page.getByTestId("lesson-title").fill("Lesson with Ms Rivera");
  await page
    .getByTestId("lesson-transcript")
    .fill("Paradiddles at 60, then the Rivera warm-up.");
  await page.getByTestId("lesson-save-raw").click();
  await expect(page.getByTestId("lesson-heading")).toBeVisible();

  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-ask-send").click();
  await page.getByTestId("help-what").click();
  const outline = page.getByTestId("help-shared");
  await expect(outline).toContainText('button "Edit"');
  await expect(outline).toContainText("## Notes");
  await expect(outline).not.toContainText("Rivera");
  await expect(outline).not.toContainText("Paradiddles");

  // Settings › AI: the key field isn't described at all, not even as "not read".
  await page.goto("/settings");
  // The key sits in the closed "Your own AI key" section (U6); open it so the outline can see it.
  await page.getByTestId("pref-own-key").locator("summary").first().click();
  await page.getByTestId("page-tip-toggle").click();
  await page.getByTestId("page-tip-ask-send").click();
  await page.getByTestId("help-what").click();
  await expect(page.getByTestId("help-shared")).toContainText(
    "How to get a key",
  );
  await expect(page.getByTestId("help-shared")).not.toContainText(
    "password field",
  );
});
