import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  type ChatModel,
  type CompletionRequest,
  OpenRouterError,
} from "@practice-lab/generator";
import { RUN_DEADLINE_MS } from "../app";
import { budgetPeriod, parseTiers, readConfig, tierFor } from "../config";
import { RUN_TIMEOUT_MS } from "./store";
import { CreditLedger, HOLD_TIMEOUT_MS } from "../credits/ledger";
import { d1 } from "../test-d1";
import {
  TOOL_REPLY,
  APP,
  BASE_TOOL,
  numberedTools,
  toolOf,
  fix,
  LESSON_REPLY,
  PLAN_REPLY,
  setup,
  visitFrom,
} from "../test-app";

describe("free builds", () => {
  it("tells a free user their request was refused by the provider's content check, and records why", async () => {
    const flagged: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "OpenRouter error 403: flagged",
          403,
          undefined,
          {
            code: 403,
            message: 'Your input was flagged for "harassment".',
            reasons: ["harassment"],
          },
        );
      },
    };
    const t = setup({ chat: flagged });
    const logged: string[] = [];
    const spy = vi
      .spyOn(console, "error")
      .mockImplementation((line: unknown) => void logged.push(String(line)));
    const result = await t.build("ann");
    spy.mockRestore();
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "content_refused",
    });
    expect(JSON.stringify(result.events)).toContain("content check refused");
    const row = await t.db
      .prepare("SELECT error FROM free_runs WHERE uid = ?")
      .bind("ann")
      .first<{ error: string }>();
    expect(row?.error).toContain(
      "[content_refused: status 403; code 403; reasons harassment",
    );
    expect(logged.find((l) => l.includes("free_failed"))).toContain(
      '"refusal":"content_refused"',
    );
  });

  it("says a free 402 is a problem on our side, not the musician's account (no paid_limit offer for free AI)", async () => {
    const broke: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "Your OpenRouter account is out of credits.",
          402,
          undefined,
          { code: 402, message: "Insufficient credits" },
        );
      },
    };
    const t = setup({ chat: broke });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await t.build("ann");
    spy.mockRestore();
    const last = result.events?.at(-1) as
      | { code?: string; message?: string }
      | undefined;
    expect(last?.code).toBeUndefined();
    expect(last?.message).toContain("a problem on our side");
    expect(last?.message).not.toMatch(/your openrouter account|api key/i);
  });

  it("gives a signed-out visitor no free build: sign in, or use your own key (Bryan, 8 December)", async () => {
    const t = setup();
    // With or without App Check, from any network: free AI is for accounts only.
    for (const ip of ["192.0.2.1", "2001:db8:a:b::1"]) {
      const refused = await visitFrom(t.app, ip);
      expect(refused.status).toBe(401);
      expect(JSON.parse(refused.body)).toMatchObject({
        code: "signed_out",
        error: expect.stringMatching(
          /Free AI needs an account.*own OpenRouter key/,
        ),
      });
    }
    expect(t.calls).toHaveLength(0);
    // Signed in, the account's free builds work as before.
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
  });

  it("gives a signed-in user 2 builds on Opus, then 10 on GPT, whatever model they asked for", async () => {
    const t = setup();
    expect(await t.status("ann")).toMatchObject({
      limit: 12,
      used: 0,
      remaining: 12,
      budgetOpen: true,
      tiers: [
        { model: "anthropic/claude-opus-5.5", effort: "low", builds: 2 },
        { model: "openai/gpt-6.2-sol", effort: "medium", builds: 10 },
      ],
      model: "anthropic/claude-opus-5.5",
      effort: "low",
    });

    const first = await t.build("ann");
    expect(first.events?.at(-1)).toMatchObject({
      type: "tool",
      tool: { manifest: { title: "Drone Lab" } },
    });
    await t.build("ann");
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([
      ["anthropic/claude-opus-5.5", "low"],
      ["anthropic/claude-opus-5.5", "low"],
    ]);
    expect(await t.status("ann")).toMatchObject({
      used: 2,
      remaining: 10,
      model: "openai/gpt-6.2-sol",
      effort: "medium",
    });

    for (let i = 0; i < 10; i++)
      expect((await t.build("ann")).events?.at(-1)).toMatchObject({
        type: "tool",
      });
    expect(
      t.calls
        .slice(2)
        .every(
          (c) => c.model === "openai/gpt-6.2-sol" && c.effort === "medium",
        ),
    ).toBe(true);
    expect(await t.status("ann")).toMatchObject({
      used: 12,
      remaining: 0,
      model: "openai/gpt-6.2-sol",
    });

    // Then building stops: the DeepSeek requests are for lesson notes and the planner only (7 December).
    const last = await t.build("ann");
    expect(last.status).toBe(403);
    expect(last.json).toMatchObject({
      code: "used_up",
      error: expect.stringContaining("Buy credits"),
    });
    expect(t.calls).toHaveLength(12);
    expect(await t.status("ann")).toMatchObject({
      used: 12,
      remaining: 0,
      assists: { used: 0, remaining: 10 },
    });
    // Each account has its own.
    expect(await t.status("bob")).toMatchObject({ remaining: 12 });
  });

  it("does not give a user's free builds back when the shared budget starts a new month", async () => {
    const t = setup();
    await t.build("ann");
    expect(await t.status("ann")).toMatchObject({ used: 1, remaining: 11 });
    t.setClock(new Date("2027-03-15T00:00:00Z"));
    const later = await t.status("ann");
    expect(later).toMatchObject({ used: 1, remaining: 11 });
    expect(later.resetsAt.startsWith("2027-04")).toBe(true);
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await t.status("ann")).toMatchObject({ used: 2, remaining: 10 });
  });

  it("fixes a tool with the model that built it, without using a build", async () => {
    const t = setup({ reply: numberedTools() });
    const first = toolOf(await t.build("ann"));
    await t.build("ann");
    const third = toolOf(await t.build("ann"));
    await t.build("ann", fix(first));
    expect(t.calls.at(-1)).toMatchObject({
      model: "anthropic/claude-opus-5.5",
      effort: "low",
    });
    await t.build("ann", fix(third));
    expect(t.calls.at(-1)).toMatchObject({
      model: "openai/gpt-6.2-sol",
      effort: "medium",
    });
    expect(await t.status("ann")).toMatchObject({
      used: 3,
      assists: { used: 0 },
    });
  });

  it("allows 2 fixes per build, then refuses without using a DeepSeek request", async () => {
    const t = setup({ reply: numberedTools() });
    let tool = toolOf(await t.build("ann"));
    expect(await t.status("ann")).toMatchObject({ repairsRemaining: 2 });
    for (let i = 0; i < 2; i++) tool = toolOf(await t.build("ann", fix(tool)));
    expect(t.calls.map((c) => c.model)).toEqual(
      Array(3).fill("anthropic/claude-opus-5.5"),
    );
    expect(await t.status("ann")).toMatchObject({ repairsRemaining: 0 });
    const refused = await t.build("ann", fix(tool));
    expect(refused.status).toBe(403);
    expect(refused.json).toMatchObject({ code: "used_up" });
    expect(t.calls).toHaveLength(3);
    expect(await t.status("ann")).toMatchObject({
      used: 1,
      remaining: 11,
      assists: { used: 0, remaining: 10 },
    });
  });

  it("counts fixing a tool the free AI didn't make (a template, your edits) as a build", async () => {
    const t = setup({ reply: numberedTools() });
    const made = toolOf(await t.build("ann"));
    await t.build("ann", fix(BASE_TOOL));
    await t.build("ann", fix({ ...made, html: `${made.html}<!-- edited -->` }));
    expect(await t.status("ann")).toMatchObject({ used: 3 });
    // Fixes only count for the account whose free AI made the tool.
    await t.build("bob", fix(made));
    expect(await t.status("bob")).toMatchObject({ used: 1 });
  });

  it("pauses free AI for an account after several runs end without a result", async () => {
    const t = setup({ reply: "No tool here, sorry.", cost: 0.01 });
    for (let i = 0; i < 6; i++)
      expect((await t.build("ann")).events?.at(-1)).toMatchObject({
        type: "error",
      });
    const refused = await t.build("ann");
    expect(refused.status).toBe(403);
    expect(refused.json).toMatchObject({
      code: "failing",
      error: expect.stringContaining("paused"),
    });
    expect((await t.assist("ann", "/free/plan")).json).toMatchObject({
      code: "failing",
    });
    expect(await t.status("ann")).toMatchObject({
      used: 0,
      remaining: 12,
      paused: true,
    });
    expect(await t.status("bob")).toMatchObject({ paused: false });
    // Others are unaffected.
    expect((await t.build("bob")).events?.at(-1)).toMatchObject({
      type: "error",
    });
  });

  it("doesn't count failures that are ours towards that pause", async () => {
    let status = 401;
    const t = setup({
      chat: {
        complete: async () => {
          throw new OpenRouterError("Refused.", status);
        },
      },
    });
    for (status of [401, 402, 403, 401, 402, 403, 401])
      expect((await t.build("ann")).events?.at(-1)).toMatchObject({
        type: "error",
      });
    expect(await t.status("ann")).toMatchObject({ used: 0, paused: false });
  });

  it("doesn't count a service that couldn't be reached or broke off, up to three a day", async () => {
    const t = setup({
      chat: {
        complete: async () => {
          throw new OpenRouterError(
            "Couldn't reach the model service.",
            undefined,
            true,
          );
        },
      },
    });
    const failures = async () => (await t.store.usage("ann")).failures;
    for (let i = 0; i < 3; i++) await t.build("ann");
    expect(await failures()).toBe(0);
    // Each took a whole reservation from everyone's month, so trying on and on counts.
    await t.build("ann");
    expect(await failures()).toBe(1);
    t.setClock(new Date("2026-12-06T00:00:00Z"));
    await t.build("ann");
    expect(await failures()).toBe(1);
  });

  it("still counts a request the content check refused part-way", async () => {
    const t = setup({
      chat: {
        complete: async () => {
          throw new OpenRouterError("Stopped.", undefined, true, {
            code: 403,
            message: "Your input was flagged",
          });
        },
      },
    });
    await t.build("ann");
    expect((await t.store.usage("ann")).failures).toBe(1);
  });

  it("keeps lesson notes and the planner open while the month's money still covers them", async () => {
    const t = setup();
    const { period, capMicro } = budgetPeriod(
      readConfig({ FIREBASE_PROJECT_ID: "p", LAUNCH_ENDS: "2026-12-31" }),
      new Date("2026-12-05T12:00:00Z"),
    );
    await t.db
      .prepare("INSERT INTO free_budget (period, spent_micro) VALUES (?, ?)")
      .bind(period, capMicro - 500_000)
      .run();
    expect(await t.status("ann")).toMatchObject({
      budgetOpen: false,
      assistsOpen: true,
    });
  });

  it("gives 10 requests on DeepSeek for lesson notes and the planner, apart from tool builds", async () => {
    const t = setup({
      reply: (request) =>
        JSON.stringify(request.messages[0]).includes("practice planner")
          ? PLAN_REPLY
          : LESSON_REPLY,
      cost: 0.01,
    });
    expect((await t.status("ann")).assists).toEqual({
      limit: 10,
      used: 0,
      remaining: 10,
      model: "deepseek/deepseek-v4.1-flash",
      effort: "medium",
    });
    expect(
      (await t.assist("ann", "/free/lesson")).events?.at(-1),
    ).toMatchObject({ type: "lesson" });
    expect((await t.assist("ann", "/free/plan")).events?.at(-1)).toMatchObject({
      type: "plan",
    });
    expect(
      t.calls.every(
        (c) =>
          c.model === "deepseek/deepseek-v4.1-flash" && c.effort === "medium",
      ),
    ).toBe(true);
    for (let i = 0; i < 8; i++)
      await t.assist("ann", i % 2 ? "/free/plan" : "/free/lesson");
    const eleventh = await t.assist("ann", "/free/plan");
    expect(eleventh.status).toBe(403);
    expect(eleventh.json).toMatchObject({
      code: "used_up",
      error: expect.stringContaining(
        "10 free AI requests for lesson notes and the planner",
      ),
    });
    // Tool builds are untouched.
    expect(await t.status("ann")).toMatchObject({
      used: 0,
      remaining: 12,
      assists: { used: 10, remaining: 0 },
    });
    expect(await t.store.budget("launch")).toEqual({
      spentMicro: 100_000,
      reservedMicro: 0,
    });
  });

  it("tells anyone what an account gets, without signing in", async () => {
    const t = setup();
    const offer = await t.request("/free/offer");
    expect(offer.status).toBe(200);
    expect(await offer.json()).toMatchObject({
      limit: 12,
      tiers: [{ builds: 2 }, { builds: 10 }],
      assists: { model: "deepseek/deepseek-v4.1-flash", builds: 10 },
    });
    // No Stripe here, so nothing is on sale.
    expect(
      ((await (await t.request("/free/offer")).json()) as { packs: unknown[] })
        .packs,
    ).toEqual([]);
  });

  it("refuses requests that aren't signed in or don't come from the app", async () => {
    const t = setup();
    expect((await t.request("/free/status")).status).toBe(401);
    expect(
      (
        await t.request("/free/status", {
          user: "ann",
          origin: "https://evil.example",
        })
      ).status,
    ).toBe(403);
    const preflight = await t.request("/free/status", { origin: APP });
    expect(preflight.status).toBe(401);
  });

  it("lets the browser send every header the web app sends (CORS preflight)", async () => {
    const t = setup();
    // Every custom "X-…" header the web app sets anywhere, plus the standard ones it sends.
    const web = new URL("../../../web/src/", import.meta.url);
    const custom = new Set<string>();
    for (const file of readdirSync(web, { recursive: true }) as string[]) {
      if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file)) continue;
      // Its headers go to Google, never to the Worker.
      if (file.endsWith("files/sync/google-drive.ts")) continue;
      for (const match of readFileSync(new URL(file, web), "utf8").matchAll(
        /["'](X-[A-Za-z-]+)["']\s*:/g,
      ))
        custom.add(match[1]!);
    }
    expect([...custom]).toEqual(
      expect.arrayContaining(["X-Firebase-AppCheck", "X-Replace-Running"]),
    );
    const sent = ["Authorization", "Content-Type", ...custom];
    const preflight = await t.app.request("/free/generate", {
      method: "OPTIONS",
      headers: {
        Origin: APP,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": sent.join(", ").toLowerCase(),
      },
    });
    expect(preflight.headers.get("access-control-allow-origin")).toBe(APP);
    const allowed = (
      preflight.headers.get("access-control-allow-headers") ?? ""
    )
      .toLowerCase()
      .split(/\s*,\s*/);
    for (const header of sent) expect(allowed).toContain(header.toLowerCase());
  });

  it("doesn't count a build that fails, but charges what it cost", async () => {
    const t = setup({ reply: "No tool here, sorry.", cost: 0.2 });
    const failed = await t.build("ann");
    expect(failed.events?.at(-1)).toMatchObject({ type: "error" });
    expect(await t.status("ann")).toMatchObject({ used: 0, remaining: 12 });
    // Two attempts at $0.20 each.
    expect(await t.store.budget("launch")).toEqual({
      spentMicro: 400_000,
      reservedMicro: 0,
    });
  });

  it("stops when everyone's builds have spent the budget, and says why", async () => {
    // $1 cap, $0.50 held per build, each build really costing $0.40.
    const t = setup({
      config: { launchCapUsd: 1, reserveUsd: 0.5 },
      cost: 0.4,
    });
    await t.build("a");
    await t.build("b");
    expect(await t.status("c")).toMatchObject({ budgetOpen: false });
    const refused = await t.build("c");
    expect(refused.status).toBe(503);
    expect(refused.json).toMatchObject({
      code: "budget",
      error: expect.stringContaining(
        "Other new users have used up this month's free AI budget",
      ),
    });
    expect(refused.json?.error).toContain("January 1");
    // A refused build doesn't use one of theirs.
    expect(await t.status("c")).toMatchObject({ remaining: 12 });
  });

  it("runs one free build at a time per user", async () => {
    const t = setup();
    const store = t.store;
    await store.begin({
      id: "r1",
      uid: "ann",
      kind: "build",
      period: "launch",
      capMicro: 50_000_000,
      reserveMicro: 500_000,
      limits: { builds: 12, repairsPerBuild: 2, assists: 10, failures: 6 },
      now: Date.parse("2026-12-05T12:00:00Z"),
    });
    expect((await t.build("ann")).json).toMatchObject({
      code: "busy",
      replaceable: true,
    });
  });

  it("starts this build in place of the one already running when asked", async () => {
    const t = setup();
    await t.store.begin({
      id: "r1",
      uid: "ann",
      kind: "build",
      period: "launch",
      capMicro: 50_000_000,
      reserveMicro: 500_000,
      limits: { builds: 12, repairsPerBuild: 2, assists: 10, failures: 6 },
      now: Date.parse("2026-12-05T12:00:00Z"),
    });
    const replaced = await t.build(
      "ann",
      {
        mode: "create",
        prompt: "a drone",
        model: "openai/gpt-6.2-sol",
        effort: "high",
      },
      true,
    );
    expect(replaced.events?.at(-1)).toMatchObject({ type: "tool" });
    expect(await t.status("ann")).toMatchObject({ used: 1 });
  });

  it("stops the free run that's streaming and starts the new one", async () => {
    let calls = 0;
    const chat: ChatModel = {
      async complete(request) {
        calls += 1;
        if (calls === 1) {
          return new Promise((_resolve, reject) => {
            const fail = () => reject(new Error("aborted"));
            if (request.signal?.aborted) fail();
            else
              request.signal?.addEventListener("abort", fail, { once: true });
          });
        }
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
    const t = setup({ chat });
    let firstSettled = false;
    const first = t.build("ann").finally(() => {
      firstSettled = true;
    });
    for (let i = 0; i < 50 && calls === 0; i++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toBe(1);
    expect(firstSettled).toBe(false);
    const second = await t.build(
      "ann",
      {
        mode: "create",
        prompt: "a drone",
        model: "openai/gpt-6.2-sol",
        effort: "high",
      },
      true,
    );
    expect(second.events?.at(-1)).toMatchObject({ type: "tool" });
    const stopped = await first;
    expect(stopped.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "error",
          message: "Stopped because a newer request started.",
        }),
      ]),
    );
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 1,
      failures: 1,
    });
  });

  it("releases a run that never finished after the timeout, charging its reservation", async () => {
    const t = setup();
    const start = Date.parse("2026-12-05T12:00:00Z");
    await t.store.begin({
      id: "r1",
      uid: "ann",
      kind: "build",
      period: "launch",
      capMicro: 50_000_000,
      reserveMicro: 500_000,
      limits: { builds: 12, repairsPerBuild: 2, assists: 10, failures: 6 },
      now: start,
    });
    t.setClock(new Date(start + RUN_TIMEOUT_MS + 1000));
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    const budget = await t.store.budget("launch");
    expect(budget.reservedMicro).toBe(0);
    expect(budget.spentMicro).toBe(500_000 + 100_000);
    expect(await t.status("ann")).toMatchObject({ used: 1 });
  });
});

describe("long requests (bug hunt AE)", () => {
  const START = Date.parse("2026-12-05T12:00:00Z");
  const done = (request: CompletionRequest) => ({
    text: TOOL_REPLY,
    finishReason: "stop" as const,
    usage: {
      model: request.model,
      promptTokens: 10,
      completionTokens: 20,
      cachedTokens: 0,
      cost: 0.1,
    },
  });
  /** A model whose first call waits until it's let go (or aborted); later calls answer at once. */
  function slowFirstCall(): {
    chat: ChatModel;
    started: () => boolean;
    release: () => void;
  } {
    let calls = 0;
    let release = () => {};
    const chat: ChatModel = {
      async complete(request) {
        if (++calls > 1) return done(request);
        return new Promise((resolve, reject) => {
          release = () => resolve(done(request));
          request.signal?.addEventListener(
            "abort",
            () => reject(new Error("aborted")),
            { once: true },
          );
        });
      },
    };
    return { chat, started: () => calls > 0, release: () => release() };
  }
  const waitFor = async (condition: () => boolean) => {
    for (let i = 0; i < 100 && !condition(); i++)
      await new Promise((resolve) => setTimeout(resolve, 10));
    expect(condition()).toBe(true);
  };
  const paidConfig = {
    billing: {
      ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
      live: true,
      holdUsd: 1,
      paidModels: ["openai/gpt-6.2-sol"],
      paidMaxTokens: 32_000,
    },
  };
  const credits = { mode: "create", prompt: "a drone", payWith: "credits" };

  it("stops every request comfortably before its hold or run could be reclaimed", () => {
    expect(RUN_DEADLINE_MS).toBeLessThanOrEqual(
      Math.min(HOLD_TIMEOUT_MS, RUN_TIMEOUT_MS) - 2 * 60_000,
    );
  });

  it("stops a free build at the deadline, says so, and frees the slot and the reservation", async () => {
    const slow = slowFirstCall();
    const t = setup({ chat: slow.chat, runDeadlineMs: 50 });
    const result = await t.build("ann");
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      message: expect.stringContaining("took too long"),
    });
    expect(await t.store.budget("launch")).toMatchObject({ reservedMicro: 0 });
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 0,
      // The deadline is ours: it doesn't count towards the pause.
      failures: 0,
    });
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
  });

  it("stops a paid build at the deadline and charges nothing", async () => {
    const slow = slowFirstCall();
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const t = setup({
      chat: slow.chat,
      ledger,
      config: paidConfig,
      runDeadlineMs: 50,
    });
    const result = await t.build("a", credits);
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      message: expect.stringContaining("took too long"),
    });
    expect(await ledger.balance("a")).toEqual({
      balanceMicro: 5_000_000,
      reservedMicro: 0,
      availableMicro: 5_000_000,
    });
  });

  it("still charges a paid build whose hold expired while it ran", async () => {
    const slow = slowFirstCall();
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await ledger.credit({
      uid: "b",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const t = setup({
      chat: slow.chat,
      ledger,
      config: paidConfig,
      now: new Date(START),
    });
    const first = t.build("a", credits);
    await waitFor(slow.started);
    // Someone else's request after the hold timeout expires a's hold while a's build is running.
    t.setClock(new Date(START + HOLD_TIMEOUT_MS + 60_000));
    expect((await t.build("b", credits)).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await ledger.balance("a")).toMatchObject({ reservedMicro: 0 });
    slow.release();
    expect((await first).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(await ledger.balance("a")).toEqual({
      balanceMicro: 4_900_000,
      reservedMicro: 0,
      availableMicro: 4_900_000,
    });
    expect(
      (await ledger.history("a"))
        .filter((e) => e.kind === "usage")
        .map((e) => e.amountMicro),
    ).toEqual([-100_000]);
  });

  it("counts a free build that worked after the reclaimer closed it as timed out", async () => {
    const slow = slowFirstCall();
    const t = setup({ chat: slow.chat, now: new Date(START) });
    const first = t.build("ann");
    await waitFor(slow.started);
    t.setClock(new Date(START + RUN_TIMEOUT_MS + 60_000));
    expect((await t.build("bob")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 0,
      failures: 1,
    });
    slow.release();
    const tool = toolOf(await first);
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 1,
      failures: 0,
    });
    // Charged what it cost, not its whole reservation; and fixing the tool is a fix, not a build.
    expect(await t.store.budget("launch")).toEqual({
      spentMicro: 200_000,
      reservedMicro: 0,
    });
    expect((await t.build("ann", fix(tool))).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await t.store.usage("ann")).toMatchObject({ builds: 1, repairs: 1 });
  });
});

describe("budget periods", () => {
  const config = readConfig({
    FIREBASE_PROJECT_ID: "p",
    LAUNCH_ENDS: "2026-12-31",
    LAUNCH_CAP_USD: "50",
    MONTHLY_CAP_USD: "10",
  });
  it("uses the launch cap until the end of the launch day, then one budget per calendar month", () => {
    expect(budgetPeriod(config, new Date("2026-11-30T09:00:00Z"))).toEqual({
      period: "launch",
      capMicro: 50_000_000,
      resetsAt: "2027-01-01T00:00:00.000Z",
    });
    expect(
      budgetPeriod(config, new Date("2026-12-31T23:59:00Z")),
    ).toMatchObject({ period: "launch" });
    expect(budgetPeriod(config, new Date("2027-01-01T00:00:00Z"))).toEqual({
      period: "2027-01",
      capMicro: 10_000_000,
      resetsAt: "2027-02-01T00:00:00.000Z",
    });
  });
});

describe("tiers", () => {
  it("reads model:effort:count lists, including model ids with a colon", () => {
    expect(
      parseTiers("anthropic/claude-opus-5.5:low:2, some/model:free:high:3"),
    ).toEqual([
      { model: "anthropic/claude-opus-5.5", effort: "low", builds: 2 },
      { model: "some/model:free", effort: "high", builds: 3 },
    ]);
    expect(() => parseTiers("anthropic/claude-opus-5.5:max:2")).toThrow(
      /effort/,
    );
    expect(() => parseTiers("anthropic/claude-opus-5.5:low:0")).toThrow(
      /whole number/,
    );
  });
  it("picks the tier for each build number", () => {
    const tiers = parseTiers("a/opus:low:2,b/gpt:medium:10");
    expect([0, 1, 2, 11, 12].map((i) => tierFor(tiers, i).model)).toEqual([
      "a/opus",
      "a/opus",
      "b/gpt",
      "b/gpt",
      "b/gpt",
    ]);
  });
});

describe("build reliability guards (docs/plans/build-reliability.md)", () => {
  /** A model that waits until its request is cancelled. */
  const hanging = (): ChatModel & { started: number } => {
    const model = {
      started: 0,
      async complete(request: CompletionRequest) {
        model.started += 1;
        return new Promise<never>((_resolve, reject) => {
          const fail = () => reject(new DOMException("Aborted", "AbortError"));
          if (request.signal?.aborted) fail();
          else request.signal?.addEventListener("abort", fail, { once: true });
        });
      },
    };
    return model;
  };

  it("keeps the whole run alive with waitUntil, not only its settling", async () => {
    const chat = hanging();
    const kept: Promise<unknown>[] = [];
    const t = setup({ chat, waitUntil: (promise) => kept.push(promise) });
    const controller = new AbortController();
    const response = await t.app.request("/free/generate", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Origin: APP,
        Authorization: "Bearer good-ann",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ mode: "create", prompt: "a drone" }),
    });
    for (let i = 0; i < 50 && chat.started === 0; i++)
      await new Promise((resolve) => setTimeout(resolve, 10));
    // The model call is still running, and the run is already in waitUntil's hands.
    expect(chat.started).toBe(1);
    expect(kept.length).toBeGreaterThan(0);
    // The browser goes away: the run stops, settles, and frees the slot.
    controller.abort();
    await response.body?.cancel().catch(() => {});
    await Promise.allSettled(kept);
    for (let i = 0; i < 20; i++) await Promise.allSettled(kept);
    const [row] = await t.db
      .prepare("SELECT finished_at, ok FROM free_runs WHERE uid = 'ann'")
      .all()
      .then((r) => r.results as { finished_at: number | null; ok: number }[]);
    expect(row?.finished_at).not.toBeNull();
    expect(row?.ok).toBe(0);
    // The next build isn't refused as busy.
    Object.assign(chat, {
      complete: async (request: CompletionRequest) => ({
        text: TOOL_REPLY,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 1,
          completionTokens: 1,
          cachedTokens: 0,
          cost: 0.1,
        },
      }),
    });
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
  });

  it("retries a provider error, then builds on the backup model, recording the run as a success", async () => {
    const models: string[] = [];
    const chat: ChatModel = {
      async complete(request) {
        models.push(request.model);
        if (request.model !== "anthropic/claude-sonnet-5.5")
          throw new OpenRouterError("OpenRouter error 503: overloaded", 503);
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            cost: 0.1,
          },
        };
      },
    };
    const t = setup({
      chat,
      config: {
        tiers: [
          { model: "anthropic/claude-opus-5.5", effort: "high", builds: 2 },
        ],
      },
    });
    const result = await t.build("ann");
    expect(result.events?.at(-1)).toMatchObject({ type: "tool" });
    expect(models).toEqual([
      "anthropic/claude-opus-5.5",
      "anthropic/claude-opus-5.5",
      "anthropic/claude-opus-5.5",
      "anthropic/claude-sonnet-5.5",
    ]);
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 1,
      failures: 0,
    });
  });

  it("uses no backup model when BUILD_FALLBACK_MODEL is none", async () => {
    expect(
      readConfig({ FIREBASE_PROJECT_ID: "p", BUILD_FALLBACK_MODEL: "none" })
        .buildFallbackModel,
    ).toBeUndefined();
    expect(readConfig({ FIREBASE_PROJECT_ID: "p" }).buildFallbackModel).toBe(
      "anthropic/claude-sonnet-5.5",
    );
  });

  it("lets a paid build retry a provider refusal that cost nothing", async () => {
    const ledger = new CreditLedger(d1());
    let n = 0;
    const paidChat: ChatModel = {
      async complete(request) {
        n += 1;
        if (n === 1)
          throw new OpenRouterError("OpenRouter error 429: rate limited", 429);
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            cost: 0.2,
          },
        };
      },
    };
    const t = setup({
      ledger,
      paidChat,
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
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    await ledger.credit({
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
    expect(result.events?.at(-1)).toMatchObject({ type: "tool" });
    expect(n).toBe(2);
    expect((await ledger.balance("a")).balanceMicro).toBe(5_000_000 - 200_000);
  });
});

describe("Auto and free AI", () => {
  it("keeps free AI on its fixed models and ignores Auto while FREE_AUTO_MODELS is empty", async () => {
    const t = setup({
      config: { tiers: parseTiers("anthropic/claude-opus-5.5:high:2") },
    });
    const result = await t.build("ann", {
      mode: "create",
      prompt: "a drone",
      autoModel: true,
      payWith: "free",
    });
    expect(result.status).toBe(200);
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([
      ["anthropic/claude-opus-5.5", "high"],
    ]);
    expect(JSON.stringify(result.events)).not.toContain('"type":"model"');
  });

  it("keeps free builds on their tier's model even with FREE_AUTO_MODELS set (Bryan, 11 December), while lesson notes still use Auto", async () => {
    const isPick = (request: CompletionRequest) =>
      request.effort === "low" &&
      String(request.messages[0]?.content).startsWith(
        "You choose which AI model",
      );
    const t = setup({
      config: {
        tiers: parseTiers("anthropic/claude-opus-5.5:high:2"),
        freeAutoModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-sol"],
      },
      reply: (request) =>
        isPick(request)
          ? '{"model":"openai/gpt-6.2-sol","reason":"Quick and simple."}'
          : JSON.stringify(request.messages[0]).includes(
                "You write music-practice tools",
              )
            ? TOOL_REPLY
            : LESSON_REPLY,
      cost: 0.05,
    });
    const result = await t.build("ann", {
      mode: "create",
      prompt: "a drone",
      autoModel: true,
      payWith: "free",
    });
    expect(result.status).toBe(200);
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([
      ["anthropic/claude-opus-5.5", "high"],
    ]);
    expect(JSON.stringify(result.events)).not.toContain('"type":"model"');
    const run = await t.db
      .prepare("SELECT model, cost_micro FROM free_runs WHERE uid = 'ann'")
      .first<{ model: string; cost_micro: number }>();
    expect(run).toEqual({
      model: "anthropic/claude-opus-5.5",
      cost_micro: 50_000,
    });

    t.calls.length = 0;
    const lesson = await t.request("/free/lesson", {
      user: "ann",
      body: { transcript: "We worked on fifths.", autoModel: true },
    });
    expect(lesson.status).toBe(200);
    expect(t.calls.map((c) => c.model)).toEqual([
      "anthropic/claude-opus-5.5",
      "openai/gpt-6.2-sol",
    ]);
  });

  it("fixes a tool Auto built on a cheaper model with that model, not the last tier's", async () => {
    const isPick = (request: CompletionRequest) =>
      request.effort === "low" &&
      String(request.messages[0]?.content).startsWith(
        "You choose which AI model",
      );
    const t = setup({
      config: {
        tiers: parseTiers("anthropic/claude-opus-5.5:high:2"),
        freeAutoModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-sol"],
      },
      reply: (request) =>
        isPick(request)
          ? '{"model":"openai/gpt-6.2-sol","reason":"Quick and simple."}'
          : TOOL_REPLY,
      cost: 0.05,
    });
    const made = toolOf(
      await t.build("ann", {
        mode: "create",
        prompt: "a drone",
        autoModel: true,
        payWith: "free",
      }),
    );
    // Free builds use Opus since 11 December; a tool Auto built on a cheaper model before then is
    // recorded with that model.
    await t.db
      .prepare(
        "UPDATE free_runs SET model = 'openai/gpt-6.2-sol' WHERE uid = 'ann'",
      )
      .run();
    t.calls.length = 0;
    expect((await t.build("ann", fix(made))).status).toBe(200);
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([
      ["openai/gpt-6.2-sol", "high"],
    ]);
  });
});
