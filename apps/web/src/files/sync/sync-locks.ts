/**
 * One thing at a time, across this browser's tabs: two tabs share the folder and the index, so both the
 * sync round and every change to a file go through here.
 */
export interface Locks {
  /** Runs `work` once nothing else holds `name`. With `waitMs`, gives up waiting (never working) after it. */
  hold<T>(name: string, work: () => Promise<T>, waitMs?: number): Promise<T>;
}

/** Thrown when the lock wasn't free within `waitMs`; `work` has not run. */
export class LockTimeout extends Error {}

/** Whether this browser has Web Locks (Safari 15.4 and later); without them there is no sync. */
export function hasWebLocks(): boolean {
  return typeof navigator !== "undefined" && Boolean(navigator.locks);
}

export const webLocks: Locks = {
  async hold(name, work, waitMs) {
    const giveUp = new AbortController();
    let started = false;
    const timer =
      waitMs === undefined
        ? undefined
        : setTimeout(() => giveUp.abort(), waitMs);
    try {
      return await navigator.locks.request(
        name,
        { signal: giveUp.signal },
        () => {
          started = true;
          clearTimeout(timer);
          return work();
        },
      );
    } catch (error) {
      if (!started && giveUp.signal.aborted) throw new LockTimeout(name);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  },
};

/** The same within one page, for tests. */
export function memoryLocks(): Locks {
  const queues = new Map<string, Promise<unknown>>();
  return {
    hold(name, work, waitMs) {
      const before = queues.get(name) ?? Promise.resolve();
      let gaveUp = false;
      let started = false;
      const run = before.then(() => {
        if (gaveUp) throw new LockTimeout(name);
        started = true;
        return work();
      });
      queues.set(
        name,
        run.catch(() => {}),
      );
      if (waitMs === undefined) return run;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          if (started) return;
          gaveUp = true;
          reject(new LockTimeout(name));
        }, waitMs);
        run.then(resolve, reject).finally(() => clearTimeout(timer));
      });
    },
  };
}
