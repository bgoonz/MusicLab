import { expect, test, type Page } from "@playwright/test";

// The planner is mocked at /api/plan (the server path), like the other AI features. No model is called.

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const addDays = (key: string, days: number) => {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y!, m! - 1, d! + days);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

async function withStarterRoutine(page: Page) {
  await page.goto("/calendar");
  await page.getByTestId("new-routine").waitFor();
  await page.getByTestId("starter-routine").click();
  await page.goto("/calendar");
}

test("the Today page now lives in the calendar", async ({ page }) => {
  await page.goto("/today");
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
  await expect(page.getByTestId("starter-routine")).toBeVisible();
  await expect(page.getByTestId("streak")).toContainText("Practiced 0 of the last 7 days");
});

test("routines can be planned on days, moved, removed, and days marked as rest", async ({ page }) => {
  await withStarterRoutine(page);
  const day = today();
  await page.getByTestId(`add-${day}`).selectOption({ label: "10-minute warm-up (10 min)" });
  const card = page.getByTestId(`day-${day}`);
  await expect(card).toContainText("10-minute warm-up");
  await expect(card.getByRole("link", { name: "Start" })).toBeVisible();

  // It's saved.
  await page.reload();
  await expect(page.getByTestId(`day-${day}`)).toContainText("10-minute warm-up");

  // Move it to another day of this week (Monday if today isn't Monday, otherwise Tuesday).
  const target = page.getByTestId("week").locator("section.day-card").filter({ hasNot: page.getByText("Today") }).last();
  const targetLabel = (await target.getAttribute("aria-label"))!.split(",")[0]!;
  await card.getByRole("combobox", { name: /Move 10-minute warm-up/ }).selectOption({ label: targetLabel });
  await expect(page.getByTestId(`day-${day}`).locator(".slot")).toHaveCount(0);
  await expect(target.locator(".slot")).toContainText("10-minute warm-up");
  await target.getByRole("button", { name: "Remove 10-minute warm-up" }).click();
  await expect(target.locator(".slot")).toHaveCount(0);

  await page.getByTestId(`day-${day}`).getByLabel("Rest").check();
  await expect(page.getByTestId(`day-${day}`)).toContainText("Rest day");

  // The month view shows the month.
  await page.getByTestId("month-view").click();
  await expect(page.getByTestId("month")).toBeVisible();
});

test("the planner proposes changes that apply only when accepted", async ({ page }) => {
  await page.route("**/api/status", (route) => route.fulfill({ json: { configured: true, defaultModel: "anthropic/claude-opus-5.5", defaultEffort: "medium" } }));
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  const requests: Record<string, unknown>[] = [];
  const tomorrow = addDays(today(), 1);
  await page.route("**/api/plan", async (route) => {
    const body = route.request().postDataJSON() as { messages: { text: string }[]; context: string };
    requests.push(body);
    const context = JSON.parse(body.context) as { routines: { id: string }[] };
    const plan = {
      reply: "Here's a light plan: your warm-up tomorrow, plus a short interval drill.",
      actions: [
        { type: "schedule", date: tomorrow, routineId: context.routines[0]!.id },
        { type: "create_routine", title: "Fifths and fourths", drills: [{ template: "interval-ear", minutes: 5, goal: "Name each one first time", settings: { focus: "perfect" } }], dates: [tomorrow] },
        { type: "rest", date: addDays(today(), 2), rest: true },
      ],
    };
    await route.fulfill({ contentType: "application/x-ndjson", body: `${JSON.stringify({ type: "plan", plan })}\n` });
  });

  await withStarterRoutine(page);
  await page.getByRole("button", { name: "Plan my week" }).click();
  await expect(page.getByTestId("planner")).toContainText("Here's a light plan");
  expect(requests[0]).toMatchObject({ model: "anthropic/claude-haiku-5.5", effort: "low" });
  expect(String(requests[0]!.context)).toContain("10-minute warm-up");

  const proposals = page.getByTestId("proposal");
  await expect(proposals).toHaveCount(3);
  await expect(proposals.nth(1)).toContainText('New routine "Fifths and fourths"');
  // Nothing changed yet.
  await expect(page.getByTestId("routines")).not.toContainText("Fifths and fourths");

  await proposals.nth(2).getByRole("button", { name: "Skip" }).click();
  await expect(proposals.nth(2)).toContainText("Skipped");
  await page.getByTestId("accept-all").click();
  await expect(proposals.nth(0)).toContainText("Done");
  await expect(proposals.nth(1)).toContainText("Done");

  // Tomorrow may be next week; open it if so.
  if (!(await page.getByTestId(`day-${tomorrow}`).count())) await page.getByRole("button", { name: "Next week" }).click();
  const day = page.getByTestId(`day-${tomorrow}`);
  await expect(day).toContainText("10-minute warm-up");
  await expect(day).toContainText("Fifths and fourths");
  await expect(page.getByTestId("routines")).toContainText("Fifths and fourths");

  // The conversation is kept.
  await page.goto("/calendar");
  await expect(page.getByTestId("planner")).toContainText("Plan my week");
});
