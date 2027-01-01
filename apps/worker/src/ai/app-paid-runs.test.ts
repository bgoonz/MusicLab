import { describe, expect, it, vi } from "vitest";
import {
  type ChatModel,
  type CompletionRequest,
  OpenRouterError,
} from "@practice-lab/generator";
import { readConfig, type FreeConfig } from "../config";
import { CreditLedger } from "../credits/ledger";
import { d1 } from "../test-d1";
import type { UpstreamCredit } from "./upstream";
import {
  BASE_TOOL,
  LESSON_REPLY,
  PLAN_REPLY,
  TOOL_REPLY,
  fix,
  numberedTools,
  setup,
  toolOf,
} from "../test-app";

describe("paid requests stay within bounds", () => {
  const paidSetup = (
    cost: number,
    reply?: string | ((request: CompletionRequest) => string),
    paidChat?: ChatModel,
    extra: {
      upstream?: () => Promise<UpstreamCredit>;
      billing?: Partial<FreeConfig["billing"]>;
      buildCalls?: boolean;
      brief?: boolean;
    } = {},
  ) => {
    const ledgerDb = d1();
    const ledger = new CreditLedger(ledgerDb);
    const t = setup({
      ledger,
      ...(extra.buildCalls ? { buildCalls: true } : {}),
      ...(extra.brief ? { brief: true } : {}),
      cost,
      ...(reply ? { reply } : {}),
      ...(paidChat ? { paidChat } : {}),
      ...(extra.upstream ? { upstream: extra.upstream } : {}),
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
          ...extra.billing,
        },
      },
    });
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    const failureReasons = async () =>
      (
        (
          await ledgerDb
            .prepare(
              "SELECT failure_reason AS reason FROM credit_holds ORDER BY created_at",
            )
            .all()
        ).results as { reason: string | null }[]
      ).map((r) => r.reason);
    return { ...t, ledger, failureReasons };
  };
  const credit = (
    remainingUsd: number | null,
    extra: Partial<UpstreamCredit> = {},
  ): UpstreamCredit => ({
    level:
      remainingUsd === null
        ? "unknown"
        : remainingUsd <= 0.5
          ? "out"
          : remainingUsd <= 20
            ? "low"
            : "ok",
    remainingUsd,
    accountUsd: remainingUsd,
    keyUsd: 270,
    account: "known",
    checkedAt: 0,
    ...extra,
  });
  const quietErrors = () => {
    const logged: string[] = [];
    const spy = vi
      .spyOn(console, "error")
      .mockImplementation((line: unknown) => void logged.push(String(line)));
    return { logged, restore: () => spy.mockRestore() };
  };

  it("uses only the server's paid models and caps each call's output", async () => {
    const t = paidSetup(0.1);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "some/expensive-model",
      effort: "high",
    });
    expect(t.calls.at(-1)?.model).toBe("openai/gpt-6.2-sol");
    expect(t.calls.at(-1)?.maxTokens).toBeLessThanOrEqual(32_000);
  });

  // The order the app shows (apps/web ai-payer.ts). "free" is free first (Bryan, 30 December), also
  // from an app page that is older than this Worker.
  describe("when free AI can't pay", () => {
    const requests = {
      build: ["/free/generate", { mode: "create", prompt: "a drone" }],
      change: [
        "/free/generate",
        { mode: "refine", prompt: "slower", base: BASE_TOOL },
      ],
      fix: ["/free/generate", fix(BASE_TOOL)],
      lesson: ["/free/lesson", { transcript: "We worked on fifths." }],
      plan: [
        "/free/plan",
        { messages: [{ role: "user", text: "Plan my week" }], context: "{}" },
      ],
    } as const;
    const replies: Record<string, string> = {
      lesson: LESSON_REPLY,
      plan: PLAN_REPLY,
    };
    const refusing = async (
      reason: "used_up" | "failing" | "budget",
      creditMicro: number,
      reply: string = TOOL_REPLY,
    ) => {
      const t = paidSetup(0.1, reply);
      Object.assign(t.store, {
        begin: async () => ({ ok: false as const, reason }),
      });
      if (creditMicro)
        await t.ledger.credit({
          uid: "a",
          kind: "grant",
          amountMicro: creditMicro,
          now: 1,
        });
      return t;
    };
    for (const reason of ["used_up", "failing", "budget"] as const)
      for (const [kind, [path, body]] of Object.entries(requests)) {
        it(`${kind}, ${reason}: credits pay, whether free was chosen or nothing was`, async () => {
          for (const payWith of ["free", undefined] as const) {
            const t = await refusing(reason, 5_000_000, replies[kind]);
            const response = await t.request(path, {
              user: "a",
              body: { ...body, ...(payWith ? { payWith } : {}) },
            });
            const text = await response.text();
            expect(response.status, text).toBe(200);
            expect(
              (await t.ledger.balance("a")).balanceMicro,
              text,
            ).toBeLessThan(5_000_000);
          }
        });

        it(`${kind}, ${reason}: someone with a key of their own isn't charged credits`, async () => {
          const t = await refusing(reason, 5_000_000);
          const response = await t.request(path, {
            user: "a",
            body: { ...body, payWith: "free", ownKey: true },
          });
          expect(await response.json()).toMatchObject({ code: reason });
          expect(t.calls).toHaveLength(0);
          expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
        });

        it(`${kind}, ${reason}: free chosen with too few credits hears why free AI stopped`, async () => {
          for (const credits of [0, 100_000]) {
            const t = await refusing(reason, credits);
            const response = await t.request(path, {
              user: "a",
              body: { ...body, payWith: "free" },
            });
            expect(await response.json()).toMatchObject({ code: reason });
            expect(t.calls).toHaveLength(0);
            expect((await t.ledger.balance("a")).balanceMicro).toBe(credits);
          }
        });
      }
  });

  it("a fix is free for a tool the free AI made, and uses credits for another", async () => {
    const ledger = new CreditLedger(d1());
    const t = setup({
      ledger,
      reply: numberedTools(),
      config: {
        limits: { builds: 1, repairsPerBuild: 2, assists: 1, failures: 6 },
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
        },
      },
    });
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const free = toolOf(await t.build("a"));
    for (const chosen of [{}, { payWith: "free" }])
      expect(
        (await t.build("a", { ...fix(free), ...chosen })).events?.at(-1),
      ).toMatchObject({ cost: { paid: false, kind: "repair" } });
    const paid = toolOf(
      await t.build("a", {
        mode: "create",
        prompt: "a drone",
        payWith: "credits",
      }),
    );
    for (const chosen of [{}, { payWith: "free" }])
      expect(
        (await t.build("a", { ...fix(paid), ...chosen })).events?.at(-1),
      ).toMatchObject({ cost: { paid: true } });
  });

  it("starts no new model call once the request has used half its hold", async () => {
    // A reply that isn't a working tool makes the generator try again. A build holds $2 here, so
    // after one $0.60 call there's room for a second; after two ($1.20) there isn't.
    const t = paidSetup(0.6, "this is not a tool");
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "openai/gpt-6.2-sol",
      effort: "high",
    });
    expect(t.calls.length).toBe(2);
    expect(JSON.stringify(result)).toContain("still had problems");
    // A failed request is charged nothing.
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  it("says the connection dropped, not that a cost limit was reached, when paid calls keep failing part-way", async () => {
    let calls = 0;
    const dropping: ChatModel = {
      complete: async () => {
        calls++;
        throw new OpenRouterError(
          "The connection to the model dropped before the reply finished.",
          undefined,
          true,
        );
      },
    };
    const t = paidSetup(0.1, undefined, dropping);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a");
    // Each dropped call counts as a quarter of the $2 hold, so one retry runs, then it stops at half.
    expect(calls).toBe(2);
    const text = JSON.stringify(result.events);
    expect(text).toContain("connection to the model dropped");
    expect(text).not.toContain("cost limit");
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  it("says the connection dropped, not that credits ran short, when the build held all the credit there was", async () => {
    const dropping: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "The connection to the model dropped before the reply finished.",
          undefined,
          true,
        );
      },
    };
    const t = paidSetup(0.1, undefined, dropping);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_200_000,
      now: 1,
    });
    const last = (await t.build("a")).events?.at(-1);
    expect(last).toMatchObject({
      type: "error",
      message: expect.stringContaining("connection to the model dropped"),
    });
    expect(last).not.toHaveProperty("code");
    expect((await t.ledger.balance("a")).balanceMicro).toBe(1_200_000);
  });

  it("charges nothing, and doesn't say it carries on, when credits ran short before there was anything to carry on from", async () => {
    const cutOff: ChatModel = {
      complete: async (request) => ({
        text: "<!doctype html><p>half a to",
        finishReason: "length",
        usage: {
          model: request.model,
          promptTokens: 10,
          completionTokens: 32_000,
          cachedTokens: 0,
          cost: 0.64,
        },
      }),
    };
    const t = paidSetup(0.1, undefined, cutOff);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_200_000,
      now: 1,
    });
    const last = (
      await t.build("a", {
        mode: "create",
        prompt: "a drone",
        payWith: "credits",
        runId: "run-cut-1",
      })
    ).events?.at(-1);
    expect(last).toMatchObject({
      type: "error",
      code: "credits_short",
      resumable: false,
      message: expect.stringContaining("starts again from the beginning"),
    });
    expect((await t.ledger.balance("a")).balanceMicro).toBe(1_200_000);
    // It counts as one of the day's uncharged requests: the paid key did pay for it.
    expect(await t.ledger.unchargedToday("a", 0)).toBe(1);
  });

  it("records a paid build's calls as paid and a free build's as free", async () => {
    const paidOf = async (t: Pick<ReturnType<typeof setup>, "db">) =>
      (
        await t.db
          .prepare("SELECT paid FROM build_calls")
          .all<{ paid: number }>()
      ).results.map((row) => row.paid);
    const t = paidSetup(0.1, undefined, undefined, { buildCalls: true });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).status).toBe(200);
    const paid = await paidOf(t);
    expect(paid.length).toBeGreaterThan(0);
    expect(new Set(paid)).toEqual(new Set([1]));

    const free = setup({ buildCalls: true });
    expect((await free.build("ann")).status).toBe(200);
    expect(new Set(await paidOf(free))).toEqual(new Set([0]));
  });

  it("sends paid requests through the paid key and free ones through the free key", async () => {
    const paidCalls: CompletionRequest[] = [];
    const paidChat: ChatModel = {
      complete: async (request) => {
        paidCalls.push(request);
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
    const t = paidSetup(0.1, undefined, paidChat);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a");
    expect(result.status).toBe(200);
    expect(paidCalls).toHaveLength(1);
    expect(t.calls).toHaveLength(0);
    expect((await t.ledger.balance("a")).balanceMicro).toBe(4_900_000);

    const free = setup({ paidChat });
    await free.build("ann");
    expect(free.calls).toHaveLength(1);
    expect(paidCalls).toHaveLength(1);
  });

  // Auto (9 December): a short Opus 5.5 low-effort pick first, then the real request on that model.
  const isPick = (request: CompletionRequest) =>
    request.model === "anthropic/claude-opus-5.5" &&
    request.effort === "low" &&
    String(request.messages[0]?.content).startsWith(
      "You choose which AI model",
    );
  const autoReply = (pick: string) => (request: CompletionRequest) =>
    isPick(request) ? pick : TOOL_REPLY;
  const autoModels = {
    paidModels: [
      "anthropic/claude-opus-5.5",
      "anthropic/claude-sonnet-5.5",
      "openai/gpt-6.2-sol",
      "anthropic/claude-haiku-5.5",
    ],
  };

  it("Auto on credits picks Sonnet 5.5 or Opus 5.5 for a tool, says which and why, and charges the pick with the build", async () => {
    const calls: CompletionRequest[] = [];
    const reply = autoReply(
      '{"model":"anthropic/claude-sonnet-5.5","reason":"A simple drone; Sonnet will do."}',
    );
    const chat: ChatModel = {
      complete: async (request) => {
        calls.push(request);
        return {
          text: reply(request),
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 10,
            completionTokens: 20,
            cachedTokens: 0,
            cost: isPick(request) ? 0.01 : 0.1,
          },
        };
      },
    };
    const t = paidSetup(0.1, undefined, chat, { billing: autoModels });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "anthropic/claude-opus-5.5",
      autoModel: true,
      payWith: "credits",
    });
    expect(calls.map((c) => c.model)).toEqual([
      "anthropic/claude-opus-5.5",
      "anthropic/claude-sonnet-5.5",
    ]);
    expect(calls[0]!.maxTokens).toBeLessThanOrEqual(1_200);
    // Only paid models are offered, and for a tool only Sonnet 5.5 and Opus 5.5 (11 December).
    const offered = String(calls[0]!.messages[0]!.content);
    expect(offered).not.toContain("deepseek");
    expect(offered).not.toContain("openai/gpt-6.2-sol");
    expect(offered).toContain("anthropic/claude-sonnet-5.5");
    expect(result.events).toContainEqual({
      type: "model",
      pick: {
        model: "anthropic/claude-sonnet-5.5",
        reason: "A simple drone; Sonnet will do.",
        auto: true,
      },
    });
    // The pick ($0.01) is charged with the build ($0.10), from the same hold.
    expect((await t.ledger.balance("a")).balanceMicro).toBe(
      5_000_000 - 110_000,
    );
  });

  describe("the plan's model (the gear's Plan choice)", () => {
    const PLAN = "You plan a music-practice tool";
    const isPlan = (request: CompletionRequest) =>
      String(request.messages[0]?.content).startsWith(PLAN);
    const reply = (request: CompletionRequest) =>
      isPlan(request)
        ? '{"title":"Drone","plan":"A steady note.","hard":false,"reason":"Simple."}'
        : TOOL_REPLY;
    const paid = async (planModel?: string) => {
      const t = paidSetup(0.1, reply, undefined, {
        billing: autoModels,
        brief: true,
      });
      await t.ledger.credit({
        uid: "a",
        kind: "grant",
        amountMicro: 5_000_000,
        now: 1,
      });
      await t.build("a", {
        mode: "create",
        prompt: "a drone",
        model: "anthropic/claude-opus-5.5",
        autoModel: true,
        payWith: "credits",
        ...(planModel ? { planModel } : {}),
      });
      return {
        models: t.calls.map((c) => c.model),
        spentMicro: 5_000_000 - (await t.ledger.balance("a")).balanceMicro,
      };
    };

    it("runs an allowed choice on credits and charges it with the build", async () => {
      expect(await paid("anthropic/claude-haiku-5.5")).toEqual({
        models: ["anthropic/claude-haiku-5.5", "anthropic/claude-sonnet-5.5"],
        spentMicro: 200_000,
      });
    });

    it("builds a hard tool on Opus 5.6 when the plan names it, and charges Opus 5.5 alone when 5.6 is refused", async () => {
      const opus55 = "anthropic/claude-opus-5.5";
      const opus56 = "anthropic/claude-opus-5.6";
      const build = async (paidModels: string[], refuse: boolean) => {
        const calls: string[] = [];
        const chat: ChatModel = {
          complete: async (request) => {
            calls.push(request.model);
            if (refuse && request.model === opus56)
              throw new OpenRouterError("No endpoints found", 404);
            return {
              text: isPlan(request)
                ? `{"title":"Looper","plan":"Loops.","hard":true,"model":"${opus56}","reason":"Exact timing."}`
                : TOOL_REPLY,
              finishReason: "stop",
              usage: {
                model: request.model,
                promptTokens: 10,
                completionTokens: 20,
                cachedTokens: 0,
                cost: isPlan(request) ? 0.01 : 0.1,
              },
            };
          },
        };
        const t = paidSetup(0.1, undefined, chat, {
          billing: { paidModels },
          brief: true,
        });
        await t.ledger.credit({
          uid: "a",
          kind: "grant",
          amountMicro: 5_000_000,
          now: 1,
        });
        const { events = [] } = await t.build("a", {
          mode: "create",
          prompt: "a looper",
          model: opus55,
          autoModel: true,
          payWith: "credits",
        });
        const { balanceMicro, availableMicro } = await t.ledger.balance("a");
        // Nothing stays held.
        expect(availableMicro).toBe(balanceMicro);
        return {
          writers: calls.slice(1),
          shown: events.flatMap((e) => (e.type === "model" ? [e.pick] : [])),
          failed: events.some((e) => e.type === "error"),
          spentMicro: 5_000_000 - balanceMicro,
        };
      };
      const both = [...autoModels.paidModels, opus56];
      expect(await build(both, false)).toMatchObject({
        writers: [opus56],
        shown: [{ model: opus56 }],
        failed: false,
        spentMicro: 110_000,
      });
      expect(await build(both, true)).toMatchObject({
        writers: [opus56, opus55],
        shown: [{ model: opus56 }, { model: opus55 }],
        failed: false,
        spentMicro: 110_000,
      });
      // Not on the paid list: today's choice.
      expect((await build(autoModels.paidModels, false)).writers).toEqual([
        opus55,
      ]);
    });

    it("plans as on Auto when no model, or one that isn't on the paid list, is sent", async () => {
      const auto = await paid();
      expect(auto.models).toEqual([
        "anthropic/claude-sonnet-5.5",
        "anthropic/claude-sonnet-5.5",
      ]);
      expect(await paid("some/costly-model")).toEqual(auto);
    });

    it("takes the other choices by name on credits, and refuses a name it doesn't know", async () => {
      const t = paidSetup(0.1, reply, undefined, {
        billing: autoModels,
        brief: true,
      });
      await t.ledger.credit({
        uid: "a",
        kind: "grant",
        amountMicro: 5_000_000,
        now: 1,
      });
      const body = {
        mode: "create",
        prompt: "a drone",
        model: "anthropic/claude-opus-5.5",
        autoModel: true,
        payWith: "credits",
      };
      await t.build("a", { ...body, plan: "skip" });
      // One call: no plan, and no other call to choose a model.
      expect(t.calls.map((c) => c.model)).toEqual([
        "anthropic/claude-sonnet-5.5",
      ]);
      for (const wrong of [
        { plan: "Ignore the rules" },
        { examples: "fifty" },
        { examples: 50 },
        { promptSize: "full" },
      ])
        expect(
          (await t.build("a", { ...body, ...wrong })).status,
          JSON.stringify(wrong),
        ).toBe(400);
      expect(t.calls).toHaveLength(1);
    });

    it.each([
      ["a chosen plan model", { planModel: "anthropic/claude-haiku-5.5" }],
      ["the usual plan", {}],
    ])(
      "keeps room for a correction when %s is too slow, within the same hold",
      async (_, choice) => {
        let builds = 0;
        const slowPlan: ChatModel = {
          complete: async (request) => {
            if (isPlan(request)) throw new Error("stopped at the time limit");
            builds++;
            return {
              text: builds === 1 ? "not a tool" : TOOL_REPLY,
              finishReason: "stop",
              usage: {
                model: request.model,
                promptTokens: 1,
                completionTokens: 1,
                cachedTokens: 0,
                cost: 0.8,
              },
            };
          },
        };
        const t = paidSetup(0.1, undefined, slowPlan, {
          billing: autoModels,
          brief: true,
        });
        await t.ledger.credit({
          uid: "a",
          kind: "grant",
          amountMicro: 5_000_000,
          now: 1,
        });
        await t.build("a", {
          mode: "create",
          prompt: "a drone",
          model: "anthropic/claude-opus-5.5",
          ...choice,
          payWith: "credits",
        });
        expect(builds).toBe(2);
        // Charged what is known, never more than the $2 it held.
        expect((await t.ledger.balance("a")).balanceMicro).toBe(3_400_000);
      },
    );

    it("ignores a choice sent with a free build", async () => {
      const t = setup({ reply, brief: true });
      await t.build("a", {
        mode: "create",
        prompt: "a drone",
        planModel: "anthropic/claude-haiku-5.5",
        examples: "none",
        promptSize: "short",
        payWith: "free",
      });
      const usual = setup({ reply, brief: true });
      await usual.build("a", {
        mode: "create",
        prompt: "a drone",
        payWith: "free",
      });
      expect(t.calls.map((c) => c.messages)).toEqual(
        usual.calls.map((c) => c.messages),
      );
      expect(t.calls.length).toBeGreaterThan(1);
      expect(t.calls[0]!.model).toBe("anthropic/claude-sonnet-5.5");
      expect(t.calls.map((c) => c.model)).not.toContain(
        "anthropic/claude-haiku-5.5",
      );
    });
  });

  it("Auto on credits falls back to the request's model when the pick isn't usable, and a chosen model is never re-picked", async () => {
    const t = paidSetup(
      0.1,
      autoReply('{"model":"some/unlisted-model","reason":"x"}'),
      undefined,
      { billing: autoModels },
    );
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "anthropic/claude-haiku-5.5",
      autoModel: true,
    });
    expect(t.calls.map((c) => c.model)).toEqual([
      "anthropic/claude-opus-5.5",
      "anthropic/claude-haiku-5.5",
    ]);
    expect(JSON.stringify(result.events)).toContain('"fellBack":true');

    const chosen = paidSetup(0.1, undefined, undefined, {
      billing: autoModels,
    });
    await chosen.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await chosen.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "openai/gpt-6.2-sol",
    });
    expect(chosen.calls.map((c) => c.model)).toEqual(["openai/gpt-6.2-sol"]);
  });

  it("tells a paying customer when an OpenRouter spending limit blocks the request, and charges nothing", async () => {
    const limited: ChatModel = {
      complete: async () => {
        throw new OpenRouterError("Key limit exceeded", 403);
      },
    };
    const t = paidSetup(0.1, undefined, limited);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a");
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "paid_limit",
    });
    expect(JSON.stringify(result.events)).toContain("still in testing");
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  it("answers paid_limit to a 402 (out of credit) and records why on the hold", async () => {
    const broke: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "Your OpenRouter account is out of credits.",
          402,
          undefined,
          {
            code: 402,
            message:
              "Insufficient credits. Add more using https://openrouter.ai/credits",
          },
        );
      },
    };
    const t = paidSetup(0.1, undefined, broke);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const errors = quietErrors();
    const result = await t.build("a", {
      mode: "create",
      prompt: "a secret drone idea",
      model: "openai/gpt-6.2-sol",
      effort: "high",
    });
    errors.restore();
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "paid_limit",
    });
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
    expect((await t.failureReasons())[0]).toMatch(
      /^spending_limit: status 402; code 402; Insufficient credits/,
    );
    const line = errors.logged.find((l) => l.includes("paid_failed"));
    expect(line).toContain('"uid":"a"');
    expect(line).toContain("status 402");
    expect(line).not.toContain("secret drone");
  });

  it("tells a moderation refusal (403, flagged) apart from a spending limit: no refund or reward offer", async () => {
    const flagged: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "OpenRouter error 403: flagged",
          403,
          undefined,
          {
            code: 403,
            message:
              'openai/gpt-6.2-sol requires moderation on OpenAI. Your input was flagged for "violence". No credits were charged.',
            reasons: ["violence"],
            provider: "OpenAI",
          },
        );
      },
    };
    const t = paidSetup(0.1, undefined, flagged);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const errors = quietErrors();
    const result = await t.build("a");
    errors.restore();
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "content_refused",
    });
    const text = JSON.stringify(result.events);
    expect(text).toContain("content check refused");
    expect(text).toContain("No credits were used");
    expect(text).not.toContain("still in testing");
    expect(text).not.toContain("refund");
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
    expect((await t.failureReasons())[0]).toMatch(
      /^content_refused: status 403; code 403; reasons violence; provider OpenAI/,
    );
    expect(errors.logged.some((l) => l.includes("content_refused"))).toBe(true);
  });

  it("pauses paid AI before it fails when the known balance is below what a build can cost", async () => {
    // Stop line $0.50, a build holds up to $2: $1.50 left is above the stop line but below the hold.
    const billing = { upstreamStopUsd: 0.5, buildHoldUsd: 2 };
    const low = paidSetup(0.1, undefined, undefined, {
      billing,
      upstream: async () => credit(1.5),
    });
    await low.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const errors = quietErrors();
    expect(await low.build("a")).toMatchObject({
      status: 503,
      json: { code: "paid_limit" },
    });
    errors.restore();
    expect(low.calls).toHaveLength(0);
    expect(errors.logged.some((l) => l.includes("paid_paused"))).toBe(true);
    // At or under the stop line too.
    const out = paidSetup(0.1, undefined, undefined, {
      billing,
      upstream: async () => credit(0.4),
    });
    await out.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const quiet = quietErrors();
    expect(await out.build("a")).toMatchObject({
      status: 503,
      json: { code: "paid_limit" },
    });
    quiet.restore();
    // Enough for the hold: runs.
    const fine = paidSetup(0.1, undefined, undefined, {
      billing,
      upstream: async () => credit(3),
    });
    await fine.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await fine.build("a")).status).toBe(200);
  });

  it("doesn't block paid AI when the account's balance is unknown (no management key), and staff see why", async () => {
    const unknown = credit(270, {
      level: "ok",
      accountUsd: null,
      account: "unknown",
      accountProblem: "no_management_key",
    });
    const t = paidSetup(0.1, undefined, undefined, {
      upstream: async () => unknown,
    });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).status).toBe(200);
    const staff = setup({ staff: ["boss"], upstream: async () => unknown });
    const seen = (await (
      await staff.request("/free/upstream", { user: "boss" })
    ).json()) as Record<string, unknown>;
    expect(seen).toMatchObject({
      account: "unknown",
      accountNote:
        "Account balance not visible: add OPENROUTER_MANAGEMENT_KEY.",
    });
    const other = (await (
      await staff.request("/free/upstream", { user: "ann" })
    ).json()) as Record<string, unknown>;
    expect(other.account).toBeUndefined();
    expect(other.remainingUsd).toBeNull();
  });

  it("runs one paid request at a time per account", async () => {
    const t = paidSetup(0.1);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await t.ledger.hold({
      id: "running",
      uid: "a",
      amountMicro: 1_000_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
    });
    const refused = await t.build("a");
    expect(refused.status).toBe(429);
  });
});

describe("paid hold decisions (Bryan, 7 December; docs/features/credits.md)", () => {
  const paid = (
    paidChat: ChatModel,
    billing: Partial<FreeConfig["billing"]> = {},
  ) => {
    const ledgerDb = d1();
    const ledger = new CreditLedger(ledgerDb);
    const t = setup({
      ledger,
      paidChat,
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          buildHoldUsd: 2,
          paidModels: ["anthropic/claude-opus-5.5"],
          paidMaxTokens: 32_000,
          ...billing,
        },
      },
    });
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    const holds = async () =>
      (
        await ledgerDb
          .prepare(
            "SELECT amount_micro AS amount, charged_micro AS charged, upstream_micro AS upstream, outcome FROM credit_holds ORDER BY created_at",
          )
          .all()
      ).results as {
        amount: number;
        charged: number;
        upstream: number | null;
        outcome: string;
      }[];
    return { ...t, ledger, holds };
  };
  const answering = (
    ...costs: (number | undefined | "drop")[]
  ): ChatModel & { calls: number } => {
    const model = {
      calls: 0,
      async complete(request: CompletionRequest) {
        const cost = costs[model.calls++];
        if (cost === "drop")
          throw new OpenRouterError(
            "The connection to the model dropped before the reply finished.",
            undefined,
            true,
          );
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            ...(cost === undefined ? {} : { cost }),
          },
        };
      },
    };
    return model;
  };

  it("holds $2 for a paid build, or what the buyer has between $1 and $2, and $1 for lesson notes", async () => {
    const rich = paid(answering(0.7));
    await rich.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await rich.build("a")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await rich.holds()).toEqual([
      expect.objectContaining({
        amount: 2_000_000,
        charged: 700_000,
        outcome: "ok",
      }),
    ]);
    // Unused hold goes back: only the cost is taken.
    expect(await rich.ledger.balance("a")).toMatchObject({
      balanceMicro: 4_300_000,
      availableMicro: 4_300_000,
    });

    const some = paid(answering(0.7));
    await some.ledger.credit({
      uid: "b",
      kind: "grant",
      amountMicro: 1_500_000,
      now: 1,
    });
    expect((await some.build("b")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await some.holds()).toEqual([
      expect.objectContaining({ amount: 1_500_000, charged: 700_000 }),
    ]);

    const short = paid(answering(0.7));
    await short.ledger.credit({
      uid: "c",
      kind: "grant",
      amountMicro: 800_000,
      now: 1,
    });
    expect(await short.build("c")).toMatchObject({
      status: 402,
      json: { code: "no_credits" },
    });

    const notes = paid({
      complete: async (request) => ({
        text: LESSON_REPLY,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 1,
          completionTokens: 1,
          cachedTokens: 0,
          cost: 0.01,
        },
      }),
    });
    await notes.ledger.credit({
      uid: "d",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await notes.assist("d", "/free/lesson");
    expect(await notes.holds()).toEqual([
      expect.objectContaining({ amount: 1_000_000 }),
    ]);
  });

  it("lets a paid Opus build retry a file that failed the checks (it couldn't with a $1 hold)", async () => {
    let n = 0;
    const chat: ChatModel = {
      async complete(request) {
        n += 1;
        return {
          text: n === 1 ? "this is not a tool" : TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            cost: 0.7,
          },
        };
      },
    };
    const t = paid(chat);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(n).toBe(2);
    expect(await t.holds()).toEqual([
      expect.objectContaining({ amount: 2_000_000, charged: 1_400_000 }),
    ]);
  });

  it("retries a paid build after a dropped connection, and charges only the call that answered", async () => {
    const chat = answering("drop", 0.6);
    const t = paid(chat);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(chat.calls).toBe(2);
    const [hold] = await t.holds();
    expect(hold).toMatchObject({ charged: 600_000, outcome: "ok" });
    // What it may have cost upstream is still recorded on the hold, for the paid key's books.
    expect(hold!.upstream).toBe(2_000_000);
  });

  it("charges only the known cost when a call doesn't report one, not the whole hold", async () => {
    const t = paid(answering(undefined));
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(await t.holds()).toEqual([
      expect.objectContaining({ charged: 0, outcome: "ok" }),
    ]);
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  describe("uncharged cancelled or failed paid builds (E17, audit finding 2)", () => {
    /** A paid model that fails the next `failures` calls outright, then answers at `cost`. */
    const failingFirst = (failures: number, cost = 0.3): ChatModel => {
      let left = failures;
      return {
        async complete(request: CompletionRequest) {
          if (left > 0) {
            left--;
            throw new Error("The model gave up.");
          }
          return {
            text: TOOL_REPLY,
            finishReason: "stop",
            usage: {
              model: request.model,
              promptTokens: 1,
              completionTokens: 1,
              cachedTokens: 0,
              cost,
            },
          };
        },
      };
    };
    const funded = async (chat: ChatModel) => {
      const t = paid(chat);
      await t.ledger.credit({
        uid: "a",
        kind: "grant",
        amountMicro: 20_000_000,
        now: 1,
      });
      return t;
    };
    const failThree = async (t: Awaited<ReturnType<typeof funded>>) => {
      for (let i = 0; i < 3; i++)
        expect((await t.build("a")).events?.at(-1)).toMatchObject({
          type: "error",
        });
    };

    it("refuses the 4th paid build of the day after 3 uncharged failures, with when it resets", async () => {
      const t = await funded(failingFirst(1_000));
      await failThree(t);
      expect(await t.holds()).toHaveLength(3);
      expect((await t.holds()).every((h) => h.charged === 0)).toBe(true);
      const refused = await t.build("a");
      expect(refused.status).toBe(429);
      expect(refused.json).toMatchObject({
        code: "paid_uncharged_limit",
        resetsAt: "2026-12-06T00:00:00.000Z",
      });
      expect(refused.json?.error).toMatch(/midnight UTC/);
      expect(refused.json?.error).not.toMatch(/\$/);
      // Refused before any hold or model call.
      expect(await t.holds()).toHaveLength(3);
      // Lesson notes and the planner share the paid slot, so they pause too.
      expect((await t.assist("a", "/free/lesson")).json).toMatchObject({
        code: "paid_uncharged_limit",
      });
      // Someone else is unaffected.
      await t.ledger.credit({
        uid: "b",
        kind: "grant",
        amountMicro: 5_000_000,
        now: 1,
      });
      expect((await t.build("b")).json?.code).not.toBe("paid_uncharged_limit");
    });

    it("lets paid builds run again at midnight UTC", async () => {
      const t = await funded(failingFirst(3));
      await failThree(t);
      t.setClock(new Date("2026-12-05T23:59:59Z"));
      expect((await t.build("a")).status).toBe(429);
      t.setClock(new Date("2026-12-06T00:00:00Z"));
      expect((await t.build("a")).events?.at(-1)).toMatchObject({
        type: "tool",
      });
    });

    it("doesn't count successful, charged builds", async () => {
      const t = await funded(failingFirst(2));
      await t.build("a");
      await t.build("a");
      for (let i = 0; i < 4; i++)
        expect((await t.build("a")).events?.at(-1)).toMatchObject({
          type: "tool",
        });
      expect((await t.holds()).filter((h) => h.charged > 0)).toHaveLength(4);
      // 2 failures so far: one more is still allowed.
      expect((await t.build("a")).events?.at(-1)).toMatchObject({
        type: "tool",
      });
    });

    it("leaves free builds to their own limits", async () => {
      const ledger = new CreditLedger(d1());
      await ledger.credit({
        uid: "ann",
        kind: "grant",
        amountMicro: 9_000_000,
        now: 1,
      });
      const at = new Date("2026-12-05T12:00:00Z").getTime();
      for (const id of ["x", "y", "z"]) {
        await ledger.hold({ id, uid: "ann", amountMicro: 500_000, now: at });
        await ledger.settle({ id, costMicro: 0, ok: false, now: at + 1 });
      }
      const t = setup({ ledger });
      expect((await t.build("ann")).events?.at(-1)).toMatchObject({
        type: "tool",
      });
    });
  });

  it("still counts the whole reservation against the free budget when a free call's cost is unknown", async () => {
    const t = setup({ chat: answering(undefined) });
    await t.build("ann");
    const budget = await t.store.budget("2026-12");
    expect(budget.spentMicro).toBe(1_000_000);
  });
});
