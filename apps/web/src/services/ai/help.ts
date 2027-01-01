import type { HelpEvent, HelpRequest } from "@practice-lab/protocol";
import { appCheckHeaders } from "../sign-in/app-check";
import { FREE_API, postStream } from "./builds/generation";
import { workerFetch } from "../worker-request";

/** Page help's side of the Worker (POST /free/help): paid with credits only. */

export interface HelpAnswer {
  text: string;
  /** The credits it was charged, when the Worker could tell. */
  credits?: number;
}

export const helpAvailable = () => Boolean(FREE_API);

export async function askHelp(
  request: HelpRequest,
  idToken: string,
  signal: AbortSignal,
  onEvent: (event: HelpEvent) => void,
): Promise<HelpAnswer> {
  const headers = {
    Authorization: `Bearer ${idToken}`,
    ...(await appCheckHeaders()),
  };
  return postStream<HelpEvent, HelpAnswer>(
    `${FREE_API}/free/help`,
    request,
    signal,
    onEvent,
    (event) =>
      event.type === "answer"
        ? {
            text: event.text,
            // At least 1: a tiny charge rounds to nothing, and still uses some of a credit.
            ...(event.cost?.paid && event.cost.chargedMicro > 0
              ? { credits: Math.max(1, event.cost.credits) }
              : {}),
          }
        : undefined,
    headers,
  );
}

/** Credits available to spend now. Null when unknown. */
export async function fetchCredits(idToken: string): Promise<number | null> {
  if (!FREE_API) return null;
  try {
    const response = await workerFetch("/free/credits", {
      idToken,
      appCheck: false,
    });
    if (!response.ok) return null;
    const state = (await response.json()) as {
      enabled?: boolean;
      availableMicro?: number;
      creditsPerUsd?: number;
    };
    if (!state.enabled) return null;
    const perUsd = state.creditsPerUsd ?? 100;
    return Math.floor(((state.availableMicro ?? 0) / 1_000_000) * perUsd);
  } catch {
    return null;
  }
}
