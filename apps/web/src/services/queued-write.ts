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
    const timer = setTimeout(() => resolve(false), ms);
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
