import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// The monthly pool of free builds anyone can use (docs/plans/ai-and-money/monthly-build-pool.md), as a visitor without an account.
// The Worker is answered here: no model is called and nothing is spent.
const NO_WORKER =
  "This app has no Worker address: run with E2E_FREE_API=https://free.test.";
test.skip(() => !process.env.E2E_FREE_API, NO_WORKER);

const tool = {
  manifest: {
    id: "tap-trainer-pool",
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

/** `open`: whether the pool would pay now. `offered`: whether it's switched on. */
async function mockWorker(
  page: Page,
  {
    open,
    offered = true,
    refuse = false,
  }: { open: boolean; offered?: boolean; refuse?: boolean },
) {
  const builds: Record<string, unknown>[] = [];
  let asked = 0;
  await page.route("**/api/status", (route) => route.fulfill({ status: 404 }));
  await page.route("**/free/offer", (route) =>
    route.fulfill({
      json: {
        limit: 2,
        tiers: [
          { model: "anthropic/claude-opus-5.5", effort: "medium", builds: 2 },
        ],
        assists: {
          model: "deepseek/deepseek-v4.1-flash",
          effort: "medium",
          builds: 10,
        },
        ...(offered ? { pool: { perDay: 2 } } : {}),
      },
    }),
  );
  await page.route("**/free/pool", (route) => {
    asked += 1;
    return route.fulfill({ json: { open, fixes: false } });
  });
  await page.route("**/free/generate", (route) => {
    builds.push(route.request().postDataJSON() as Record<string, unknown>);
    return refuse
      ? route.fulfill({
          status: 401,
          json: {
            error: "There's no free build without an account right now.",
            code: "signed_out",
          },
        })
      : route.fulfill({
          contentType: "application/x-ndjson",
          body: [
            { type: "status", message: "Designing your tool…" },
            {
              type: "tool",
              tool,
              summary: "Here is Tap Trainer.",
              cost: { paid: false, kind: "build" },
            },
          ]
            .map((line) => `${JSON.stringify(line)}\n`)
            .join(""),
        });
  });
  return { builds, asked: () => asked };
}

async function buildFromHome(page: Page) {
  await page.goto("/");
  await page.getByTestId("hero-prompt").fill("a tap trainer");
  await page.getByRole("button", { name: "Build tool" }).click();
}

test("a visitor builds a tool while the pool is open, and it's still there after a reload", async ({
  page,
}) => {
  const worker = await mockWorker(page, { open: true });
  await buildFromHome(page);
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works");
  await expect(page.getByTestId("ai-usage-build")).toContainText(
    "Free build, from the month's shared pool.",
  );
  expect(worker.builds).toHaveLength(1);
  expect(worker.builds[0]).toMatchObject({ mode: "create", payWith: "free" });
  expect(String(worker.builds[0]!.device)).toMatch(/^[\w-]{16,}$/);
  // Without an account no other device could collect it, so it isn't kept for one.
  expect(worker.builds[0]).not.toHaveProperty("keep");
  await page.reload();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works");
});

for (const offered of [true, false])
  test(`with the pool ${offered ? "empty" : "switched off"}, building asks for an account or a key, and keeps the words`, async ({
    page,
  }) => {
    const worker = await mockWorker(page, { open: false, offered });
    await buildFromHome(page);
    // This test app has no sign-in, so the key card stands in for the sign-in card.
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(worker.builds).toHaveLength(0);
    expect(worker.asked() > 0).toBe(offered);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("ai-prompt")).toHaveValue("a tap trainer");
  });

test("the pool running out as a build starts asks for an account or a key", async ({
  page,
}) => {
  await mockWorker(page, { open: true, refuse: true });
  await buildFromHome(page);
  await expect(page.getByRole("dialog")).toBeVisible();
});

for (const known of [true, false])
  test(`a free fix there's no room for gets a plain word, not an error (${known ? "the app knows" : "the Worker says so"})`, async ({
    page,
  }) => {
    await mockWorker(page, { open: true });
    const asked: unknown[] = [];
    // The build works; its tool reports an error, and the fix after it can't be paid.
    await page.route("**/free/generate", (route) => {
      const { mode } = route.request().postDataJSON() as { mode: string };
      asked.push(mode);
      if (mode === "repair")
        return route.fulfill({
          status: 401,
          json: { error: "Free AI needs an account.", code: "signed_out" },
        });
      const broken = {
        ...tool,
        html: `${tool.html}<script>throw new Error("Boom")</script>`,
      };
      return route.fulfill({
        contentType: "application/x-ndjson",
        body: `${JSON.stringify({ type: "tool", tool: broken, summary: "Here it is.", cost: { paid: false, kind: "build" } })}\n`,
      });
    });
    await page.route("**/free/pool", (route) =>
      route.fulfill({
        json: known
          ? { open: asked.length === 0, fixes: false }
          : { open: true, fixes: true },
      }),
    );
    await buildFromHome(page);
    await expect(page.getByTestId("ai-notice")).toContainText(
      "This tool can't be fixed for free right now. It stays as it is.",
      { timeout: 20_000 },
    );
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".request-error")).toHaveCount(0);
    await expect(toolFrame(page).locator("#ok")).toHaveText(
      "Tap Trainer works",
    );
    expect(asked).toEqual(known ? ["create"] : ["create", "repair"]);
  });

test("Pricing says what's free without an account only when it's offered", async ({
  page,
}) => {
  await mockWorker(page, { open: false });
  await page.goto("/pricing");
  await expect(page.getByTestId("pricing-pool")).toContainText(
    "while the month's shared pool lasts",
  );
  await expect(page.getByText(/free AI needs an account/i)).toHaveCount(0);
});
