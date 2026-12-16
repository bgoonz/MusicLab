/**
 * lab.save, coalesced (pass 3, C1: D-6 and T-4).
 *
 * Tools save on every slider step or tempo tap. The app answers at most ten requests a second, so a
 * held + button used to hit "Too many requests", uncaught, and the last value could be lost. Here:
 *
 * - the first save goes at once; saves made while one is waiting or under way are merged, and only the
 *   newest data is sent, at most one send per `gapMs`;
 * - a save the app turns away as busy waits a moment and goes again;
 * - every caller's promise settles when the save carrying its data (or newer data) lands;
 * - a failed save never rejects unseen: the promise is marked handled, so a tool that doesn't catch it
 *   shows no uncaught error, while one that awaits it still gets the error; `onFail` tells once;
 * - `flush()` sends what's waiting at once (on pagehide, when the page is hidden, and before a load).
 */

export interface SaverOptions {
  /** Least time between two sends, in ms. */
  gapMs?: number;
  /** Waits before each retry of a save turned away as busy. */
  waits?: readonly number[];
  /** A save failed for good (called with each failure; the caller decides how often to tell). */
  onFail?: (error: unknown) => void;
  now?: () => number;
}

export interface Saver {
  save(data: unknown): Promise<void>;
  /** Send what's waiting now, without waiting for a send under way. Resolves when all has landed. */
  flush(): Promise<void>;
}

interface Waiter {
  resolve: () => void;
  reject: (error: unknown) => void;
}

const BUSY = /^Too many requests/;

export function createSaver(
  send: (data: unknown) => Promise<unknown>,
  options: SaverOptions = {},
): Saver {
  const gapMs = options.gapMs ?? 200;
  const waits = options.waits ?? [250, 500, 1_000, 2_000];
  const now = options.now ?? (() => Date.now());

  let pending: { data: unknown; waiters: Waiter[] } | null = null;
  let inFlight: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastSentAt = -Infinity;
  /** How many sends have started; a retry gives way when a newer send has started or is waiting. */
  let started = 0;

  async function sendWithRetry(data: unknown, mine: number) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await send(data);
        return "sent" as const;
      } catch (error) {
        const busy = error instanceof Error && BUSY.test(error.message);
        if (!busy || attempt >= waits.length) throw error;
        await new Promise((resolve) => setTimeout(resolve, waits[attempt]));
        // Newer data replaces this: never send stale data after it.
        if (pending || started !== mine) return "superseded" as const;
      }
    }
  }

  function run() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const batch = pending;
    if (!batch) return;
    pending = null;
    lastSentAt = now();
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
    const delay = lastSentAt + gapMs - now();
    if (delay <= 0) run();
    else timer = setTimeout(run, delay);
  }

  return {
    save(data) {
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
  };
}
