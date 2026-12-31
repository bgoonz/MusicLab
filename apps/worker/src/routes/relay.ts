import { apiFetch } from "@practice-lab/protocol";
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { toMicro } from "../config";
import { RELAY_PREFIX } from "../credits/ledger";
import { ROOM_ID, inActiveLesson } from "../teaching/lesson-room";
import {
  type FreeAppDeps,
  type Env,
  type AppContext,
  APP_CHECK_FAILED,
} from "../app-context";

/** The paid TURN relay for live lessons. */

const RELAY_HOUR_MS = 3_600_000;
/** A relay request's idempotency key (any random id the app makes, e.g. a UUID). */
const RELAY_REQUEST_ID = /^[\w-]{8,64}$/;

/**
 * Whether Cloudflare's answer is a usable set of ICE servers: one server or a list of them, each with
 * stun:/turn:/turns: URLs, and a username and credential wherever there's a TURN URL. Returns them as
 * they came (one object or a list; the app accepts both), or null.
 */
export function validIceServers(value: unknown): unknown {
  const servers = Array.isArray(value)
    ? value
    : value && typeof value === "object"
      ? [value]
      : [];
  if (servers.length === 0 || servers.length > 10) return null;
  let relays = 0;
  for (const server of servers) {
    if (!server || typeof server !== "object") return null;
    const { urls, username, credential } = server as {
      urls?: unknown;
      username?: unknown;
      credential?: unknown;
    };
    const list =
      typeof urls === "string" ? [urls] : Array.isArray(urls) ? urls : [];
    if (
      list.length === 0 ||
      !list.every(
        (url) =>
          typeof url === "string" && /^(stun|turns?):[^\s]{1,250}$/.test(url),
      )
    )
      return null;
    if (list.some((url: string) => url.startsWith("turn"))) {
      if (
        typeof username !== "string" ||
        !username ||
        typeof credential !== "string" ||
        !credential
      )
        return null;
      relays++;
    }
  }
  // What's paid for is the relay, so there has to be one.
  return relays > 0 ? value : null;
}

/** A TURN credential from Cloudflare Realtime that lasts `seconds`, checked before anyone is charged. */
async function relayCredential(
  turn: NonNullable<FreeAppDeps["turn"]>,
  seconds: number,
): Promise<{ ok: true; iceServers: unknown } | { ok: false; status?: number }> {
  // The musician pays for the hour once, whichever try answers, so a second one is safe.
  const response = await apiFetch(
    "once",
    `https://rtc.live.cloudflare.com/v1/turn/keys/${turn.keyId}/credentials/generate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${turn.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl: seconds }),
    },
    { fetch: turn.fetch, timeoutMs: 10_000 },
  ).catch(() => null);
  if (!response?.ok)
    return response ? { ok: false, status: response.status } : { ok: false };
  const json = (await response.json().catch(() => null)) as {
    iceServers?: unknown;
  } | null;
  const iceServers = validIceServers(json?.iceServers);
  if (!iceServers) {
    console.error("TURN relay: Cloudflare's answer had no usable ICE servers");
    return { ok: false };
  }
  return { ok: true, iceServers };
}

export function relayRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, config, now, newId, appChecked, keepAlive } = ctx;

  // What the TURN relay costs, so the live lesson page can say so before anyone pays.
  app.get("/free/turn", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json({
      available: Boolean(deps.turn && deps.ledger),
      hourMicro: toMicro(config.billing.turnHourUsd),
      creditsPerUsd: config.billing.creditsPerUsd,
      dailyHours: config.billing.turnDailyHours,
    });
  });

  // One hour of TURN relay for a live lesson, paid from credits up front. The relay is the only part
  // of a live lesson that costs Practice Lab money, so it's priced well above what it can cost, each
  // account can buy only a few hours a day, and the whole service only TURN_SERVICE_DAILY_HOURS.
  // Direct (peer-to-peer) calls stay free.
  //
  // Security audit (task 32): the daily slots and the credit are reserved in one transaction; a
  // failed attempt doesn't use a slot; Cloudflare's answer is checked before anything is charged; and
  // a request can carry { requestId } so a retry gets the hour it already paid for, not a second one.
  app.post("/free/turn", bodyLimit({ maxSize: 4 * 1024 }), async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.turn || !deps.ledger)
      return c.json(
        { error: "The relay isn't set up.", code: "unavailable" },
        404,
      );
    if (!(await appChecked(c)))
      return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
    const turn = deps.turn;
    const ledger = deps.ledger;
    const uid = c.get("uid");
    const at = now().getTime();
    const input = (await c.req.json().catch(() => ({}))) as {
      requestId?: unknown;
      roomId?: unknown;
    } | null;
    const requestId = input?.requestId;
    if (
      requestId !== undefined &&
      (typeof requestId !== "string" || !RELAY_REQUEST_ID.test(requestId))
    ) {
      return c.json(
        { error: "requestId is 8 to 64 letters, digits, '-' or '_'." },
        400,
      );
    }
    // Only for someone with a seat in an open lesson, read as them (their token, Firestore's rules).
    if (turn.lessonRooms) {
      const roomId = input?.roomId;
      if (typeof roomId !== "string" || !ROOM_ID.test(roomId))
        return c.json(
          {
            error: "The relay is for a live lesson: send its roomId.",
            code: "not_in_lesson",
          },
          400,
        );
      const token =
        /^Bearer (.+)$/.exec(c.req.header("authorization") ?? "")?.[1] ?? "";
      const room = await turn.lessonRooms(roomId, token);
      if (room === "unreachable")
        return c.json(
          {
            error:
              "Couldn't check the lesson just now. You weren't charged; try again.",
          },
          503,
        );
      if (!inActiveLesson(room, uid, at))
        return c.json(
          {
            error: "The relay is only for someone in an open live lesson.",
            code: "not_in_lesson",
          },
          403,
        );
    }
    const busy = () =>
      c.json(
        {
          error:
            "Your relay hour is still being set up. Try again in a moment.",
          code: "turn_in_progress",
        },
        409,
      );

    // A retry of a request that already paid: a new credential for the rest of the same hour, free.
    if (requestId) {
      // One that was cut off long ago isn't "still being set up".
      await ledger.expireStale(at);
      const earlier = await ledger.relayRequest(uid, requestId);
      if (earlier && earlier.outcome === null) return busy();
      if (earlier?.outcome?.startsWith("ok")) {
        const expiresAt = earlier.createdAt + RELAY_HOUR_MS;
        const seconds = Math.floor((expiresAt - at) / 1000);
        if (seconds < 60)
          return c.json(
            {
              error:
                "That relay hour has ended. Buy another to keep using the relay.",
              code: "turn_ended",
            },
            409,
          );
        const credential = await relayCredential(turn, seconds);
        if (!credential.ok)
          return c.json(
            {
              error: `The relay service didn't answer${credential.status ? ` (${credential.status})` : ""}. Your hour is still paid for; try again.`,
            },
            502,
          );
        return c.json({
          iceServers: credential.iceServers,
          expiresAt,
          expiresInMs: expiresAt - at,
          chargedMicro: earlier.chargedMicro ?? 0,
          replayed: true,
        });
      }
    }

    // Finished even if the browser goes away meanwhile: a hold left open would answer "still being set up" to
    // every retry. The retry then gets the hour that was paid for.
    const buy = async () => {
      const holdId = `${RELAY_PREFIX}${newId()}`;
      const price = toMicro(config.billing.turnHourUsd);
      const held = await ledger.holdRelay({
        id: holdId,
        uid,
        amountMicro: price,
        now: at,
        ...(requestId ? { requestKey: requestId } : {}),
        accountLimit: config.billing.turnDailyHours,
        serviceLimit: config.billing.turnServiceDailyHours,
      });
      if (!held.ok) {
        switch (held.reason) {
          case "duplicate":
            return busy();
          case "account_limit":
            return c.json(
              {
                error: `You've used the relay for ${config.billing.turnDailyHours} hours in the last day. It opens again tomorrow.`,
                code: "turn_daily_limit",
              },
              429,
            );
          case "service_limit":
            console.error(
              "TURN relay: the service-wide daily limit is reached",
              config.billing.turnServiceDailyHours,
            );
            return c.json(
              {
                error:
                  "The relay has reached its limit for today. Direct calls still work; the relay opens again tomorrow.",
                code: "turn_service_limit",
              },
              503,
            );
          default:
            return c.json(
              {
                error:
                  "The relay costs credit, and you don't have enough. Buy credits in Settings.",
                code: "no_credits",
              },
              402,
            );
        }
      }
      const credential = await relayCredential(turn, RELAY_HOUR_MS / 1000);
      if (!credential.ok) {
        await ledger.settle({ id: holdId, costMicro: 0, ok: false, now: at });
        return c.json(
          {
            error: `The relay service didn't answer${credential.status ? ` (${credential.status})` : ""}. You weren't charged.`,
          },
          502,
        );
      }
      const settled = await ledger.settle({
        id: holdId,
        costMicro: price,
        ok: true,
        now: at,
      });
      // Only if the hold timed out meanwhile (15 minutes): it was released without a charge, so the
      // credential isn't handed over.
      if (!settled)
        return c.json(
          {
            error:
              "The relay took too long to set up. You weren't charged; try again.",
          },
          502,
        );
      return c.json({
        iceServers: credential.iceServers,
        expiresAt: at + RELAY_HOUR_MS,
        expiresInMs: RELAY_HOUR_MS,
        chargedMicro: settled.chargedMicro,
      });
    };
    return keepAlive(buy());
  });
}
