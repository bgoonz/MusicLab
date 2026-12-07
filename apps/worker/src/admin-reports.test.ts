import { describe, expect, it } from "vitest";
import { AdminReports } from "./admin-reports";
import { d1 } from "./test-d1";

const NOW = Date.parse("2026-12-07T12:00:00Z");
const DAY = 86_400_000;

describe("AdminReports", () => {
  it("counts what needs attention and lists money, open items first", async () => {
    const db = d1();
    const run = (sql: string, ...values: unknown[]) => db.prepare(sql).bind(...values).run();
    await run("INSERT INTO refund_requests (id, uid, amount_micro, reason, status, created_at) VALUES ('r1', 'u1', 2000000, 'requested', 'open', ?)", NOW - DAY);
    await run("INSERT INTO refund_requests (id, uid, amount_micro, reason, status, created_at, done_at) VALUES ('r2', 'u2', 1000000, 'requested', 'done', ?, ?)", NOW, NOW);
    await run("INSERT INTO credit_shortfalls (id, uid, payment_intent, amount_micro, reason, created_at) VALUES ('s1', 'u1', 'pi_1', 500000, 'spent', ?)", NOW);
    await run("INSERT INTO reward_feedback (id, uid, topic, message, created_at) VALUES ('f1', 'u3', 'promotion', 'hi', ?)", NOW);
    await run("INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, payment_intent, created_at, paid_at) VALUES ('c1', 'u1', 'p5', 5000000, 500, 'usd', 'pi_1', ?, ?)", NOW - 2 * DAY, NOW - 2 * DAY);
    await run("INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, created_at) VALUES ('c2', 'u2', 'p5', 5000000, 500, 'usd', ?)", NOW);
    await run("INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, payment_intent, created_at, paid_at) VALUES ('c3', 'u1', 'p5', 5000000, 500, 'usd', 'pi_0', ?, ?)", NOW - 40 * DAY, NOW - 40 * DAY);
    await run("INSERT INTO credit_accounts (uid, balance_micro, reserved_micro, updated_at) VALUES ('u1', 3000000, 0, ?)", NOW);
    await run("INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, note, created_at) VALUES ('e1', 'u3', 'grant', 5000000, 5000000, 'feedback', ?)", NOW);
    await run("INSERT INTO credit_holds (id, uid, amount_micro, created_at, settled_at, charged_micro, outcome) VALUES ('h1', 'u1', 100000, ?, ?, 80000, 'ok')", NOW - DAY, NOW - DAY);
    await run("INSERT INTO turn_requests (uid, request_key, hold_id, created_at) VALUES ('u1', 'k', 'h1', ?)", NOW - DAY);
    await run("INSERT INTO stripe_events (id, type, processed_at) VALUES ('ev', 'checkout.session.completed', ?)", NOW - 3 * DAY);

    const reports = new AdminReports(db);
    expect(await reports.overview(NOW)).toEqual({
      refunds: { open: 1, openMicro: 2000000 },
      shortfalls: { open: 1, openMicro: 500000 },
      rewardFeedback: { new: 1 },
      purchases30d: { count: 1, cents: 500 },
      outstandingMicro: 3000000,
      lastStripeEventAt: NOW - 3 * DAY,
      relay7d: { holds: 1, chargedMicro: 80000 },
    });
    const money = await reports.money();
    expect(money.refunds.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(money.purchases.map((p) => p.id)).toEqual(["c2", "c1", "c3"]);
    expect(money.grants).toEqual([{ id: "e1", uid: "u3", amountMicro: 5000000, note: "feedback", createdAt: NOW }]);
    expect(money.shortfalls[0]).toMatchObject({ id: "s1", paymentIntent: "pi_1", resolvedAt: null });
  });

  it("reads zeros from an empty database", async () => {
    const overview = await new AdminReports(d1()).overview(NOW);
    expect(overview.refunds).toEqual({ open: 0, openMicro: 0 });
    expect(overview.lastStripeEventAt).toBeNull();
  });
});
