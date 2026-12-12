import type { Counter } from "./analytics";

/**
 * Failures the daily totals count (a tool that shows an error, sound that didn't start, a microphone
 * that couldn't open), reported from places that have no app services: the sandbox host, the input
 * broker, the looper and the recorder. Only a fixed counter name, never the error. The app sets where
 * they go once it knows it is the live website (app/services.tsx); until then they go nowhere.
 */
export type Failure = Extract<
  Counter,
  "tool_error" | "sound_not_started" | "mic_failed"
>;

let sink: ((failure: Failure) => void) | null = null;

export function setFailureSink(next: ((failure: Failure) => void) | null) {
  sink = next;
}

/** Never throws: a failed count must not add a failure of its own. */
export function countFailure(failure: Failure) {
  try {
    sink?.(failure);
  } catch {
    /* best effort */
  }
}

/**
 * For one run of a tool: each kind of failure is counted once, however often it repeats (an error in
 * a loop, press after press with no sound). `enabled` is false where the tool is being made or tested.
 */
export function failuresOfOneRun(enabled: boolean) {
  const counted = new Set<Failure>();
  return (failure: Failure) => {
    if (!enabled || counted.has(failure)) return;
    counted.add(failure);
    countFailure(failure);
  };
}

/** `open` the microphone, counting it if it can't be. `open` starts at once, so a press still counts as one. */
export async function countingMicFailures<T>(
  open: () => Promise<T>,
): Promise<T> {
  try {
    return await open();
  } catch (error) {
    countFailure("mic_failed");
    throw error;
  }
}
