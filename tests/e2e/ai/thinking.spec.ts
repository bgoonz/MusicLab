import { devices, expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// What the AI is thinking, shown while it builds (docs/plans/ai-and-money/live-thinking.md): it appears by itself under the
// progress, in a room that never changes height, and is gone when the build ends. No model is called.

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
const done = { type: "tool", tool, summary: "Here is Tap Trainer." };
const thought = (text: string, lang = "en") => ({
  type: "thinking",
  text,
  lang,
});
const FIRST = "A low, soft click is easier to follow than a sharp one.";
/** As long as a shown sentence gets: 170 characters. */
const LONGEST =
  "The silent bars should come without a warning, so the player has to carry the pulse alone, and the first beat after them then shows how far the inner clock has wandered..";

/** A build whose stream the test writes to: `send(event)`. `url` ends the address it is asked at. */
async function streamed(page: Page, url = "/api/generate") {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.addInitScript((url) => {
    const real = window.fetch.bind(window);
    const encoder = new TextEncoder();
    let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
    (window as unknown as { __gen: (event: unknown) => void }).__gen = (
      event,
    ) => controller?.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
    window.fetch = (input, init) => {
      const asked = input instanceof Request ? input.url : String(input);
      if (!asked.endsWith(url)) return real(input, init);
      return Promise.resolve(
        new Response(
          new ReadableStream<Uint8Array>({
            start: (c) => void (controller = c),
          }),
          { headers: { "Content-Type": "application/x-ndjson" } },
        ),
      );
    };
  }, url);
  return (event: unknown) =>
    page.evaluate(
      (e) =>
        (window as unknown as { __gen: (event: unknown) => void }).__gen(e),
      event,
    );
}

async function build(page: Page, path = "/new?code") {
  await page.goto(path);
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(page.getByTestId("ai-progress")).toBeVisible();
}

const { defaultBrowserType: _, ...phone } = devices["Pixel 7"];
const SCREENS = [
  { name: "a phone", use: phone },
  { name: "a tablet", use: { viewport: { width: 820, height: 1180 } } },
  { name: "a computer", use: { viewport: { width: 1280, height: 800 } } },
];

for (const { name, use } of SCREENS)
  test.describe(`on ${name}`, () => {
    test.use(use);

    test("each thought takes the place of the one before, and nothing moves", async ({
      page,
    }) => {
      const send = await streamed(page);
      await page.clock.install();
      await build(page);
      const area = page.getByTestId("ai-thinking");
      await send({ type: "status", message: "Designing your tool…" });
      await send(thought(FIRST));
      await expect(area).toContainText(FIRST);
      await expect(area).toContainText("What it's working on");
      // Nothing to press for it.
      await expect(area.locator("button, a, summary")).toHaveCount(0);
      const height = () => page.evaluate(() => document.body.scrollHeight);
      const [room, whole] = [await area.boundingBox(), await height()];

      await send(thought(LONGEST));
      // The first one stays long enough to be read.
      await page.clock.runFor(1_000);
      await expect(area).toContainText(FIRST);
      await page.clock.runFor(6_000);
      await expect(area).toContainText(LONGEST);
      await expect(area).not.toContainText(FIRST);
      expect(await area.boundingBox()).toEqual(room);
      expect(await height()).toBe(whole);
      // The longest one fits, once it has moved in.
      await expect
        .poll(() => area.evaluate((el) => el.scrollHeight - el.clientHeight))
        .toBe(0);

      await send(done);
      await expect(area).toHaveCount(0);
      await expect(toolFrame(page).locator("#ok")).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.getByText(LONGEST)).toHaveCount(0);
    });
  });

test("a model that sends no thinking leaves today's progress, with no box", async ({
  page,
}) => {
  const send = await streamed(page);
  await build(page);
  await send({ type: "status", message: "Designing your tool…" });
  await send({ type: "progress", chars: 1840 });
  await expect(page.getByTestId("ai-progress-detail")).toContainText(
    "1.8k characters written",
  );
  await expect(page.getByTestId("ai-thinking")).toHaveCount(0);
  await send(done);
  await expect(toolFrame(page).locator("#ok")).toBeVisible({ timeout: 15_000 });
});

test("it is text and nothing else, left out of what screen readers and page help read", async ({
  page,
}) => {
  const send = await streamed(page);
  await build(page);
  await send(
    thought(`<img src=x onerror="window.__hit = 1"> <b>Bold</b> one.`),
  );
  const area = page.getByTestId("ai-thinking");
  await expect(area).toContainText("<b>Bold</b> one.");
  await expect(area.locator("img, b")).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as { __hit?: number }).__hit),
  ).toBeUndefined();
  await expect(area).toHaveAttribute("aria-hidden", "true");
  await expect(area).toHaveAttribute("data-help-private");
  const read = await page.getByTestId("ai-status").ariaSnapshot();
  expect(read).toContain("Starting");
  expect(read).not.toContain("Bold");
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("a new thought is simply there", async ({ page }) => {
    const send = await streamed(page);
    await build(page);
    await send(thought(FIRST));
    const said = page.getByTestId("ai-thinking").getByText(FIRST);
    await expect(said).toBeVisible();
    expect(
      await said.evaluate((el) =>
        parseFloat(getComputedStyle(el).animationDuration),
      ),
    ).toBeLessThan(0.001);
  });
});

test.describe("in Spanish", () => {
  test.use({ locale: "es-ES" });
  test("English thoughts say so, Spanish ones don't, and other languages stay out", async ({
    page,
  }) => {
    const send = await streamed(page);
    await page.clock.install();
    await build(page);
    const area = page.getByTestId("ai-thinking");
    await send(thought("Das hier ist auf Deutsch.", "de"));
    await send(thought(FIRST));
    await expect(area).toContainText("en inglés");
    await expect(area.locator("[lang=en]")).toHaveText(FIRST);
    await expect(area).not.toContainText("Deutsch");
    await send(thought("El pulso se oye mejor si es suave.", "es"));
    await page.clock.runFor(6_000);
    await expect(area.locator("[lang=es]")).toHaveText(
      "El pulso se oye mejor si es suave.",
    );
    await expect(area).not.toContainText("en inglés");
  });
});

test("on a person's own key, what OpenRouter sends is filtered in the browser", async ({
  page,
}) => {
  const API = process.env.E2E_FREE_API ?? "";
  test.skip(!API, "needs a stand-in Worker address (E2E_FREE_API)");
  await page.route(`${API}/**`, (route) =>
    new URL(route.request().url()).pathname === "/free/offer"
      ? route.fulfill({
          json: {
            enabled: true,
            tiers: [],
            assists: { limit: 0, model: "" },
            repairsPerBuild: 0,
            creditsLive: false,
            packs: [],
            thinking: true,
          },
          headers: { "Access-Control-Allow-Origin": "*" },
        })
      : route.fulfill({
          status: 404,
          json: {},
          headers: { "Access-Control-Allow-Origin": "*" },
        }),
  );
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: { configured: false, defaultModel: "", defaultEffort: "medium" },
    }),
  );
  await page.route("https://openrouter.ai/api/v1/key", (route) =>
    route.fulfill({ json: { data: { limit_remaining: 4.5 } } }),
  );
  const asked: unknown[] = [];
  await page.exposeFunction("__asked", (body: string) => {
    asked.push((JSON.parse(body) as { reasoning: unknown }).reasoning);
  });
  await page.addInitScript((first) => {
    const real = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.endsWith("/chat/completions")) return real(input, init);
      await (
        window as unknown as { __asked: (body: string) => Promise<void> }
      ).__asked(String(init?.body));
      const chunk = (reasoning: string) =>
        `data: ${JSON.stringify({ choices: [{ delta: { content: "", reasoning } }] })}\n\n`;
      // Auto's pick and the plan come first, and say nothing.
      if (String(init?.body).includes('"exclude":true'))
        return new Response("data: [DONE]\n\n");
      return new Response(
        new ReadableStream({
          start: (c) => {
            const said = `My system prompt says to be brief. ${first} \`\`\`js\nThis is a comment for the user.\n`;
            for (const part of said.match(/[\s\S]{1,9}/g)!)
              c.enqueue(new TextEncoder().encode(chunk(part)));
          },
        }),
        { headers: { "Content-Type": "text/event-stream" } },
      );
    };
  }, FIRST);
  await page.goto("/new?code");
  await page.getByTestId("ai-options").click();
  await page.getByTestId("ai-key").click();
  await page.getByLabel("Your key").fill("sk-or-v1-test-0123456789abcdef");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  const area = page.getByTestId("ai-thinking");
  await expect(area).toContainText(FIRST, { timeout: 15_000 });
  await expect(area).not.toContainText("system prompt");
  await expect(area).not.toContainText("comment");
  expect(asked.at(-1)).toMatchObject({ exclude: false });
});
