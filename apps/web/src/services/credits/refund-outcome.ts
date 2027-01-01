import type { CreditsState } from "./credits-state";

/** The Worker turned a refund down before it began, so nothing was refunded and it can be asked for again. */
export class RefundRefused extends Error {}

/**
 * What is known of a refund whose answer didn't come:
 * - "unknown": it may have been made, may not, or may still be under way. Don't offer another one.
 * - "failed": the card refund was refused and the credits are back.
 * - setAsideMicro: credits taken off to be refunded by hand.
 */
export type RefundOutcome = "unknown" | "failed" | { setAsideMicro: number };

/**
 * What the history says of a refund asked for after `before` was read. Never that it was made: the Worker writes
 * the `refund` entry before it asks Stripe, and leaves it there when Stripe doesn't answer (routes/billing.ts). Only
 * the Worker's own answer says that. What it does write for certain is an `…:undo` entry once Stripe refused, and
 * a `refund-request:` entry for credits a person will refund.
 */
export function refundOutcome(
  before: CreditsState | null,
  now: CreditsState | null,
): RefundOutcome {
  if (!before || !now) return "unknown";
  const known = new Set(before.history.map((entry) => entry.id));
  const added = now.history.filter((entry) => !known.has(entry.id));
  const refs = new Set(added.map((entry) => entry.ref));
  const tries = added.filter(
    (entry) => entry.kind === "refund" && entry.amountMicro < 0,
  );
  if (tries.some((entry) => !entry.ref || !refs.has(`${entry.ref}:undo`)))
    return "unknown";
  const setAsideMicro = added
    .filter((entry) => entry.ref?.startsWith("refund-request:"))
    .reduce((sum, entry) => sum - entry.amountMicro, 0);
  if (setAsideMicro > 0) return { setAsideMicro };
  return tries.length ? "failed" : "unknown";
}
