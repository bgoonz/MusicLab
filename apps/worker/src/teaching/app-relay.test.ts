import { describe, expect, it } from "vitest";
import { validIceServers } from "../app";
import { readConfig, type FreeConfig } from "../config";
import { CreditLedger } from "../credits/ledger";
import type { LessonRoom, ReadLessonRoom } from "./lesson-room";
import { d1 } from "../test-d1";
import { setup } from "../test-app";

describe("the paid TURN relay", () => {
  const turn = (ok = true) => {
    const calls: string[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls.push(String(init.body));
      return ok
        ? Response.json({
            iceServers: {
              urls: ["turn:turn.example"],
              username: "u",
              credential: "c",
            },
          })
        : new Response("no", { status: 500 });
    }) as unknown as typeof fetch;
    return { calls, config: { keyId: "k", apiToken: "t", fetch: fetcher } };
  };

  it("says what an hour costs before anyone pays", async () => {
    const response = await setup({
      ledger: new CreditLedger(d1()),
      turn: turn().config,
    }).request("/free/turn", { user: "a" });
    // creditsPerUsd: 1 credit per cent of the first pack's price ($5 for $3.57 of AI → 140 a dollar).
    expect(await response.json()).toEqual({
      available: true,
      hourMicro: 1_000_000,
      creditsPerUsd: expect.closeTo(140, 3),
      dailyHours: 4,
    });
  });

  it("charges an hour of credit up front for a one-hour credential", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "purchase",
      amountMicro: 1_500_000,
      ref: "p1",
      now: 1,
    });
    const relay = turn();
    const app = setup({ ledger, turn: relay.config });
    const response = await app.request("/free/turn", { user: "a", body: {} });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      iceServers: { urls: ["turn:turn.example"] },
      chargedMicro: 1_000_000,
      expiresInMs: 3_600_000,
    });
    expect(JSON.parse(relay.calls[0]!)).toEqual({ ttl: 3_600 });
    expect((await ledger.balance("a")).availableMicro).toBe(500_000);
    // Not enough left for another hour: refused, and no credential is made.
    const again = await app.request("/free/turn", { user: "a", body: {} });
    expect(again.status).toBe(402);
    expect(relay.calls).toHaveLength(1);
  });

  it("charges nothing when the relay service fails", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "purchase",
      amountMicro: 2_000_000,
      ref: "p1",
      now: 1,
    });
    const response = await setup({ ledger, turn: turn(false).config }).request(
      "/free/turn",
      { user: "a", body: {} },
    );
    expect(response.status).toBe(502);
    expect((await ledger.balance("a")).availableMicro).toBe(2_000_000);
  });

  it("limits each account to a few relay hours a day", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "purchase",
      amountMicro: 10_000_000,
      ref: "p1",
      now: 1,
    });
    const app = setup({
      ledger,
      turn: turn().config,
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          turnDailyHours: 2,
        },
      },
    });
    expect(
      (await app.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(200);
    expect(
      (await app.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(200);
    const third = await app.request("/free/turn", { user: "a", body: {} });
    expect(third.status).toBe(429);
    expect((await ledger.balance("a")).availableMicro).toBe(8_000_000);
  });

  it("needs a signed-in user", async () => {
    const response = await setup({
      ledger: new CreditLedger(d1()),
      turn: turn().config,
    }).request("/free/turn", { body: {} });
    expect(response.status).toBe(401);
  });

  // Security audit, task 32.
  const funded = async (micro = 10_000_000) => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "purchase",
      amountMicro: micro,
      ref: "p1",
      now: 1,
    });
    return ledger;
  };
  const billing = (extra: Partial<FreeConfig["billing"]>) => ({
    billing: { ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing, ...extra },
  });
  /** A relay service that answers with `body` (JSON) and counts calls. */
  const answering = (body: unknown) => {
    const calls: string[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls.push(String(init.body));
      return typeof body === "string"
        ? new Response(body, { status: 200 })
        : Response.json(body);
    }) as unknown as typeof fetch;
    return { calls, config: { keyId: "k", apiToken: "t", fetch: fetcher } };
  };

  it("sells the account's last hour only once when two requests arrive together", async () => {
    const ledger = await funded();
    const relay = turn();
    const app = setup({
      ledger,
      turn: relay.config,
      config: billing({ turnDailyHours: 1 }),
    });
    const [a, b] = await Promise.all([
      app.request("/free/turn", { user: "a", body: {} }),
      app.request("/free/turn", { user: "a", body: {} }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 429]);
    expect(relay.calls).toHaveLength(1);
    expect((await ledger.balance("a")).balanceMicro).toBe(9_000_000);
  });

  it("doesn't count a failed attempt toward the daily hours", async () => {
    const ledger = await funded();
    const app = setup({
      ledger,
      turn: turn(false).config,
      config: billing({ turnDailyHours: 1 }),
    });
    expect(
      (await app.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(502);
    const working = setup({
      ledger,
      turn: turn().config,
      config: billing({ turnDailyHours: 1 }),
    });
    expect(
      (await working.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(200);
  });

  it("charges nothing for an answer that isn't a usable credential", async () => {
    for (const body of [
      "not json",
      { iceServers: [] },
      { iceServers: { urls: ["turn:x.example"] } },
      { iceServers: { urls: "stun:x.example" } },
      {},
    ]) {
      const ledger = await funded();
      const relay = answering(body);
      const response = await setup({ ledger, turn: relay.config }).request(
        "/free/turn",
        { user: "a", body: {} },
      );
      expect(response.status).toBe(502);
      expect(await response.json()).not.toHaveProperty("iceServers");
      expect(await ledger.balance("a")).toEqual({
        balanceMicro: 10_000_000,
        reservedMicro: 0,
        availableMicro: 10_000_000,
      });
    }
  });

  it("answers a retry with the same requestId from the hour already paid for", async () => {
    const ledger = await funded();
    const relay = turn();
    const app = setup({ ledger, turn: relay.config });
    const first = await app.request("/free/turn", {
      user: "a",
      body: { requestId: "room-1-abcdef" },
    });
    const firstBody = (await first.json()) as {
      expiresAt: number;
      chargedMicro: number;
    };
    app.setClock(new Date("2026-12-05T12:20:00Z"));
    const retry = await app.request("/free/turn", {
      user: "a",
      body: { requestId: "room-1-abcdef" },
    });
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({
      expiresAt: firstBody.expiresAt,
      expiresInMs: 40 * 60_000,
      chargedMicro: 1_000_000,
      replayed: true,
      iceServers: { urls: ["turn:turn.example"] },
    });
    // Charged once; the replayed credential ends when the paid hour does.
    expect((await ledger.balance("a")).balanceMicro).toBe(9_000_000);
    expect(JSON.parse(relay.calls[1]!)).toEqual({ ttl: 40 * 60 });
    // Another requestId is another hour.
    expect(
      (
        await app.request("/free/turn", {
          user: "a",
          body: { requestId: "room-1-ghijkl" },
        })
      ).status,
    ).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(8_000_000);
    // After the hour, the old id doesn't buy or replay anything.
    app.setClock(new Date("2026-12-05T13:00:00Z"));
    const late = await app.request("/free/turn", {
      user: "a",
      body: { requestId: "room-1-abcdef" },
    });
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ code: "turn_ended" });
  });

  it("lets a request that was cut off long ago try again, and one that is cut off finish", async () => {
    const ledger = await funded();
    const app = setup({ ledger, turn: turn().config });
    // Cut off between the hold and the charge, as before the work was kept alive.
    await ledger.holdRelay({
      id: "turn:cut-off",
      uid: "a",
      amountMicro: 1_000_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
      requestKey: "room-1-abcdef",
      accountLimit: 4,
      serviceLimit: 100,
    });
    const send = () =>
      app.request("/free/turn", {
        user: "a",
        body: { requestId: "room-1-abcdef" },
      });
    app.setClock(new Date("2026-12-05T12:05:00Z"));
    expect((await send()).status).toBe(409);
    app.setClock(new Date("2026-12-05T12:20:00Z"));
    expect((await send()).status).toBe(200);
    expect((await ledger.balance("a")).availableMicro).toBe(9_000_000);
  });

  it("charges once when the same requestId arrives twice at once", async () => {
    const ledger = await funded();
    const relay = turn();
    const app = setup({ ledger, turn: relay.config });
    const send = () =>
      app.request("/free/turn", {
        user: "a",
        body: { requestId: "same-request-1" },
      });
    const statuses = (await Promise.all([send(), send()]))
      .map((r) => r.status)
      .sort();
    expect(statuses).toEqual([200, 409]);
    expect((await ledger.balance("a")).balanceMicro).toBe(9_000_000);
  });

  it("lets a requestId try again after its attempt failed", async () => {
    const ledger = await funded();
    const failing = setup({ ledger, turn: turn(false).config });
    expect(
      (
        await failing.request("/free/turn", {
          user: "a",
          body: { requestId: "retry-me-123" },
        })
      ).status,
    ).toBe(502);
    const working = setup({ ledger, turn: turn().config });
    expect(
      (
        await working.request("/free/turn", {
          user: "a",
          body: { requestId: "retry-me-123" },
        })
      ).status,
    ).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(9_000_000);
  });

  it("sells the relay only to someone with a seat in an open lesson, read with their own token", async () => {
    const open = Date.parse("2026-12-05T13:00:00Z");
    const rooms: Record<string, LessonRoom> = {
      lesson: { hostId: "a", guestId: "b", status: "open", expiresAt: open },
      ended: { hostId: "a", guestId: "b", status: "ended", expiresAt: open },
      expired: {
        hostId: "a",
        guestId: null,
        status: "open",
        expiresAt: Date.parse("2026-12-05T11:00:00Z"),
      },
    };
    const tokens: string[] = [];
    const lessonRooms: ReadLessonRoom = async (roomId, token) => {
      tokens.push(token);
      return roomId === "down" ? "unreachable" : (rooms[roomId] ?? null);
    };
    const ledger = await funded();
    await ledger.credit({
      uid: "b",
      kind: "purchase",
      amountMicro: 10_000_000,
      ref: "p2",
      now: 1,
    });
    const app = setup({ ledger, turn: { ...turn().config, lessonRooms } });
    const send = (user: string, body: object) =>
      app.request("/free/turn", { user, body });

    expect((await send("a", {})).status).toBe(400);
    expect(await (await send("a", { roomId: "../x" })).json()).toMatchObject({
      code: "not_in_lesson",
    });
    for (const [user, roomId] of [
      ["c", "lesson"],
      ["a", "ended"],
      ["a", "expired"],
      ["a", "missing"],
    ]) {
      const refused = await send(user!, { roomId });
      expect(refused.status).toBe(403);
      expect(await refused.json()).toMatchObject({ code: "not_in_lesson" });
    }
    expect((await send("a", { roomId: "down" })).status).toBe(503);
    // Nothing was charged for any of those.
    expect((await ledger.balance("a")).balanceMicro).toBe(10_000_000);

    // The host and the guest can.
    expect((await send("a", { roomId: "lesson" })).status).toBe(200);
    expect(
      (await send("b", { roomId: "lesson", requestId: "guest-hour-1" })).status,
    ).toBe(200);
    expect(tokens.at(-1)).toBe("good-b");
  });

  it("refuses a malformed requestId", async () => {
    const response = await setup({
      ledger: await funded(),
      turn: turn().config,
    }).request("/free/turn", { user: "a", body: { requestId: "short" } });
    expect(response.status).toBe(400);
  });

  it("stops selling for everyone at the service-wide daily hours", async () => {
    const ledger = await funded();
    await ledger.credit({
      uid: "b",
      kind: "purchase",
      amountMicro: 10_000_000,
      ref: "p2",
      now: 1,
    });
    const app = setup({
      ledger,
      turn: turn().config,
      config: billing({ turnServiceDailyHours: 1 }),
    });
    expect(
      (await app.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(200);
    const other = await app.request("/free/turn", { user: "b", body: {} });
    expect(other.status).toBe(503);
    expect(await other.json()).toMatchObject({ code: "turn_service_limit" });
    expect((await ledger.balance("b")).balanceMicro).toBe(10_000_000);
  });

  it("checks ICE servers", () => {
    const relay = {
      urls: ["turn:a.example:3478?transport=udp", "turns:a.example:5349"],
      username: "u",
      credential: "c",
    };
    expect(validIceServers(relay)).toBe(relay);
    expect(validIceServers([{ urls: "stun:a.example" }, relay])).toEqual([
      { urls: "stun:a.example" },
      relay,
    ]);
    expect(validIceServers([{ urls: "stun:a.example" }])).toBeNull();
    expect(
      validIceServers({ ...relay, urls: ["https://evil.example"] }),
    ).toBeNull();
    expect(validIceServers({ ...relay, credential: "" })).toBeNull();
    expect(validIceServers(null)).toBeNull();
  });
});
