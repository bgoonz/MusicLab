import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../sign-in/app-check", () => ({ appCheckHeaders: async () => ({}) }));
const { freeGenerator } = await import("./builds/generation");
const { isNetworkError } = await import("./builds/run-recovery");

// Free AI always lets Auto choose the model (Bryan, 9 December: "Everything should use the auto
// picker. Not just paid requests."); paid credits keep the person's own choice.
describe("free AI requests ask for Auto", () => {
  afterEach(() => vi.unstubAllGlobals());

  async function sent(payWith: "free" | "credits" | undefined, model?: string) {
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      const done = { type: "plan", plan: { reply: "ok" } };
      return new Response(`${JSON.stringify(done)}\n`, {
        headers: { "Content-Type": "application/x-ndjson" },
      });
    });
    const generator = freeGenerator(async () => "token");
    const request = {
      messages: [{ role: "user", content: "hi" }],
      payWith,
      ...(model ? { model } : {}),
    };
    await generator.plan!(
      request as never,
      () => {},
      new AbortController().signal,
      { runId: "run-12345678" },
    ).catch(() => {});
    return bodies[0];
  }

  it("free: autoModel even when a model was saved for a key or credits", async () => {
    expect(await sent("free", "moonshotai/kimi-k3")).toMatchObject({
      autoModel: true,
      runId: "run-12345678",
    });
  });

  it("no purse named (a fix that may be free or on credits): the chosen model stands", async () => {
    const body = await sent(undefined, "moonshotai/kimi-k3");
    expect(body).not.toHaveProperty("autoModel");
    expect(body).not.toHaveProperty("payWith");
  });

  it("credits: no autoModel added, so the chosen model stands", async () => {
    expect(await sent("credits", "moonshotai/kimi-k3")).not.toHaveProperty(
      "autoModel",
    );
  });
});

describe("a sign-in that can't be renewed offline", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("says the request wasn't sent, and is never waited for as if it ran", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    const failure = Object.assign(
      new Error("Firebase: Error (auth/network-request-failed)."),
      { code: "auth/network-request-failed" },
    );
    const generator = freeGenerator(() => Promise.reject(failure));
    const error: unknown = await generator
      .plan({} as never, () => {}, new AbortController().signal)
      .catch((e: unknown) => e);
    expect((error as Error).message).toMatch(/^The request didn't reach/);
    expect(isNetworkError(error)).toBe(false);
    expect(fetched).not.toHaveBeenCalled();
  });
});
