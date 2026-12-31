/**
 * How much OpenRouter credit is left for the platform's key, so paid AI stops before it runs out.
 * OpenRouter can't be topped up by API with a card: turn on auto top-up in its credit settings,
 * and this guards the gap. With a management key it reads the account's credits; otherwise the
 * key's own limit (if the key has one). Unknown means no limit is visible: paid AI isn't blocked.
 * Without the management key only the key's limit is seen, so `account` is `unknown` and the admin
 * page and the daily alert say so (the key's limit alone can't see the shared account running dry).
 */

import { apiFetch } from "@practice-lab/protocol";

export type UpstreamLevel = "ok" | "low" | "out" | "unknown";

/**
 * Whether the OpenRouter account's balance could be read. `unknown` without OPENROUTER_MANAGEMENT_KEY
 * (8 December 2026: the balance fell to $2.82 while only the paid key's own $300 limit was visible,
 * so paid AI kept running and failed upstream), or when the read failed.
 */
export type AccountVisibility = "known" | "unknown";
export const ACCOUNT_UNKNOWN_MESSAGE =
  "Account balance not visible: add OPENROUTER_MANAGEMENT_KEY.";

export interface UpstreamCredit {
  level: UpstreamLevel;
  /** The smaller of the two below: what paid AI can still spend. */
  remainingUsd: number | null;
  /** The OpenRouter account's credit (needs the management key). */
  accountUsd: number | null;
  /** What's left of the key's own limit (the paid key: $300 total). */
  keyUsd: number | null;
  /** `unknown` when accountUsd couldn't be read; `accountProblem` says why. */
  account: AccountVisibility;
  accountProblem?: "no_management_key" | "read_failed";
  /** Why the key itself couldn't be read: "refused" is a deleted, disabled or mistyped key. */
  keyProblem?: "refused" | "read_failed";
  checkedAt: number;
}

const API = "https://openrouter.ai/api/v1";
const CACHE_MS = 60_000;
let cache: UpstreamCredit | null = null;

export function levelFor(
  remainingUsd: number | null,
  lowUsd: number,
  stopUsd: number,
): UpstreamLevel {
  if (remainingUsd === null) return "unknown";
  if (remainingUsd <= stopUsd) return "out";
  return remainingUsd <= lowUsd ? "low" : "ok";
}

/** One OpenRouter read; why not when it fails or answers something that isn't JSON (bug-hunt N). */
async function readJson<T>(
  doFetch: typeof fetch | undefined,
  url: string,
  key: string,
): Promise<T | "refused" | "read_failed"> {
  try {
    const response = await apiFetch(
      "once",
      url,
      { headers: { Authorization: `Bearer ${key}` } },
      { fetch: doFetch, timeoutMs: 8_000 },
    );
    if (response.status === 401 || response.status === 403) return "refused";
    if (!response.ok) return "read_failed";
    return (await response.json()) as T;
  } catch {
    return "read_failed";
  }
}

const answer = <T>(read: T | "refused" | "read_failed" | null): T | null =>
  read === "refused" || read === "read_failed" ? null : read;

/** Whether OpenRouter turns this key away. False when it can't be asked. */
export async function keyRefused(
  apiKey: string,
  doFetch?: typeof fetch,
): Promise<boolean> {
  return (await readJson(doFetch, `${API}/key`, apiKey)) === "refused";
}

/**
 * Reads both the account's credit (with a management key) and the key's own limit, and takes the
 * smaller: either running out stops paid AI (bug-hunt M: the key's $300 limit was skipped whenever
 * the management key was set). Unknown only when neither is visible.
 */
export async function upstreamCredit(options: {
  apiKey: string;
  managementKey?: string;
  lowUsd: number;
  stopUsd: number;
  now: number;
  fetch?: typeof fetch;
}): Promise<UpstreamCredit> {
  if (cache && options.now - cache.checkedAt < CACHE_MS) return cache;
  const doFetch = options.fetch;
  const [creditsRead, keyRead] = await Promise.all([
    options.managementKey
      ? readJson<{ data?: { total_credits?: number; total_usage?: number } }>(
          doFetch,
          `${API}/credits`,
          options.managementKey,
        )
      : Promise.resolve(null),
    readJson<{ data?: { limit_remaining?: number | null } }>(
      doFetch,
      `${API}/key`,
      options.apiKey,
    ),
  ]);
  const credits = answer(creditsRead);
  const key = answer(keyRead);
  const accountUsd =
    typeof credits?.data?.total_credits === "number" &&
    typeof credits.data.total_usage === "number"
      ? credits.data.total_credits - credits.data.total_usage
      : null;
  const keyUsd =
    typeof key?.data?.limit_remaining === "number"
      ? key.data.limit_remaining
      : null;
  const known = [accountUsd, keyUsd].filter((n): n is number => n !== null);
  const remainingUsd = known.length ? Math.min(...known) : null;
  cache = {
    level: levelFor(remainingUsd, options.lowUsd, options.stopUsd),
    remainingUsd,
    accountUsd,
    keyUsd,
    account: accountUsd === null ? "unknown" : "known",
    ...(accountUsd === null
      ? {
          accountProblem: options.managementKey
            ? ("read_failed" as const)
            : ("no_management_key" as const),
        }
      : {}),
    ...(keyRead === "refused" || keyRead === "read_failed"
      ? { keyProblem: keyRead }
      : {}),
    checkedAt: options.now,
  };
  return cache;
}

/** For tests. */
export function resetUpstreamCache() {
  cache = null;
}
