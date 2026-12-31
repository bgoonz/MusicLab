import type { HelpRequest, Tool } from "@practice-lab/protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The Worker checks an App Check token (X-Firebase-AppCheck) on every request that spends money or
 * free AI (APP_CHECK = "true" in apps/worker/wrangler.toml). App Check now starts on demand, so each
 * of those requests must ask appCheckHeaders() for it: these tests catch one that forgets.
 */

const API = "https://worker.test";
const HEADER = { "X-Firebase-AppCheck": "app-check-token" };

vi.mock("./sign-in/app-check", () => ({
  appCheckHeaders: vi.fn(async () => HEADER),
  warmAppCheck: vi.fn(),
  setAppCheckApp: vi.fn(),
}));

const fetchMock =
  vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
/** What the next request answers: JSON, or newline-delimited events for a streamed request. */
let reply: () => Response = () => Response.json({});

function sentTo(path: string): RequestInit {
  const call = fetchMock.mock.calls.find(([url]) => url === `${API}${path}`);
  if (!call)
    throw new Error(
      `No request to ${path}; got ${fetchMock.mock.calls.map(([url]) => url).join(", ")}`,
    );
  return call[1] ?? {};
}

function expectAppCheck(path: string) {
  expect(sentTo(path).headers).toMatchObject({
    Authorization: "Bearer id-token",
    ...HEADER,
  });
}

const stream =
  (...events: object[]) =>
  () =>
    new Response(events.map((event) => `${JSON.stringify(event)}\n`).join(""));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_FREE_API", API);
  fetchMock.mockReset().mockImplementation(async () => reply());
  vi.stubGlobal("fetch", fetchMock);
  reply = () => Response.json({});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const tool: Tool = {
  manifest: {
    id: "t",
    version: 1,
    sdkVersion: "0",
    title: "T",
    description: "D",
    category: "Rhythm",
  },
  html: "<p>Hi</p>",
} as Tool;
const signal = new AbortController().signal;

describe("requests the Worker checks with App Check", () => {
  it("free and paid AI: tool builds, lesson notes and the planner", async () => {
    const { freeGenerator } = await import("./ai/builds/generation");
    const generator = freeGenerator(async () => "id-token");
    reply = stream({ type: "tool", tool, summary: "" });
    await generator.generate({ prompt: "x" } as never, () => {}, signal);
    expectAppCheck("/free/generate");
    reply = stream({ type: "lesson", digest: {} });
    await generator.digestLesson(
      { transcript: "x" } as never,
      () => {},
      signal,
    );
    expectAppCheck("/free/lesson");
    reply = stream({ type: "plan", plan: {} });
    await generator.plan({ messages: [] } as never, () => {}, signal);
    expectAppCheck("/free/plan");
    fetchMock.mockClear();
    reply = stream({ type: "tool", tool, summary: "" });
    await generator.generate(
      { prompt: "x", mode: "create" } as never,
      () => {},
      signal,
      { replace: true },
    );
    expect(sentTo("/free/generate").headers).toMatchObject({
      "X-Replace-Running": "1",
      Authorization: "Bearer id-token",
    });
  });

  it("the month's free builds for anyone, signed out: App Check and this browser's id, no account", async () => {
    const { freeGenerator } = await import("./ai/builds/generation");
    const { fetchPool } = await import("./ai/builds/build-pool");
    reply = () => Response.json({ open: true, fixes: false });
    expect(await fetchPool(null)).toEqual({ open: true, fixes: false });
    const visitor = freeGenerator(async () => null, true);
    reply = stream({ type: "tool", tool, summary: "" });
    await visitor.generate({ prompt: "x" } as never, () => {}, signal, {
      runId: "r",
    });
    for (const path of ["/free/pool", "/free/generate"]) {
      const { headers, body } = sentTo(path);
      expect(headers).toMatchObject(HEADER);
      expect(headers).not.toHaveProperty("Authorization");
      expect(JSON.parse(String(body)).device).toMatch(/^[\w-]{16,}$/);
    }
    reply = () => Response.json({ status: "running" });
    await visitor.runStatus!("r");
    expect(sentTo("/free/run/r").headers).toMatchObject(HEADER);
    // Everything else still needs an account.
    await expect(
      visitor.plan({ messages: [] } as never, () => {}, signal),
    ).rejects.toThrow(/needs an account/);
    await expect(
      freeGenerator(async () => null).generate(
        { prompt: "x" } as never,
        () => {},
        signal,
      ),
    ).rejects.toThrow(/needs an account/);
  });

  it("checkout and refunds", async () => {
    const { requestCreditRefund, startCheckout } = await import("./credits/billing");
    reply = () => Response.json({ url: "https://checkout.stripe.test/pay" });
    expect(
      await startCheckout(
        "id-token",
        "credits-500",
        (status) => `failed ${status}`,
      ),
    ).toEqual({ url: "https://checkout.stripe.test/pay" });
    expectAppCheck("/free/checkout");
    reply = () =>
      Response.json({
        amountMicro: 1,
        refundedCents: 1,
        currency: "usd",
        pendingMicro: 0,
      });
    await requestCreditRefund("id-token", "requested");
    expectAppCheck("/free/credits/refund");
  });

  it("a refund the Worker couldn't make is an error; one with nothing to refund isn't", async () => {
    const { requestCreditRefund } = await import("./credits/billing");
    const ask = () => requestCreditRefund("id-token", "account_deleted");
    for (const status of [401, 403, 409, 429, 500, 503]) {
      reply = () => Response.json({ error: "Not now." }, { status });
      await expect(ask()).rejects.toThrow("Not now.");
    }
    reply = () => new Response("<html>", { status: 502 });
    await expect(ask()).rejects.toThrow("502");
    reply = () => Response.json({ error: "Bad request." }, { status: 400 });
    await expect(ask()).rejects.toThrow("Bad request.");
    reply = () =>
      Response.json({ error: "None.", code: "nothing" }, { status: 400 });
    expect(await ask()).toBeNull();
  });

  it("a ticket to the stems service (Song Studio)", async () => {
    const { separate } = await import("../sandbox/media/stems/stems");
    reply = () => Response.json({ error: "no" }, { status: 429 });
    await expect(
      separate(new Blob(["x"]), { idToken: async () => "id-token" }),
    ).rejects.toThrow("no");
    expectAppCheck("/free/stems/ticket");
  });

  it("a refused checkout shows the Worker's reason", async () => {
    const { startCheckout } = await import("./credits/billing");
    reply = () =>
      Response.json(
        { error: "Reload the page and try again.", code: "app_check" },
        { status: 403 },
      );
    await expect(
      startCheckout("id-token", "credits-500", (status) => `failed ${status}`),
    ).rejects.toThrow("Reload the page");
    await expect(
      startCheckout("id-token", "credits-500", (status) => `failed ${status}`),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("looking up your own order needs only the sign-in, and maps the Worker's answers", async () => {
    const { lookUpOrder } = await import("./credits/billing");
    const order = "6f1c2a9e-1b2c-4d3e-8f4a-5b6c7d8e9f00";
    reply = () =>
      Response.json({
        order,
        status: "paid",
        pack: "small",
        priceCents: 500,
        currency: "usd",
      });
    expect(await lookUpOrder("id-token", order)).toEqual({
      status: "paid",
      pack: "small",
      priceCents: 500,
      currency: "usd",
    });
    const sent = sentTo(`/free/checkout/order?order=${order}`);
    expect(sent.method).toBeUndefined();
    expect(sent.headers).toEqual({ Authorization: "Bearer id-token" });
    reply = () =>
      Response.json(
        { error: "No such order.", code: "no_order" },
        { status: 404 },
      );
    expect(await lookUpOrder("id-token", order)).toEqual({ status: "unknown" });
    // A Worker without the route: asked again later, not dropped.
    reply = () => new Response("404 Not Found", { status: 404 });
    expect(await lookUpOrder("id-token", order)).toEqual({ status: "error" });
    reply = () => Response.json({ status: "weird" });
    expect(await lookUpOrder("id-token", order)).toEqual({ status: "error" });
    fetchMock.mockImplementationOnce(async () => {
      throw new TypeError("offline");
    });
    expect(await lookUpOrder("id-token", order)).toEqual({ status: "error" });
    expect(await lookUpOrder(null, order)).toEqual({ status: "error" });
  });

  it("publishing to the community (the moderation check)", async () => {
    const { checkBeforePublish } = await import("./community/publish-check");
    reply = () => Response.json({ verdict: "ok", reason: "" });
    await checkBeforePublish(API, "id-token", tool, "T");
    expectAppCheck("/free/moderate");
  });

  it("a drawing of a tool", async () => {
    const { requestDrawing } = await import("./tools/drawings");
    reply = () => Response.json({ status: "none", reason: "off" });
    await requestDrawing(API, "id-token", {
      title: "T",
      category: "Rhythm",
      description: "",
    });
    expectAppCheck("/free/picture");
  });

  it("page help", async () => {
    const { askHelp } = await import("./ai/help");
    reply = stream({ type: "answer", text: "Here's how." });
    const request: HelpRequest = {
      messages: [{ role: "user", text: "How?" }],
      path: "/",
    } as HelpRequest;
    await askHelp(request, "id-token", signal, () => {});
    expectAppCheck("/free/help");
  });

  it("the admin chat", async () => {
    const { askAdminChat } = await import("./ai/admin-chat");
    reply = stream({
      type: "answer",
      text: "In apps/worker.",
      model: "m",
      monthSpentUsd: 0,
    });
    expect(
      await askAdminChat(
        { messages: [{ role: "user", text: "Where?" }] },
        "id-token",
        signal,
        () => {},
      ),
    ).toMatchObject({ text: "In apps/worker." });
    expectAppCheck("/free/admin/chat");
  });

  it("completion codes for shared routines", async () => {
    const { finishPractice, startPractice, verifyCode } =
      await import("./practice/routines/completion-codes");
    reply = () => Response.json({ token: "t", code: "c", seconds: 60 });
    await startPractice(API, "id-token", "share-1");
    expectAppCheck("/free/practice/start");
    await finishPractice(API, "id-token", "t", 60, "Scales");
    expectAppCheck("/free/practice/finish");
    expect(JSON.parse(String(fetchMock.mock.lastCall?.[1]?.body))).toEqual({
      token: "t",
      seconds: 60,
      title: "Scales",
    });
    await finishPractice(API, "id-token", "t", 60, "Scales", [
      { title: "Interval Reader", correct: 18, attempts: 20 },
    ]);
    expect(JSON.parse(String(fetchMock.mock.lastCall?.[1]?.body))).toEqual({
      token: "t",
      seconds: 60,
      title: "Scales",
      results: [{ title: "Interval Reader", correct: 18, attempts: 20 }],
    });
    await verifyCode(API, "id-token", "c");
    expectAppCheck("/free/practice/verify");
  });

  it("the live-lesson relay", async () => {
    const { buyRelayHour } = await import("../live/call/useIceServers");
    reply = () =>
      Response.json({ iceServers: { urls: "turn:relay.test" }, expiresAt: 1 });
    expect(await buyRelayHour("id-token")).toEqual({
      iceServers: [{ urls: "turn:relay.test" }],
      expiresAt: 1,
    });
    expectAppCheck("/free/turn");
    // A purchase id, so a retry returns the hour already paid for (security audit, task 32).
    fetchMock.mockClear();
    await buyRelayHour("id-token", "purchase-123", "room-1");
    // And the lesson it's for: the Worker sells the relay only to someone in it.
    expect(JSON.parse(String(sentTo("/free/turn").body))).toEqual({
      requestId: "purchase-123",
      roomId: "room-1",
    });
  });
});
