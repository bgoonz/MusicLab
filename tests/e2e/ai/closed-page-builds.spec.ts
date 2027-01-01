import { expect, test, type Page } from "@playwright/test";

// A hosted build carries on after its page is closed, and the app that opens next saves its tool, on any page
// (docs/plans/ai-and-money/builds-outlive-the-page.md). The Worker is answered here at the network boundary: no model runs.
// The app has no Firebase in these tests, so its local guest is served as a signed-in account.

const API = process.env.E2E_FREE_API ?? "";
test.skip(!API, "needs a stand-in Worker address (E2E_FREE_API)");

const MODEL = "anthropic/claude-opus-5.5";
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

/** The Worker with builds in the background on: one build, which ends when the test says so. */
async function hostedWorker(page: Page) {
  const build = {
    runId: "",
    label: "",
    review: false,
    status: "running",
    seen: 0,
  };
  await page.route("**/src/services/sign-in/auth.ts*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace("isGuest: true", "isGuest: false")
      .replace(
        /async idToken\(\) \{\s*return null;/,
        'async idToken() { return "t";',
      );
    await route.fulfill({ response, body });
  });
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
  };
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const json = (body: unknown) =>
      route.fulfill({ json: body, headers: cors });
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    if (path === "/free/status")
      return json({
        used: 0,
        limit: 2,
        remaining: 2,
        budgetOpen: true,
        paused: false,
        repairsPerBuild: 2,
        repairsRemaining: 4,
        tiers: [{ builds: 2, model: MODEL, effort: "medium" }],
        model: MODEL,
        effort: "medium",
        resetsAt: "2027-02-01T00:00:00.000Z",
        assists: {
          limit: 10,
          used: 0,
          remaining: 10,
          model: MODEL,
          effort: "low",
        },
        background: { on: true, waiting: build.runId && !build.seen ? 1 : 0 },
      });
    if (path === "/free/builds")
      return json({
        builds:
          build.runId && !build.seen
            ? [
                {
                  runId: build.runId,
                  status: build.status,
                  mode: "create",
                  label: build.label,
                  review: build.review,
                  startedAt: Date.now() - 60_000,
                  paid: false,
                },
              ]
            : [],
      });
    if (path.endsWith("/seen")) {
      build.seen++;
      return json({ ok: true });
    }
    if (path === `/free/run/${build.runId}`)
      return json(
        build.status === "done"
          ? {
              status: "done",
              paid: false,
              event: { type: "tool", tool, summary: "Here it is." },
            }
          : {
              status: "running",
              paid: false,
              thinking: [
                { text: "A soft click is easier to follow.", lang: "en" },
              ],
            },
      );
    return route.fulfill({ status: 404, json: {}, headers: cors });
  });
  // The build's stream says the page may be closed, then goes on without an end.
  await page.exposeFunction("__sent", (body: string) => {
    const sent = JSON.parse(body) as {
      runId: string;
      keep: { label: string; review: boolean };
    };
    Object.assign(build, { runId: sent.runId, ...sent.keep });
  });
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.endsWith("/free/generate")) return real(input, init);
      await (
        window as unknown as { __sent: (body: string) => Promise<void> }
      ).__sent(String(init?.body));
      const lines = [
        { type: "hosted" },
        { type: "status", message: "Designing your tool…" },
      ];
      return new Response(
        new ReadableStream({
          start: (c) =>
            c.enqueue(
              new TextEncoder().encode(
                lines.map((line) => `${JSON.stringify(line)}\n`).join(""),
              ),
            ),
        }),
        { headers: { "Content-Type": "application/x-ndjson" } },
      );
    };
  });
  return build;
}

test("a build whose page is closed is saved by the next page that opens, once", async ({
  page,
}) => {
  const build = await hostedWorker(page);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(page.getByTestId("ai-closing")).toContainText(
    "You can close this page.",
  );
  expect(build.label).toBe("Built: a tapping game");

  // Closed while it builds; it ends on the server, and the person opens another page.
  await page.goto("about:blank");
  build.status = "done";
  await page.goto("/tools");
  const notice = page.getByTestId("build-notice");
  await expect(notice).toContainText("Your tool Tap Trainer is ready.");
  await expect.poll(() => build.seen).toBe(1);
  // The list that was open while it was saved has it too.
  await expect(page.getByRole("link", { name: /Tap Trainer/ })).toHaveCount(1);

  // A page whose "seen" got lost finds it there already.
  build.seen = 0;
  await page.goto("/tools");
  await expect.poll(() => build.seen).toBe(1);
  await expect(page.getByTestId("build-notice")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Tap Trainer/ })).toHaveCount(1);
});

test("the Workshop, opened again while it builds, says what the AI is thinking", async ({
  page,
}) => {
  const build = await hostedWorker(page);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(page.getByTestId("ai-closing")).toBeVisible();
  await page.goto("about:blank");
  await page.goto("/new?code");
  await expect(page.getByTestId("ai-thinking")).toContainText(
    "A soft click is easier to follow.",
    { timeout: 20_000 },
  );
  build.status = "done";
  await expect(page.getByTestId("ai-thinking")).toHaveCount(0, {
    timeout: 20_000,
  });
  // Shown, never kept.
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain("A soft click");
});

test("an older build is saved while the Workshop waits for the newer one", async ({
  page,
}) => {
  const build = await hostedWorker(page);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  await expect(page.getByTestId("ai-closing")).toBeVisible();
  await page.goto("about:blank");
  build.status = "done";
  // Another one was started after it, and goes on.
  await page.addInitScript(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith("practice-lab:build-history:")) continue;
      const [older] = JSON.parse(localStorage.getItem(key)!);
      if (older.id === "newer") continue;
      const newer = {
        ...older,
        id: "newer",
        startedAt: older.startedAt + 1,
        run: { ...older.run, id: "run-newer" },
      };
      localStorage.setItem(key, JSON.stringify([newer, older]));
    }
  });
  await page.route(`${API}/free/run/run-newer`, (route) =>
    route.fulfill({
      json: { status: "running", paid: false },
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  await page.goto("/new?code");
  await expect(page.getByTestId("ai-closing")).toBeVisible();
  // It looks again every 20 seconds while one waits.
  await expect(page.getByTestId("build-notice")).toContainText(
    "Your tool Tap Trainer is ready.",
    { timeout: 30_000 },
  );
  await expect.poll(() => build.seen).toBe(1);
  // The newer one still has the Workshop.
  await expect(page.getByTestId("ai-closing")).toBeVisible();
});
