/** Estimated cost of one tool on Claude Opus 5.5 at medium effort, 29 December 2026 (docs/proposals/ai-and-money/pro-and-teacher-pricing.md). */
export const OPUS_BUILD_MICRO = 660_000;

/** The drawn picture a new tool gets is part of its build (apps/worker/src/pictures/picture.ts). */
export const PICTURE_MICRO = 57_000;

/** What must be free for any request to start: it is set aside while the request runs (the Worker's PAID_HOLD_USD). */
export const REQUEST_HOLD_MICRO = 1_000_000;

/** About how many Opus tool builds, each with its picture (medium effort; high effort uses more) an amount of credit (in millionths of a dollar of model cost) pays for. */
export const estimatedBuilds = (micro: number) =>
  micro < REQUEST_HOLD_MICRO
    ? 0
    : Math.floor(micro / (OPUS_BUILD_MICRO + PICTURE_MICRO));

import { intlLocale, t } from "../../i18n";
export { money } from "../../i18n";

/** A whole number with the reader's thousands separator. */
export const count = (n: number) => n.toLocaleString(intlLocale());

/**
 * Credits as people see them. The ledger keeps model cost in millionths of a dollar; on screen that
 * becomes credits, 1 for each cent a pack costs, so a $5 pack is 500 credits.
 */
export function toCredits(micro: number, creditsPerUsd = 100) {
  return Math.round((micro / 1_000_000) * creditsPerUsd);
}

/** A change to the balance, with its sign: "+500", "−3", or "under 1" for one that rounds to nothing. */
export function creditChange(micro: number, creditsPerUsd = 100): string {
  const credits = Math.abs(toCredits(micro, creditsPerUsd));
  if (credits === 0 && micro !== 0) return t("under 1");
  return `${micro > 0 ? "+" : "−"}${count(credits)}`;
}

/** The parts of a history entry that say what became of paid and given credit. */
export interface CreditMove {
  kind: string;
  amountMicro: number;
  /** The balance once this entry was made. */
  balanceAfterMicro?: number;
  ref?: string | null;
}

/**
 * How much of the balance was bought, which is all a refund gives back: credit Practice Lab gave stays. The
 * same replay as the Worker's (credits/ledger.ts: paid credit is spent first, and a request in progress holds
 * paid credit). Null when the history, newest first, doesn't reach back far enough to tell.
 */
export function refundableMicro(
  history: readonly CreditMove[],
  availableMicro: number,
): number | null {
  const first = history.at(-1);
  if (!first) return availableMicro > 0 ? null : 0;
  // What there was before the oldest entry shown: bought or given, it doesn't say.
  const before =
    first.balanceAfterMicro === undefined
      ? null
      : Math.max(0, first.balanceAfterMicro - first.amountMicro);
  if (before === null) return null;
  const left = (paidBefore: number) => {
    let paid = paidBefore;
    let balance = before;
    for (const { kind, amountMicro, ref } of [...history].reverse()) {
      balance += amountMicro;
      if (amountMicro < 0) paid -= Math.min(paid, -amountMicro);
      else if (
        kind === "purchase" ||
        kind === "refund" ||
        (kind === "adjustment" && ref?.endsWith(":dispute-won"))
      )
        paid += amountMicro;
    }
    const held = Math.max(0, balance - availableMicro);
    return Math.max(0, Math.min(availableMicro, paid - held));
  };
  const least = left(0);
  return least === left(before) ? least : null;
}
