import { describe, expect, it, vi } from "vitest";
import type { ChatModel, CompletionRequest } from "@practice-lab/generator";
import type {
  GenerateEvent,
  RunStatus,
  WaitingBuild,
} from "@practice-lab/protocol";
import { readConfig } from "../config";
import { CreditLedger } from "../credits/ledger";
import { d1 } from "../test-d1";
import { TOOL_REPLY, setup } from "../test-app";
import { HOST_CHECK_MS, handOverTo } from "./build-host";
import { RUN_RESULT_KEEP_MS, WAITING_BUILD_KEEP_MS } from "./store";

/** Builds that outlive their page (docs/plans/ai-and-money/builds-outlive-the-page.md), on a stand-in for Durable Objects. */
const runId = "run-0123456789abcdef";
const KEEP = { label: "Built: a drone", review: false };
const FIVE_DOLLARS = 5_000_000;

/** A model that answers each call when `answer` is called; `calls` are the requests it got. */
function heldChat(
  cost = 0.1,
  reply: (nth: number) => string = () => TOOL_REPLY,
) {
  const calls: CompletionRequest[] = [];
  const waiting: (() => void)[] = [];
  const chat: ChatModel = {
    complete: (request) =>
      new Promise((resolve, reject) => {
        const nth = calls.push(request);
        waiting.push(() =>
          resolve({
            text: reply(nth),
            finishReason: "stop",
            usage: {
              model: request.model,
              promptTokens: 10,
              completionTokens: 20,
              cachedTokens: 0,
              cost,
            },
          }),
        );
        request.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        );
      }),
  };
  const asked = () => vi.waitFor(() => expect(calls.length).toBeGreaterThan(0));
  return {
    chat,
    calls,
    asked,
    answer: async () => {
      await asked();
      for (const go of waiting.splice(0)) go();
    },
  };
}

async function hosted(
  options: Parameters<typeof setup>[0] = {},
  { model = heldChat(), credit = FIVE_DOLLARS } = {},
) {
  const ledger = new CreditLedger(d1());
  await ledger.credit({
    uid: "ann",
    kind: "grant",
    amountMicro: credit,
    now: 1,
  });
  const t = setup({
    background: true,
    ledger,
    chat: model.chat,
    paidChat: model.chat,
    config: {
      billing: {
        ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
        live: true,
        holdUsd: 0.5,
        paidModels: ["openai/gpt-6.2-sol"],
        paidMaxTokens: 32_000,
      },
    },
    ...options,
  });
  const press = (more: object = {}, id = runId, replace = false) =>
    t.request("/free/generate", {
      user: "ann",
      replace,
      appCheck: true,
      body: {
        mode: "create",
        prompt: "a drone",
        runId: id,
        keep: KEEP,
        ...more,
      },
    });
  const get = async <T>(path: string) =>
    (await (await t.request(path, { user: "ann" })).json()) as T;
  return {
    ...t,
    model,
    ledger,
    press,
    run: (id = runId) => get<RunStatus>(`/free/run/${id}`),
    waiting: async () =>
      (await get<{ builds: WaitingBuild[] }>("/free/builds")).builds,
    post: (path: string) => t.request(path, { user: "ann", body: {} }),
    balance: async () => (await ledger.balance("ann")).balanceMicro,
    name: `ann:${runId}`,
  };
}
const eventsOf = async (response: Response) =>
  (await response.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as GenerateEvent);

describe("a build whose page may close", () => {
  it.each(["free", "credits"] as const)(
    "closed early, it finishes later, waits for any device, and is paid for once (%s)",
    async (payWith) => {
      const t = await hosted();
      const response = await t.press({ payWith });
      expect(response.status).toBe(200);
      await t.model.asked();
      await response.body!.cancel();
      // Any device sees that it is still going.
      expect(await t.waiting()).toEqual([
        expect.objectContaining({ runId, status: "running", mode: "create" }),
      ]);
      expect((await t.status("ann")).background).toEqual({
        on: true,
        waiting: 1,
      });
      await t.model.answer();
      await t.hosts.settled();
      expect(await t.waiting()).toEqual([
        expect.objectContaining({
          ...KEEP,
          runId,
          status: "done",
          paid: payWith === "credits",
        }),
      ]);
      expect(await t.run()).toMatchObject({
        status: "done",
        event: { type: "tool", tool: { manifest: { title: "Drone Lab" } } },
      });
      expect(t.model.calls).toHaveLength(1);
      expect(await t.balance()).toBe(
        payWith === "credits" ? FIVE_DOLLARS - 100_000 : FIVE_DOLLARS,
      );
      expect((await t.store.usage("ann")).builds).toBe(
        payWith === "free" ? 1 : 0,
      );
      // One app says it has it: nobody else is offered it, and a page that asks again hears it is saved.
      await t.post(`/free/run/${runId}/seen`);
      expect(await t.waiting()).toEqual([]);
      expect(await t.run()).toMatchObject({ status: "done", saved: true });
      expect((await t.status("ann")).background).toEqual({
        on: true,
        waiting: 0,
      });
    },
  );

  it("an open page is told it may close, and gets its progress and tool as before", async () => {
    const t = await hosted();
    const [response] = await Promise.all([t.press(), t.model.answer()]);
    const events = await eventsOf(response);
    expect(events[0]).toEqual({ type: "hosted" });
    expect(events.at(-1)).toMatchObject({ type: "tool" });
  });

  describe("what the AI is thinking", () => {
    const SOFT = "A soft pulse is easy to follow with the ear.";
    const SAID = `${SOFT} The system prompt says to be brief. <b>This is bold for the user.</b> `;

    it("reaches the open page and a page that comes back, filtered, and is gone when the build ends", async () => {
      const t = await hosted();
      const response = await t.press();
      await t.model.asked();
      expect((await t.run()).thinking).toBeUndefined();
      t.model.calls[0]!.onThinking!(SAID);
      const thought = { text: SOFT, lang: "en" };
      expect(await t.run()).toEqual({
        status: "running",
        paid: false,
        thinking: [thought],
      });
      // Nobody else's.
      expect(
        await (await t.request(`/free/run/${runId}`, { user: "bob" })).json(),
      ).toEqual({ status: "unknown" });
      expect(JSON.stringify([...t.hosts.storage(t.name)!])).not.toContain(
        "soft pulse",
      );
      await t.model.answer();
      const events = await eventsOf(response);
      await t.hosts.settled();
      expect(events.filter((event) => event.type === "thinking")).toEqual([
        { type: "thinking", ...thought },
      ]);
      expect(JSON.stringify(await t.run())).not.toContain("soft pulse");
      const kept = await t.store.runResult("ann", runId);
      expect(kept).toMatchObject({ status: "done" });
      expect(JSON.stringify(kept)).not.toContain("soft pulse");
      const held = await t.hosts.namespace
        .get(t.hosts.namespace.idFromName(t.name))
        .fetch(new Request("https://build-host/thinking"));
      expect(await held.json()).toEqual([]);
    });

    it("is off with one switch: not asked for, not sent, not offered", async () => {
      const shows = (value?: string) =>
        readConfig({ FIREBASE_PROJECT_ID: "p", SHOW_THINKING: value })
          .showThinking;
      expect(shows()).toBe(false);
      expect(shows("off")).toBe(false);
      expect(shows("on")).toBe(true);
      const offered = async (t: Awaited<ReturnType<typeof hosted>>) =>
        (await (await t.request("/free/offer")).json()) as object;
      expect(await offered(await hosted())).toHaveProperty("thinking", true);
      const t = await hosted({ config: { showThinking: false } });
      expect(await offered(t)).not.toHaveProperty("thinking");
      const response = await t.press();
      await t.model.asked();
      expect(t.model.calls[0]!.onThinking).toBeUndefined();
      await t.model.answer();
      const events = await eventsOf(response);
      expect(events.at(-1)).toMatchObject({ type: "tool" });
    });
  });

  it("the same request twice (two pages, a repeat) is one build", async () => {
    const t = await hosted();
    const first = await t.press({ payWith: "credits" });
    await t.model.asked();
    const again = await t.press({ payWith: "credits" });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: "already_started" });
    await Promise.all([first.text(), t.model.answer()]);
    await t.hosts.settled();
    // Not after it ended, either.
    expect((await t.press({ payWith: "credits" })).status).toBe(409);
    expect(t.model.calls).toHaveLength(1);
    expect(await t.balance()).toBe(FIVE_DOLLARS - 100_000);
  });

  it.each(["free", "credits"] as const)(
    "cancelled after the page closed, it stops at once and costs nothing (%s)",
    async (payWith) => {
      const t = await hosted();
      const response = await t.press({ payWith });
      await t.model.asked();
      await response.body!.cancel();
      const started = Date.now();
      expect(await (await t.post(`/free/run/${runId}/cancel`)).json()).toEqual({
        cancelled: true,
      });
      await t.hosts.settled();
      // Told, not found at its next look 5 seconds on.
      expect(Date.now() - started).toBeLessThan(3_000);
      expect(await t.run()).toMatchObject({
        status: "failed",
        code: "cancelled",
      });
      expect(await t.waiting()).toEqual([]);
      expect(await t.balance()).toBe(FIVE_DOLLARS);
      expect((await t.store.usage("ann")).builds).toBe(0);
    },
  );

  it("credits running short after the page closed: our free budget finishes it, once", async () => {
    const model = heldChat(0.35, (nth) =>
      nth === 1 ? "Here it is, without a file." : TOOL_REPLY,
    );
    const t = await hosted({}, { model, credit: 600_000 });
    const response = await t.press({ payWith: "credits" });
    await t.model.asked();
    await response.body!.cancel();
    await t.model.answer();
    await vi.waitFor(() => expect(t.model.calls).toHaveLength(2));
    await t.model.answer();
    await t.hosts.settled();
    expect(await t.waiting()).toEqual([
      expect.objectContaining({ runId, status: "done", paid: true }),
    ]);
    expect(await t.run()).toMatchObject({
      status: "done",
      event: { type: "tool", cost: { finishedFree: true } },
    });
    expect(await t.balance()).toBe(250_000);
    expect((await t.ledger.balance("ann")).reservedMicro).toBe(0);
    expect((await t.store.usage("ann")).builds).toBe(1);
  });

  it("credits running short after the page closed keep the draft, and it carries on from there", async () => {
    // $0.60 is held, and the first answer costs $0.35 without making a tool.
    const model = heldChat(0.35, (nth) =>
      nth === 1 ? "Here it is, without a file." : TOOL_REPLY,
    );
    const t = await hosted({}, { model, credit: 600_000 });
    // With no free build left to finish it.
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    const response = await t.press({ payWith: "credits" });
    await t.model.asked();
    await response.body!.cancel();
    await t.model.answer();
    await t.hosts.settled();
    expect(await t.waiting()).toEqual([
      expect.objectContaining({ status: "failed", code: "credits_short" }),
    ]);
    expect(await t.run()).toMatchObject({ resumable: true });
    expect(await t.balance()).toBe(250_000);
    expect((await t.ledger.balance("ann")).reservedMicro).toBe(0);

    await t.ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 600_000,
      now: 2,
    });
    const [carriedOn] = await Promise.all([
      t.press({ payWith: "credits", resume: runId }, "run-resumed-0123456789"),
      vi
        .waitFor(() => expect(t.model.calls).toHaveLength(2))
        .then(() => t.model.answer()),
    ]);
    expect((await eventsOf(carriedOn)).at(-1)).toMatchObject({ type: "tool" });
    expect(await t.balance()).toBe(500_000);
  });

  it.each(["free", "credits"] as const)(
    "dying half-way releases what it held, says so, and never builds again (%s)",
    async (payWith) => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      const t = await hosted();
      const response = await t.press({ payWith });
      await t.model.asked();
      await response.body!.cancel();
      const start = t.now();
      expect(t.hosts.alarms.get(t.name)).toBe(start + HOST_CHECK_MS);
      // While it runs, the alarm only looks.
      await t.hosts.ring(t.name);
      expect(await t.run()).toMatchObject({ status: "running" });
      t.hosts.restart(t.name);
      t.setClock(new Date(start + HOST_CHECK_MS));
      await t.hosts.ring(t.name);
      expect(await t.run()).toMatchObject({
        status: "failed",
        code: "interrupted",
        charged: false,
      });
      expect(await t.waiting()).toEqual([
        expect.objectContaining({ status: "failed", code: "interrupted" }),
      ]);
      expect((await t.ledger.balance("ann")).reservedMicro).toBe(0);
      expect(await t.balance()).toBe(FIVE_DOLLARS);
      expect((await t.store.usage("ann")).builds).toBe(0);
      expect(t.model.calls).toHaveLength(1);
      expect((await t.press({ payWith })).status).toBe(409);
      // The next build isn't in its way.
      const next = await t.press({ payWith }, "run-next-0123456789");
      expect(next.status).toBe(200);
      await vi.waitFor(() => expect(t.model.calls).toHaveLength(2));
      await next.body!.cancel();

      // The old object was still there after all, and finishes. Paid: charged once, and its tool waits.
      // Free: the slot is the next build's now, so it ends as one that was replaced.
      await t.model.answer();
      await t.hosts.settled();
      const paid = payWith === "credits";
      expect(await t.run()).toMatchObject(
        paid ? { status: "done" } : { status: "failed", code: "replaced" },
      );
      expect(await t.balance()).toBe(FIVE_DOLLARS - (paid ? 200_000 : 0));
      expect((await t.ledger.balance("ann")).reservedMicro).toBe(0);
      expect((await t.store.usage("ann")).builds).toBe(paid ? 0 : 1);
      log.mockRestore();
    },
  );

  it("a second build while one runs is refused, or replaces it when asked to", async () => {
    const t = await hosted();
    const first = await t.press();
    await t.model.asked();
    await first.body!.cancel();
    const second = "run-second-0123456789";
    const refused = await t.press({}, second);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ replaceable: true });
    // Refused, so nothing of it is left: the same run may be sent again.
    const replacing = await t.press({}, second, true);
    expect(replacing.status).toBe(200);
    await vi.waitFor(() => expect(t.model.calls).toHaveLength(2));
    await replacing.body!.cancel();
    await vi.waitFor(
      async () =>
        expect(await t.run()).toMatchObject({
          status: "failed",
          code: "replaced",
        }),
      { timeout: 8_000 },
    );
    await t.model.answer();
    await t.hosts.settled();
    // Only the second waits for an app, and only it is counted.
    expect((await t.waiting()).map((b) => b.runId)).toEqual([second]);
    expect((await t.store.usage("ann")).builds).toBe(1);
  }, 15_000);
});

describe("a build the monthly pool pays for", () => {
  const poolRows = async (t: Awaited<ReturnType<typeof hosted>>) =>
    (
      await t.db
        .prepare("SELECT cost_micro AS cost, ok, error FROM pool_runs")
        .bind()
        .all<{ cost: number | null; ok: number | null; error: string | null }>()
    ).results;
  const nothingElsePaid = async (t: Awaited<ReturnType<typeof hosted>>) => {
    expect(await t.balance()).toBe(FIVE_DOLLARS);
    expect((await t.ledger.balance("ann")).reservedMicro).toBe(0);
    expect((await t.store.usage("ann")).builds).toBe(0);
  };

  it("closed early, it finishes later, waits for any device, and only the pool pays, once", async () => {
    const pool = heldChat(0.5);
    const t = await hosted({ pool: { chat: pool.chat } });
    const response = await t.press();
    expect(response.status).toBe(200);
    await pool.asked();
    await response.body!.cancel();
    expect(await t.waiting()).toEqual([
      expect.objectContaining({ runId, status: "running", mode: "create" }),
    ]);
    expect((await t.press()).status).toBe(409);
    await pool.answer();
    await t.hosts.settled();
    expect(await t.waiting()).toEqual([
      expect.objectContaining({ ...KEEP, runId, status: "done", paid: false }),
    ]);
    expect(await t.run()).toMatchObject({
      status: "done",
      charged: false,
      event: { type: "tool", cost: { paid: false } },
    });
    expect(pool.calls).toHaveLength(1);
    expect(t.model.calls).toHaveLength(0);
    expect(await poolRows(t)).toEqual([{ cost: 500_000, ok: 1, error: null }]);
    await nothingElsePaid(t);
    expect(t.hosts.storage(t.name)!.get("run")).toBe("ended");
  });

  it("an open page is told it may close, and gets its tool", async () => {
    const pool = heldChat();
    const t = await hosted({ pool: { chat: pool.chat } });
    const [response] = await Promise.all([t.press(), pool.answer()]);
    const events = await eventsOf(response);
    expect(events[0]).toEqual({ type: "hosted" });
    expect(events.at(-1)).toMatchObject({ type: "tool" });
  });

  it("cancelled after the page closed, it stops at once", async () => {
    const pool = heldChat();
    const t = await hosted({ pool: { chat: pool.chat } });
    const response = await t.press();
    await pool.asked();
    await response.body!.cancel();
    const started = Date.now();
    await t.post(`/free/run/${runId}/cancel`);
    await t.hosts.settled();
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(await t.run()).toMatchObject({
      status: "failed",
      code: "cancelled",
    });
    expect(await t.waiting()).toEqual([]);
    expect(t.model.calls).toHaveLength(0);
    await nothingElsePaid(t);
  });

  it.each(["free", "credits"] as const)(
    "when the pool fails after the page closed, the account's own rules finish it, paid for once (%s)",
    async (payer) => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      let fail = () => {};
      const asked: CompletionRequest[] = [];
      const chat: ChatModel = {
        complete: (request) =>
          new Promise((_resolve, reject) => {
            asked.push(request);
            fail = () => reject(new Error("fetch failed"));
          }),
      };
      const t = await hosted({ pool: { chat } });
      // The pool only takes a build on credits that asks for no more than it gives.
      const response = await t.press(
        payer === "credits" ? { payWith: "credits", autoModel: true } : {},
      );
      await vi.waitFor(() => expect(asked).toHaveLength(1));
      await response.body!.cancel();
      const failing = setInterval(() => fail(), 5);
      await t.model.answer();
      clearInterval(failing);
      const more = setInterval(() => void t.model.answer(), 5);
      await t.hosts.settled();
      clearInterval(more);
      expect(await t.run()).toMatchObject({
        status: "done",
        event: { type: "tool" },
      });
      expect(await t.waiting()).toEqual([
        expect.objectContaining({ ...KEEP, runId, status: "done" }),
      ]);
      expect(await poolRows(t)).toEqual([expect.objectContaining({ ok: 0 })]);
      expect((await t.ledger.balance("ann")).reservedMicro).toBe(0);
      const spent = FIVE_DOLLARS - (await t.balance());
      expect(spent).toBe(
        payer === "credits" ? 100_000 * t.model.calls.length : 0,
      );
      expect((await t.store.usage("ann")).builds).toBe(
        payer === "free" ? 1 : 0,
      );
      expect(t.hosts.storage(t.name)!.get("run")).toBe("ended");
      log.mockRestore();
    },
  );

  it("dying half-way says so, never builds again, and goes on counting in full in the pool", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const pool = heldChat();
    const t = await hosted({ pool: { chat: pool.chat } });
    const response = await t.press();
    await pool.asked();
    await response.body!.cancel();
    t.hosts.restart(t.name);
    t.setClock(new Date(t.now() + HOST_CHECK_MS));
    await t.hosts.ring(t.name);
    expect(await t.run()).toMatchObject({
      status: "failed",
      code: "interrupted",
      charged: false,
    });
    expect(await poolRows(t)).toEqual([{ cost: null, ok: null, error: null }]);
    expect(pool.calls).toHaveLength(1);
    expect((await t.press()).status).toBe(409);
    await nothingElsePaid(t);
    log.mockRestore();
  });

  it("without an account it runs as it did: not handed over, not listed, and never told it may close", async () => {
    const pool = heldChat();
    const t = await hosted({ pool: { chat: pool.chat } });
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const ask = (path: string, body?: object) =>
      t.request(path, { appCheck: true, ...(body ? { body } : {}) });
    const [response] = await Promise.all([
      ask("/free/generate", {
        mode: "create",
        prompt: "a drone",
        device: "browser-0000000001",
        runId: id,
        keep: KEEP,
      }),
      pool.answer(),
    ]);
    const events = await eventsOf(response);
    expect(events.map((e) => e.type)).not.toContain("hosted");
    expect(events.at(-1)).toMatchObject({ type: "tool" });
    expect(t.hosts.alarms.size).toBe(0);
    const { results } = await t.db
      .prepare("SELECT uid, keep FROM run_results")
      .bind()
      .all();
    expect(results).toEqual([{ uid: "visitor", keep: null }]);
    expect((await ask("/free/builds")).status).toBe(401);
    // Nobody can mark or hide it either.
    await ask(`/free/run/${id}/seen`, {});
    const kept = (await (await ask(`/free/run/${id}`)).json()) as RunStatus;
    expect(kept).toMatchObject({ status: "done" });
    expect(kept).not.toHaveProperty("saved");
  });
});

describe("the setting and what is left behind", () => {
  it("off, or for staff only, builds run as they did", async () => {
    const namespace = {
      idFromName: (name: string) => name,
      get: () => ({ fetch: async () => new Response() }),
    };
    const on = (who: string, uid: string) =>
      handOverTo(namespace, who, ["bry"], {} as never).on(uid);
    expect([on("off", "bry"), on("", "bry"), on("true", "bry")]).toEqual([
      false,
      false,
      false,
    ]);
    expect([on("staff", "bry"), on("staff", "ann")]).toEqual([true, false]);
    expect(on("everyone", "ann")).toBe(true);
    // Nobody could find a build again that was made without an account.
    expect(on("everyone", "")).toBe(false);

    const t = await hosted({ background: false });
    const [response] = await Promise.all([t.press(), t.model.answer()]);
    const events = await eventsOf(response);
    expect(events.map((e) => e.type)).not.toContain("hosted");
    expect(await t.waiting()).toEqual([]);
    expect((await t.status("ann")).background).toBeUndefined();
  });

  it("a build that can't be handed over runs here, unless it had already begun", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const namespace = {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async () => {
          throw new Error("over the daily limit");
        },
      }),
    };
    const t = await hosted();
    const over = handOverTo(namespace, "everyone", [], t.store);
    const request = new Request("https://worker.example/free/generate");
    expect(await over.build("ann", runId, request)).toBeNull();
    await t.store.cancelRunResult("ann", runId);
    expect(await over.build("ann", runId, request)).toBeNull();
    await t.store.startRunResult("ann", "run-begun-0123456789", true, t.now());
    await expect(
      over.build("ann", "run-begun-0123456789", request),
    ).rejects.toThrow("daily limit");
    vi.restoreAllMocks();
  });

  it("a tool waits 30 days, a failure one, and a deleted account leaves nothing", async () => {
    const t = await hosted();
    const at = t.now();
    const keep = JSON.stringify({ ...KEEP, mode: "create" });
    await t.store.startRunResult("ann", "run-a-0123456789", false, at, keep);
    await t.store.finishRunResult(
      "ann",
      "run-a-0123456789",
      { ok: true, result: "{}" },
      at,
    );
    expect(await t.store.countWaitingBuilds("ann", at)).toBe(1);
    expect(
      await t.store.countWaitingBuilds("ann", at + 2 * RUN_RESULT_KEEP_MS),
    ).toBe(1);
    await t.store.sweepRunResults(at + WAITING_BUILD_KEEP_MS - 1);
    expect(await t.run("run-a-0123456789")).toMatchObject({ status: "done" });
    await t.store.sweepRunResults(at + WAITING_BUILD_KEEP_MS + 1);
    expect(await t.run("run-a-0123456789")).toEqual({ status: "unknown" });

    // One an app has goes after a day.
    await t.store.startRunResult("ann", "run-c-0123456789", false, at, keep);
    await t.store.finishRunResult(
      "ann",
      "run-c-0123456789",
      { ok: true, result: "{}" },
      at,
    );
    await t.store.seenRunResult("ann", "run-c-0123456789", at);
    await t.store.sweepRunResults(at + RUN_RESULT_KEEP_MS);
    expect(await t.run("run-c-0123456789")).toMatchObject({ saved: true });
    await t.store.sweepRunResults(at + RUN_RESULT_KEEP_MS + 1);
    expect(await t.run("run-c-0123456789")).toEqual({ status: "unknown" });

    await t.store.startRunResult("ann", "run-b-0123456789", false, at, keep);
    await t.store.interruptRunResult("ann", "run-b-0123456789", "x", at);
    expect(await t.store.countWaitingBuilds("ann", at)).toBe(1);
    expect(
      await t.store.countWaitingBuilds("ann", at + RUN_RESULT_KEEP_MS + 1),
    ).toBe(0);
    await t.store.forgetRunResults("ann");
    expect(await t.run("run-b-0123456789")).toEqual({ status: "unknown" });

    // The account went while one was still going: what it makes waits for nobody.
    await t.store.startRunResult("ann", "run-d-0123456789", false, at, keep);
    await t.store.forgetRunResults("ann");
    await t.store.finishRunResult(
      "ann",
      "run-d-0123456789",
      { ok: true, result: "{}" },
      at,
    );
    expect(await t.store.countWaitingBuilds("ann", at)).toBe(0);
    await t.store.sweepRunResults(at + RUN_RESULT_KEEP_MS + 1);
    expect(await t.run("run-d-0123456789")).toEqual({ status: "unknown" });
  });

  it("the used run id is forgotten a day after the build", async () => {
    const t = await hosted();
    const [response] = await Promise.all([t.press(), t.model.answer()]);
    await response.text();
    await t.hosts.settled();
    expect(t.hosts.storage(t.name)!.get("run")).toBe("ended");
    expect(t.hosts.alarms.get(t.name)).toBe(t.now() + RUN_RESULT_KEEP_MS);
    await t.hosts.ring(t.name);
    expect(t.hosts.storage(t.name)!.size).toBe(0);
  });
});
