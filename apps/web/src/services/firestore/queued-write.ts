/** How long a page waits for the server to answer a write before going on. */
export const WRITE_WAIT_MS = 4_000;

/**
 * What a read answers, or null when it fails, takes longer than `ms`, or `stop` is called (the page is closing,
 * and what waits for the answer has to go now).
 */
export function readInTime<T>(
  read: Promise<T>,
  ms = WRITE_WAIT_MS,
): { answer: Promise<T | null>; stop: () => void } {
  let stop = () => {};
  const given = new Promise<null>((resolve) => {
    stop = () => resolve(null);
  });
  const timer = setTimeout(stop, ms);
  const answer = Promise.race([read.catch(() => null), given]).finally(() =>
    clearTimeout(timer),
  );
  return { answer, stop };
}

/**
 * Wait for a write to the account, but not for ever: Firestore keeps a write on this device at once and
 * sends it when it can, yet its promise only resolves when the server has it, so offline a page waiting on
 * it never went on. True when the server took it, false when it's still on its way; a refusal in time throws.
 */
export function sentOrQueued(
  write: Promise<unknown>,
  ms = WRITE_WAIT_MS,
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    // Infinity: until the server answers, however long (setTimeout would take it for 0).
    const timer =
      ms === Infinity ? undefined : setTimeout(() => resolve(false), ms);
    write.then(
      () => {
        clearTimeout(timer);
        resolve(true);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Several writes that must reach the server in this order (one refused in time stops the rest), waiting only once:
 * after the first that gets no answer in time, the rest are queued on this device straight away.
 */
export async function inTurn(
  writes: readonly (() => Promise<unknown>)[],
  ms = WRITE_WAIT_MS,
): Promise<void> {
  let answers = true;
  for (const write of writes) {
    const sent = write();
    if (answers) answers = await sentOrQueued(sent, ms);
    else sent.catch(() => {});
  }
}

/** Offline, something other people see isn't queued: say so (explainError words this code) instead of "done". */
export function needConnection(): void {
  if (globalThis.navigator?.onLine === false)
    throw Object.assign(new Error("You're offline."), { code: "unavailable" });
}

/**
 * What a list was read as, unless that is "none" from this device alone: with no connection Firestore answers with what
 * it has here, and an empty answer then isn't "there are none".
 */
export function known<
  S extends { empty: boolean; metadata: { fromCache: boolean } },
>(snapshot: S): S {
  if (snapshot.empty && snapshot.metadata.fromCache)
    throw Object.assign(new Error("The list couldn't be read."), {
      code: "unavailable",
    });
  return snapshot;
}

/**
 * The record as it is stored now, for an edit of `record`; null when it was deleted since on another page or device,
 * as saving would bring it back. Offline and not known here, it is the one the page has.
 */
export function stillThere<T extends { id: string }>(
  records: { get(id: string): Promise<T | null> },
  record: T,
): Promise<T | null> {
  return records.get(record.id).catch(() => record);
}

/** Longer than for a private write: a picture can be on its way for a while, and a refusal after it is never seen. */
const PUBLIC_WAIT_MS = 20_000;

/** A write other people see: refused offline, and not waited on for ever when the connection drops under it. */
export async function sendNow(write: () => Promise<unknown>): Promise<void> {
  needConnection();
  await sentOrQueued(write(), PUBLIC_WAIT_MS);
}
