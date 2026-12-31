import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// Bryan, 10 December: when a build finishes, the AI bar says what it cost. The Worker adds the real
// charge to the tool event after the run has settled (RunCost); no number means no line. Generation
// is mocked at the network boundary (the local server path, /api/*): no model is called, nothing spent.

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

async function mockBuild(page: Page, cost: unknown) {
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
  await page.route("**/api/generate", (route) =>
    route.fulfill({
      contentType: "application/x-ndjson",
      body:
        [
          { type: "status", message: "Designing your tool…" },
          {
            type: "tool",
            tool,
            summary: "Here is Tap Trainer.",
            ...(cost ? { cost } : {}),
          },
        ]
          .map((line) => JSON.stringify(line))
          .join("\n") + "\n",
    }),
  );
}

async function build(page: Page) {
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
}

test("a paid build says what it cost in credits and what's left", async ({
  page,
}) => {
  await mockBuild(page, {
    paid: true,
    credits: 9,
    chargedMicro: 90_000,
    balanceCredits: 491,
  });
  await build(page);
  await expect(page.getByTestId("ai-cost")).toHaveText(
    "Cost 9 credits · 491 credits left",
  );
});

test("a free build says how many free builds are left", async ({ page }) => {
  await mockBuild(page, { paid: false, kind: "build", buildsLeft: 1 });
  await build(page);
  await expect(page.getByTestId("ai-cost")).toHaveText("Free build: 1 left");
});

test("no cost from the server, no line", async ({ page }) => {
  await mockBuild(page, undefined);
  await build(page);
  await expect(page.getByTestId("ai-status")).toContainText(
    "Here is Tap Trainer.",
  );
  await expect(page.getByTestId("ai-cost")).toHaveCount(0);
});
