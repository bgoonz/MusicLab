import type { DrawOutcome } from "./picture";
import { describe, expect, it, vi } from "vitest";
import type { CompletionRequest } from "@practice-lab/generator";
import { readConfig, type FreeConfig } from "../config";
import { CreditLedger } from "../credits/ledger";
import { d1 } from "../test-d1";
import { setup } from "../test-app";

describe("drawn pictures of tools (picture.ts)", () => {
  const body = {
    title: "Silent bars",
    category: "Metronome",
    description: "Keep time through silence.",
    style: "engraving",
  };
  const IMAGE = "engraving1;640 328;iM8 8L632 8L632 320Z";
  /** The text model: the check says ok, then it chooses. Free here, so the sums below are the drawing's. */
  const words = (verdict = "ok") => ({
    cost: 0,
    reply: (request: CompletionRequest) =>
      String(request.messages[0]!.content).startsWith("You check")
        ? JSON.stringify({ verdict, reason: "" })
        : '{"objects":["metronome"]}',
  });
  const on = (over: Partial<FreeConfig["pictures"]> = {}) => ({
    pictures: {
      ...readConfig({ FIREBASE_PROJECT_ID: "p" }).pictures,
      monthlyUsd: 4,
      ...over,
    },
  });
  const ask = async (t: ReturnType<typeof setup>, user = "ann", sent = body) =>
    (await (await t.request("/free/picture", { user, body: sent })).json()) as {
      status?: string;
      reason?: string;
      image?: string;
    };

  it("is off until a monthly budget is set, and needs an account", async () => {
    const draw = vi.fn(
      async (): Promise<DrawOutcome> => ({
        ok: true,
        image: IMAGE,
      }),
    );
    const off = setup({ ...words(), draw });
    expect(await ask(off)).toEqual({ status: "none", reason: "off" });
    const t = setup({ ...words(), draw, config: on() });
    expect((await t.request("/free/picture", { body })).status).toBe(401);
    expect(draw).not.toHaveBeenCalled();
    expect(await ask(t)).toMatchObject({ status: "drawn" });
  });

  it("draws nothing for an app that can't show it, or for blocked words", async () => {
    const draw = vi.fn();
    const old = setup({ ...words(), draw, config: on() });
    const { style: _style, ...before } = body;
    expect(
      (await old.request("/free/picture", { user: "ann", body: before }))
        .status,
    ).toBe(400);
    const blocked = setup({ ...words("block"), draw, config: on() });
    expect(await ask(blocked)).toEqual({ status: "none", reason: "blocked" });
    expect(draw).not.toHaveBeenCalled();
  });

  it("counts the check and the choice toward the month, blocked tools too", async () => {
    const t = setup({
      ...words("block"),
      cost: 0.03,
      draw: vi.fn(),
      config: on({ monthlyUsd: 0.1, reserveUsd: 0.08 }),
    });
    expect((await ask(t, "a")).reason).toBe("blocked");
    expect((await ask(t, "b")).reason).toBe("limit");
  });

  it("carries on when the app goes away before the drawing is done", async () => {
    let finish = (_: DrawOutcome) => {};
    const kept: Promise<unknown>[] = [];
    const draw = vi.fn(
      () => new Promise<DrawOutcome>((resolve) => (finish = resolve)),
    );
    const t = setup({
      ...words(),
      draw,
      config: on(),
      waitUntil: (promise) => void kept.push(promise),
    });
    const answer = ask(t);
    await vi.waitFor(() => expect(draw).toHaveBeenCalled());
    expect(kept).toHaveLength(1);
    let ended = false;
    void kept[0]!.then(() => (ended = true));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(ended).toBe(false);
    finish({ ok: true, image: IMAGE, costUsd: 0.01 });
    await kept[0];
    expect(await answer).toMatchObject({ status: "drawn" });
  });

  it("limits each account a day, and lets staff draw more", async () => {
    const t = setup({
      ...words(),
      draw: async () => ({
        ok: true,
        image: IMAGE,
        costUsd: 0.01,
      }),
      config: on({ perDay: 2, staffPerDay: 4 }),
      staff: ["boss"],
    });
    const asked = async (user: string, times: number) => {
      const out = [];
      for (let i = 0; i < times; i++) out.push((await ask(t, user)).status);
      return out;
    };
    expect(await asked("ann", 3)).toEqual(["drawn", "drawn", "none"]);
    expect(await asked("boss", 5)).toEqual([
      "drawn",
      "drawn",
      "drawn",
      "drawn",
      "none",
    ]);
  });

  it("never spends past the month's budget, even when asked all at once", async () => {
    let drawn = 0;
    const t = setup({
      ...words(),
      draw: async () => {
        drawn++;
        return {
          ok: true,
          image: IMAGE,
          costUsd: 0.05,
        };
      },
      config: on({ monthlyUsd: 0.2, reserveUsd: 0.08 }),
    });
    const all = await Promise.all(
      Array.from({ length: 10 }, (_, i) => ask(t, `user-${i}`)),
    );
    expect(all.filter((a) => a.status === "drawn")).toHaveLength(2);
    expect(drawn).toBe(2);
    // 10 cents spent: one more fits beside its hold, then no more.
    expect((await ask(t, "late-1")).status).toBe("drawn");
    expect(await ask(t, "late-2")).toEqual({ status: "none", reason: "limit" });
  });

  it("charges the picture to the credits that paid for the tool, and to nobody else's", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const paidFor: boolean[] = [];
    let drawn: DrawOutcome = {
      ok: true,
      image: IMAGE,
      costUsd: 0.05,
    };
    const t = setup({
      ...words(),
      draw: async (_prompt, paid) => {
        paidFor.push(paid);
        return drawn;
      },
      ledger,
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
        },
        ...on({ perDay: 5, paidPerDay: 3 }),
      },
    });
    const left = async () => (await ledger.balance("ann")).balanceMicro;
    const now = Date.now();
    /** A finished run; one paid with credits has its 17-cent charge in the ledger. */
    const built = async (uid: string, run: string, paid: boolean) => {
      const ref = `hold-${run}`;
      await t.store.startRunResult(uid, run, paid, now);
      if (paid && uid === "ann") {
        await ledger.hold({ id: ref, uid, amountMicro: 1_000_000, now });
        await ledger.settle({ id: ref, costMicro: 170_000, ok: true, now });
      }
      const cost = { paid, credits: 24, chargedMicro: 170_000, ref };
      await t.store.finishRunResult(
        uid,
        run,
        {
          ok: true,
          result: JSON.stringify({ type: "tool", ...(paid ? { cost } : {}) }),
          chargedMicro: paid ? 170_000 : 0,
        },
        now,
      );
    };
    const withRun = (run: string) =>
      ask(t, "ann", { ...body, run } as typeof body);
    const charges = async () =>
      (await ledger.history("ann"))
        .filter((entry) => entry.kind === "usage")
        .map((entry) => entry.amountMicro);

    await built("ann", "run-credits", true);
    const answer = await withRun("run-credits");
    expect(answer.status).toBe("drawn");
    // One build cost: what was taken, what the app shows and the one line in the history are the same.
    expect(answer).toMatchObject({
      cost: { paid: true, chargedMicro: 220_000, ref: "hold-run-credits" },
    });
    expect(await left()).toBe(4_780_000);
    expect(await charges()).toEqual([-220_000]);
    expect((await ledger.history("ann"))[0]!.balanceAfterMicro).toBe(4_780_000);
    // Asked again (the tab closed before it arrived), it is drawn at our cost: never charged twice.
    expect(await withRun("run-credits")).toEqual({
      status: "drawn",
      image: IMAGE,
    });
    expect(await left()).toBe(4_780_000);

    // Free AI, their own key (no such run) and someone else's run: the owners pay.
    await built("ann", "run-free-ai", false);
    await built("bob", "run-of-bobs", true);
    for (const run of ["run-free-ai", "run-of-bobs", "no-such-run"])
      expect((await withRun(run)).status).toBe("drawn");
    expect(await left()).toBe(4_780_000);
    expect(paidFor).toEqual([true, false, false, false, false]);

    // A picture that didn't come costs them nothing: the build alone, and the hold comes back.
    drawn = { ok: false };
    await built("ann", "run-failed", true);
    expect(await withRun("run-failed")).toEqual({
      status: "none",
      reason: "failed",
    });
    expect(await ledger.balance("ann")).toEqual({
      balanceMicro: 4_610_000,
      reservedMicro: 0,
      availableMicro: 4_610_000,
    });
    expect(await charges()).toEqual([-170_000, -220_000]);
    await built("ann", "run-third", true);
    await withRun("run-third");
    await built("ann", "run-fourth", true);
    expect(await withRun("run-fourth")).toEqual({
      status: "none",
      reason: "limit",
    });
    // It never counts as an uncharged build, which would pause paid builds for the day.
    expect(await ledger.unchargedToday("ann", 0)).toBe(0);
  });

  it("gives the money back only when nothing was drawn", async () => {
    const outcomes: DrawOutcome[] = [{ ok: false, costUsd: 0 }, { ok: false }];
    const t = setup({
      ...words(),
      draw: async () => outcomes.shift() ?? { ok: false },
      config: on({ monthlyUsd: 0.1, reserveUsd: 0.08 }),
    });
    expect((await ask(t, "a")).reason).toBe("failed");
    // The first cost nothing, so this one still fits; it may have been billed, so nothing fits after it.
    expect((await ask(t, "b")).reason).toBe("failed");
    expect((await ask(t, "c")).reason).toBe("limit");
  });
});
