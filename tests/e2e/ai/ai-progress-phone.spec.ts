import { devices, expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";
import { MUTE_SCRIPT } from "../../mute";

// The "still working" line on an iPhone with Reduce Motion on (9 December): WebKit at phone size.
// Generation is mocked at the network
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
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 13"];
// The config's Chromium flags mean nothing to WebKit.
test.use({
  ...iPhone,
  browserName: "webkit",
  launchOptions: {},
  reducedMotion: "reduce",
});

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

test("the line keeps changing: thinking, then characters, the time so far, and a calm notice when it goes quiet", async ({
  page,
}) => {
  await page.addInitScript(MUTE_SCRIPT); // WebKit has no mute switch (tests/mute.ts).
  await mockServer(page);
  // A stream the test writes to, so the page sees events arrive one by one.
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    const encoder = new TextEncoder();
    let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
    (window as unknown as { __gen: (event: unknown) => void }).__gen = (
      event,
    ) => controller?.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
    window.fetch = (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (!url.endsWith("/api/generate")) return real(input, init);
      const body = new ReadableStream<Uint8Array>({
        start: (c) => void (controller = c),
      });
      return Promise.resolve(
        new Response(body, {
          headers: { "Content-Type": "application/x-ndjson" },
        }),
      );
    };
  });
  const send = (event: unknown) =>
    page.evaluate(
      (e) =>
        (window as unknown as { __gen: (event: unknown) => void }).__gen(e),
      event,
    );
  await page.clock.install();
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();

  const detail = page.getByTestId("ai-progress-detail");
  await expect(detail).toHaveText(/^Thinking before writing · 0:0\d$/);
  // One line on a phone, not a second where the tool will appear.
  await expect(detail).toBeVisible();
  await expect(page.getByTestId("stage-progress-detail")).toBeHidden();
  // The request and its plan are open while the tool builds (Bryan, 20 December).
  const panel = page.getByTestId("build-panel");
  await expect(panel).toHaveAttribute("open", "");
  await expect(page.getByTestId("build-request")).toHaveText("a tapping game");
  await expect(page.getByTestId("build-request")).toBeInViewport();
  await page.clock.fastForward(5_000);
  await expect(detail).toHaveText(/Thinking before writing · 0:0[5-9]/);

  // Reduced motion: the spinner doesn't turn, but still fades in and out.
  const spinner = page.getByTestId("ai-progress").locator(".spinner");
  expect(
    await spinner.evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("busy-fade");

  await send({ type: "status", message: "Designing your tool…" });
  await send({ type: "progress", chars: 1840 });
  await expect(page.getByTestId("ai-progress")).toContainText(
    "Designing your tool…",
  );
  await expect(detail).toHaveText(/^1\.8k characters written · 0:\d\d$/);
  await send({ type: "progress", chars: 5200 });
  await expect(detail).toHaveText(/^5\.2k characters written/);

  // Quiet for 45 seconds: a calm notice, not an error; anything arriving clears it.
  await expect(page.getByTestId("ai-progress-quiet")).toHaveCount(0);
  await page.clock.fastForward(50_000);
  await expect(page.getByTestId("ai-progress-quiet")).toContainText(
    "Nothing new from the AI for",
  );
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  await send({ type: "progress", chars: 5200 });
  await expect(page.getByTestId("ai-progress-quiet")).toHaveCount(0);

  await send(done);
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  await expect(page.getByTestId("ai-progress")).toHaveCount(0);

  // Ready: the panel folds itself, and a press opens it again.
  await expect(panel).not.toHaveAttribute("open", "");
  await expect(page.getByTestId("build-request")).toBeHidden();
  await panel.locator("summary").click();
  await expect(page.getByTestId("build-request")).toHaveText("a tapping game");

  // The tool comes first on a phone, the prompt under it; the button at the top goes to the prompt.
  const top = async (selector: string) =>
    (await page.locator(selector).first().boundingBox())!.y;
  expect(await top('iframe[data-testid="tool-iframe"]')).toBeLessThan(
    await top("[data-ai-bar]"),
  );
  await page.getByTestId("to-prompt").click();
  await expect(page.locator("[data-ai-bar] textarea").first()).toBeFocused();
  await expect(page.locator("[data-ai-bar] textarea").first()).toBeInViewport();
});
