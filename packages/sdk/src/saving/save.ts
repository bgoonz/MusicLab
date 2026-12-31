import { withRetry } from "@practice-lab/protocol";
import { isBusy } from "./memory";

/**
 * lab.save, coalesced (pass 3, C1: D-6 and T-4).
 *
 * Tools save on every slider step or tempo tap. The app answers at most ten requests a second, so a
 * held + button used to hit "Too many requests", uncaught, and the last value could be lost. Here:
 *
 * - a save goes at once while there is budget: a burst of up to `burst` sends, refilled one per `gapMs`
 *   (so separate saves, like opening a score, never wait, and a reload right after one keeps it); saves
 *   made while one is under way or the budget is spent are merged, and only the newest data is sent;
 * - a save the app turns away as busy waits a moment and goes again;
 * - every caller's promise settles when the save carrying its data (or newer data) lands;
 * - a failed save never rejects unseen: the promise is marked handled, so a tool that doesn't catch it
 *   shows no uncaught error, while one that awaits it still gets the error; `onFail` tells once;
 * - `flush()` sends what's waiting at once (on pagehide, when the page is hidden, and before a load);
 * - `load()` reads what was saved. A save made while the first read is under way knows nothing of what was
 *   saved, so it would replace all of it with the tool's defaults: it goes only if nothing was there.
 */

export interface SaverOptions {
  /** One more send is allowed every `gapMs` ms once the burst is spent. */
  gapMs?: number;
  /** Sends allowed at once before `gapMs` applies (the app answers ten requests a second in all). */
  burst?: number;
  /** A save failed for good (called with each failure; the caller decides how often to tell). */
  onFail?: (error: unknown) => void;
  now?: () => number;
}

export interface Saver {
  save(data: unknown): Promise<void>;
  /** A save that can't be sent (too big): it fails, and is told, like any other. */
  refuse(error: Error): Promise<void>;
  /** Send what's waiting now, without waiting for a send under way. Resolves when all has landed. */
  flush(): Promise<void>;
  /** What was saved, through `read`. */
  load(read: () => Promise<unknown>): Promise<unknown>;
}

interface Waiter {
  resolve: () => void;
  reject: (error: unknown) => void;
}

export function createSaver(
  send: (data: unknown) => Promise<unknown>,
  options: SaverOptions = {},
): Saver {
  const gapMs = options.gapMs ?? 200;
  const burst = options.burst ?? 3;
  const now = options.now ?? (() => Date.now());

  let pending: { data: unknown; waiters: Waiter[] } | null = null;
  let inFlight: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let tokens = burst;
  let refilledAt = now();
  function refill() {
    const at = now();
    tokens = Math.min(burst, tokens + (at - refilledAt) / gapMs);
    refilledAt = at;
  }
  /** How many sends have started; a retry gives way when a newer send has started or is waiting. */
  let started = 0;

  function sendWithRetry(data: unknown, mine: number) {
    let tried = false;
    return withRetry(
      "busySave",
      async () => {
        // Newer data replaces this: never send stale data after it.
        if (tried && (pending || started !== mine))
          return "superseded" as const;
        tried = true;
        await send(data);
        return "sent" as const;
      },
      { temporary: isBusy },
    );
  }

  function run() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const batch = pending;
    if (!batch) return;
    pending = null;
    refill();
    tokens = Math.max(0, tokens - 1);
    const mine = ++started;
    const sending = sendWithRetry(batch.data, mine).then(
      (outcome) => {
        if (outcome === "sent") {
          for (const waiter of batch.waiters) waiter.resolve();
        } else if (pending) {
          // These callers settle with the newer save that carries newer data.
          pending.waiters.push(...batch.waiters);
        } else {
          const newer = inFlight;
          void (newer ?? Promise.resolve()).then(() => {
            for (const waiter of batch.waiters) waiter.resolve();
          });
        }
      },
      (error: unknown) => {
        for (const waiter of batch.waiters) waiter.reject(error);
        options.onFail?.(error);
      },
    );
    const current: Promise<void> = sending.finally(() => {
      if (inFlight === current) inFlight = null;
      schedule();
    });
    inFlight = current;
  }

  function schedule() {
    if (!pending || inFlight || timer !== null) return;
    refill();
    if (tokens >= 1) run();
    else timer = setTimeout(run, Math.ceil((1 - tokens) * gapMs));
  }

  /** While the first load is under way: the newest save made meanwhile, and who waits for it. */
  let held: { data?: unknown; waiters: Waiter[] } | null = null;
  let loaded = false;

  const saver: Saver = {
    save(data) {
      if (held) {
        const { waiters } = held;
        held.data = data;
        const promise = new Promise<void>((resolve, reject) => {
          waiters.push({ resolve, reject });
        });
        promise.catch(() => {});
        return promise;
      }
      const promise = new Promise<void>((resolve, reject) => {
        const waiter = { resolve, reject };
        if (pending) {
          pending.data = data;
          pending.waiters.push(waiter);
        } else pending = { data, waiters: [waiter] };
      });
      // Never an uncaught rejection: a tool that awaits still gets the error.
      promise.catch(() => {});
      schedule();
      return promise;
    },
    refuse(error) {
      const refused = Promise.reject<void>(error);
      refused.catch(() => {});
      options.onFail?.(error);
      return refused;
    },
    async flush() {
      let waiting: Promise<void> | null = null;
      if (pending) {
        const batch = pending;
        waiting = new Promise<void>((resolve) => {
          batch.waiters.push({ resolve, reject: () => resolve() });
        });
        run();
      }
      await waiting;
      while (inFlight) await inFlight;
    },
    async load(read) {
      // A save still waiting is sent first, so a load reads what the tool last saved.
      await saver.flush().catch(() => undefined);
      // Nothing to hold back either once this page has saved: what is read then is its own.
      if (loaded || held || started > 0) return (await read()) ?? null;
      held = { waiters: [] };
      let found: unknown;
      let failed = true;
      try {
        found = (await read()) ?? null;
        failed = false;
        return found;
      } finally {
        const { data, waiters } = held;
        held = null;
        loaded = true;
        if (waiters.length) {
          const settled =
            !failed && found === null ? saver.save(data) : Promise.resolve();
          for (const { resolve, reject } of waiters)
            settled.then(resolve, reject);
        }
      }
    },
  };
  return saver;
}
