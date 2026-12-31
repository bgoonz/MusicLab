import type { FreeStatus } from "@practice-lab/protocol";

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
  /**
   * What is left couldn't be read, though the account may have some: the Worker, which knows, is asked first, and a
   * key pays when it says no (services/ai/free-then-key.ts).
   */
  unread?: boolean;
  /** What the month's shared pool would pay for (build-pool.ts), signed in or not; null when not asked. */
  pool?: { open: boolean; fixes: boolean } | null;
}): Availability {
  const free = account.guest ? null : account.free;
  // The allowance: accounts only (Bryan, 8 December), while it isn't paused and the shared budget lasts.
  const open = Boolean(free && free.budgetOpen && !free.paused);
  const builds = open ? free!.remaining : 0;
  const fixes = open ? (free!.repairsRemaining ?? 0) : 0;
  const assists =
    free && !free.paused && (free.assistsOpen ?? free.budgetOpen)
      ? free.assists.remaining
      : 0;
  // Credits are the musician's own money: a paused or used-up free allowance doesn't touch them.
  const credits = Boolean(free?.credits?.ready);
  // Somebody with credits stays on them: the Worker asks the pool first and charges nothing when it pays.
  const pool = credits ? null : account.pool;
  const pay = (left: number, pooled = false): PayerAvailability => ({
    key: account.key,
    free:
      left > 0 ||
      pooled ||
      Boolean(account.unread && account.key && !account.guest),
    credits,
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
  if (saved === null || (saved === "free" && known && !own.free)) {
    // Nothing can pay for this kind, but another is still free: "free", so the message says what is used up.
    if (!own.key && !own.free && !own.credits && anyFree) return "free";
    return defaultPayer(own);
  }
  return saved;
}

/**
 * Why a request can't run, once nothing can pay for it. What is only out of reach for now (an
 * allowance that couldn't be read, or this month's shared budget) comes before "add a key": nothing of theirs is
 * used up. Null while the allowance is still loading.
 */
export function blockedBy(
  kind: "build" | "assist",
  account: {
    saved: Payer | null;
    payer: Payer;
    free: FreeStatus | null;
    /** The allowance couldn't be read. */
    failed: boolean;
  },
): "unread" | "paused" | "budget" | "used-up" | "key" | "credits" | null {
  const { saved, payer, free, failed } = account;
  if (saved !== "key") {
    if (!free && failed) return "unread";
    if (free && payer !== "credits") {
      if (free.paused) return "paused";
      const [left, open] =
        kind === "build"
          ? [free.remaining, free.budgetOpen]
          : [free.assists.remaining, free.assistsOpen ?? free.budgetOpen];
      if (left > 0 && !open) return "budget";
    }
  }
  if (payer !== "free") return payer;
  return free ? "used-up" : null;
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
 * and credits if not (run-engine.ts), at the musician's own model (generation.ts). With a key of their own
 * it is "free", and the key when the Worker says no (services/ai/free-then-key.ts).
 */
export function payWithFor(
  kind: RequestKind,
  payer: Payer,
  can: Availability,
): "free" | "credits" | undefined {
  if (payer === "credits") return "credits";
  if (kind === "fix" && !can.build.free && can.fix.credits && !can.fix.key)
    return undefined;
  return "free";
}

/**
 * Who to ask about a request whose stream broke before a reload: Practice Lab's Worker ("hosted") or this
 * computer's own server. A visitor's build from the month's pool is collected like an account's; one that
 * doesn't say where it went is taken for the server's, where there is one.
 */
export function lookupAt(run: {
  sentTo?: "browser" | "server" | "free" | undefined;
  guest: boolean;
  /** The Worker is set up in this build of the app. */
  hosted: boolean;
  server: boolean;
}): "hosted" | "server" | null {
  if (
    run.hosted &&
    run.sentTo !== "server" &&
    (!run.guest || run.sentTo === "free" || !run.server)
  )
    return "hosted";
  return run.server ? "server" : null;
}
