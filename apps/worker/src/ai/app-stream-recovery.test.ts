import { describe, expect, it } from "vitest";
import type { ChatModel, CompletionRequest } from "@practice-lab/generator";
import type { RunStatus } from "@practice-lab/protocol";
import { RUN_DEADLINE_MS } from "../app";
import { readConfig } from "../config";
import { RUN_TIMEOUT_MS } from "./store";
import { CreditLedger } from "../credits/ledger";
import { d1 } from "../test-d1";
import { TOOL_REPLY, setup } from "../test-app";

describe('a request survives its stream breaking (9 December: "Load failed" on iPhone)', () => {
  /** A model that answers after `ms`, or stops when its request is aborted. */
  const slowChat = (
    ms: number,
    calls: CompletionRequest[] = [],
  ): ChatModel => ({
    complete: (request) =>
      new Promise((resolve, reject) => {
        calls.push(request);
        const timer = setTimeout(
          () =>
            resolve({
              text: TOOL_REPLY,
              finishReason: "stop",
              usage: {
                model: request.model,
                promptTokens: 10,
                completionTokens: 20,
                cachedTokens: 0,
                cost: 0.1,
              },
            }),
          ms,
        );
        request.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
  });
  const runId = "run-0123456789abcdef";

  it("keeps building after the browser goes away, then hands over the tool", async () => {
    const pending: Promise<unknown>[] = [];
    const t = setup({
      chat: slowChat(30),
      waitUntil: (p) => void pending.push(p),
    });
    const response = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone", runId },
    });
    expect(response.status).toBe(200);
    // The phone drops the stream (Safari went to the background).
    await response.body!.cancel();
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "ann" })).json(),
    ).toMatchObject({ status: "running" });
    await Promise.all(pending);
    const done = (await (
      await t.request(`/free/run/${runId}`, { user: "ann" })
    ).json()) as RunStatus;
    expect(done).toMatchObject({ status: "done", paid: false, charged: false });
    expect(
      (done.event as { type: string; tool: { manifest: { title: string } } })
        .tool.manifest.title,
    ).toBe("Drone Lab");
    // It counted as the free build it was.
    expect((await t.status("ann")).used).toBe(1);
    // Only your own runs, and a run nobody started is unknown.
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "bob" })).json(),
    ).toEqual({ status: "unknown" });
    expect((await t.request("/free/run/x", { user: "ann" })).status).toBe(400);
  });

  it("still stops at once when a request without a run id loses its browser", async () => {
    const calls: CompletionRequest[] = [];
    const pending: Promise<unknown>[] = [];
    const t = setup({
      chat: slowChat(5_000, calls),
      waitUntil: (p) => void pending.push(p),
    });
    const response = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone" },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await response.body!.cancel();
    await Promise.all(pending);
    expect(calls[0]!.signal?.aborted).toBe(true);
  });

  it("charges a paid request that finished after its stream broke, and says so", async () => {
    const ledger = new CreditLedger(d1());
    const pending: Promise<unknown>[] = [];
    const t = setup({
      ledger,
      paidChat: slowChat(30),
      waitUntil: (p) => void pending.push(p),
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
      },
    });
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const response = await t.request("/free/generate", {
      user: "a",
      body: { mode: "create", prompt: "a drone", payWith: "credits", runId },
    });
    await response.body!.cancel();
    await Promise.all(pending);
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "a" })).json(),
    ).toMatchObject({ status: "done", paid: true, charged: true });
    expect((await ledger.balance("a")).balanceMicro).toBe(4_900_000);
  });

  it("cancels a run whose stream broke, and charges nothing", async () => {
    const ledger = new CreditLedger(d1());
    const pending: Promise<unknown>[] = [];
    const t = setup({
      ledger,
      paidChat: slowChat(60_000),
      waitUntil: (p) => void pending.push(p),
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
      },
    });
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const response = await t.request("/free/generate", {
      user: "a",
      body: { mode: "create", prompt: "a drone", payWith: "credits", runId },
    });
    await response.body!.cancel();
    expect(
      await (
        await t.request(`/free/run/${runId}/cancel`, { user: "a", body: {} })
      ).json(),
    ).toEqual({ cancelled: true });
    await Promise.all(pending);
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "a" })).json(),
    ).toMatchObject({ status: "failed", code: "cancelled", charged: false });
    expect((await ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  /** A paid and free app with $5 of credits for "a"; `during` happens inside the model call. */
  const cancellable = async (during: () => Promise<unknown>) => {
    const ledger = new CreditLedger(d1());
    const chat: ChatModel = {
      complete: async (request) => {
        await during();
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 10,
            completionTokens: 20,
            cachedTokens: 0,
            cost: 0.1,
          },
        };
      },
    };
    const t = setup({
      ledger,
      chat,
      paidChat: chat,
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
      },
    });
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const build = async (payWith: "free" | "credits") => {
      const response = await t.request("/free/generate", {
        user: "a",
        body: { mode: "create", prompt: "a drone", payWith, runId },
      });
      const text = await response.text();
      const run = await (
        await t.request(`/free/run/${runId}`, { user: "a" })
      ).json();
      return { text, run };
    };
    return { t, ledger, build };
  };

  it("a cancel in a build's last moment isn't charged or counted as a build (10-9)", async () => {
    for (const payWith of ["credits", "free"] as const) {
      const app = await cancellable(() =>
        app.t.store.cancelRunResult("a", runId),
      );
      const { text, run } = await app.build(payWith);
      expect(text, payWith).not.toContain('"type":"tool"');
      expect(run).toMatchObject({ status: "failed", code: "cancelled" });
      expect((await app.ledger.balance("a")).balanceMicro).toBe(5_000_000);
      expect((await app.t.store.usage("a")).builds).toBe(0);
    }
  });

  it("a cancel that arrives before the run starts stops it (10-9)", async () => {
    const app = await cancellable(
      () => new Promise((resolve) => setTimeout(resolve, 50)),
    );
    expect(
      await (
        await app.t.request(`/free/run/${runId}/cancel`, {
          user: "a",
          body: {},
        })
      ).json(),
    ).toEqual({ cancelled: true });
    const { run } = await app.build("credits");
    expect(run).toMatchObject({ status: "failed", code: "cancelled" });
    expect((await app.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  // Build reliability, "find where builds stop" (17 December): a run stranded by a Worker that was
  // stopped mid-run (a deploy, or the runtime ending the request) never reaches its settling code.
  it("reports a run the Worker never finished as failed, and frees the slot for the next build", async () => {
    let calls = 0;
    const t = setup({
      // The first call never answers and nothing settles it: the Worker was stopped.
      chat: {
        complete: (request) =>
          ++calls === 1
            ? new Promise(() => {})
            : Promise.resolve({
                text: TOOL_REPLY,
                finishReason: "stop",
                usage: {
                  model: request.model,
                  promptTokens: 10,
                  completionTokens: 20,
                  cachedTokens: 0,
                  cost: 0.1,
                },
              }),
      },
      // waitUntil's promise is dropped, as when the isolate goes away.
      waitUntil: () => {},
    });
    const start = new Date("2026-12-05T12:00:00Z").getTime();
    const response = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone", runId },
    });
    await response.body!.cancel();
    // Within the deadline it is still running; after it, the app is told it stopped.
    t.setClock(new Date(start + RUN_DEADLINE_MS));
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "ann" })).json(),
    ).toMatchObject({ status: "running" });
    t.setClock(new Date(start + RUN_DEADLINE_MS + 61_000));
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "ann" })).json(),
    ).toEqual({
      status: "failed",
      error: "The request stopped without finishing.",
      paid: false,
      charged: false,
    });
    // Once the reclaimer's timeout has passed, the next build isn't refused as busy.
    t.setClock(new Date(start + RUN_TIMEOUT_MS + 60_000));
    const next = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone", runId: "run-next-0123456789" },
    });
    expect(next.status).toBe(200);
    const text = await next.text();
    expect(text).toContain('"type":"tool"');
  });
});
