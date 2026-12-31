import { apiFetch } from "@practice-lab/protocol";
import { t } from "../../i18n";
import type { AppUser, AuthService } from "./auth";

/**
 * Sign-in links from the app to the website (docs/plans/phone-apps/app-to-web-sign-in.md; the Worker's handoff.ts).
 *
 * In the app, `withHandoff` asks the Worker for a one-time code (60 seconds) for the signed-in account
 * and puts it in the link's fragment. On the website, `completeHandoff` trades the code (taken out of
 * the address by handoff-fragment.ts) for a Firebase custom token and signs in with it: at once when
 * signed out, not at all when already that account, and only after asking when signed in as someone
 * else. Every failure leaves things as they were: the app opens the plain link, the website stays as it is.
 */

const API = String(import.meta.env.VITE_FREE_API ?? "").replace(/\/+$/, "");
/** How long the app waits for a code before opening the plain link. */
export const CREATE_TIMEOUT_MS = 2_000;

type Fetch = typeof fetch;

/**
 * `url` with a sign-in code for the signed-in account, or `url` itself when there's no account, no
 * Worker, the switch is off, or the Worker doesn't answer within CREATE_TIMEOUT_MS.
 */
export async function withHandoff(
  url: string,
  idToken: () => Promise<string | null>,
  options: { api?: string; fetch?: Fetch; timeoutMs?: number } = {},
): Promise<string> {
  const api = options.api ?? API;
  if (!api) return url;
  const abort = new AbortController();
  const timer = setTimeout(
    () => abort.abort(),
    options.timeoutMs ?? CREATE_TIMEOUT_MS,
  );
  try {
    const token = await idToken();
    if (!token) return url;
    const response = await apiFetch(
      "once",
      `${api}/handoff/create`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        signal: abort.signal,
      },
      { fetch: options.fetch },
    );
    if (!response.ok) return url;
    const { code } = (await response.json()) as { code?: unknown };
    if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code))
      return url;
    const plain = new URL(url);
    plain.hash = `handoff=${code}`;
    return plain.toString();
  } catch {
    return url;
  } finally {
    clearTimeout(timer);
  }
}

/** The uid a custom token is for (read, not checked: the Worker made it and Firebase checks it). */
export function customTokenUid(customToken: string): string | null {
  try {
    const part = customToken.split(".")[1] ?? "";
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const uid = (JSON.parse(json) as { uid?: unknown }).uid;
    return typeof uid === "string" && uid ? uid : null;
  } catch {
    return null;
  }
}

/** The Worker's custom token for `code`, or null (used, expired, the switch off, offline). */
export async function redeemHandoff(
  code: string,
  options: { api?: string; fetch?: Fetch } = {},
): Promise<string | null> {
  const api = options.api ?? API;
  if (!api) return null;
  try {
    // A code works once: if the first answer was lost, the second says no, and nothing changes.
    const response = await apiFetch(
      "once",
      `${api}/handoff/redeem`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      },
      { fetch: options.fetch },
    );
    if (!response.ok) return null;
    const { customToken } = (await response.json()) as {
      customToken?: unknown;
    };
    return typeof customToken === "string" && customToken ? customToken : null;
  } catch {
    return null;
  }
}

export type HandoffOutcome =
  | "signed_in"
  | "already"
  | "stayed"
  | "unavailable"
  | "failed";

/** The question when the browser is signed in to another account. */
export function switchQuestion(current: AppUser): string {
  return t(
    "You're signed in here as {name}. Switch to the account you use in the Practice Lab app?",
    { name: current.name },
  );
}

/**
 * Sign the website in with the code from the app. `ask` is asked only when the browser is signed in to
 * another account; it never switches without a yes.
 */
export async function completeHandoff(
  code: string,
  auth: Pick<AuthService, "signInWithHandoff">,
  ask: (current: AppUser) => boolean | Promise<boolean>,
  options: { api?: string; fetch?: Fetch } = {},
): Promise<HandoffOutcome> {
  if (!auth.signInWithHandoff) return "unavailable";
  // Redeem first, whatever happens next: the code is spent and no copy of the link can use it.
  const customToken = await redeemHandoff(code, options);
  if (!customToken) return "unavailable";
  try {
    return await auth.signInWithHandoff(customToken, ask);
  } catch {
    return "failed";
  }
}
