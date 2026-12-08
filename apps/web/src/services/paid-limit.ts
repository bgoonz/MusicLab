/**
 * When a paid AI request is blocked by one of Practice Lab's OpenRouter spending limits, the Worker
 * answers with the code `paid_limit`. Anything that talks to the Worker calls `notifyPaidLimit`, and
 * `PaidLimitNotice` (mounted once in the app) offers the person a refund or a reward for reporting it.
 */
export const PAID_LIMIT_CODE = "paid_limit";
const EVENT = "practice-lab:paid-limit";

/** An error from the Worker that keeps its machine-readable code. */
export class ServerError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly replaceable = false,
  ) {
    super(message);
  }
}

export function notifyPaidLimit(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { message } }));
}

export function onPaidLimit(listener: (message: string) => void) {
  const handler = (event: Event) =>
    listener((event as CustomEvent<{ message: string }>).detail.message);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

/** Throw the Worker's error, telling the app first when it's a paid spending limit. */
export function serverError(
  message: string,
  code?: string,
  replaceable = false,
): ServerError {
  if (code === PAID_LIMIT_CODE) notifyPaidLimit(message);
  return new ServerError(message, code, replaceable);
}
