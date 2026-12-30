import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type TestInfo } from "@playwright/test";
import { toolFrame } from "../helpers";

/**
 * A run file's name of its own for each test (and each repeat and retry): workers run these tests at once,
 * one worker's cleanup removed the file another was reading, and the prompt test rates into its file.
 */
const runId = (kind: string, info: TestInfo) =>
  `2000-01-01-00-00-00-${kind}-${info.testId}-${info.repeatEachIndex}-${info.retry}`;

// A small run file like `npm run bench` writes, shown on the dev-only /dev/models page.
let ID = "";
let FILE = "";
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

test.beforeEach(({}, info) => {
  ID = runId("e2e", info);
  FILE = join(
    import.meta.dirname,
    "../..",
    "..",
    "bench",
    "results",
    `${ID}.json`,
  );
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
test.afterEach(() => rmSync(FILE, { force: true }));

test("the model comparison shows a run's results, totals, and plays a tool", async ({
  page,
}) => {
  await page.goto("/dev/models");
  const table = page.getByTestId("bench-table");
  // As below: the page's own load of the newest run can land after this choice, so choose until it shows.
  await expect(async () => {
    await page.getByTestId("bench-run").selectOption(`local:${ID}`);
    await expect(table).toContainText("Fast Tool", { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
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

// A prompt comparison run (Investigation 07) like `npm run bench` writes to bench/results/prompt/.
let PROMPT_ID = "";
let PROMPT_FILE = "";
const attempt = (cost: number, cacheWriteTokens: number) => ({
  seq: 1,
  role: "create",
  attempt: 1,
  configuredModel: "test/model",
  fallback: false,
  effort: "medium",
  outcome: "valid",
  finishReason: "stop",
  durationMs: 1000,
  usage: {
    resolvedModel: "test/model",
    provider: "test",
    generationId: null,
    promptTokens: 1000,
    completionTokens: 2000,
    cacheReadTokens: 0,
    cacheWriteTokens,
    reasoningTokens: 0,
    cost,
  },
});

test.describe("prompt comparison", () => {
  test.beforeEach(({}, info) => {
    PROMPT_ID = runId("prompt-e2e", info);
    PROMPT_FILE = join(
      import.meta.dirname,
      "../..",
      "..",
      "bench",
      "results",
      "prompt",
      `${PROMPT_ID}.json`,
    );
    mkdirSync(join(PROMPT_FILE, ".."), { recursive: true });
    writeFileSync(
      PROMPT_FILE,
      JSON.stringify({
        id: PROMPT_ID,
        suite: "prompt",
        commit: "e2e",
        startedAt: "2000-01-01T00:00:00.000Z",
        dry: false,
        capUsd: 1,
        settings: { model: "test/model", effort: "medium", maxAttempts: 2 },
        arms: [
          { variant: "full", sha256: "a", chars: 100, examples: [] },
          { variant: "curated-v1", sha256: "b", chars: 50, examples: [] },
        ],
        fixtures: ["f1"],
        fixtureInfo: [
          {
            id: "f1",
            mode: "create",
            family: "basic",
            prompt: "A test request",
            checks: ["It plays"],
          },
        ],
        results: [
          {
            fixtureId: "f1",
            arm: "full",
            rep: 1,
            ok: true,
            seconds: 20,
            attempts: [attempt(0.5, 400_000)],
            tool: tool("Full Tool"),
          },
          {
            fixtureId: "f1",
            arm: "curated-v1",
            rep: 1,
            ok: true,
            seconds: 10,
            attempts: [attempt(0.2, 150_000)],
            tool: tool("Curated Tool"),
          },
        ],
      }),
    );
  });
  test.afterEach(() => rmSync(PROMPT_FILE, { force: true }));

  test("blind pairs hide the prompt and cost, and both tools play side by side", async ({
    page,
  }) => {
    await page.goto("/dev/models");
    const pair = page.getByTestId("prompt-pair");
    // The page loads the newest run on its own (real local runs sort after this one), and that can land
    // after the choice below: choose again until this run's single pair is the one shown.
    await expect(async () => {
      await page.getByTestId("prompt-run").selectOption(`local:${PROMPT_ID}`);
      await expect(pair).toHaveCount(1, { timeout: 2_000 });
      await expect(pair).toContainText("A test request", { timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
    await expect(pair).toContainText("A test request");
    // Blind (the default): Tool A and Tool B, no cost, totals hidden.
    if (!(await page.getByTestId("prompt-blind").isChecked()))
      await page.getByTestId("prompt-blind").check();
    await expect(pair.getByTestId("prompt-side-name")).toHaveText([
      "Tool A",
      "Tool B",
    ]);
    await expect(pair.getByTestId("prompt-side-cost")).toHaveCount(0);
    await expect(page.getByTestId("prompt-totals-hidden")).toBeVisible();
    // Nothing chosen yet, so Rate waits.
    await expect(pair.getByTestId("prompt-rate")).toBeDisabled();

    await pair.getByTestId("prompt-play").first().click();
    await pair.getByTestId("prompt-play").last().click();
    await expect(pair.locator("iframe")).toHaveCount(2);
    const texts = await Promise.all(
      [0, 1].map(async (i) => {
        const frame = pair.locator("iframe").nth(i).contentFrame();
        await expect(frame.locator("#ok")).toContainText("plays", {
          timeout: 15_000,
        });
        return frame.locator("#ok").textContent();
      }),
    );
    expect([...texts].sort()).toEqual([
      "Curated Tool plays",
      "Full Tool plays",
    ]);

    // On the dev server a local run is rated straight into its file: score Tool A, pick it, reveal.
    const firstArm = texts[0]!.startsWith("Full") ? "full" : "curated-v1";
    await pair.getByLabel("Your score").first().selectOption("8");
    await pair.getByRole("radio", { name: "Tool A" }).check();
    await pair.getByLabel("Note").fill("steadier click");
    await pair.getByTestId("prompt-rate").click();
    await expect(pair.getByTestId("prompt-rating")).toContainText(
      `${firstArm} better · steadier click`,
    );
    await expect(pair.getByTestId("prompt-side-name").first()).toHaveText(
      firstArm,
    );
    const saved = JSON.parse(readFileSync(PROMPT_FILE, "utf8")) as {
      ratings: Record<string, { winner: string; note: string }>;
      results: { arm: string; score?: number }[];
    };
    expect(saved.ratings["f1__1"]).toMatchObject({
      winner: firstArm,
      note: "steadier click",
    });
    expect(saved.results.find((r) => r.arm === firstArm)?.score).toBe(8);
    await expect(page.getByTestId("prompt-copy")).toBeVisible();

    // Not blind: arms named, cost and cache shown, totals per prompt.
    await page.getByTestId("prompt-blind").uncheck();
    await expect(pair.getByTestId("prompt-side-name")).toHaveText([
      "full",
      "curated-v1",
    ]);
    await expect(pair.getByTestId("prompt-side-cost").first()).toContainText(
      "$0.50 · 1 call · first try · cache 400.0k written",
    );
    await expect(page.getByTestId("prompt-totals")).toContainText("1/1");
  });
});
