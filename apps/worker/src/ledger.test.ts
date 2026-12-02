import { describe, expect, it } from "vitest";
import { CreditLedger, HOLD_TIMEOUT_MS } from "./ledger";
import { d1 } from "./test-d1";

function ledger() {
  let n = 0;
  return new CreditLedger(d1(), () => `id-${++n}`);
}

describe("CreditLedger", () => {
  it("adds purchases once per external event and records the balance after each entry", async () => {
    const l = ledger();
    const first = await l.credit({ uid: "u", kind: "purchase", amountMicro: 5_000_000, ref: "evt_1", now: 1 });
    expect(first.ok && first.entry.balanceAfterMicro).toBe(5_000_000);
    expect(await l.credit({ uid: "u", kind: "purchase", amountMicro: 5_000_000, ref: "evt_1", now: 2 })).toEqual({ ok: false, reason: "duplicate" });
    expect((await l.balance("u")).balanceMicro).toBe(5_000_000);
  });

  it("holds credit, charges the real cost capped at the hold, and settles once", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 1_000_000, now: 1 });
    expect(await l.hold({ id: "h1", uid: "u", amountMicro: 400_000, now: 2 })).toEqual({ ok: true });
    expect(await l.balance("u")).toEqual({ balanceMicro: 1_000_000, reservedMicro: 400_000, availableMicro: 600_000 });
    expect(await l.settle({ id: "h1", costMicro: 900_000, ok: true, now: 3 })).toEqual({ chargedMicro: 400_000 });
    expect(await l.settle({ id: "h1", costMicro: 900_000, ok: true, now: 4 })).toBeNull();
    expect(await l.balance("u")).toEqual({ balanceMicro: 600_000, reservedMicro: 0, availableMicro: 600_000 });
    const history = await l.history("u");
    expect(history.map((e) => [e.kind, e.amountMicro, e.balanceAfterMicro])).toEqual([["usage", -400_000, 600_000], ["grant", 1_000_000, 1_000_000]]);
  });

  it("refuses a hold larger than what's available, counting other holds", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 500_000, now: 1 });
    expect(await l.hold({ id: "h1", uid: "u", amountMicro: 300_000, now: 2 })).toEqual({ ok: true });
    expect(await l.hold({ id: "h2", uid: "u", amountMicro: 300_000, now: 3 })).toEqual({ ok: false, reason: "insufficient" });
    expect(await l.hold({ id: "h3", uid: "nobody", amountMicro: 1, now: 3 })).toEqual({ ok: false, reason: "insufficient" });
  });

  it("charges nothing for a failed request or an expired hold", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "grant", amountMicro: 500_000, now: 1 });
    await l.hold({ id: "failed", uid: "u", amountMicro: 200_000, now: 2 });
    expect(await l.settle({ id: "failed", costMicro: 150_000, ok: false, now: 3 })).toEqual({ chargedMicro: 0 });
    await l.hold({ id: "lost", uid: "u", amountMicro: 200_000, now: 4 });
    await l.expireStale(4 + HOLD_TIMEOUT_MS + 1);
    expect(await l.balance("u")).toEqual({ balanceMicro: 500_000, reservedMicro: 0, availableMicro: 500_000 });
  });

  it("refuses refunds and adjustments that would take the balance below zero", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "purchase", amountMicro: 100, ref: "evt_1", now: 1 });
    expect(await l.credit({ uid: "u", kind: "refund", amountMicro: -200, ref: "evt_2", now: 2 })).toEqual({ ok: false, reason: "insufficient" });
    expect((await l.credit({ uid: "u", kind: "refund", amountMicro: -100, ref: "evt_2", now: 3 })).ok).toBe(true);
    expect((await l.balance("u")).balanceMicro).toBe(0);
    await expect(l.credit({ uid: "u", kind: "purchase", amountMicro: -1, now: 4 })).rejects.toThrow(/adds credit/);
  });
});

describe("refundedFor", () => {
  it("adds up refunds recorded against a payment", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "purchase", amountMicro: 1_000_000, ref: "pi_1", now: 1 });
    await l.credit({ uid: "u", kind: "refund", amountMicro: -250_000, ref: "pi_1:250", now: 2 });
    await l.credit({ uid: "u", kind: "refund", amountMicro: -250_000, ref: "pi_1:500", now: 3 });
    await l.credit({ uid: "u", kind: "grant", amountMicro: 5, now: 4 });
    expect(await l.refundedFor("pi_1")).toBe(500_000);
    expect(await l.refundedFor("pi_2")).toBe(0);
  });
});

describe("requestRefund (decision 13)", () => {
  it("sets aside unused credit, keeps held credit, and records the request", async () => {
    let n = 0;
    const db = d1();
    const l = new CreditLedger(db, () => `id-${++n}`);
    expect(await l.requestRefund({ uid: "u", reason: "requested", now: 1 })).toBeNull();
    await l.credit({ uid: "u", kind: "purchase", amountMicro: 5_000_000, ref: "evt_1", now: 1 });
    expect((await l.hold({ id: "h1", uid: "u", amountMicro: 1_000_000, now: 2 })).ok).toBe(true);
    expect((await l.requestRefund({ uid: "u", reason: "account_deleted", now: 3 }))?.amountMicro).toBe(4_000_000);
    expect(await l.balance("u")).toMatchObject({ balanceMicro: 1_000_000, reservedMicro: 1_000_000 });
    const row = await db.prepare("SELECT amount_micro AS amount, status FROM refund_requests").first<{ amount: number; status: string }>();
    expect(row).toEqual({ amount: 4_000_000, status: "open" });
    expect(await l.requestRefund({ uid: "u", reason: "requested", now: 4 })).toBeNull();
  });

  it("a refund request takes only unused credit, in one step, and leaves held credit in place", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "purchase", amountMicro: 5_000_000, ref: "evt_r", now: 1 });
    expect(await l.hold({ id: "h", uid: "u", amountMicro: 2_000_000, now: 2 })).toEqual({ ok: true });
    const request = await l.requestRefund({ uid: "u", reason: "requested", now: 3 });
    expect(request?.amountMicro).toBe(3_000_000);
    expect(await l.balance("u")).toEqual({ balanceMicro: 2_000_000, reservedMicro: 2_000_000, availableMicro: 0 });
    // Nothing left to refund, and the hold still settles normally.
    expect(await l.requestRefund({ uid: "u", reason: "requested", now: 4 })).toBeNull();
    expect(await l.settle({ id: "h", costMicro: 500_000, ok: true, now: 5 })).toEqual({ chargedMicro: 500_000 });
    expect(await l.balance("u")).toEqual({ balanceMicro: 1_500_000, reservedMicro: 0, availableMicro: 1_500_000 });
  });

  it("never lets reserved credit exceed the balance", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "purchase", amountMicro: 1_000_000, ref: "evt_i", now: 1 });
    await l.hold({ id: "h", uid: "u", amountMicro: 800_000, now: 2 });
    // Taking credit away below what's held is refused by the database itself.
    expect(await l.credit({ uid: "u", kind: "adjustment", amountMicro: -500_000, now: 3 })).toEqual({ ok: false, reason: "insufficient" });
    expect(await l.hold({ id: "h2", uid: "u", amountMicro: 300_000, now: 4 })).toEqual({ ok: false, reason: "insufficient" });
    expect(await l.balance("u")).toEqual({ balanceMicro: 1_000_000, reservedMicro: 800_000, availableMicro: 200_000 });
  });

  it("settles a hold exactly once even when two settles arrive", async () => {
    const l = ledger();
    await l.credit({ uid: "u", kind: "purchase", amountMicro: 1_000_000, ref: "evt_s", now: 1 });
    await l.hold({ id: "h", uid: "u", amountMicro: 600_000, now: 2 });
    // D1 runs batches one after another, so the second settle sees the first one's claim.
    const a = await l.settle({ id: "h", costMicro: 400_000, ok: true, now: 3 });
    const b = await l.settle({ id: "h", costMicro: 400_000, ok: true, now: 3 });
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await l.balance("u")).toEqual({ balanceMicro: 600_000, reservedMicro: 0, availableMicro: 600_000 });
  });
});
