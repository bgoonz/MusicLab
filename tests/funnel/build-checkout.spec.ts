import { expect, test } from "@playwright/test";
import type { FreeOffer, FreeStatus } from "@practice-lab/protocol";
import type { FunnelParams } from "../../apps/web/src/services/analytics/funnel";

const buildTier = { model: "test-build", effort: "high", builds: 2 } as const;
const assistTier = { model: "test-assist", effort: "low", builds: 10 } as const;
const offer: FreeOffer = {
  limit: 2,
  tiers: [buildTier],
  assists: assistTier,
  packs: [
    { id: "larger", priceCents: 1000, creditMicro: 10_000_000 },
    { id: "starter", priceCents: 500, creditMicro: 5_000_000 },
  ],
};
const checkoutUrl = "https://checkout.example.test/starter";

const funnelTest = test.extend<{
  remaining: number;
  events: { event: string; params: FunnelParams }[];
  checkoutPacks: unknown[];
}>({
  remaining: [1, { option: true }],
  checkoutPacks: async ({}, use) => use([]),
  events: async ({ page, remaining, checkoutPacks }, use) => {
    await page.route("**/api/status", (route) =>
      route.fulfill({ json: { configured: false } }),
    );
    await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
    await page.route("https://openrouter.ai/**", (route) => route.abort());
    await page.route("**/__mock-worker/**", async (route) => {
      const endpoint = new URL(route.request().url()).pathname.replace(
        "/__mock-worker",
        "",
      );
      switch (endpoint) {
        case "/free/offer":
          return route.fulfill({ json: offer });
        case "/free/status": {
          const status: FreeStatus = {
            limit: offer.limit,
            used: offer.limit - remaining,
            remaining,
            budgetOpen: true,
            paused: false,
            repairsPerBuild: 2,
            repairsRemaining: 2,
            tiers: offer.tiers,
            model: buildTier.model,
            effort: buildTier.effort,
            resetsAt: "2099-01-01T00:00:00Z",
            assists: {
              limit: 10,
              used: 0,
              remaining: 10,
              model: assistTier.model,
              effort: assistTier.effort,
            },
            credits: { ready: false },
          };
          return route.fulfill({ json: status });
        }
        case "/free/generate":
          return route.fulfill({
            status: 503,
            json: {
              code: "provider_unavailable",
              error: "The test provider is unavailable.",
            },
          });
        case "/free/checkout":
          expect(route.request().method()).toBe("POST");
          expect(route.request().headers().authorization).toMatch(
            /^Bearer \S+$/,
          );
          checkoutPacks.push(route.request().postDataJSON());
          return route.fulfill({ json: { url: checkoutUrl } });
        default:
          return route.fulfill({ status: 404, json: {} });
      }
    });
    await page.route(checkoutUrl, (route) =>
      route.fulfill({ body: "Mock checkout" }),
    );

    const events: { event: string; params: FunnelParams }[] = [];
    await page.exposeFunction(
      "recordFunnel",
      (event: string, params: FunnelParams) => {
        events.push({ event, params });
      },
    );
    // Capture the app's telemetry at its sender boundary. Google Analytics is off in local dev.
    await page.route(/\/src\/services\/analytics\/funnel\.ts(?:\?.*)?$/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) + "\nconnectFunnel(window.recordFunnel);\n",
      });
    });
    await page.goto("/new?code");
    await page.waitForFunction(() => "__testSignIn" in window);
    await page.evaluate(
      (email) =>
        (
          window as unknown as {
            __testSignIn: (address: string) => Promise<void>;
          }
        ).__testSignIn(email),
      `funnel-${crypto.randomUUID()}@example.test`,
    );
    await use(events);
  },
});

funnelTest(
  "a failed free build reports its failure code and keeps the remaining build available",
  async ({ page, events }) => {
    await expect(
      page.getByText("Free build: 1 of 2 left.", { exact: false }),
    ).toBeVisible();
    await page.getByTestId("ai-prompt").fill("Make a tapping exercise");
    await page.getByTestId("ai-create").click();
    await expect(
      page
        .getByText("The test provider is unavailable.", { exact: true })
        .first(),
    ).toBeVisible();
    await expect(
      page.getByText("Free build: 1 of 2 left.", { exact: false }),
    ).toBeVisible();
    expect(events.filter(({ event }) => event.startsWith("build_"))).toEqual([
      { event: "build_start", params: { mode: "create", source: "free" } },
      {
        event: "build_failed",
        params: {
          mode: "create",
          source: "free",
          reason: "provider_unavailable",
        },
      },
    ]);
  },
);

funnelTest.describe("with no free builds left", () => {
  funnelTest.use({ remaining: 0 });
  funnelTest(
    "reports the limit once per tab and opens checkout for the smallest pack",
    async ({ page, events, checkoutPacks }) => {
      const buy = page.getByRole("button", { name: "Buy 500 credits, $5.00" });
      await expect(buy).toBeVisible();
      await expect
        .poll(() => events.filter(({ event }) => event === "free_builds_used"))
        .toEqual([{ event: "free_builds_used", params: {} }]);
      await page.reload();
      await expect(buy).toBeVisible();
      await buy.click();
      await expect(page).toHaveURL(checkoutUrl);
      expect(checkoutPacks).toEqual([
        { pack: "starter", placement: "free_builds_used" },
      ]);
      // Investigation 06: the session's creation is its own event; begin_checkout keeps its meaning.
      expect(events.filter(({ event }) => event === "checkout_created")).toEqual([
        {
          event: "checkout_created",
          params: {
            pack: "starter",
            placement: "free_builds_used",
            release: "checkout-v1",
          },
        },
      ]);
      expect(
        events.filter(({ event }) => event === "free_builds_used"),
      ).toHaveLength(1);
      expect(events.filter(({ event }) => event === "begin_checkout")).toEqual([
        {
          event: "begin_checkout",
          params: {
            currency: "USD",
            value: 5,
            placement: "free_builds_used",
            items: [
              {
                item_id: "starter",
                item_name: "Credit pack (starter)",
                item_category: "credits",
                price: 5,
                quantity: 1,
              },
            ],
          },
        },
      ]);
    },
  );
});
