import { IS_NATIVE } from "./platform";

/**
 * Sign-in links from the app (docs/plans/phone-apps/app-to-web-sign-in.md): the app opens the website with a
 * one-time code in the address's fragment, `#handoff=<code>`. This module is the first import of
 * main.tsx, so it runs before anything else on the page (analytics included): it takes the code into
 * memory and removes it from the address, so it never shows in history, a copied link or a report.
 * services/sign-in/sign-in-handoff.ts then trades it for a sign-in.
 */

export const HANDOFF_PARAM = "handoff";

/** The code in `hash`, and the hash without it ("" when nothing else was there). */
export function splitHandoff(hash: string): {
  code: string | null;
  rest: string;
} {
  const raw = hash.replace(/^#/, "");
  if (!raw) return { code: null, rest: hash };
  const params = new URLSearchParams(raw);
  const code = params.get(HANDOFF_PARAM);
  if (code === null) return { code: null, rest: hash };
  params.delete(HANDOFF_PARAM);
  const left = params.toString();
  return { code: code || null, rest: left ? `#${left}` : "" };
}

let taken: string | null = null;

/** Take the code out of the page's address (once, at startup). */
export function takeHandoffFromAddress(
  where: Pick<Location, "hash" | "pathname" | "search"> = location,
  past: Pick<History, "replaceState" | "state"> = history,
): string | null {
  const { code, rest } = splitHandoff(where.hash);
  if (where.hash === rest) return null;
  try {
    past.replaceState(
      past.state,
      "",
      `${where.pathname}${where.search}${rest}`,
    );
  } catch {
    // Can't happen on the same origin; the code is spent on first use anyway.
  }
  return code;
}

/** The code the page opened with, once: the second call gets null. */
export function claimHandoffCode(): string | null {
  const code = taken;
  taken = null;
  return code;
}

if (!IS_NATIVE && typeof window !== "undefined")
  taken = takeHandoffFromAddress();
