/**
 * How much OpenRouter credit is left for the platform's key, so paid AI stops before it runs out.
 * OpenRouter can't be topped up by API with a card: turn on auto top-up in its credit settings,
 * and this guards the gap. With a management key it reads the account's credits; otherwise the
 * key's own limit (if the key has one). Unknown means no limit is visible: paid AI isn't blocked.
 */

export type UpstreamLevel = "ok" | "low" | "out" | "unknown";

export interface UpstreamCredit {
  level: UpstreamLevel;
  remainingUsd: number | null;
  checkedAt: number;
}

const API = "https://openrouter.ai/api/v1";
const CACHE_MS = 60_000;
let cache: UpstreamCredit | null = null;

export function levelFor(remainingUsd: number | null, lowUsd: number, stopUsd: number): UpstreamLevel {
  if (remainingUsd === null) return "unknown";
  if (remainingUsd <= stopUsd) return "out";
  return remainingUsd <= lowUsd ? "low" : "ok";
}

export async function upstreamCredit(options: {
  apiKey: string;
  managementKey?: string;
  lowUsd: number;
  stopUsd: number;
  now: number;
  fetch?: typeof fetch;
}): Promise<UpstreamCredit> {
  if (cache && options.now - cache.checkedAt < CACHE_MS) return cache;
  const doFetch = options.fetch ?? fetch;
  let remainingUsd: number | null = null;
  try {
    if (options.managementKey) {
      const response = await doFetch(`${API}/credits`, { headers: { Authorization: `Bearer ${options.managementKey}` } });
      const json = (await response.json()) as { data?: { total_credits?: number; total_usage?: number } };
      if (response.ok && typeof json.data?.total_credits === "number" && typeof json.data.total_usage === "number") remainingUsd = json.data.total_credits - json.data.total_usage;
    }
    if (remainingUsd === null) {
      const response = await doFetch(`${API}/key`, { headers: { Authorization: `Bearer ${options.apiKey}` } });
      const json = (await response.json()) as { data?: { limit_remaining?: number | null } };
      if (response.ok && typeof json.data?.limit_remaining === "number") remainingUsd = json.data.limit_remaining;
    }
  } catch {
    // Can't tell right now; don't block on a network hiccup.
  }
  cache = { level: levelFor(remainingUsd, options.lowUsd, options.stopUsd), remainingUsd, checkedAt: options.now };
  return cache;
}

/** For tests. */
export function resetUpstreamCache() {
  cache = null;
}
