import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

// A small run file like `npm run bench` writes, shown on the dev-only /dev/models page.
const ID = "2000-01-01-00-00-00-e2e";
const FILE = join(
  import.meta.dirname,
  "..",
  "..",
  "bench",
  "results",
  `${ID}.json`,
);
const tool = (title: string) => ({
  manifest: {
    id: "e2e-tool",
    version: 1,
    sdkVersion: "0",
    title,
    description: "A test tool.",
    category: "Rhythm",
    permissions: [],
  },
  html: `<p id="ok">${title} plays</p>`,
});

test.beforeAll(() => {
  mkdirSync(join(FILE, ".."), { recursive: true });
  writeFileSync(
    FILE,
    JSON.stringify({
      id: ID,
      title: "E2E comparison",
      startedAt: "2000-01-01T00:00:00.000Z",
      source: "cli",
      prompts: [{ id: "p1", text: "A test prompt" }],
      setups: [
        {
          id: "fast",
          label: "Fast model",
          model: "test/fast",
          effort: "medium",
        },
        { id: "slow", label: "Slow model", model: "test/slow", effort: "high" },
      ],
      results: [
        {
          promptId: "p1",
          setupId: "fast",
          ok: true,
          seconds: 12,
          attempts: 1,
          usage: {
            model: "test/fast",
            promptTokens: 1000,
            completionTokens: 2000,
            cachedTokens: 0,
            cost: 0.01,
          },
          tool: tool("Fast Tool"),
        },
        {
          promptId: "p1",
          setupId: "slow",
          ok: false,
          seconds: 90,
          attempts: 2,
          error: "The model's tool still had problems",
        },
      ],
    }),
  );
});
test.afterAll(() => rmSync(FILE, { force: true }));

test("the model comparison shows a run's results, totals, and plays a tool", async ({
  page,
}) => {
  await page.goto("/dev/models");
  await page.getByTestId("bench-run").selectOption(`local:${ID}`);
  const table = page.getByTestId("bench-table");
  await expect(table).toContainText("Fast Tool");
  await expect(table).toContainText("12s · 1.0¢ · 2.0k out");
  await expect(table).toContainText(
    "Failed: The model's tool still had problems",
  );
  // Totals are their own grid, one row per model; sorting by Built puts the failed one first.
  const totals = page.getByTestId("bench-totals");
  await expect(totals).toContainText("Fast model");
  await expect(page.getByTestId("bench-total").first()).toContainText(
    "1/1 built",
  );
  await expect(page.getByTestId("bench-total").nth(1)).toContainText(
    "0/1 built",
  );
  await totals.getByRole("columnheader", { name: "Built" }).click();
  await expect(page.getByTestId("bench-total").first()).toContainText(
    "0/1 built",
  );

  await page.getByTestId("bench-open").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Fast Tool plays", {
    timeout: 15_000,
  });
});
