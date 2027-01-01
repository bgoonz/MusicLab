import { expect, test, type Page } from "@playwright/test";

// After a deploy, a tab opened before it asks for page code that's gone (Firebase Hosting replaces
// every file). Here the Workshop's module fails to load the way a removed chunk does, on the way from
// the Library's Create to /new. The app must reload the same address, keeping the prompt it carries in
// router state, and never show "Something went wrong" (app/chunk-recovery.ts).

const PROMPT = "a backing band that keeps changing";

async function mockGeneration(page: Page) {
  const prompts: string[] = [];
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "high",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/generate", async (route) => {
    prompts.push((route.request().postDataJSON() as { prompt: string }).prompt);
    const tool = {
      manifest: {
        id: "backing-band-1a2b3c",
        version: 1,
        sdkVersion: "0",
        title: "Backing Band",
        description: "Changes.",
        category: "Metronome",
        instructions: "Play along.",
        permissions: [],
      },
      html: `<p id="ok">Backing Band</p>`,
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: `${JSON.stringify({ type: "tool", tool, summary: "Done." })}\n`,
    });
  });
  return prompts;
}

/** The Workshop's page module answers 404 (as a removed hashed chunk does) for the first `times` loads. */
async function removeWorkshopChunk(page: Page, times: number) {
  let failed = 0;
  await page.route(/\/src\/workshop\/WorkshopPage\.tsx(\?.*)?$/, (route) => {
    if (failed >= times) return route.continue();
    failed += 1;
    return route.fulfill({
      status: 404,
      contentType: "text/html",
      body: "<h1>Not found</h1>",
    });
  });
  return () => failed;
}

function countLoads(page: Page) {
  let loads = 0;
  page.on("load", () => void (loads += 1));
  return () => loads;
}

test("a missing page chunk after a deploy reloads /new and the build carries on with the prompt", async ({
  page,
}) => {
  const prompts = await mockGeneration(page);
  const failures = await removeWorkshopChunk(page, 1);
  const loads = countLoads(page);
  await page.goto("/");
  await page.getByTestId("hero-prompt").fill(PROMPT);
  await page.getByTestId("hero-build").click();

  // One automatic reload of /new, then the build starts from the prompt and lands on the tool.
  await expect(page).toHaveURL(/\/t\/backing-band-1a2b3c\/edit$/);
  expect(failures()).toBe(1);
  expect(loads()).toBe(2);
  expect(prompts).toEqual([PROMPT]);
  await expect(page.getByTestId("page-error")).toHaveCount(0);
});

test("when the reload doesn't bring the chunk back, it says the app was updated, without looping", async ({
  page,
}) => {
  await mockGeneration(page);
  await removeWorkshopChunk(page, Number.POSITIVE_INFINITY);
  const loads = countLoads(page);
  await page.goto("/");
  await page.getByTestId("hero-prompt").fill(PROMPT);
  await page.getByTestId("hero-build").click();

  await expect(page.getByTestId("page-updated")).toBeVisible();
  await expect(page.getByTestId("page-updated")).toContainText(
    "Practice Lab was just updated",
  );
  await expect(page.getByTestId("page-updated-reload")).toBeVisible();
  await expect(page.getByTestId("page-error")).toHaveCount(0);
  await expect(page).toHaveURL(/\/new$/);
  // The reload kept the prompt in history.state for when the page does load.
  expect(
    await page.evaluate(
      () =>
        (history.state as { usr?: { prompt?: string } } | null)?.usr?.prompt,
    ),
  ).toBe(PROMPT);
  // Only the one automatic reload: a real outage can't loop.
  await page.waitForTimeout(1500);
  expect(loads()).toBe(2);
});
