import { readFileSync } from "node:fs";
import type { ChatModel, CompletionRequest } from "@practice-lab/generator";
import type { GenerateEvent } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import { pretendAnthropic, says } from "../build-pool/test-anthropic";
import { readConfig } from "../config";
import { CreditLedger } from "../credits/ledger";
import { APP, BILLING, fix, numberedTools, setup, toolOf } from "../test-app";
import { d1 } from "../test-d1";
import {
  FINISHING_FREE,
  finishFree,
  type Finishing,
  type FreePurse,
} from "./finish-free";

/**
 * A paid build whose credits run out is finished by our free budget (Bryan, 31 December 2026). Here a build may use
 * $0.30 of somebody's $0.60, and its first answer costs $0.35 without making a tool.
 */

/** The free builds an account really gets: wrangler.toml's own FREE_TIERS. */
const LIVE = readConfig({
  FIREBASE_PROJECT_ID: "p",
  FREE_TIERS: /^FREE_TIERS = "(.+)"$/m.exec(
    readFileSync(new URL("../../wrangler.toml", import.meta.url), "utf8"),
  )![1]!,
});
const DRAFT = "Here it is, without a file.";
const chatOf = (
  cost: number,
  answer: (request: CompletionRequest) => string | Promise<string>,
  finishReason = "stop",
) => {
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = {
    complete: async (request) => {
      calls.push(request);
      return {
        text: await answer(request),
        finishReason,
        usage: {
          model: request.model,
          promptTokens: 10,
          completionTokens: 20,
          cachedTokens: 0,
          cost,
        },
      };
    },
  };
  return { chat, calls };
};

function short(
  options: {
    free?: ChatModel;
    paid?: ReturnType<typeof chatOf>;
    pool?: boolean;
    more?: Parameters<typeof setup>[0];
  } = {},
) {
  const ledger = new CreditLedger(d1());
  const paid = options.paid ?? chatOf(0.35, () => DRAFT);
  const tools = numberedTools();
  const free = chatOf(0.2, () => tools());
  const anthropic = pretendAnthropic((asked, signal) =>
    says(tools())(asked, signal),
  );
  const t = setup({
    ledger,
    chat: options.free ?? free.chat,
    paidChat: paid.chat,
    config: {
      billing: { ...BILLING, holdUsd: 0.5 },
      tiers: LIVE.tiers,
      limits: LIVE.limits,
    },
    ...(options.pool ? { pool: { chat: anthropic.chat } } : {}),
    ...options.more,
  });
  let grants = 0;
  const top = async (uid: string, amountMicro = 600_000) =>
    ledger.credit({ uid, kind: "grant", amountMicro, now: ++grants });
  let runs = 0;
  /** A build paid with credits, read to its end. */
  const build = async (
    user: string,
    { ip = "203.0.113.1", check = true, ...body }: Record<string, unknown> = {},
  ) => {
    const runId = `run-finish-${String(++runs).padStart(12, "0")}`;
    const response = await t.app.request("/free/generate", {
      method: "POST",
      headers: {
        Origin: APP,
        "Content-Type": "application/json",
        "CF-Connecting-IP": ip as string,
        Authorization: `Bearer good-${user}`,
        ...(check ? { "X-Firebase-AppCheck": "visitor-check" } : {}),
      },
      body: JSON.stringify({
        mode: "create",
        prompt: "a drone",
        payWith: "credits",
        runId,
        ...body,
      }),
    });
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as GenerateEvent);
    return { runId, events, last: events.at(-1)! };
  };
  const balance = async (uid: string) =>
    (await ledger.balance(uid)).balanceMicro;
  const poolRows = async () =>
    (
      await t.db
        .prepare("SELECT * FROM pool_runs ORDER BY started_at, id")
        .bind()
        .all<Record<string, unknown>>()
    ).results;
  return { ...t, ledger, paid, free, anthropic, top, build, balance, poolRows };
}
const noneLeft = (t: ReturnType<typeof short>) =>
  Object.assign(t.store, {
    begin: async () => ({ ok: false as const, reason: "used_up" as const }),
  });

describe("a paid build whose credits run out", () => {
  it("is finished by the account's own free budget: its credits pay for their part, and it is one of the free builds", async () => {
    const t = short({ pool: true });
    await t.top("a");
    const { events, last, runId } = await t.build("a");
    expect(last).toMatchObject({
      type: "tool",
      cost: {
        paid: true,
        chargedMicro: 350_000,
        balanceCredits: 50,
        finishedFree: true,
      },
    });
    // Told in one line, which stays until it is done.
    const said = events.filter((e) => e.type === "status");
    expect(said.at(-1)!.message).toBe(FINISHING_FREE);
    expect(events.filter((e) => e.type === "error")).toEqual([]);
    // It went on from what the credits had made, on the model free builds use, and not from the pool.
    expect(t.paid.calls).toHaveLength(1);
    expect(t.free.calls).toHaveLength(1);
    expect(t.free.calls[0]!.model).toBe("anthropic/claude-opus-5.5");
    expect(JSON.stringify(t.free.calls[0]!.messages)).toContain(DRAFT);
    expect(await t.poolRows()).toEqual([]);
    expect(await t.balance("a")).toBe(250_000);
    expect((await t.ledger.balance("a")).reservedMicro).toBe(0);
    expect((await t.store.usage("a")).builds).toBe(1);
    const spent = await t.db
      .prepare("SELECT spent_micro, reserved_micro FROM free_budget")
      .bind()
      .all();
    expect(spent.results).toEqual([
      { spent_micro: 200_000, reserved_micro: 0 },
    ]);
    // A page that lost touch hears the same.
    const kept = await (
      await t.request(`/free/run/${runId}`, { user: "a" })
    ).json();
    expect(kept).toMatchObject({
      status: "done",
      event: { type: "tool", cost: { finishedFree: true } },
    });
  });

  it("is finished by the month's pool when the account has no free build left", async () => {
    const t = short({ pool: true });
    noneLeft(t);
    await t.top("a");
    const { last } = await t.build("a");
    expect(last).toMatchObject({
      type: "tool",
      cost: { paid: true, chargedMicro: 350_000, finishedFree: true },
    });
    expect(JSON.stringify(t.anthropic.asked[0]!.messages)).toContain(DRAFT);
    expect(await t.poolRows()).toMatchObject([
      { kind: "build", ok: 1, reserved_micro: 2_000_000, cost_micro: 500_000 },
    ]);
    expect(await t.balance("a")).toBe(250_000);
  });

  it("stops and asks for credits, as before, with FINISH_FREE off", async () => {
    const t = short({
      pool: true,
      more: {
        config: {
          billing: { ...BILLING, holdUsd: 0.5, finishFree: false },
        },
      },
    });
    await t.top("a");
    const { last } = await t.build("a");
    expect(last).toMatchObject({ code: "credits_short", resumable: true });
    expect(t.free.calls).toHaveLength(0);
    expect(await t.balance("a")).toBe(250_000);
  });

  it("asks the pool only for the real app", async () => {
    const t = short({ pool: true });
    noneLeft(t);
    await t.top("a");
    const { last } = await t.build("a", { check: false });
    expect(last).toMatchObject({ code: "credits_short", resumable: true });
    expect(await t.poolRows()).toEqual([]);
  });

  it("goes on to the pool when the free key's service fails", async () => {
    const t = short({
      pool: true,
      free: {
        complete: async () => {
          throw new Error("down");
        },
      },
    });
    await t.top("a");
    const { last } = await t.build("a");
    expect(last).toMatchObject({ type: "tool", cost: { finishedFree: true } });
    expect((await t.store.usage("a")).builds).toBe(0);
    expect(await t.poolRows()).toHaveLength(1);
  });

  it("with nothing to carry on from, is built from the start and charges no credits", async () => {
    const t = short({
      paid: chatOf(0.35, () => "<!doctype html><p>ha", "length"),
    });
    await t.top("a");
    const { last } = await t.build("a");
    expect(last).toMatchObject({
      type: "tool",
      cost: { paid: true, chargedMicro: 0, finishedFree: true },
    });
    expect(await t.balance("a")).toBe(600_000);
    expect((await t.store.usage("a")).builds).toBe(1);
    // The paid key did pay for it, so it is one of the day's three uncharged requests.
    expect(await t.ledger.unchargedToday("a", 0)).toBe(1);
  });

  it("stops as before when free AI can't make it either: the part done is paid for, and credits carry it on", async () => {
    const still = chatOf(0.2, () => "Still no file.");
    const t = short({ free: still.chat, pool: true });
    await t.top("a");
    const { last } = await t.build("a");
    expect(last).toMatchObject({ code: "credits_short", resumable: true });
    expect(await t.balance("a")).toBe(250_000);
    // Not tried at the pool's cost too, and not counted as a free build.
    expect(await t.poolRows()).toEqual([]);
    const { builds, failures } = await t.store.usage("a");
    expect({ builds, failures }).toEqual({ builds: 0, failures: 1 });
    // Nothing is left held.
    const held = await t.db
      .prepare("SELECT busy_until FROM free_users")
      .bind()
      .all();
    expect(held.results).toEqual([{ busy_until: 0 }]);
  });

  it("cancelled while it is being finished, stops at once, charges nothing, and gives the slot back", async () => {
    let asked = () => {};
    const waiting = new Promise<void>((resolve) => (asked = resolve));
    const t = short({
      free: {
        complete: ({ signal }) =>
          new Promise((_resolve, reject) => {
            asked();
            signal?.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            );
          }),
      },
      pool: true,
    });
    await t.top("a");
    const running = t.build("a", { runId: "run-cancelled-0001" });
    await waiting;
    await t.request("/free/run/run-cancelled-0001/cancel", {
      user: "a",
      body: {},
    });
    await running;
    expect(
      await (
        await t.request("/free/run/run-cancelled-0001", { user: "a" })
      ).json(),
    ).toMatchObject({ status: "failed", code: "cancelled" });
    expect(await t.balance("a")).toBe(600_000);
    expect((await t.ledger.balance("a")).reservedMicro).toBe(0);
    expect((await t.store.usage("a")).builds).toBe(0);
    expect(await t.poolRows()).toEqual([]);
  }, 15_000);
});

describe("many builds started with a little credit", () => {
  it("get no more free finishes than there are free builds", async () => {
    const t = short({ pool: true });
    const ends: string[] = [];
    for (let i = 0; i < 8; i++) {
      await t.top("a", 600_000 - (await t.balance("a")));
      const { last } = await t.build("a");
      ends.push(last.type === "tool" ? "finished" : "stopped");
    }
    // The account's own two, ever, then the pool's two a day.
    expect(ends).toEqual([
      ...Array<string>(4).fill("finished"),
      ...Array<string>(4).fill("stopped"),
    ]);
    expect((await t.store.usage("a")).builds).toBe(2);
    expect(await t.poolRows()).toHaveLength(2);
  });

  it("nor by using many accounts on one network", async () => {
    const t = short({ pool: true });
    noneLeft(t);
    const ends: boolean[] = [];
    for (const uid of ["a", "b", "c", "d", "e", "f"]) {
      await t.top(uid);
      ends.push((await t.build(uid)).last.type === "tool");
    }
    expect(ends).toEqual([true, true, true, true, false, false]);
  });

  it("nor by starting with less credit than a build must have", async () => {
    const t = short({ pool: true });
    await t.top("a", 10_000);
    const { last } = await t.build("a");
    expect(last).toMatchObject({ code: "no_credits" });
    expect(t.paid.calls).toHaveLength(0);
    expect((await t.store.usage("a")).builds).toBe(0);
  });
});

describe("after our free budget finished a tool", () => {
  it("its automatic fix is free, whichever purse finished it", async () => {
    for (const pool of [false, true]) {
      const t = short({ pool });
      if (pool) noneLeft(t);
      await t.top("a");
      const { events } = await t.build("a");
      const { last } = await t.build("a", {
        ...fix(toolOf({ events })),
        payWith: "free",
      });
      expect(last).toMatchObject({
        type: "tool",
        cost: { paid: false, kind: "repair" },
      });
      expect(await t.balance("a")).toBe(250_000);
    }
  });

  it("its picture isn't charged", async () => {
    const paidFor: boolean[] = [];
    const t = short({
      more: {
        draw: async (_prompt, paid) => {
          paidFor.push(paid);
          return { ok: false } as never;
        },
      },
    });
    await t.top("a");
    const { runId } = await t.build("a");
    await t.request("/free/picture", {
      user: "a",
      body: { title: "Drone Lab", description: "A drone.", run: runId },
    });
    expect(paidFor).not.toContain(true);
    expect(await t.balance("a")).toBe(250_000);
  });
});

describe("finishFree", () => {
  const purseOf = () => {
    const settle = vi.fn<FreePurse["settle"]>(async () => {});
    return { settle, purse: { tier: {}, chat: {}, settle } as never };
  };
  const base = () => ({
    short: new Error("short"),
    finishing: { purse: null, working: false, afresh: false } as Finishing,
    onStart: async () => {},
  });

  it("ends before the run's own deadline, so the draft is still kept, and counts all it set aside", async () => {
    const { settle, purse } = purseOf();
    const options = base();
    await expect(
      finishFree({
        ...options,
        purses: [async () => purse],
        signal: new AbortController().signal,
        timeLeftMs: 20,
        build: () => new Promise(() => {}),
      }),
    ).rejects.toBe(options.short);
    expect(settle).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ok: false }),
      true,
    );
    expect(options.finishing.purse).toBeNull();
  });

  it("gives back what was taken when the run was stopped meanwhile", async () => {
    const { settle, purse } = purseOf();
    const stop = new AbortController();
    const options = base();
    const build = vi.fn();
    await expect(
      finishFree({
        ...options,
        purses: [
          async () => {
            stop.abort();
            return purse;
          },
        ],
        signal: stop.signal,
        timeLeftMs: 1_000,
        build,
      }),
    ).rejects.toBe(options.short);
    expect(build).not.toHaveBeenCalled();
    expect(settle).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ok: false }),
      false,
    );
  });
});
