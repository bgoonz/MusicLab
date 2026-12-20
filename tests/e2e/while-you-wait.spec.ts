import { expect, test, type Route } from "@playwright/test";

// While a new tool is built, the Workshop offers the closest template to play (Bryan, 11 December).
// Opening it leaves the build running: the template's page says so, and the finished tool is in
// Your tools. Generation is mocked at the network boundary (/api/*): no model is called.

const manifest = JSON.stringify({
  id: "ignored",
  version: 1,
  sdkVersion: "0",
  title: "Silent Bar Check",
  description: "Generated in a test.",
  category: "Metronome",
  instructions: "Keep time through the silent bars.",
});

test("offers a template while a tool is built, and the build finishes after you go to it", async ({
  page,
}) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-sonnet-5.5",
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  // The build answers only once the test lets it, so it is still running on the template's page.
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/generate", async (route: Route) => {
    await released;
    const lines = [
      { type: "status", message: "Designing your tool…" },
      {
        type: "tool",
        tool: {
          manifest: {
            ...JSON.parse(manifest),
            id: "silent-bar-check-abc123",
            permissions: [],
          },
          html: '<p id="ok">Silent Bar Check works</p><script>lab.clock.bpm = 80;</script>',
        },
        summary: "Here is Silent Bar Check.",
      },
    ];
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    });
  });

  await page.goto("/new?code");
  await page
    .getByTestId("ai-prompt")
    .fill("A metronome that goes silent so I can check my timing");
  await page.getByTestId("ai-create").click();

  const offer = page.getByTestId("while-you-wait");
  // Whichever template is closest (the template reductions rename some).
  await expect(offer).toContainText("While you wait, try");
  await expect(offer).toContainText("yours keeps building");
  await page.getByTestId("while-you-wait-open").click();

  await expect(page).toHaveURL(/\/practice\//);
  await expect(page.getByTestId("building-elsewhere")).toContainText(
    "Your tool is still being built.",
  );

  release();
  // The app's own note says it's ready, and you stay on the template.
  await expect(page.getByTestId("build-notice")).toContainText(
    "Silent Bar Check",
    { timeout: 15_000 },
  );
  await expect(page).toHaveURL(/\/practice\//);
  await page.goto("/tools");
  await expect(page.getByText("Silent Bar Check").first()).toBeVisible({
    timeout: 15_000,
  });
});

test("offers nothing for a request no template is close to", async ({
  page,
}) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-sonnet-5.5",
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/generate", () => {
    // Never answers: the build stays running for the check below.
  });
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("help me");
  await page.getByTestId("ai-create").click();
  await expect(page.getByTestId("ai-progress")).toBeVisible();
  await expect(page.getByTestId("while-you-wait")).toHaveCount(0);
});
