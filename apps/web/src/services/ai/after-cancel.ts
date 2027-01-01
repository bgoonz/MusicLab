import { ServerError } from "../credits/paid-limit";

/** When a request was last cancelled on this page, whichever it was: the Worker runs one paid request at a time. */
let cancelledAt = -Infinity;

/** Call as the Worker is told to stop a request. */
export function noteCancel() {
  cancelledAt = Date.now();
}

/**
 * Right after Cancel the Worker still holds the credits of the request it is stopping, and refuses the next one as
 * "busy": asked again a few times, two seconds apart. (workshop/build/useGeneration.ts has its own, from before this.)
 */
export async function afterCancel<T>(
  signal: AbortSignal,
  ask: () => Promise<T>,
): Promise<T> {
  for (let again = 3; ; again--) {
    try {
      return await ask();
    } catch (error) {
      const stopping =
        error instanceof ServerError &&
        error.code === "busy" &&
        !error.replaceable &&
        Date.now() - cancelledAt < 30_000;
      if (!stopping || again === 0) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      if (signal.aborted) throw error;
    }
  }
}
