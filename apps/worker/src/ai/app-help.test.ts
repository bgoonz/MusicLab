import { describe, expect, it } from "vitest";
import { type ChatModel, OpenRouterError } from "@practice-lab/generator";
import { HELP_NEEDS_CREDITS } from "@practice-lab/protocol";
import { readConfig } from "../config";
import { withSettings } from "../settings";
import { CreditLedger } from "../credits/ledger";
import { d1 } from "../test-d1";
import { setup } from "../test-app";

describe("page help (credits only)", () => {
  const HELP_ANSWER = "Press **Start the 10-minute warm-up**.";
  const helpSetup = (
    options: {
      live?: boolean;
      paidChat?: ChatModel;
      dailyMax?: number;
      staff?: string[];
    } = {},
  ) => {
    const ledger = new CreditLedger(d1());
    const base = readConfig({ FIREBASE_PROJECT_ID: "p" });
    const t = setup({
      ledger,
      ...(options.staff ? { staff: options.staff } : {}),
      cost: 0.01,
      reply: HELP_ANSWER,
      ...(options.paidChat ? { paidChat: options.paidChat } : {}),
      config: {
        billing: {
          ...base.billing,
          live: options.live ?? true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
        help: {
          ...base.help,
          model: "anthropic/claude-haiku-5.5",
          holdUsd: 0.07,
          dailyMax: options.dailyMax ?? 60,
          maxTokens: 1500,
        },
      },
    });
    const ask = async (user: string, question = "How do I start?") => {
      const response = await t.request("/free/help", {
        user,
        body: {
          messages: [{ role: "user", text: question }],
          path: "/calendar",
          page: '[1] button "Start the 10-minute warm-up"',
        },
      });
      if (!response.headers.get("content-type")?.includes("ndjson"))
        return {
          status: response.status,
          json: (await response.json()) as { error: string; code: string },
        };
      return {
        status: response.status,
        events: (await response.text())
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line) as { type: string; text?: string }),
      };
    };
    return { ...t, ledger, ask };
  };

  it("answers on the server's help model and charges credits, never the free allowance", async () => {
    const t = helpSetup();
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    const before = await t.status("a");
    const result = await t.ask("a");
    expect(result.status).toBe(200);
    expect(result.events?.at(-1)).toMatchObject({
      type: "answer",
      text: HELP_ANSWER,
      // The real charge, read after it settled: the panel has nothing else to go by at a first question.
      cost: { paid: true, chargedMicro: 10_000, credits: expect.any(Number) },
    });
    expect(t.calls.at(-1)?.model).toBe("anthropic/claude-haiku-5.5");
    expect(t.calls.at(-1)?.effort).toBe("low");
    expect(t.calls.at(-1)?.maxTokens).toBeLessThanOrEqual(1500);
    // The server's instructions and site guide, cached; the page goes with the question.
    expect(JSON.stringify(t.calls.at(-1)?.messages[0])).toContain(
      "page help in Practice Lab",
    );
    expect(t.calls.at(-1)?.messages.at(-1)?.content).toContain(
      '<page path="/calendar">',
    );
    expect((await t.ledger.balance("a")).balanceMicro).toBe(990_000);
    const after = await t.status("a");
    expect(after.used).toBe(before.used);
    expect(after.assists.used).toBe(before.assists.used);
  });

  it("refuses without credits, and when billing is off for the account", async () => {
    const t = helpSetup();
    const none = await t.ask("a");
    expect(none.status).toBe(402);
    expect(none.json?.error).toContain("Page help uses credits");
    expect(t.calls).toHaveLength(0);
    const off = helpSetup({ live: false });
    expect((await off.ask("a")).json?.code).toBe("help_needs_credits");
  });

  it("says how many credits a question needs, as many as it really holds", async () => {
    const live = readConfig(withSettings({ FIREBASE_PROJECT_ID: "p" }));
    expect(Math.round(live.help.holdUsd * live.billing.creditsPerUsd)).toBe(
      HELP_NEEDS_CREDITS,
    );
    const t = helpSetup();
    // Some credit, but less than a question holds.
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 30_000,
      now: 1,
    });
    const refused = await t.ask("a");
    expect(refused.json?.code).toBe("no_credits");
    expect(refused.json?.error).toContain(`needs ${HELP_NEEDS_CREDITS} set`);
  });

  it("needs sign-in", async () => {
    const t = helpSetup();
    const response = await t.request("/free/help", {
      body: { messages: [{ role: "user", text: "Hi" }], path: "/", page: "" },
    });
    expect(response.status).toBe(401);
  });

  it("refuses a request that tries to pick the model or sends no question", async () => {
    const t = helpSetup();
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    const bad = await t.request("/free/help", {
      user: "a",
      body: {
        messages: [{ role: "assistant", text: "Hi" }],
        path: "/",
        page: "",
      },
    });
    expect(bad.status).toBe(400);
    await t.request("/free/help", {
      user: "a",
      body: {
        messages: [{ role: "user", text: "Hi" }],
        path: "/",
        page: "",
        model: "some/expensive-model",
      },
    });
    expect(t.calls.at(-1)?.model).toBe("anthropic/claude-haiku-5.5");
  });

  it("works while a build is running, and doesn't block one", async () => {
    const t = helpSetup();
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await t.ledger.hold({
      id: "running-build",
      uid: "a",
      amountMicro: 1_000_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
      exclusive: true,
    });
    expect((await t.ask("a")).status).toBe(200);
    // An open help hold doesn't stop a build from starting.
    await t.ledger.settle({
      id: "running-build",
      costMicro: 0,
      ok: false,
      now: 2,
    });
    await t.ledger.hold({
      id: "help:open",
      uid: "a",
      amountMicro: 70_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
    });
    const build = await t.ledger.hold({
      id: "next-build",
      uid: "a",
      amountMicro: 1_000_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
      exclusive: true,
    });
    expect(build.ok).toBe(true);
  });

  it("has a daily limit per account", async () => {
    const t = helpSetup({ dailyMax: 2 });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    expect((await t.ask("a")).status).toBe(200);
    expect((await t.ask("a")).status).toBe(200);
    const third = await t.ask("a");
    expect(third.status).toBe(429);
    expect(third.json?.code).toBe("help_daily_limit");
    t.setClock(new Date("2026-12-06T12:00:01Z"));
    expect((await t.ask("a")).status).toBe(200);
  });

  it("counts questions and credits used for staff, with no accounts in it", async () => {
    const t = helpSetup({ staff: ["bryan"] });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    await t.ledger.credit({
      uid: "b",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    await t.ask("a");
    await t.ask("a");
    await t.ask("b");
    // A build's hold isn't page help.
    await t.ledger.hold({
      id: "build-1",
      uid: "a",
      amountMicro: 100_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
    });

    expect((await t.request("/free/help/stats", { user: "a" })).status).toBe(
      403,
    );
    expect((await t.request("/free/help/stats")).status).toBe(401);
    const response = await t.request("/free/help/stats", { user: "bryan" });
    expect(response.status).toBe(200);
    const stats = (await response.json()) as {
      enabled: boolean;
      periods: {
        period: string;
        questions: number;
        answered: number;
        people: number;
        credits: number;
      }[];
    };
    // $0.01 a question, at the config's credits per dollar.
    const credits = Math.round(
      0.03 * readConfig({ FIREBASE_PROJECT_ID: "p" }).billing.creditsPerUsd,
    );
    expect(stats.periods.find((p) => p.period === "day")).toEqual({
      period: "day",
      days: 1,
      questions: 3,
      answered: 3,
      people: 2,
      credits,
    });
    expect(JSON.stringify(stats)).not.toMatch(/"a"|"b"|uid/);

    // A week later they're out of the day's count, still in the month's.
    t.setClock(new Date("2026-12-13T12:00:00Z"));
    const later = (await (
      await t.request("/free/help/stats", { user: "bryan" })
    ).json()) as typeof stats;
    expect(later.periods.map((p) => p.questions)).toEqual([0, 0, 3]);
  });

  it("charges nothing when the paid key hits its limit", async () => {
    const limited: ChatModel = {
      complete: async () => {
        throw new OpenRouterError("Key limit exceeded", 403);
      },
    };
    const t = helpSetup({ paidChat: limited });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    const result = await t.ask("a");
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "paid_limit",
    });
    expect((await t.ledger.balance("a")).balanceMicro).toBe(1_000_000);
  });
});
