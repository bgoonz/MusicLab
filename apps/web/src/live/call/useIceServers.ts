import { useCallback, useEffect, useRef, useState } from "react";
import { plainMessage } from "../../app/load-state";
import { useServices } from "../../app/services";
import { FREE_API } from "../../services/ai/builds/generation";
import { ServerError } from "../../services/credits/paid-limit";
import { workerFetch } from "../../services/worker-request";
import { STUN } from "./useCall";

/**
 * Calls connect directly (STUN only), which is free. On networks that block direct calls, the
 * person can buy an hour of TURN relay (Cloudflare Realtime) with credits: the relay is the only
 * part of a live lesson that costs Practice Lab money, so it's paid for up front. A bought hour is
 * kept for this room in the tab, so reloading the page to reconnect through it doesn't charge again.
 */

export interface RelayOffer {
  /** Whether the relay can be bought at all (the Worker has TURN and credits set up). */
  available: boolean;
  hourMicro: number;
  /** Credits shown per dollar of cost (1 per cent a credit pack costs), so prices show as credits. */
  creditsPerUsd?: number;
  dailyHours: number;
}

interface Bought {
  iceServers: RTCIceServer[];
  expiresAt: number;
}

const CANT_KEEP =
  "This browser isn't letting Practice Lab keep the hour you'd pay for, so nothing was bought. Allow site data for this site, or use another browser, then try again.";

const key = (roomId: string) => `practice-lab:relay:${roomId}`;
const requestKey = (roomId: string) => `practice-lab:relay-request:${roomId}`;

/** Whether this tab keeps what is written for the room. A paid hour it can't keep is gone at the reload. */
export function canKeep(roomId: string) {
  const test = `${key(roomId)}:test`;
  try {
    sessionStorage.setItem(test, "x".repeat(4_000));
    sessionStorage.removeItem(test);
    return true;
  } catch {
    return false;
  }
}

/** This room's purchase id, kept until a purchase succeeds, so a retry can't pay twice. */
function purchaseId(roomId: string) {
  try {
    const kept = sessionStorage.getItem(requestKey(roomId));
    if (kept) return kept;
    const made = crypto.randomUUID();
    sessionStorage.setItem(requestKey(roomId), made);
    return made;
  } catch {
    return undefined;
  }
}

function bought(roomId: string): Bought | null {
  try {
    const value = JSON.parse(
      sessionStorage.getItem(key(roomId)) ?? "null",
    ) as Bought | null;
    return value &&
      value.expiresAt > Date.now() + 60_000 &&
      Array.isArray(value.iceServers)
      ? value
      : null;
  } catch {
    return null;
  }
}

/**
 * Pay for an hour of the TURN relay (POST /free/turn, checked with App Check): its servers and when
 * they stop. With a `requestId`, sending the same purchase again (after an error) returns the hour
 * already paid for instead of buying another. The Worker sells it only to someone with a seat in
 * the open lesson `roomId`.
 */
export async function buyRelayHour(
  idToken: string | null,
  requestId?: string,
  roomId?: string,
): Promise<{ iceServers: RTCIceServer[]; expiresAt: number }> {
  if (!idToken) throw new Error("Sign in to use the relay.");
  const response = await workerFetch("/free/turn", {
    idToken,
    body: {
      ...(requestId ? { requestId } : {}),
      ...(roomId ? { roomId } : {}),
    },
    appCheck: true,
    // With its request id a repeat gets the hour already paid for; without one it would buy another.
    retry: requestId ? "once" : "never",
  });
  const json = (await response.json()) as {
    iceServers?: RTCIceServer | RTCIceServer[];
    expiresAt?: number;
    /** What is left of the hour, which holds whatever this device's clock says. */
    expiresInMs?: number;
    error?: string;
    code?: string;
  };
  if (!response.ok || !json.iceServers || !json.expiresAt)
    throw new ServerError(json.error ?? "Couldn't get the relay.", json.code);
  return {
    iceServers: Array.isArray(json.iceServers)
      ? json.iceServers
      : [json.iceServers],
    expiresAt:
      json.expiresInMs === undefined
        ? json.expiresAt
        : Date.now() + json.expiresInMs,
  };
}

/** `beforeReload` finishes what a reload would cut off (a recording). */
export function useIceServers(
  roomId: string,
  beforeReload: () => Promise<void>,
) {
  const finish = useRef(beforeReload);
  finish.current = beforeReload;
  const { auth } = useServices();
  const [relay] = useState(() => bought(roomId));
  const [offer, setOffer] = useState<RelayOffer | null>(null);
  const [state, setState] = useState<
    { kind: "idle" | "buying" } | { kind: "error"; message: string }
  >({ kind: "idle" });

  useEffect(() => {
    if (!FREE_API) return;
    let live = true;
    void auth
      .idToken()
      .then(async (token) => {
        if (!token) return;
        const response = await workerFetch("/free/turn", {
          idToken: token,
          appCheck: false,
        });
        if (live && response.ok)
          setOffer((await response.json()) as RelayOffer);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [auth]);

  /** Pay for an hour of relay, then reload so the call reconnects through it. */
  const buyRelay = useCallback(async () => {
    if (!canKeep(roomId)) {
      setState({ kind: "error", message: CANT_KEEP });
      return;
    }
    setState({ kind: "buying" });
    try {
      const hour = await buyRelayHour(
        await auth.idToken(),
        purchaseId(roomId),
        roomId,
      );
      sessionStorage.setItem(
        key(roomId),
        JSON.stringify(hour satisfies Bought),
      );
      sessionStorage.removeItem(requestKey(roomId));
      // It's paid for: a recording that can't be finished doesn't stop the call from using it.
      await finish.current().catch(() => {});
      location.reload();
    } catch (error) {
      // That purchase went through and its hour is over: the next press buys a new one.
      if (error instanceof ServerError && error.code === "turn_ended")
        sessionStorage.removeItem(requestKey(roomId));
      setState({
        kind: "error",
        // The server's own answer is in plain words; a browser's isn't.
        message:
          error instanceof ServerError ? error.message : plainMessage(error),
      });
    }
  }, [auth, roomId]);

  return {
    iceServers:
      relay && relay.expiresAt > Date.now()
        ? [...STUN, ...relay.iceServers]
        : STUN,
    /** When the bought relay hour ends, if this tab is using one. */
    relayUntil: relay?.expiresAt ?? null,
    offer,
    buyRelay,
    buying: state.kind === "buying",
    relayError: state.kind === "error" ? state.message : null,
  };
}
