/** Surface a tool's error as uncaught (the app hears of it) without stopping what the SDK is in the middle of. */
export function rethrowLater(error: unknown) {
  queueMicrotask(() => {
    throw error;
  });
}

/** Call every listener: one that throws doesn't keep the event from the others, or fail the call it came from. */
export function tell<T extends unknown[]>(
  listeners: Iterable<(...args: T) => void>,
  ...args: T
) {
  for (const listener of listeners) {
    try {
      listener(...args);
    } catch (error) {
      rethrowLater(error);
    }
  }
}
