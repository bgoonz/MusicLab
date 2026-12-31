import type { FreeStatus } from "@practice-lab/protocol";
import type { PoolStatus } from "../services/generation";

/** Who pays for AI: key, the once-per-account free allowance, or paid credits. */
export type Payer = "key" | "free" | "credits";

export interface PayerAvailability {
  key: boolean;
  free: boolean;
  credits: boolean;
}

/**
 * What a request is for: making or changing a tool ("build"), fixing a tool's errors ("fix", with an
 * allowance of its own), or lesson notes and the planner ("assist").
 */
export type RequestKind = "build" | "fix" | "assist";
export type Availability = Record<RequestKind, PayerAvailability>;

/** Which ways of paying can run each kind of request now. `free` is null when signed out or unknown. */
export function availability(account: {
  key: boolean;
  guest: boolean;
  free: FreeStatus | null;
  /** The month's free builds for anyone (docs/plans/monthly-build-pool.md); null when not asked or not offered. */
  pool?: PoolStatus | null;
}): Availability {
  const free = account.guest ? null : account.free;
  // The allowance: accounts only (Bryan, 8 December), while it isn't paused and the shared budget lasts.
  const open = Boolean(free && free.budgetOpen && !free.paused);
  const builds = open ? free!.remaining : 0;
  const fixes = open ? (free!.repairsRemaining ?? 0) : 0;
  const assists = open ? free!.assists.remaining : 0;
  // The month's pool pays for builds only, signed in or not (Bryan, 30 December). Somebody with credits stays on
  // them: the Worker tries the pool first and charges nothing when it pays.
  const pool = free?.credits?.ready ? null : account.pool;
  // Credits are the musician's own money: a paused or used-up free allowance doesn't touch them.
  const pay = (left: number, pooled = false): PayerAvailability => ({
    key: account.key,
    free: left > 0 || pooled,
    credits: Boolean(free?.credits?.ready),
  });
  // Fixing a tool the free AI didn't make counts as a build, so a free build can pay for a fix too.
  return {
    build: pay(builds, pool?.open),
    fix: pay(builds + fixes, pool?.open || pool?.fixes),
    assist: pay(assists),
  };
}

/** What Practice Lab uses when nobody has chosen: your key, then the free allowance, then credits. */
export function defaultPayer(can: PayerAvailability): Payer {
  if (can.key) return "key";
  if (can.free) return "free";
  if (can.credits) return "credits";
  return "key";
}

/**
 * The payer the Options panel shows and requests use (Bryan, 10 December: "It should always default to
 * what we are using by default and the user should be able to override it with their selection").
 *
 * - No saved choice: the default for this kind of request, so free lesson requests are used while they
 *   last even when the free builds are gone, and the other way round.
 * - A saved key or saved credits are kept: they are the musician's override.
 * - A saved "free" means free first. Once free AI can't pay for this kind of request (and the account's
 *   allowance is known, `known`, so a slow load doesn't flip a working choice), the default order goes
 *   on: their own key, then credits (Bryan, 30 December: "it should automatically switch to paid
 *   credits if they have credits. We don't want them to have to go into settings to resume").
 * - Saved credits that ran out stay chosen: the message says to buy more, and the app doesn't move
 *   a paying musician onto another purse by itself.
 */
export function payerFor(
  kind: RequestKind,
  saved: Payer | null,
  can: Availability,
  known: boolean,
): Payer {
  const anyFree = can.build.free || can.fix.free || can.assist.free;
  const own = can[kind];
  // Fixes left but no builds: a free fix only covers a tool the free AI made, and the Worker, which is
  // the one that knows, would charge credits for any other. Someone's own key comes before their credits.
  if (
    saved === "free" &&
    kind === "fix" &&
    !can.build.free &&
    own.key &&
    own.credits
  )
    return "key";
  if (saved === null || (saved === "free" && known && !own.free)) {
    // Nothing can pay for this kind, but another is still free: "free", so the message says what is used up.
    if (!own.key && !own.free && !own.credits && anyFree) return "free";
    return defaultPayer(own);
  }
  return saved;
}

/** Whether `payer` can run this kind of request now. */
export function canRun(
  kind: RequestKind,
  payer: Payer,
  can: Availability,
): boolean {
  // Builds used up but fixes left, and no credits to turn to: still "free", as the line under the box
  // explains (what stays free, and what a new build needs).
  if (kind === "build" && payer === "free")
    return can.build.free || (can.fix.free && !can.build.credits);
  return can[kind][payer];
}

/**
 * The purse a hosted request names. Left out only for a fix when the free builds are gone and credits
 * are ready: only the Worker knows whether the free AI made the tool, so it uses a free fix if it did,
 * and credits if not (run-engine.ts), at the musician's own model (generation.ts).
 */
export function payWithFor(
  kind: RequestKind,
  payer: Payer,
  can: Availability,
): "free" | "credits" | undefined {
  if (payer === "credits") return "credits";
  if (kind === "fix" && !can.build.free && can.fix.credits) return undefined;
  return "free";
}
