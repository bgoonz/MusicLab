import { describe, expect, it } from "vitest";
import { AdminReports } from "./admin-reports";
import { d1 } from "../test-d1";

const NOW = Date.parse("2026-12-07T12:00:00Z");
const DAY = 86_400_000;

describe("AdminReports", () => {
  it("counts what needs attention and lists money, open items first", async () => {
    const db = d1();
    const run = (sql: string, ...values: unknown[]) =>
      db
        .prepare(sql)
        .bind(...values)
        .run();
    await run(
      "INSERT INTO refund_requests (id, uid, amount_micro, reason, status, created_at) VALUES ('r1', 'u1', 2000000, 'requested', 'open', ?)",
      NOW - DAY,
    );
    await run(
      "INSERT INTO refund_requests (id, uid, amount_micro, reason, status, created_at, done_at) VALUES ('r2', 'u2', 1000000, 'requested', 'done', ?, ?)",
      NOW,
      NOW,
    );
    await run(
      "INSERT INTO credit_shortfalls (id, uid, payment_intent, amount_micro, reason, created_at) VALUES ('s1', 'u1', 'pi_1', 500000, 'spent', ?)",
      NOW,
    );
    await run(
      "INSERT INTO reward_feedback (id, uid, topic, message, created_at) VALUES ('f1', 'u3', 'promotion', 'hi', ?)",
      NOW,
    );
    await run(
      "INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, payment_intent, created_at, paid_at) VALUES ('c1', 'u1', 'p5', 5000000, 500, 'usd', 'pi_1', ?, ?)",
      NOW - 2 * DAY,
      NOW - 2 * DAY,
    );
    await run(
      "INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, created_at) VALUES ('c2', 'u2', 'p5', 5000000, 500, 'usd', ?)",
      NOW,
    );
    await run(
      "INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, payment_intent, created_at, paid_at) VALUES ('c3', 'u1', 'p5', 5000000, 500, 'usd', 'pi_0', ?, ?)",
      NOW - 40 * DAY,
      NOW - 40 * DAY,
    );
    await run(
      "INSERT INTO credit_accounts (uid, balance_micro, reserved_micro, updated_at) VALUES ('u1', 3000000, 0, ?)",
      NOW,
    );
    await run(
      "INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, note, created_at) VALUES ('e1', 'u3', 'grant', 5000000, 5000000, 'feedback', ?)",
      NOW,
    );
    await run(
      "INSERT INTO credit_holds (id, uid, amount_micro, created_at, settled_at, charged_micro, outcome) VALUES ('h1', 'u1', 100000, ?, ?, 80000, 'ok')",
      NOW - DAY,
      NOW - DAY,
    );
    await run(
      "INSERT INTO turn_requests (uid, request_key, hold_id, created_at) VALUES ('u1', 'k', 'h1', ?)",
      NOW - DAY,
    );
    await run(
      "INSERT INTO stripe_events (id, type, processed_at) VALUES ('ev', 'checkout.session.completed', ?)",
      NOW - 3 * DAY,
    );
    await run(
      "INSERT INTO stripe_events (id, type, payment_intent, processed_at) VALUES ('d1', 'charge.dispute.created', 'pi_1', ?)",
      NOW - 5 * DAY,
    );
    await run(
      "INSERT INTO stripe_events (id, type, payment_intent, processed_at) VALUES ('d2', 'charge.dispute.created', 'pi_0', ?)",
      NOW - 30 * DAY,
    );
    await run(
      "INSERT INTO stripe_events (id, type, payment_intent, processed_at) VALUES ('d3', 'charge.dispute.closed', 'pi_0', ?)",
      NOW - 20 * DAY,
    );
    await run(
      "INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, created_at) VALUES ('e2', 'u1', 'purchase', 5000000, 5000000, 'pi_1', ?)",
      NOW - 2 * DAY,
    );

    // Two accounts here with one Dropbox count once, and Google Drive doesn't count.
    for (const [uid, service, tag] of [
      ["u1", "dropbox", "a"],
      ["u2", "dropbox", "a"],
      ["u3", "dropbox", "b"],
      ["u3", "google-drive", "c"],
    ])
      await run(
        "INSERT INTO cloud_connections (uid, service, connection_id, account_tag, token, key_version, created_at, used_at) VALUES (?, ?, 'id', ?, 'x', 1, ?, ?)",
        uid,
        service,
        tag,
        NOW,
        NOW,
      );

    const reports = new AdminReports(db);
    expect(await reports.overview(NOW)).toEqual({
      refunds: { open: 1, openMicro: 2000000 },
      shortfalls: { open: 1, openMicro: 500000 },
      rewardFeedback: { new: 1 },
      purchases30d: { count: 1, cents: 500 },
      outstandingMicro: 3000000,
      lastStripeEventAt: NOW - 3 * DAY,
      relay7d: { holds: 1, chargedMicro: 80000 },
      disputes: { open: 1 },
      dropbox: { connected: 2 },
    });
    const money = await reports.money();
    expect(money.refunds.map((r) => r.id)).toEqual(["r1", "r2"]);
    // The open request carries the account's card payments, for the "Open in Stripe" button.
    expect(money.refunds.map((r) => r.paymentIntents)).toEqual([["pi_1"], []]);
    expect(money.disputes).toEqual([
      {
        paymentIntent: "pi_1",
        openedAt: NOW - 5 * DAY,
        closedAt: null,
        uid: "u1",
        priceCents: 500,
      },
      {
        paymentIntent: "pi_0",
        openedAt: NOW - 30 * DAY,
        closedAt: NOW - 20 * DAY,
        uid: "u1",
        priceCents: 500,
      },
    ]);
    expect(money.purchases.map((p) => p.id)).toEqual(["c2", "c1", "c3"]);
    expect(money.grants).toEqual([
      {
        id: "e1",
        uid: "u3",
        amountMicro: 5000000,
        note: "feedback",
        createdAt: NOW,
      },
    ]);
    expect(money.shortfalls[0]).toMatchObject({
      id: "s1",
      paymentIntent: "pi_1",
      resolvedAt: null,
    });
  });

  it("offers only the payments with something left to refund, newest first", async () => {
    const db = d1();
    await db
      .prepare(
        "INSERT INTO refund_requests (id, uid, amount_micro, reason, status, created_at) VALUES ('r1', 'u1', 2000000, 'requested', 'open', 1)",
      )
      .run();
    const entry = (
      ref: string,
      amount: number,
      at: number,
      kind = "refund",
      uid = "u1",
    ) =>
      db
        .prepare(
          "INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)",
        )
        .bind(`${uid}:${ref}`, uid, kind, amount, ref, at)
        .run();
    for (const [i, pi] of [
      "pi_1",
      "pi_2",
      "pi_3",
      "pi_4",
      "pi_5",
      "pi_10",
    ].entries())
      await entry(pi, 5_000_000, i + 1, "purchase");
    // Partly back; sent and put back again; a dispute won, as one was written before 7 December.
    await entry("pi_1:200:auto-a", -2_000_000, 10);
    await entry("pi_2:500:auto-b", -5_000_000, 11);
    await entry("pi_2:500:auto-b:undo", 5_000_000, 12);
    await entry("pi_3:dispute", -5_000_000, 13);
    await entry("pi_3:dispute-won", 5_000_000, 14, "adjustment");
    // Back in full, in one go and in two.
    await entry("pi_4:500:auto-c", -5_000_000, 15);
    await entry("pi_5:200:auto-d", -2_000_000, 16);
    await entry("pi_5:500", -3_000_000, 17);
    // pi_1's name starts pi_10's, which is a payment of its own.
    await entry("pi_10:500:auto-e", -5_000_000, 18);
    expect(
      (await new AdminReports(db).money()).refunds[0]!.paymentIntents,
    ).toEqual(["pi_3", "pi_2", "pi_1"]);
  });

  it("marks a refund done once, and reads one account", async () => {
    const db = d1();
    const run = (sql: string, ...values: unknown[]) =>
      db
        .prepare(sql)
        .bind(...values)
        .run();
    await run(
      "INSERT INTO refund_requests (id, uid, amount_micro, reason, status, created_at) VALUES ('r1', 'u1', 2000000, 'requested', 'open', ?)",
      NOW - DAY,
    );
    await run(
      "INSERT INTO credit_accounts (uid, balance_micro, reserved_micro, updated_at) VALUES ('u1', 3000000, 100000, ?)",
      NOW,
    );
    await run(
      "INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, created_at) VALUES ('e1', 'u1', 'purchase', 5000000, 5000000, 'pi_1', ?)",
      NOW - 2 * DAY,
    );
    await run(
      "INSERT INTO free_users (uid, builds, repairs, created_at) VALUES ('u1', 2, 1, ?)",
      NOW - 9 * DAY,
    );
    await run(
      "INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, payment_intent, created_at, paid_at) VALUES ('c1', 'u1', 'p5', 5000000, 500, 'usd', 'pi_1', ?, ?)",
      NOW - 2 * DAY,
      NOW - 2 * DAY,
    );
    const reports = new AdminReports(db);
    expect(await reports.markRefundDone("r1", NOW)).toBe(true);
    expect(await reports.markRefundDone("r1", NOW)).toBe(false);
    expect(await reports.markRefundDone("nope", NOW)).toBe(false);
    const account = await reports.account("u1");
    expect(account).toMatchObject({
      uid: "u1",
      balanceMicro: 3000000,
      reservedMicro: 100000,
      free: { builds: 2, repairs: 1, createdAt: NOW - 9 * DAY },
    });
    expect(account.entries).toEqual([
      {
        kind: "purchase",
        amountMicro: 5000000,
        balanceAfterMicro: 5000000,
        note: null,
        createdAt: NOW - 2 * DAY,
      },
    ]);
    expect(account.purchases[0]).toMatchObject({
      pack: "p5",
      paymentIntent: "pi_1",
    });
    expect(account.refunds).toEqual([
      { amountMicro: 2000000, status: "done", createdAt: NOW - DAY },
    ]);
    expect(await reports.account("nobody")).toMatchObject({
      balanceMicro: 0,
      free: null,
      entries: [],
    });
  });

  it("reads zeros from an empty database", async () => {
    const overview = await new AdminReports(d1()).overview(NOW);
    expect(overview.refunds).toEqual({ open: 0, openMicro: 0 });
    expect(overview.lastStripeEventAt).toBeNull();
  });
});
