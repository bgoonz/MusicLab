import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// Bryan, 10 December: "if you run out of credits mid tool creation you should be able to add credits
// and continue." The build stops with `credits_short`, the bar offers Add credits and Continue, the
// build survives the trip to Stripe Checkout (here a fake return to the page, as Stripe's success URL
// does) and Continue carries on from the stopped run. Generation is mocked at the network boundary
// (the local server path, /api/*): no model, no Stripe, nothing spent.

const MODELS = [
  {
    id: "anthropic/claude-opus-5.5",
    name: "Anthropic: Claude Opus 5.5",
    inputPrice: 4,
    outputPrice: 20,
    contextLength: 1_000_000,
    recommended: true,
  },
];
const tool = {
  manifest: {
    id: "tap-trainer-abc123",
    version: 1,
    sdkVersion: "0",
    title: "Tap Trainer",
    description: "Generated in a test.",
    category: "Rhythm",
    instructions: "Tap along.",
    permissions: [],
  },
  html: `<p id="ok">Tap Trainer works</p>`,
};
const SHORT =
  "You don't have enough credits left to finish this. Add credits, then Continue: it carries on from where it stopped. This part was charged what it cost so far.";

async function mockServer(page: Page, delayMs = 0) {
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: MODELS }));
  await page.route("**/api/generate", async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    bodies.push(body);
    if (delayMs && !body.resume)
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    // The first build runs short of credits; carrying on from it finishes the tool.
    const lines = body.resume
      ? [
          { type: "status", message: "Fixing problems in the generated file…" },
          { type: "tool", tool, summary: "Here is Tap Trainer." },
        ]
      : [
          { type: "status", message: "Designing your tool…" },
          {
            type: "error",
            message: SHORT,
            code: "credits_short",
            resumable: true,
          },
        ];
    return route.fulfill({
      contentType: "application/x-ndjson",
      body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    });
  });
  return bodies;
}

test("a build that runs out of credits pauses, survives the trip to checkout, and Continue carries on", async ({
  page,
}) => {
  const bodies = await mockServer(page);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();

  const paused = page.getByTestId("ai-paused");
  await expect(paused).toContainText(
    "You don't have enough credits left to finish this",
  );
  await expect(paused.getByText(/credits/i).first()).toBeVisible();
  await expect(page.getByTestId("ai-continue")).toBeVisible();
  const firstRun = bodies[0]!.runId as string;
  expect(firstRun).toMatch(/^[A-Za-z0-9_-]{8,64}$/);

  // Stripe Checkout sends the buyer back to this page (the success URL), with the purchase details.
  await page.goto("/new?credits=bought&pack=small&cents=500");
  await expect(page).toHaveURL(/\/new$/);
  await expect(page.getByTestId("ai-paused")).toContainText(
    "weren't enough credits left to finish",
  );
  await page.getByTestId("ai-continue").click();

  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toMatchObject({
    mode: "create",
    prompt: "a tapping game",
    resume: firstRun,
  });
  await expect(page.getByTestId("ai-paused")).toHaveCount(0);
  // Done: the paused build is forgotten.
  await page.reload();
  await expect(page.getByTestId("ai-paused")).toHaveCount(0);
});

test("Not now forgets the paused build", async ({ page }) => {
  await mockServer(page);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(page.getByTestId("ai-paused")).toBeVisible();
  await page.getByTestId("ai-paused-discard").click();
  await expect(page.getByTestId("ai-paused")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("ai-prompt")).toBeVisible();
  await expect(page.getByTestId("ai-paused")).toHaveCount(0);
});

test("a build that runs out of credits after you left the Workshop is still offered there (bug hunt, 10 December)", async ({
  page,
}) => {
  const bodies = await mockServer(page, 1500);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect.poll(() => bodies.length).toBe(1);
  // Off to another page while it builds; the build stops for credits while we're there.
  await page
    .getByRole("link", { name: "Templates", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/templates$/);
  await page.waitForTimeout(2500);

  await page.goto("/new?code");
  await expect(page.getByTestId("ai-paused")).toContainText(
    "weren't enough credits left to finish",
  );
  await page.getByTestId("ai-continue").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  expect(bodies[1]).toMatchObject({ prompt: "a tapping game" });
});

test("a second tab leaves a build the first tab is still running alone (bug hunt O)", async ({
  context,
}) => {
  const first = await context.newPage();
  const second = await context.newPage();
  for (const page of [first, second])
    await page.route("**/api/status", (route) =>
      route.fulfill({
        json: {
          configured: true,
          defaultModel: "anthropic/claude-opus-5.5",
          defaultEffort: "medium",
        },
      }),
    );
  for (const page of [first, second])
    await page.route("**/api/models", (route) =>
      route.fulfill({ json: MODELS }),
    );
  await first.route("**/api/generate", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4000));
    return route.fulfill({
      contentType: "application/x-ndjson",
      body:
        [
          { type: "status", message: "Designing your tool…" },
          { type: "tool", tool, summary: "Here is Tap Trainer." },
        ]
          .map((l) => JSON.stringify(l))
          .join("\n") + "\n",
    });
  });
  const looked: string[] = [];
  await second.route("**/api/run/**", (route) => {
    looked.push(route.request().url());
    return route.fulfill({ json: { status: "running" } });
  });

  await first.goto("/new?code");
  await first.getByTestId("ai-prompt").fill("a tapping game");
  await first.getByTestId("ai-create").click();
  await first.waitForTimeout(500);

  // The second tab opens the Workshop while the first is still building.
  await second.goto("/new?code");
  await expect(second.getByTestId("ai-prompt")).toBeVisible();
  await second.waitForTimeout(1500);
  expect(looked).toEqual([]);
  await expect(second.getByText(/Reconnecting/i)).toHaveCount(0);

  // The first tab still gets its tool.
  await expect(toolFrame(first).locator("#ok")).toHaveText(
    "Tap Trainer works",
    {
      timeout: 15_000,
    },
  );
});

test("a build that finishes after you left the Workshop doesn't pull you back (bug hunt Q)", async ({
  page,
}) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: MODELS }));
  await page.route("**/api/generate", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return route.fulfill({
      contentType: "application/x-ndjson",
      body:
        [{ type: "tool", tool, summary: "Here is Tap Trainer." }]
          .map((l) => JSON.stringify(l))
          .join("\n") + "\n",
    });
  });
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await page
    .getByRole("link", { name: "Templates", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/templates$/);
  await page.waitForTimeout(3500);
  await expect(page).toHaveURL(/\/templates$/);
  // Still saved with your tools.
  await page.goto("/tools");
  await expect(page.getByText("Tap Trainer").first()).toBeVisible();
});
