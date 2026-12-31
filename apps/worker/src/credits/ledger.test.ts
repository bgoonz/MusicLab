import { describe, expect, it } from "vitest";
import { CreditLedger, HOLD_TIMEOUT_MS, utcDay } from "./ledger";
import { d1 } from "../test-d1";

function ledger() {
  let n = 0;
  return new CreditLedger(d1(), () => `id-${++n}`);
}

describe("CreditLedger", () => {
  it("adds purchases once per external event and records the balance after each entry", async () => {
    const l = ledger();
    const first = await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 5_000_000,
      ref: "evt_1",
      now: 1,
    });
    expect(first.ok && first.entry.balanceAfterMicro).toBe(5_000_000);
    expect(
      await l.credit({
        uid: "u",
        kind: "purchase",
        amountMicro: 5_000_000,
        ref: "evt_1",
        now: 2,
      }),
    ).toEqual({ ok: false, reason: "duplicate" });
    expect((await l.balance("u")).balanceMicro).toBe(5_000_000);
  });

  it("holds credit, charges the real cost capped at the hold, and settles once", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 1_000_000, now: 1 });
    expect(
      await l.hold({ id: "h1", uid: "u", amountMicro: 400_000, now: 2 }),
    ).toEqual({ ok: true });
    expect(await l.balance("u")).toEqual({
      balanceMicro: 1_000_000,
      reservedMicro: 400_000,
      availableMicro: 600_000,
    });
    expect(
      await l.settle({ id: "h1", costMicro: 900_000, ok: true, now: 3 }),
    ).toEqual({ chargedMicro: 400_000 });
    expect(
      await l.settle({ id: "h1", costMicro: 900_000, ok: true, now: 4 }),
    ).toBeNull();
    expect(await l.balance("u")).toEqual({
      balanceMicro: 600_000,
      reservedMicro: 0,
      availableMicro: 600_000,
    });
    const history = await l.history("u");
    expect(
      history.map((e) => [e.kind, e.amountMicro, e.balanceAfterMicro]),
    ).toEqual([
      ["usage", -400_000, 600_000],
      ["grant", 1_000_000, 1_000_000],
    ]);
  });

  it("refuses a hold larger than what's available, counting other holds", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 500_000, now: 1 });
    expect(
      await l.hold({ id: "h1", uid: "u", amountMicro: 300_000, now: 2 }),
    ).toEqual({ ok: true });
    expect(
      await l.hold({ id: "h2", uid: "u", amountMicro: 300_000, now: 3 }),
    ).toEqual({ ok: false, reason: "insufficient" });
    expect(
      await l.hold({ id: "h3", uid: "nobody", amountMicro: 1, now: 3 }),
    ).toEqual({ ok: false, reason: "insufficient" });
  });

  it("says a paid request lacks credit, not that one is running, when only a page help question is open", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 500_000, now: 1 });
    // Help and relay holds don't make an exclusive request busy, so they mustn't be named as the reason either.
    expect(
      await l.hold({ id: "help:1", uid: "u", amountMicro: 70_000, now: 2 }),
    ).toEqual({ ok: true });
    expect(
      await l.hold({ id: "turn:1", uid: "u", amountMicro: 70_000, now: 2 }),
    ).toEqual({ ok: true });
    expect(
      await l.hold({
        id: "b1",
        uid: "u",
        amountMicro: 1_000_000,
        now: 3,
        exclusive: true,
      }),
    ).toEqual({ ok: false, reason: "insufficient" });
    // A build that fits is placed beside them; a second one is busy.
    expect(
      await l.hold({
        id: "b2",
        uid: "u",
        amountMicro: 100_000,
        now: 3,
        exclusive: true,
      }),
    ).toEqual({ ok: true });
    expect(
      await l.hold({
        id: "b3",
        uid: "u",
        amountMicro: 100_000,
        now: 3,
        exclusive: true,
      }),
    ).toEqual({ ok: false, reason: "busy" });
  });

  it("charges nothing for a failed request or an expired hold", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 500_000, now: 1 });
    await l.hold({ id: "failed", uid: "u", amountMicro: 200_000, now: 2 });
    expect(
      await l.settle({ id: "failed", costMicro: 150_000, ok: false, now: 3 }),
    ).toEqual({ chargedMicro: 0 });
    await l.hold({ id: "lost", uid: "u", amountMicro: 200_000, now: 4 });
    await l.expireStale(4 + HOLD_TIMEOUT_MS + 1);
    expect(await l.balance("u")).toEqual({
      balanceMicro: 500_000,
      reservedMicro: 0,
      availableMicro: 500_000,
    });
  });

  it("charges a request that settles after its hold expired, once, capped at the hold and the credit available", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 1_000_000, now: 1 });
    await l.hold({ id: "slow", uid: "u", amountMicro: 400_000, now: 2 });
    await l.expireStale(3 + HOLD_TIMEOUT_MS);
    // Without `late` (e.g. the relay, which then hands nothing over) an expired hold stays uncharged.
    expect(
      await l.settle({
        id: "slow",
        costMicro: 300_000,
        ok: true,
        now: 4 + HOLD_TIMEOUT_MS,
      }),
    ).toBeNull();
    expect(
      await l.settle({
        id: "slow",
        costMicro: 900_000,
        upstreamMicro: 900_000,
        ok: true,
        now: 4 + HOLD_TIMEOUT_MS,
        late: true,
      }),
    ).toEqual({ chargedMicro: 400_000 });
    expect(
      await l.settle({
        id: "slow",
        costMicro: 900_000,
        ok: true,
        now: 5 + HOLD_TIMEOUT_MS,
        late: true,
      }),
    ).toBeNull();
    expect(await l.balance("u")).toEqual({
      balanceMicro: 600_000,
      reservedMicro: 0,
      availableMicro: 600_000,
    });
    expect((await l.history("u"))[0]).toMatchObject({
      kind: "usage",
      amountMicro: -400_000,
      balanceAfterMicro: 600_000,
      ref: "slow",
    });

    // Credit another hold has reserved isn't taken.
    await l.hold({
      id: "slow2",
      uid: "u",
      amountMicro: 400_000,
      now: 10 + HOLD_TIMEOUT_MS,
    });
    await l.expireStale(11 + 2 * HOLD_TIMEOUT_MS);
    await l.hold({
      id: "other",
      uid: "u",
      amountMicro: 500_000,
      now: 12 + 2 * HOLD_TIMEOUT_MS,
    });
    expect(
      await l.settle({
        id: "slow2",
        costMicro: 300_000,
        ok: true,
        now: 13 + 2 * HOLD_TIMEOUT_MS,
        late: true,
      }),
    ).toEqual({ chargedMicro: 100_000 });
    expect(await l.balance("u")).toEqual({
      balanceMicro: 500_000,
      reservedMicro: 500_000,
      availableMicro: 0,
    });

    // A late failure is charged nothing.
    const m = ledger();
    await m.credit({ uid: "u", kind: "grant", amountMicro: 1_000_000, now: 1 });
    await m.hold({ id: "h", uid: "u", amountMicro: 400_000, now: 2 });
    await m.expireStale(3 + HOLD_TIMEOUT_MS);
    expect(
      await m.settle({
        id: "h",
        costMicro: 300_000,
        ok: false,
        now: 4 + HOLD_TIMEOUT_MS,
        late: true,
      }),
    ).toEqual({ chargedMicro: 0 });
    expect(
      await m.settle({
        id: "h",
        costMicro: 300_000,
        ok: true,
        now: 5 + HOLD_TIMEOUT_MS,
        late: true,
      }),
    ).toBeNull();
    expect((await m.balance("u")).balanceMicro).toBe(1_000_000);
  });

  it("refuses refunds and adjustments that would take the balance below zero", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 100,
      ref: "evt_1",
      now: 1,
    });
    expect(
      await l.credit({
        uid: "u",
        kind: "refund",
        amountMicro: -200,
        ref: "evt_2",
        now: 2,
      }),
    ).toEqual({ ok: false, reason: "insufficient" });
    expect(
      (
        await l.credit({
          uid: "u",
          kind: "refund",
          amountMicro: -100,
          ref: "evt_2",
          now: 3,
        })
      ).ok,
    ).toBe(true);
    expect((await l.balance("u")).balanceMicro).toBe(0);
    await expect(
      l.credit({ uid: "u", kind: "purchase", amountMicro: -1, now: 4 }),
    ).rejects.toThrow(/adds credit/);
  });
});

describe("refundedFor", () => {
  it("adds up refunds recorded against a payment", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 1_000_000,
      ref: "pi_1",
      now: 1,
    });
    await l.credit({
      uid: "u",
      kind: "refund",
      amountMicro: -250_000,
      ref: "pi_1:250",
      now: 2,
    });
    await l.credit({
      uid: "u",
      kind: "refund",
      amountMicro: -250_000,
      ref: "pi_1:500",
      now: 3,
    });
    await l.credit({ uid: "u", kind: "grant", amountMicro: 5, now: 4 });
    expect(await l.refundedFor("pi_1")).toBe(500_000);
    expect(await l.refundedFor("pi_2")).toBe(0);
  });
});

describe("paid credit is spent first (bug hunt A, decided 7 December)", () => {
  it("replays the ledger into paid and granted credit", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 1_000_000, now: 1 });
    await l.hold({ id: "h1", uid: "u", amountMicro: 500_000, now: 2 });
    await l.settle({ id: "h1", costMicro: 500_000, ok: true, now: 3 }); // no paid credit yet: from the grant
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 2_500_000,
      ref: "pi_1",
      now: 4,
    });
    expect(await l.paidCreditMicro("u")).toBe(2_500_000);
    await l.hold({ id: "h2", uid: "u", amountMicro: 2_700_000, now: 5 });
    await l.settle({ id: "h2", costMicro: 2_700_000, ok: true, now: 6 }); // 2.5M paid, then 0.2M granted
    expect(await l.paidCreditMicro("u")).toBe(0);
    expect((await l.balance("u")).balanceMicro).toBe(300_000);
    expect(await l.refundableMicro("u")).toBe(0);
  });

  it("puts paid credit back for an undone refund and a won dispute, and keeps open holds out", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 2_500_000,
      ref: "pi_1",
      now: 1,
    });
    await l.credit({ uid: "u", kind: "grant", amountMicro: 1_000_000, now: 2 });
    await l.credit({
      uid: "u",
      kind: "refund",
      amountMicro: -2_500_000,
      ref: "pi_1:dispute",
      now: 3,
    });
    expect(await l.paidCreditMicro("u")).toBe(0);
    await l.credit({
      uid: "u",
      kind: "refund",
      amountMicro: 2_500_000,
      ref: "pi_1:dispute-won",
      now: 4,
    });
    expect(await l.paidCreditMicro("u")).toBe(2_500_000);
    expect(await l.refundedFor("pi_1")).toBe(0);
    await l.hold({ id: "h", uid: "u", amountMicro: 1_000_000, now: 5 });
    expect(await l.refundableMicro("u")).toBe(1_500_000);
  });

  it("gives back as paid credit only what a dispute took from paid credit", async () => {
    const l = ledger();
    const add = (
      kind: "purchase" | "grant" | "refund",
      amountMicro: number,
      ref: string,
    ) => l.credit({ uid: "u", kind, amountMicro, ref, now: 1 });
    await add("purchase", 2_500_000, "pi_1");
    await l.hold({ id: "h", uid: "u", amountMicro: 1_500_000, now: 2 });
    await l.settle({ id: "h", costMicro: 1_500_000, ok: true, now: 3 });
    await add("grant", 2_500_000, "g");
    // $1 of it is left from the purchase, the rest was given.
    await add("refund", -2_500_000, "pi_1:dispute");
    expect(await l.paidCreditMicro("u")).toBe(0);
    await add("refund", 2_500_000, "pi_1:dispute-won");
    expect((await l.balance("u")).balanceMicro).toBe(3_500_000);
    expect(await l.paidCreditMicro("u")).toBe(1_000_000);
    expect(await l.refundableMicro("u")).toBe(1_000_000);
  });

  it("counts a won dispute written as an adjustment before the fix", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 2_500_000,
      ref: "pi_1",
      now: 1,
    });
    await l.credit({
      uid: "u",
      kind: "refund",
      amountMicro: -2_500_000,
      ref: "pi_1:dispute",
      now: 2,
    });
    await l.credit({
      uid: "u",
      kind: "adjustment",
      amountMicro: 2_500_000,
      ref: "pi_1:dispute-won",
      now: 3,
    });
    expect(await l.refundedFor("pi_1")).toBe(0);
    expect(await l.paidCreditMicro("u")).toBe(2_500_000);
  });

  it("a refund request sets aside only paid credit and leaves the grant", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 2_500_000,
      ref: "pi_1",
      now: 1,
    });
    await l.credit({ uid: "u", kind: "grant", amountMicro: 2_500_000, now: 2 });
    expect(
      (await l.requestRefund({ uid: "u", reason: "requested", now: 3 }))
        ?.amountMicro,
    ).toBe(2_500_000);
    expect(await l.balance("u")).toEqual({
      balanceMicro: 2_500_000,
      reservedMicro: 0,
      availableMicro: 2_500_000,
    });
    expect((await l.history("u", 1))[0]).toMatchObject({
      kind: "adjustment",
      amountMicro: -2_500_000,
      balanceAfterMicro: 2_500_000,
    });
    expect(
      await l.requestRefund({ uid: "u", reason: "requested", now: 4 }),
    ).toBeNull();
  });
});

describe("requestRefund (decision 13)", () => {
  it("sets aside unused credit, keeps held credit, and records the request", async () => {
    let n = 0;
    const db = d1();
    const l = new CreditLedger(db, () => `id-${++n}`);
    expect(
      await l.requestRefund({ uid: "u", reason: "requested", now: 1 }),
    ).toBeNull();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 5_000_000,
      ref: "evt_1",
      now: 1,
    });
    expect(
      (await l.hold({ id: "h1", uid: "u", amountMicro: 1_000_000, now: 2 })).ok,
    ).toBe(true);
    expect(
      (await l.requestRefund({ uid: "u", reason: "account_deleted", now: 3 }))
        ?.amountMicro,
    ).toBe(4_000_000);
    expect(await l.balance("u")).toMatchObject({
      balanceMicro: 1_000_000,
      reservedMicro: 1_000_000,
    });
    const row = await db
      .prepare("SELECT amount_micro AS amount, status FROM refund_requests")
      .first<{ amount: number; status: string }>();
    expect(row).toEqual({ amount: 4_000_000, status: "open" });
    expect(
      await l.requestRefund({ uid: "u", reason: "requested", now: 4 }),
    ).toBeNull();
  });

  it("a refund request takes only unused credit, in one step, and leaves held credit in place", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 5_000_000,
      ref: "evt_r",
      now: 1,
    });
    expect(
      await l.hold({ id: "h", uid: "u", amountMicro: 2_000_000, now: 2 }),
    ).toEqual({ ok: true });
    const request = await l.requestRefund({
      uid: "u",
      reason: "requested",
      now: 3,
    });
    expect(request?.amountMicro).toBe(3_000_000);
    expect(await l.balance("u")).toEqual({
      balanceMicro: 2_000_000,
      reservedMicro: 2_000_000,
      availableMicro: 0,
    });
    // Nothing left to refund, and the hold still settles normally.
    expect(
      await l.requestRefund({ uid: "u", reason: "requested", now: 4 }),
    ).toBeNull();
    expect(
      await l.settle({ id: "h", costMicro: 500_000, ok: true, now: 5 }),
    ).toEqual({ chargedMicro: 500_000 });
    expect(await l.balance("u")).toEqual({
      balanceMicro: 1_500_000,
      reservedMicro: 0,
      availableMicro: 1_500_000,
    });
  });

  it("never lets reserved credit exceed the balance", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 1_000_000,
      ref: "evt_i",
      now: 1,
    });
    await l.hold({ id: "h", uid: "u", amountMicro: 800_000, now: 2 });
    // Taking credit away below what's held is refused by the database itself.
    expect(
      await l.credit({
        uid: "u",
        kind: "adjustment",
        amountMicro: -500_000,
        now: 3,
      }),
    ).toEqual({ ok: false, reason: "insufficient" });
    expect(
      await l.hold({ id: "h2", uid: "u", amountMicro: 300_000, now: 4 }),
    ).toEqual({ ok: false, reason: "insufficient" });
    expect(await l.balance("u")).toEqual({
      balanceMicro: 1_000_000,
      reservedMicro: 800_000,
      availableMicro: 200_000,
    });
  });

  it("settles a hold exactly once even when two settles arrive", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 1_000_000,
      ref: "evt_s",
      now: 1,
    });
    await l.hold({ id: "h", uid: "u", amountMicro: 600_000, now: 2 });
    // D1 runs batches one after another, so the second settle sees the first one's claim.
    const a = await l.settle({ id: "h", costMicro: 400_000, ok: true, now: 3 });
    const b = await l.settle({ id: "h", costMicro: 400_000, ok: true, now: 3 });
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await l.balance("u")).toEqual({
      balanceMicro: 600_000,
      reservedMicro: 0,
      availableMicro: 600_000,
    });
  });
});

describe("relay holds (task 32)", () => {
  const relay = (
    l: CreditLedger,
    id: string,
    extra: Partial<Parameters<CreditLedger["holdRelay"]>[0]> = {},
  ) =>
    l.holdRelay({
      id: `turn:${id}`,
      uid: "u",
      amountMicro: 1_000_000,
      now: 10,
      accountLimit: 1,
      serviceLimit: 10,
      ...extra,
    });

  it("lets only one of two simultaneous requests take the account's last slot", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 5_000_000,
      ref: "p",
      now: 1,
    });
    const results = await Promise.all([relay(l, "a"), relay(l, "b")]);
    expect(results).toContainEqual({ ok: true });
    expect(results).toContainEqual({ ok: false, reason: "account_limit" });
    expect(await l.balance("u")).toMatchObject({ reservedMicro: 1_000_000 });
  });

  it("doesn't count failed or expired attempts toward the limit", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 5_000_000,
      ref: "p",
      now: 1,
    });
    expect(await relay(l, "a")).toEqual({ ok: true });
    await l.settle({ id: "turn:a", costMicro: 0, ok: false, now: 11 });
    expect(await relay(l, "b", { now: 12 })).toEqual({ ok: true });
    // An open hold the Worker never settled expires, and frees its slot too.
    expect(await relay(l, "c", { now: 13 + HOLD_TIMEOUT_MS })).toEqual({
      ok: true,
    });
    // A charged one counts.
    await l.settle({
      id: "turn:c",
      costMicro: 1_000_000,
      ok: true,
      now: 14 + HOLD_TIMEOUT_MS,
    });
    expect(await relay(l, "d", { now: 15 + HOLD_TIMEOUT_MS })).toEqual({
      ok: false,
      reason: "account_limit",
    });
    expect(await l.balance("u")).toEqual({
      balanceMicro: 4_000_000,
      reservedMicro: 0,
      availableMicro: 4_000_000,
    });
  });

  it("stops every account at the service-wide limit, even at the same moment", async () => {
    const l = ledger();
    for (const uid of ["u", "v", "w"])
      await l.credit({
        uid,
        kind: "purchase",
        amountMicro: 5_000_000,
        ref: uid,
        now: 1,
      });
    const results = await Promise.all(
      ["u", "v", "w"].map((uid) => relay(l, uid, { uid, serviceLimit: 2 })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results).toContainEqual({ ok: false, reason: "service_limit" });
  });

  it("refuses without enough credit, and writes nothing", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 500_000,
      ref: "p",
      now: 1,
    });
    expect(await relay(l, "a", { requestKey: "key-12345" })).toEqual({
      ok: false,
      reason: "insufficient",
    });
    expect(await l.relayRequest("u", "key-12345")).toBeNull();
    expect(await l.balance("u")).toMatchObject({ reservedMicro: 0 });
  });

  it("takes one hold per idempotency key, and moves the key on after a failure", async () => {
    const l = ledger();
    await l.credit({
      uid: "u",
      kind: "purchase",
      amountMicro: 5_000_000,
      ref: "p",
      now: 1,
    });
    const results = await Promise.all([
      relay(l, "a", { requestKey: "key-12345", accountLimit: 4 }),
      relay(l, "b", { requestKey: "key-12345", accountLimit: 4 }),
    ]);
    expect(results).toContainEqual({ ok: true });
    expect(results).toContainEqual({ ok: false, reason: "duplicate" });
    const first = await l.relayRequest("u", "key-12345");
    expect(first).toMatchObject({ outcome: null });
    await l.settle({ id: first!.holdId, costMicro: 0, ok: false, now: 11 });
    expect(
      await relay(l, "c", {
        requestKey: "key-12345",
        accountLimit: 4,
        now: 12,
      }),
    ).toEqual({ ok: true });
    expect(await l.relayRequest("u", "key-12345")).toMatchObject({
      holdId: "turn:c",
      outcome: null,
    });
    // Another account's same key is its own.
    await l.credit({
      uid: "v",
      kind: "purchase",
      amountMicro: 5_000_000,
      ref: "pv",
      now: 1,
    });
    expect(
      await relay(l, "d", { uid: "v", requestKey: "key-12345", now: 12 }),
    ).toEqual({ ok: true });
  });

  it("only makes relay holds", async () => {
    await expect(
      ledger().holdRelay({
        id: "x",
        uid: "u",
        amountMicro: 1,
        now: 1,
        accountLimit: 1,
        serviceLimit: 1,
      }),
    ).rejects.toThrow();
  });
});

describe("uncharged paid builds per UTC day (E17, audit finding 2)", () => {
  const DAY = 86_400_000;
  const noon = 20_000 * DAY + DAY / 2;

  it("finds the UTC day's start and the next midnight", () => {
    expect(utcDay(noon)).toEqual({ start: 20_000 * DAY, next: 20_001 * DAY });
    expect(utcDay(20_001 * DAY)).toEqual({
      start: 20_001 * DAY,
      next: 20_002 * DAY,
    });
  });

  it("counts cancelled, failed and expired builds without a charge, and nothing else", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 9_000_000, now: 1 });
    const run = async (
      id: string,
      at: number,
      ok: boolean,
      costMicro = 100_000,
    ) => {
      await l.hold({ id, uid: "u", amountMicro: 500_000, now: at });
      await l.settle({ id, costMicro, ok, now: at + 1 });
    };
    await run("cancelled", noon, false);
    await run("failed", noon + 10, false);
    await run("charged", noon + 20, true);
    // A success that happened to cost nothing still delivered a tool.
    await run("free-success", noon + 30, true, 0);
    await l.hold({
      id: "expired",
      uid: "u",
      amountMicro: 500_000,
      now: noon + 40,
    });
    await l.expireStale(noon + 40 + HOLD_TIMEOUT_MS + 1);
    // Still running: not counted yet.
    await l.hold({
      id: "open",
      uid: "u",
      amountMicro: 500_000,
      now: noon + 50,
    });
    // Page help and relay holds have their own limits.
    await run("help:x", noon + 60, false);
    await l.credit({
      uid: "other",
      kind: "grant",
      amountMicro: 9_000_000,
      now: 1,
    });
    await l.hold({
      id: "theirs",
      uid: "other",
      amountMicro: 500_000,
      now: noon,
    });
    await l.settle({ id: "theirs", costMicro: 0, ok: false, now: noon + 1 });

    expect(await l.unchargedToday("u", utcDay(noon).start)).toBe(3);
    expect(await l.unchargedToday("other", utcDay(noon).start)).toBe(1);
  });

  it("leaves out builds that paused for credits or hit OpenRouter's spending limit", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 9_000_000, now: 1 });
    const fail = async (id: string, reason?: string) => {
      await l.hold({ id, uid: "u", amountMicro: 500_000, now: noon });
      await l.settle({
        id,
        costMicro: 0,
        ok: false,
        now: noon + 1,
        ...(reason ? { reason } : {}),
      });
    };
    await fail("paused-1", "credits_short");
    await fail("paused-2", "credits_short");
    await fail("paused-3", "credits_short");
    await fail("key-out", "spending_limit: status 402; out of credits");
    await fail("plain");
    await fail("refused", "content_refused: status 403; flagged");
    expect(await l.unchargedToday("u", utcDay(noon).start)).toBe(2);
  });

  it("keeps song separations apart from builds: neither a failed one nor one running counts", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 9_000_000, now: 1 });
    await l.hold({ id: "stems:a", uid: "u", amountMicro: 50_000, now: noon });
    await l.settle({ id: "stems:a", costMicro: 0, ok: false, now: noon + 1 });
    expect(await l.unchargedToday("u", utcDay(noon).start)).toBe(0);
    // A song at the service doesn't make a build wait.
    await l.hold({ id: "stems:b", uid: "u", amountMicro: 50_000, now: noon });
    expect(
      await l.hold({
        id: "build",
        uid: "u",
        amountMicro: 500_000,
        now: noon,
        exclusive: true,
      }),
    ).toEqual({ ok: true });
  });

  it("charges a build that paused for credits what it cost, capped at its hold (A-2)", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 2_000_000, now: 1 });
    await l.hold({ id: "paused", uid: "u", amountMicro: 500_000, now: noon });
    const paused = await l.settle({
      id: "paused",
      costMicro: 420_000,
      ok: false,
      now: noon + 1,
      reason: "credits_short",
    });
    expect(paused).toEqual({ chargedMicro: 420_000 });
    await l.hold({ id: "over", uid: "u", amountMicro: 300_000, now: noon + 2 });
    const over = await l.settle({
      id: "over",
      costMicro: 900_000,
      ok: false,
      now: noon + 3,
      reason: "credits_short",
    });
    expect(over).toEqual({ chargedMicro: 300_000 });
    // A plain failure still costs nothing.
    await l.hold({
      id: "failed",
      uid: "u",
      amountMicro: 300_000,
      now: noon + 4,
    });
    expect(
      await l.settle({
        id: "failed",
        costMicro: 200_000,
        ok: false,
        now: noon + 5,
      }),
    ).toEqual({ chargedMicro: 0 });
    expect((await l.balance("u")).availableMicro).toBe(2_000_000 - 720_000);
  });

  it("starts again at midnight UTC", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 9_000_000, now: 1 });
    const lateEvening = 20_001 * DAY - 60_000;
    for (const id of ["a", "b", "c"]) {
      await l.hold({ id, uid: "u", amountMicro: 500_000, now: lateEvening });
      await l.settle({ id, costMicro: 0, ok: false, now: lateEvening + 1 });
    }
    expect(await l.unchargedToday("u", utcDay(lateEvening).start)).toBe(3);
    expect(await l.unchargedToday("u", utcDay(20_001 * DAY).start)).toBe(0);
  });
});
