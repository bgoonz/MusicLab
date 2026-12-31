import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// Auto model choice and the "still working" line (9 December). Generation is mocked at the network
// boundary (the local server path, /api/*): no real model is called and no key is spent.

const MODELS = [
  {
    id: "anthropic/claude-opus-5.5",
    name: "Anthropic: Claude Opus 5.5",
    inputPrice: 4,
    outputPrice: 20,
    contextLength: 1_000_000,
    recommended: true,
  },
  {
    id: "anthropic/claude-haiku-5.5",
    name: "Anthropic: Claude Haiku 5.5",
    inputPrice: 0.1,
    outputPrice: 0.5,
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
  html: `<p id="ok">Tap Trainer works</p><script>lab.clock.bpm = 96;</script>`,
};
const done = {
  type: "tool",
  tool,
  summary: "Here is Tap Trainer.",
  usage: {
    model: "anthropic/claude-haiku-5.5",
    promptTokens: 300,
    completionTokens: 200,
    cachedTokens: 0,
    cost: 0.01,
  },
};

async function mockServer(page: Page) {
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
}

test("Auto is the default, and the Workshop says which model it chose and why", async ({
  page,
}) => {
  await mockServer(page);
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/generate", async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    bodies.push(body);
    const lines = [
      { type: "status", message: "Choosing a model…" },
      {
        type: "model",
        pick: {
          model: "anthropic/claude-haiku-5.5",
          reason: "A simple tapping game; a small model will do.",
          auto: true,
        },
      },
      { type: "status", message: "Designing your tool…" },
      { type: "progress", chars: 1200 },
      done,
    ];
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    });
  });
  await page.goto("/new?code");
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-model")).toHaveAttribute(
    "data-value",
    "auto",
  );
  await expect(page.getByTestId("ai-auto-hint")).toContainText(
    "Auto uses Claude Sonnet 5.5, or Claude Opus 5.6 or 5.5 for harder requests.",
  );
  await page.keyboard.press("Escape");

  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  // Auto asks with today's default as the fallback.
  expect(bodies[0]).toMatchObject({
    mode: "create",
    autoModel: true,
    model: "anthropic/claude-opus-5.5",
  });
  // Looking in the gear changes nothing: no choice is sent.
  for (const choice of ["planModel", "plan", "examples", "promptSize"])
    expect(bodies[0]).not.toHaveProperty(choice);
  await expect(page.getByTestId("ai-picked")).toContainText(
    "Auto chose Claude Haiku 5.5: A simple tapping game; a small model will do.",
  );

  // Override: choose a model, and the next request names it instead of asking Auto.
  await page.getByTestId("ai-picked-choose").click();
  await expect(page.getByTestId("ai-options-panel")).toBeVisible();
  await page.getByTestId("ai-model-choose").click();
  await page
    .locator(
      '[data-testid="ai-model-option"][value="anthropic/claude-opus-5.5"]',
    )
    .click();
  await expect(page.getByTestId("ai-auto-hint")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByTestId("ai-prompt").fill("slower please");
  await page.getByTestId("ai-refine").click();
  await expect.poll(() => bodies.length).toBe(2);
  expect(bodies[1]).toMatchObject({
    mode: "refine",
    model: "anthropic/claude-opus-5.5",
  });
  expect(bodies[1]!.autoModel).toBeUndefined();
});

test("the gear on a phone: models for the plan and the build, the rest under More, remembered, and one press back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await mockServer(page);
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/generate", async (route) => {
    bodies.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: JSON.stringify(done) + "\n",
    });
  });
  await page.goto("/new?code");
  const gear = page.getByRole("button", { name: "AI options" });
  const size = (await gear.boundingBox())!;
  expect(size.width).toBeGreaterThanOrEqual(44);
  expect(size.height).toBeGreaterThanOrEqual(44);
  await gear.click();
  const plan = page.getByTestId("ai-plan-model");
  const build = page.getByTestId("ai-model");
  await expect(plan).toHaveAttribute("data-value", "auto");
  await expect(build).toHaveAttribute("data-value", "auto");
  await expect(page.getByTestId("ai-choices-reset")).toHaveCount(0);

  await page.getByTestId("ai-plan-model-choose").click();
  await page
    .locator(
      '[data-testid="ai-plan-model-option"][value="anthropic/claude-haiku-5.5"]',
    )
    .click();
  await expect(plan).toHaveAttribute(
    "data-value",
    "anthropic/claude-haiku-5.5",
  );
  await expect(build).toHaveAttribute("data-value", "auto");
  await expect(page.getByTestId("ai-plan-hint")).toContainText("8 seconds");
  // The rest waits under More, on today's settings.
  await expect(page.getByTestId("ai-examples")).toBeHidden();
  // More is seen to unfold: an arrow, turned over when open, on a line tall enough to press.
  const more = page.getByTestId("ai-more");
  await expect(more.locator("svg")).toBeVisible();
  await expect(more.locator("svg")).toHaveCSS("rotate", "none");
  expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
  await more.click();
  await expect(more.locator("svg")).toHaveCSS("rotate", "180deg");
  for (const id of ["ai-plan-step", "ai-examples", "ai-prompt-size"])
    await expect(page.getByTestId(id)).toHaveValue("");
  await expect(page.getByTestId("ai-effort")).toHaveValue("medium");
  await page.getByTestId("ai-examples").selectOption("one");
  await page.getByTestId("ai-prompt-size").selectOption("short");
  // The panel stays on the screen, and the page doesn't scroll sideways.
  const panel = (await page.getByTestId("ai-options-panel").boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(375);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);

  await page.reload();
  await gear.click();
  await expect(plan).toHaveAttribute(
    "data-value",
    "anthropic/claude-haiku-5.5",
  );
  await page.keyboard.press("Escape");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  expect(bodies[0]).toMatchObject({
    mode: "create",
    autoModel: true,
    planModel: "anthropic/claude-haiku-5.5",
    examples: "one",
    promptSize: "short",
  });

  // The saved version says what it was made with, to compare it with another.
  await gear.click();
  await expect(page.getByTestId("ai-made-with")).toContainText(
    "Plan: Claude Haiku 5.5 · Example tools: 1 · Instructions: Shorter",
  );
  await page.getByTestId("ai-plan-step").selectOption("skip");
  await expect(page.getByTestId("ai-plan-model")).toHaveCount(0);
  await page.getByTestId("ai-plan-step").selectOption("");
  await page.getByTestId("ai-choices-reset").click();
  await expect(plan).toHaveAttribute("data-value", "auto");
  await expect(page.getByTestId("ai-choices-reset")).toHaveCount(0);
  for (const id of ["ai-plan-step", "ai-examples", "ai-prompt-size"])
    await expect(page.getByTestId(id)).toHaveValue("");

  // On home the panel sits in the "Build your own music tool" card: its names stay small, not in that heading's style.
  await page.goto("/");
  await gear.click();
  await page.getByTestId("ai-more").click();
  const name = page.locator("label", { has: page.getByTestId("ai-examples") });
  expect(
    await name.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeLessThanOrEqual(16);
});
