import { expect, test, type Page, type Route } from "@playwright/test";
import { status, toolFrame } from "../helpers";

/** Opens a model picker and chooses one model by id (Auto plus a short list, or the full list with a key). */
async function chooseModel(page: Page, testId: string, id: string) {
  await page.getByTestId(`${testId}-choose`).click();
  await page.locator(`[data-testid="${testId}-option"][value="${id}"]`).click();
}

// Generation is mocked at the network boundary: /api/* for the server path and openrouter.ai for
// the bring-your-own-key path. No real model is called and no key is spent.

const manifest = (title: string) =>
  JSON.stringify({
    id: "ignored",
    version: 1,
    sdkVersion: "0",
    title,
    description: "Generated in a test.",
    category: "Rhythm",
    instructions: "Tap along with the beat.",
  });
const toolFile = (title: string, body: string) =>
  `<script type="application/lab-manifest">${manifest(title)}</script>\n${body}`;
const healthy = (title = "Tap Trainer") =>
  toolFile(
    title,
    `<p id="ok">${title} works</p><script>lab.clock.bpm = 96;</script>`,
  );
const broken = toolFile(
  "Tap Trainer",
  `<p id="ok">broken</p><script>lab.clock.nope();</script>`,
);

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

async function mockServer(
  page: Page,
  configured: boolean,
  generate?: (body: Record<string, unknown>) => string,
) {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "high",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: MODELS }));
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/generate", async (route: Route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    bodies.push(body);
    const file = generate?.(body) ?? healthy();
    // Build the reply the way the real server streams it, through its tool event.
    const tool = {
      manifest: {
        ...JSON.parse(file.match(/>(\{.*?\})</)![1]!),
        id: "tap-trainer-abc123",
        permissions: [],
        version: body.mode === "create" ? 1 : 2,
      },
      html: file.replace(/^<script[^]*?<\/script>\n/, ""),
    };
    const lines = [
      { type: "status", message: "Designing your tool…" },
      { type: "progress", chars: 1200 },
      {
        type: "tool",
        tool,
        summary: `Here is ${tool.manifest.title}.`,
        usage: {
          model: String(body.model),
          promptTokens: 30000,
          completionTokens: 2000,
          cachedTokens: 29000,
          cost: 0.05,
        },
      },
    ];
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    });
  });
  return bodies;
}

test("asks for a key when neither the browser nor the server has one", async ({
  page,
}) => {
  await mockServer(page, false);
  await page.goto("/new?code");
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-key")).toHaveText("Add API key");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  // Build stays pressable: it asks for a key (here no sign-in is configured) and keeps the prompt.
  await page.getByTestId("ai-create").click();
  await expect(
    page.getByRole("dialog", { name: "OpenRouter API key" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "OpenRouter API key" }),
  ).toBeHidden();
  await expect(page.getByTestId("ai-prompt")).toHaveValue("a tapping game");
  await page.getByTestId("ai-options").click();
  await page.getByTestId("ai-key").click();
  await expect(
    page.getByRole("dialog", { name: "OpenRouter API key" }),
  ).toBeVisible();
});

test("generates through the server, then repairs a tool that fails on load", async ({
  page,
}) => {
  const bodies = await mockServer(page, true, (body) =>
    body.mode === "create" ? broken : healthy(),
  );
  await page.goto("/new?code");
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-key")).toHaveText("Server key");
  await chooseModel(page, "ai-model", "anthropic/claude-haiku-5.5");
  await page.getByTestId("ai-more").click();
  await page.getByTestId("ai-effort").selectOption("low");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();

  // The broken version runs, throws, and is sent back automatically with its error.
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toMatchObject({
    mode: "create",
    prompt: "a tapping game",
    model: "anthropic/claude-haiku-5.5",
    effort: "low",
  });
  expect(bodies[1]).toMatchObject({ mode: "repair", prompt: "a tapping game" });
  expect(JSON.stringify(bodies[1]!.errors)).toContain(
    "lab.clock.nope is not a function",
  );

  await expect(status(page)).toHaveText("running");
  await expect(page.getByTestId("ai-status")).toContainText("29.0k cached");
  // The automatic fix of a new build replaces it: nothing to keep or undo, one version.
  await expect(page.getByTestId("revision-review")).toHaveCount(0);
  await page.reload();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works");
  await expect(page.getByTestId("revision-review")).toHaveCount(0);
  await page.waitForTimeout(2_500);
  expect(bodies).toHaveLength(2);
});

test("changing a template saves your own copy, and the model is remembered", async ({
  page,
}) => {
  const bodies = await mockServer(page, true, () => healthy("Gap Click Ramp+"));
  await page.goto("/templates/gap-click-ramp/edit");
  await expect(status(page)).toHaveText("running");
  await expect(page.getByTestId("template-banner")).toBeVisible();
  await page.getByTestId("ai-options").click();
  await chooseModel(page, "ai-model", "anthropic/claude-haiku-5.5");
  // Options is a popover over the bar; close it to reach the button under it.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("ai-options-panel")).toHaveCount(0);
  await page.getByTestId("ai-prompt").fill("add a swing control");
  await page.getByTestId("ai-refine").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText(
    "Gap Click Ramp+ works",
  );
  // The template is sent as a fresh copy (new id), so the original is never changed.
  expect(bodies[0]).toMatchObject({
    mode: "refine",
    prompt: "add a swing control",
    base: { manifest: { title: "Timing Trainer" } },
  });
  expect(
    (bodies[0] as { base: { manifest: { id: string } } }).base.manifest.id,
  ).toMatch(/^timing-trainer-[0-9a-f]{6}$/);
  await expect(page).toHaveURL(/\/t\/[^/]+\/edit$/);
  await expect(page.getByTestId("template-banner")).toHaveCount(0);

  await page.reload();
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-model")).toHaveAttribute(
    "data-value",
    "anthropic/claude-haiku-5.5",
  );
});

test("a tall Workshop preview scrolls with the desktop page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto("/templates/chord-play-along/edit");
  const tool = toolFrame(page);
  // The frame is still growing to the tool's height just after load, so a click can land where the
  // summary was a moment ago: retry until Advanced is open (it fails as often without the retry on
  // main before the quick wins, 11 of 20 runs).
  await expect(async () => {
    if (
      !(await tool
        .locator("#advanced")
        .evaluate((el) => (el as HTMLDetailsElement).open))
    )
      await tool.locator("#advanced summary").click();
    await expect(tool.locator("#pentatonic")).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await tool.locator("#show").selectOption("scale-fretboard");
  await expect(tool.locator("lab-fretboard")).toBeVisible();

  const verticalOverflow = () =>
    tool.locator("html").evaluate((el) => el.scrollHeight - el.clientHeight);
  await expect.poll(verticalOverflow).toBeLessThanOrEqual(1);

  await page.getByTestId("show-code").click();
  await expect(page.getByTestId("source")).toBeVisible();
  await expect.poll(verticalOverflow).toBeLessThanOrEqual(1);

  const pentatonic = tool.getByRole("checkbox", {
    name: "Five-note scales to improvise with",
  });
  // Opening the code moves the frame too: retry until the click lands.
  await expect(async () => {
    if (!(await pentatonic.isChecked())) await pentatonic.click();
    await expect(pentatonic).toBeChecked({ timeout: 1_000 });
  }).toPass();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(await tool.locator("html").evaluate((el) => el.scrollTop)).toBe(0);
});

test("a key entered in the browser is stored encrypted and used directly with OpenRouter", async ({
  page,
}) => {
  await mockServer(page, false);
  const TEST_KEY = "sk-or-v1-test-0123456789abcdef";
  const seenAuth: string[] = [];
  await page.route("https://openrouter.ai/api/v1/key", (route) =>
    route.fulfill({ json: { data: { limit_remaining: 4.5 } } }),
  );
  await page.route(
    "https://openrouter.ai/api/v1/chat/completions",
    async (route) => {
      seenAuth.push(route.request().headers().authorization ?? "");
      const text = `Built a tap trainer.\n\n\`\`\`html\n${healthy("Browser Built")}\n\`\`\``;
      const chunk = (data: unknown) => `data: ${JSON.stringify(data)}\n\n`;
      await route.fulfill({
        contentType: "text/event-stream",
        body:
          ": OPENROUTER PROCESSING\n\n" +
          chunk({ choices: [{ delta: { content: text } }] }) +
          chunk({
            choices: [{ delta: { content: "" }, finish_reason: "stop" }],
            model: "anthropic/claude-opus-5.5",
            usage: {
              prompt_tokens: 100,
              completion_tokens: 20,
              cost: 0.002,
              prompt_tokens_details: { cached_tokens: 0 },
            },
          }) +
          "data: [DONE]\n\n",
      });
    },
  );

  await page.goto("/new?code");
  await page.getByTestId("ai-options").click();
  await page.getByTestId("ai-key").click();
  await page.getByLabel("Your key").fill(TEST_KEY);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved" }),
  ).toBeVisible();
  await expect(page.getByText("sk-or-…cdef")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-key")).toHaveText("Your key");

  // Nothing in localStorage contains the key in readable form.
  const stored = await page.evaluate(() =>
    Object.values(localStorage).join("\n"),
  );
  expect(stored).not.toContain(TEST_KEY);
  expect(stored).toContain('"iv"');

  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText(
    "Browser Built works",
  );
  // Two calls on the person's own key: Auto's model pick (its reply here isn't a pick, so today's
  // default is used), then the build.
  expect(seenAuth).toEqual([`Bearer ${TEST_KEY}`, `Bearer ${TEST_KEY}`]);

  // The key survives a reload (decrypted from storage) and can be removed.
  await page.reload();
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-key")).toHaveText("Your key");
  await page.getByTestId("ai-key").click();
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-key")).toHaveText("Add API key");
});

test("a build survives a provider error and a cut-off script, and shows a working tool", async ({
  page,
}) => {
  // docs/plans/ai-and-money/build-reliability.md: the first call is refused (503, retried after a pause), the
  // second returns a tool whose script was cut off (sent back to the model), the third is whole.
  await mockServer(page, false);
  const TEST_KEY = "sk-or-v1-test-0123456789abcdef";
  const sent: string[] = [];
  await page.route("https://openrouter.ai/api/v1/key", (route) =>
    route.fulfill({ json: { data: { limit_remaining: 4.5 } } }),
  );
  await page.route(
    "https://openrouter.ai/api/v1/chat/completions",
    async (route) => {
      const body = route.request().postDataJSON() as {
        messages: { content: unknown }[];
      };
      sent.push(JSON.stringify(body.messages.at(-1)?.content ?? ""));
      if (sent.length === 1)
        return route.fulfill({
          status: 503,
          json: { error: { message: "Provider overloaded" } },
        });
      const file =
        sent.length === 2
          ? toolFile(
              "Steady Tapper",
              `<p id="ok">cut off</p><script>function tick() {\n  if (lab.clock.bpm > 60) {\n    lab.clock.bpm = 96;\n</script>`,
            )
          : healthy("Steady Tapper");
      const chunk = (data: unknown) => `data: ${JSON.stringify(data)}\n\n`;
      await route.fulfill({
        contentType: "text/event-stream",
        body:
          chunk({
            choices: [
              {
                delta: { content: `Built it.\n\n\`\`\`html\n${file}\n\`\`\`` },
              },
            ],
          }) +
          chunk({
            choices: [{ delta: { content: "" }, finish_reason: "stop" }],
            model: "anthropic/claude-opus-5.5",
            usage: { prompt_tokens: 100, completion_tokens: 20, cost: 0.002 },
          }) +
          "data: [DONE]\n\n",
      });
    },
  );

  await page.goto("/new?code");
  await page.getByTestId("ai-options").click();
  await page.getByTestId("ai-key").click();
  await page.getByLabel("Your key").fill(TEST_KEY);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByTestId("ai-prompt").fill("a steady tapping game");
  await page.getByTestId("ai-create").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText(
    "Steady Tapper works",
    { timeout: 20_000 },
  );
  expect(sent).toHaveLength(3);
  expect(sent[2]).toContain("never closed");
});

test("without a server, new tools start at medium effort, and a chosen effort is kept", async ({
  page,
}) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.route("**/api/models", (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.route("https://openrouter.ai/api/v1/models", (route) =>
    route.fulfill({ json: { data: [] } }),
  );
  await page.goto("/new?code");
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-effort")).toHaveValue("medium");
  await page.goto("/settings#ai");
  await page.getByTestId("pref-own-key").locator("summary").first().click();
  const effort = page.getByTestId("pref-effort");
  await expect(effort).toHaveValue("medium");
  await effort.selectOption("high");
  await page.reload();
  await expect(page.getByTestId("pref-effort")).toHaveValue("high");
});

test("new users start on Auto at medium; a key sees the full list with a search box and prices", async ({
  page,
}) => {
  // The server's own default effort (here "high") doesn't change what users start with.
  await mockServer(page, true);
  await page.goto("/new?code");
  await page.getByTestId("ai-options").click();
  await expect(page.getByTestId("ai-model")).toHaveAttribute(
    "data-value",
    "auto",
  );
  await expect(page.getByTestId("ai-effort")).toHaveValue("medium");
  await page.getByTestId("ai-model-choose").click();
  // Tested models are offered even when OpenRouter's list (mocked to two models) leaves them out.
  const panel = page.getByTestId("ai-model-panel");
  await expect(panel).toContainText("Claude Opus 5.5");
  await expect(panel).toContainText("$4/$20");
  await expect(page.getByTestId("ai-model-search")).toBeVisible();
  await page
    .locator('[data-testid="ai-model-option"][value="moonshotai/kimi-k3"]')
    .click();
  await expect(page.getByTestId("ai-model")).toHaveAttribute(
    "data-value",
    "moonshotai/kimi-k3",
  );
});

test("a build keeps going after leaving the Workshop, says so elsewhere, and saves one version", async ({
  page,
}) => {
  await mockServer(page, true);
  // Hold the reply so there's time to leave the Workshop first.
  await page.route("**/api/generate", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fallback();
  });
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  // Leave inside the app (a reload would end the build).
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Community" })
    .click();
  await expect(page.getByTestId("build-notice")).toContainText("Tap Trainer", {
    timeout: 15_000,
  });
  await page
    .getByTestId("build-notice")
    .getByRole("link", { name: "Open" })
    .click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works");
  // A new build has nothing to keep or undo.
  await expect(page.getByTestId("revision-review")).toHaveCount(0);
  // Its card says when it was made.
  await page.goto("/tools");
  await expect(
    page.getByTestId("tool-card").filter({ hasText: "Tap Trainer" }),
  ).toContainText(/Made \w+ \d+(, \d{4})?/);
});
