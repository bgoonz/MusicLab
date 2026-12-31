import type { SandboxStatus } from "../../sandbox/controller";
import type { RunOutcome } from "./delivery";

/** How long a watched run is given to show errors before it counts as working. */
export const CHECK_MS = 2_000;
/** How long a watched run may take to reach "running" before it counts as never starting. */
export const READY_TIMEOUT_MS = 20_000;

interface Timers {
  set: (fn: () => void, ms: number) => number;
  clear: (id: number) => void;
}

const browserTimers: Timers = {
  set: (fn, ms) => window.setTimeout(fn, ms),
  clear: (id) => window.clearTimeout(id),
};

/**
 * Watches one run of the workshop's sandbox and settles it once: "ready" when it has run for CHECK_MS
 * with no errors, "errors" when it reported some by then, "stopped" when the sandbox stopped it,
 * "unavailable" when the sandbox can't be reached, and "timeout" when it never started. A new run
 * (`start`) drops the watch without settling it: what replaced it is watched on its own.
 */
export function createRunWatcher(timers: Timers = browserTimers) {
  let runKey = 0;
  let errors: string[] = [];
  let pending: {
    runKey: number;
    onSettled: (outcome: RunOutcome) => void;
    timeout: number;
  } | null = null;

  function settle(status: RunOutcome["status"]) {
    const watch = pending;
    if (!watch || watch.runKey !== runKey) return;
    pending = null;
    timers.clear(watch.timeout);
    const found = [...new Set(errors)];
    // A run that "ran" but reported errors is an errors outcome.
    const final = status === "ready" && found.length > 0 ? "errors" : status;
    watch.onSettled({ status: final, errors: found });
  }

  return {
    /** A fresh run: forget the last run's errors and any watch on it. */
    start() {
      if (pending) timers.clear(pending.timeout);
      pending = null;
      errors = [];
      runKey += 1;
      return runKey;
    },
    /** Settle the current run once, as described above. */
    watch(onSettled: (outcome: RunOutcome) => void) {
      if (pending) timers.clear(pending.timeout);
      const key = runKey;
      pending = {
        runKey: key,
        onSettled,
        timeout: timers.set(() => {
          if (pending?.runKey === key) settle("timeout");
        }, READY_TIMEOUT_MS),
      };
    },
    status(status: SandboxStatus, reason?: string) {
      if (!pending || pending.runKey !== runKey) return;
      if (status === "running") {
        const key = runKey;
        timers.clear(pending.timeout);
        pending.timeout = timers.set(() => {
          if (pending?.runKey === key) settle("ready");
        }, CHECK_MS);
      } else if (status === "unresponsive" || status === "navigated") {
        errors.push(reason ?? `The tool was stopped (${status}).`);
        settle("stopped");
      } else if (status === "unavailable") {
        settle("unavailable");
      }
    },
    /** An error line from the current run. */
    error(text: string) {
      errors.push(text);
    },
  };
}
