import type { HelpEvent, HelpRequest } from "@practice-lab/protocol";
import { appCheckHeaders } from "../sign-in/app-check";
import { FREE_API, postStream } from "./generation";
import { workerFetch } from "../worker-request";

/** Page help's side of the Worker (POST /free/help): paid with credits only. */

export interface HelpAnswer {
  text: string;
  /** What it cost upstream, in dollars of model cost (shown as credits, never as money). */
  costUsd?: number;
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
            ...(event.usage?.cost !== undefined
              ? { costUsd: event.usage.cost }
              : {}),
          }
        : undefined,
    headers,
  );
}

/** Credits available to spend now, and how many credits a dollar of model cost is. Null when unknown. */
export async function fetchCredits(
  idToken: string,
): Promise<{ available: number; perUsd: number } | null> {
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
    return {
      available: Math.floor(((state.availableMicro ?? 0) / 1_000_000) * perUsd),
      perUsd,
    };
  } catch {
    return null;
  }
}
