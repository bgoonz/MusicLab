import type { Counter } from "./analytics";
import { isMicBlocked } from "../sound/mic-access";

/**
 * Failures the daily totals count (a tool that shows an error, sound that didn't start, a microphone
 * that couldn't open, and apart from those a microphone the musician refused), reported from places that have no app services: the sandbox host, the input
 * broker, the looper and the recorder. Only a fixed counter name, never the error. The app sets where
 * they go once it knows it is the live website (app/services.tsx); until then they go nowhere.
 */
export type Failure = Extract<
  Counter,
  "tool_error" | "sound_not_started" | "mic_failed" | "mic_denied"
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

/** A failed microphone open: refused by the musician or the phone ("mic_denied"), or a real failure. */
export function micFailure(error: unknown): Failure {
  return isMicBlocked(error) ? "mic_denied" : "mic_failed";
}

/** Told when a microphone can't be opened, with the error; the caller counts it once per run. */
export type MicFailureReport = (error: unknown) => void;

/** `open` the microphone, telling `report` if it can't be. `open` starts at once, so a press still counts as one. */
export async function countingMicFailures<T>(
  open: () => Promise<T>,
  report: MicFailureReport | undefined,
): Promise<T> {
  try {
    return await open();
  } catch (error) {
    try {
      report?.(error);
    } catch {
      /* best effort */
    }
    throw error;
  }
}
