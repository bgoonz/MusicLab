import { isNetworkFailure } from "../services/ai/builds/run-recovery";
import { msg, t } from "../i18n";

/**
 * The plain part of loading and acting (pass 3, B1): the three states a read is in, why one failed in
 * words a musician can act on, and the switch that lets a browser test force every page's read to fail.
 * The hook and the screens that use these are in load.tsx; actions (buttons) in action.tsx.
 */

/** After this long a read that hasn't answered offers Retry; the page still shows if it comes. */
export const SLOW_LOAD_MS = 10_000;

/** A read: waiting (and `slow` once it has waited SLOW_LOAD_MS), failed with its error, or here. */
export type LoadStatus<T> =
  | { status: "loading"; slow: boolean; value: undefined; error: undefined }
  | { status: "failed"; slow: false; value: undefined; error: unknown }
  | { status: "loaded"; slow: false; value: T; error: undefined };

export function loading<T>(slow = false): LoadStatus<T> {
  return { status: "loading", slow, value: undefined, error: undefined };
}
export function failed<T>(error: unknown): LoadStatus<T> {
  return {
    status: "failed",
    slow: false,
    value: undefined,
    // A rejection with nothing in it (IndexedDB's request.error can be null) still counts as a failure.
    error: error ?? new Error("No answer"),
  };
}
export function loaded<T>(value: T): LoadStatus<T> {
  return { status: "loaded", slow: false, value, error: undefined };
}

/**
 * Browser tests set `test:fail-loads` in localStorage to make every page's read fail as if the network
 * were down ("hang": never answer), and remove it to let Retry work. Only in the dev server
 * (import.meta.env.DEV); a built site never reads it.
 */
export const FAIL_LOADS_KEY = "test:fail-loads";

/** Runs a page's read, or fails it at once when a browser test asks (FAIL_LOADS_KEY). */
export function pageRead<T>(read: () => Promise<T>): Promise<T> {
  const forced = import.meta.env?.DEV ? forcedFailure() : null;
  if (forced === "hang") return new Promise<T>(() => {});
  if (forced !== null) return Promise.reject(new TypeError("Failed to fetch"));
  try {
    return read();
  } catch (error) {
    return Promise.reject(error);
  }
}

function forcedFailure(): string | null {
  try {
    return localStorage.getItem(FAIL_LOADS_KEY);
  } catch {
    return null;
  }
}

const OFFLINE = msg("You're offline. Connect to the internet, then try again.");
const UNREACHABLE = msg(
  "Practice Lab couldn't be reached. Check your connection, then try again.",
);
const NO_ACCESS = msg(
  "You don't have access to this. It may be private, or you may need to sign in.",
);
/** Codes of services/community/public-write.ts: a write refused though signed in. */
const REFUSED: Record<string, string> = {
  banned: msg("Your account can't publish to the community."),
  "clock-wrong": msg(
    "This device's clock is wrong. Set its date and time to automatic, then try again.",
  ),
  "not-accepted": msg(
    "It wasn't accepted. Check that this device's date and time are right, then try again.",
  ),
};
const BUSY = msg(
  "Practice Lab is busy right now. Wait a minute, then try again.",
);
const STORAGE = msg(
  "This device's storage didn't answer. Try again; if it keeps happening, reload the page.",
);
const FULL = msg(
  "This device is out of space for Practice Lab. Free some space, then try again.",
);
const UNKNOWN = msg(
  "Something went wrong on our side. Try again; if it keeps happening, reload the page.",
);

const codeOf = (error: unknown): string =>
  String((error as { code?: unknown } | null)?.code ?? "");
const nameOf = (error: unknown): string =>
  String((error as { name?: unknown } | null)?.name ?? "");

/**
 * Why something failed, in one sentence that says what to do: this device full, offline, unreachable, no
 * access, busy, this device's storage, or our side. Never a browser's or Firebase's own text.
 */
export function explainError(
  error: unknown,
  online = typeof navigator === "undefined" || navigator.onLine !== false,
): string {
  const code = codeOf(error).replace(/^(firestore|auth|storage)\//, "");
  // Before offline: connecting makes no room.
  if (nameOf(error) === "QuotaExceededError") return t(FULL);
  if (!online) return t(OFFLINE);
  if (
    isNetworkFailure(error) ||
    code === "unavailable" ||
    code === "deadline-exceeded" ||
    code === "network-request-failed" ||
    nameOf(error) === "TimeoutError"
  )
    return t(UNREACHABLE);
  if (
    code === "permission-denied" ||
    code === "unauthenticated" ||
    code === "unauthorized"
  )
    return t(NO_ACCESS);
  if (REFUSED[code]) return t(REFUSED[code]);
  if (code === "resource-exhausted" || code === "quota-exceeded")
    return t(BUSY);
  // IndexedDB and storage failures arrive as DOMExceptions (UnknownError, …).
  if (typeof DOMException !== "undefined" && error instanceof DOMException)
    return t(STORAGE);
  return t(UNKNOWN);
}

/** The app's own errors already say it in plain words; a browser's or Firebase's are explained. */
export function plainMessage(error: unknown): string {
  const own =
    error instanceof Error &&
    !isNetworkFailure(error) &&
    !["TypeError", "SyntaxError", "TimeoutError"].includes(nameOf(error)) &&
    !(typeof DOMException !== "undefined" && error instanceof DOMException) &&
    !codeOf(error);
  return own ? error.message : explainError(error);
}

/** "Couldn't save it." + why, for a failed action (action.tsx). */
export function explainActionError(failure: string, error: unknown): string {
  return `${failure} ${explainError(error)}`;
}
