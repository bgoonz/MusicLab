import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// "Load failed" (9 December): on an iPhone, switching away from Safari mid-build broke the stream,
// and the app showed the browser's raw error though the tool had been built. The app now asks the
// server how the run ended. Here the stream breaks after some progress while the build finishes on
// the server: the new version must appear, and no error. Generation is mocked at the network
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
    model: "anthropic/claude-opus-5.5",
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

test("the stream breaks mid-build, the build finishes on the server: the new version shows, with no error", async ({
  page,
}) => {
  await mockServer(page);
  const asked: string[] = [];
  let finished = false;
  await page.route("**/api/run/*", (route) => {
    asked.push(new URL(route.request().url()).pathname);
    return route.fulfill({
      json: finished ? { status: "done", event: done } : { status: "running" },
    });
  });
  // The stream sends some progress, then breaks the way Safari's does when the app is switched away.
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    const w = window as unknown as { __cut: () => void; __runId?: string };
    let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
    w.__cut = () => controller?.error(new TypeError("Load failed"));
    window.fetch = async (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (!url.endsWith("/api/generate")) return real(input, init);
      w.__runId = (JSON.parse(String(init?.body)) as { runId?: string }).runId;
      const body = new ReadableStream<Uint8Array>({
        start: (c) => {
          controller = c;
          c.enqueue(
            new TextEncoder().encode(
              `${JSON.stringify({ type: "progress", chars: 2400 })}\n`,
            ),
          );
        },
      });
      return new Response(body, {
        headers: { "Content-Type": "application/x-ndjson" },
      });
    };
  });

  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(page.getByTestId("ai-progress-detail")).toHaveText(
    /^2\.4k characters written/,
  );
  const runId = await page.evaluate(
    () => (window as unknown as { __runId?: string }).__runId,
  );
  expect(runId).toMatch(/^[A-Za-z0-9_-]{8,64}$/);

  await page.evaluate(() =>
    (window as unknown as { __cut: () => void }).__cut(),
  );
  // Still running on the server: progress stays up, saying it is reconnecting, not an error.
  await expect(page.getByTestId("ai-progress")).toBeVisible();
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  expect(asked[0]).toBe(`/api/run/${runId}`);

  finished = true;
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  await expect(page.getByTestId("ai-progress")).toHaveCount(0);
  await expect(
    page.getByText(/Load failed|Failed to fetch|NetworkError/),
  ).toHaveCount(0);
  await expect(page.getByText("Here is Tap Trainer.")).toBeVisible();
});
