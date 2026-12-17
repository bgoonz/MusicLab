import { CREDITS_SHORT_CODE, type RunStatus } from "@practice-lab/protocol";
import { ServerError } from "./paid-limit";

/**
 * When the stream of an AI request breaks (9 December: iOS drops it while Safari is in the
 * background, and Safari says "Load failed"), the Worker keeps going and keeps the result under the
 * run id the app sent. This asks it what became of the request instead of showing an error.
 */

/** What the person sees while the app reconnects. */
export const RECONNECTING =
  "Reconnecting… your request keeps running on Practice Lab.";

/** The stream broke (network). Not shown as such: the app reconnects, or says it in plain words. */
export class ConnectionLost extends Error {
  override name = "ConnectionLost";
  constructor() {
    super(
      "The connection dropped before the answer arrived. Check your connection and try again.",
    );
  }
}

const NETWORK_TEXT =
  /load failed|failed to fetch|networkerror|network connection was lost|internet connection appears to be offline|network request failed/i;

/** A browser network failure: Safari "Load failed", Chrome "Failed to fetch", Firefox "NetworkError…". */
export function isNetworkError(error: unknown): boolean {
  return (
    error instanceof ConnectionLost ||
    error instanceof TypeError ||
    (error instanceof Error && NETWORK_TEXT.test(error.message))
  );
}

/** Like isNetworkError, but a TypeError counts only when its text is a browser's network failure (not a bug). */
export function isNetworkFailure(error: unknown): boolean {
  return (
    error instanceof ConnectionLost ||
    (error instanceof Error && NETWORK_TEXT.test(error.message))
  );
}

/** Never show a browser's raw network text (a last guard for every message in the AI flows). */
export function friendlyError(message: string): string {
  return NETWORK_TEXT.test(message) ? new ConnectionLost().message : message;
}

/** What a failed run cost, in words (no amounts: credits are never shown as money). */
export function chargeNote(status: RunStatus): string {
  if (status.paid)
    return status.charged ? " Credits were used." : " No credits were used.";
  return " It didn't use up one of your free requests.";
}

export interface RunLookup {
  status: (runId: string) => Promise<RunStatus>;
}

const sleepOrVisible = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") done();
    };
    const timer = setTimeout(done, ms);
    document.addEventListener("visibilitychange", onVisible);
    signal.addEventListener("abort", done);
  });

const aborted = () => new DOMException("Aborted", "AbortError");

/**
 * Ask until the run is done (its result), failed (a plain message and what it cost), or unknown for
 * a few tries (it never reached the Worker: nothing charged). A lookup that fails (still offline)
 * is tried again; checks come every few seconds and at once when the page is visible again.
 */
export async function waitForRun<T>(options: {
  runId: string;
  lookup: RunLookup;
  result: (event: unknown) => T | undefined;
  signal: AbortSignal;
  pollMs?: number;
  unknownTries?: number;
}): Promise<T> {
  const pollMs = options.pollMs ?? 3_000;
  let unknown = 0;
  for (;;) {
    if (options.signal.aborted) throw aborted();
    let status: RunStatus | null = null;
    try {
      status = await options.lookup.status(options.runId);
    } catch {
      status = null;
    }
    if (options.signal.aborted) throw aborted();
    if (status?.status === "done") {
      const value = options.result(status.event);
      if (value !== undefined) return value;
      throw new Error(
        "Your request finished, but its result couldn't be read. Try again.",
      );
    }
    if (status?.status === "failed") {
      if (status.code === "cancelled") throw new Error("Cancelled.");
      // Ran short of credits: its message already says nothing was charged, and its code lets the
      // Workshop offer Add credits and Continue.
      if (status.code === CREDITS_SHORT_CODE)
        throw new ServerError(
          friendlyError(status.error ?? "The request failed."),
          status.code,
        );
      throw new Error(
        `${friendlyError(status.error ?? "The request failed.")}${chargeNote(status)}`,
      );
    }
    if (
      status?.status === "unknown" &&
      ++unknown >= (options.unknownTries ?? 3)
    ) {
      throw new Error(
        "The request didn't reach Practice Lab, so nothing was used. Check your connection and try again.",
      );
    }
    await sleepOrVisible(pollMs, options.signal);
  }
}

/**
 * Run a streamed request with recovery: if the stream breaks, wait for the run's result instead; and
 * whenever the page becomes visible again, check whether the run already finished (a stream iOS left
 * hanging), and use that result.
 */
export async function withRecovery<T>(
  start: (signal: AbortSignal) => Promise<T>,
  options: {
    runId?: string;
    lookup?: RunLookup;
    result: (event: unknown) => T | undefined;
    signal: AbortSignal;
    onReconnecting?: () => void;
    pollMs?: number;
  },
): Promise<T> {
  const { runId, lookup } = options;
  if (!runId || !lookup) return start(options.signal);
  // The stream's own signal: cancelled with the request, and once a result arrived another way.
  const stop = new AbortController();
  const stopStream = () => stop.abort();
  options.signal.addEventListener("abort", stopStream);
  const finishedMeanwhile = new Promise<T>((resolve) => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void lookup
        .status(runId)
        .then((status) => {
          if (status.status !== "done") return;
          const value = options.result(status.event);
          if (value !== undefined) resolve(value);
        })
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    stop.signal.addEventListener("abort", () =>
      document.removeEventListener("visibilitychange", onVisible),
    );
  });
  const streamed = start(stop.signal);
  streamed.catch(() => {});
  try {
    return await Promise.race([streamed, finishedMeanwhile]);
  } catch (error) {
    if (options.signal.aborted || !isNetworkError(error)) throw error;
    options.onReconnecting?.();
    return await waitForRun({
      runId,
      lookup,
      result: options.result,
      signal: options.signal,
      ...(options.pollMs ? { pollMs: options.pollMs } : {}),
    });
  } finally {
    options.signal.removeEventListener("abort", stopStream);
    stop.abort();
  }
}
