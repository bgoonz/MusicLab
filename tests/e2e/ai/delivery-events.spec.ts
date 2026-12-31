import { expect, test, type Page, type Route } from "@playwright/test";
import type { FunnelParams } from "../../../apps/web/src/services/analytics/funnel";
import { status, toolFrame } from "../helpers";

// The delivered stage (Investigation 03, apps/web/src/workshop/build/delivery.ts): after build_done, the
// Workshop reports whether the tool was saved and ran with no errors. Generation is mocked at the
// network boundary (the local server path, /api/*): no real model is called and no key is spent. The
// funnel events are captured at their sender, the way tests/funnel/build-checkout.spec.ts does it.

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
const healthy = `<p id="ok">Tap Trainer works</p><script>lab.clock.bpm = 96;</script>`;
const broken = `<p id="ok">broken</p><script>lab.clock.nope();</script>`;
const toolEvent = (html: string, version = 1) => ({
  type: "tool",
  tool: {
    manifest: {
      id: "tap-trainer-abc123",
      version,
      sdkVersion: "0",
      title: "Tap Trainer",
      description: "Generated in a test.",
      category: "Rhythm",
      instructions: "Tap along.",
      permissions: [],
    },
    html,
  },
  summary: "Here is Tap Trainer.",
  usage: {
    model: "anthropic/claude-opus-5.5",
    promptTokens: 300,
    completionTokens: 200,
    cachedTokens: 0,
    cost: 0.01,
  },
});

type Recorded = { event: string; params: FunnelParams };

async function setUp(page: Page) {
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
  const events: Recorded[] = [];
  await page.exposeFunction(
    "recordFunnel",
    (event: string, params: FunnelParams) => events.push({ event, params }),
  );
  await page.route(/\/src\/services\/analytics\/funnel\.ts(?:\?.*)?$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()) + "\nconnectFunnel(window.recordFunnel);\n",
    });
  });
  return events;
}

function serve(page: Page, reply: (mode: string) => string) {
  return page.route("**/api/generate", async (route: Route) => {
    const body = route.request().postDataJSON() as { mode: string };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body:
        [
          { type: "status", message: "Designing your tool…" },
          toolEvent(reply(body.mode), body.mode === "create" ? 1 : 2),
        ]
          .map((line) => JSON.stringify(line))
          .join("\n") + "\n",
    });
  });
}

const build = (events: Recorded[]) =>
  events.filter(({ event }) => event.startsWith("build_"));

test("a healthy build is reported delivered once it runs", async ({ page }) => {
  const events = await setUp(page);
  await serve(page, () => healthy);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works");
  await expect.poll(() => build(events).length).toBe(3);
  const source = build(events)[0]!.params.source;
  expect(build(events)).toEqual([
    { event: "build_start", params: { mode: "create", source } },
    { event: "build_done", params: { mode: "create", source } },
    {
      event: "build_delivered",
      params: { mode: "create", source, path: "direct", step: "first_pass" },
    },
  ]);
  // Fixed labels only: nothing from the prompt or the tool reaches the event.
  expect(JSON.stringify(events)).not.toMatch(/tapping|Tap Trainer|abc123/);
});

test("a tool that fails on load: done, not delivered, then delivered after the automatic fix", async ({
  page,
}) => {
  const events = await setUp(page);
  await serve(page, (mode) => (mode === "create" ? broken : healthy));
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  await expect(status(page)).toHaveText("running");
  await expect.poll(() => build(events).length, { timeout: 8_000 }).toBe(6);
  const source = build(events)[0]!.params.source;
  expect(build(events)).toEqual([
    { event: "build_start", params: { mode: "create", source } },
    { event: "build_done", params: { mode: "create", source } },
    {
      event: "build_delivery_failed",
      params: {
        mode: "create",
        source,
        path: "direct",
        step: "first_pass",
        stage: "preview_errors",
        next: "auto_repair",
      },
    },
    { event: "build_start", params: { mode: "repair", source } },
    { event: "build_done", params: { mode: "repair", source } },
    {
      event: "build_delivered",
      params: { mode: "repair", source, path: "direct", step: "auto_repair" },
    },
  ]);
});

test("a build collected after its stream broke is delivered on the reconnect path", async ({
  page,
}) => {
  const events = await setUp(page);
  let finished = false;
  await page.route("**/api/run/*", (route) =>
    route.fulfill({
      json: finished
        ? { status: "done", event: toolEvent(healthy) }
        : { status: "running" },
    }),
  );
  // The stream sends some progress, then breaks (as in ai-stream-cut.spec.ts).
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    const w = window as unknown as { __cut: () => void };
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
  await page.evaluate(() =>
    (window as unknown as { __cut: () => void }).__cut(),
  );
  finished = true;
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  await expect
    .poll(() => events.some(({ event }) => event === "build_delivered"))
    .toBe(true);
  expect(
    build(events).find(({ event }) => event === "build_delivered")!.params,
  ).toMatchObject({ mode: "create", path: "reconnect", step: "first_pass" });
});
