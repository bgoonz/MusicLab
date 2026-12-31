/**
 * When a paid AI request is blocked by one of Practice Lab's OpenRouter spending limits, the Worker
 * answers with the code `paid_limit`. Anything that talks to the Worker calls `notifyPaidLimit`, and
 * `PaidLimitNotice` (mounted once in the app) offers the person a refund or a reward for reporting it.
 */
export const PAID_LIMIT_CODE = "paid_limit";
/**
 * The AI provider's content check refused the request (OpenRouter's 403 "flagged"), free or paid.
 * Not a spending limit: no credits were used, and there's no refund or reward to offer, so it's
 * shown like any other error (its message says so) and never opens `PaidLimitNotice`.
 */
export const CONTENT_REFUSED_CODE = "content_refused";
/**
 * Paid builds paused for the rest of the UTC day: too many ended cancelled or failed without a
 * charge (security audit finding 2, E17). The Worker sends `resetsAt`; the message is shown like any
 * other refusal, with "midnight UTC" put in the person's own time.
 */
export const PAID_UNCHARGED_LIMIT_CODE = "paid_uncharged_limit";
const EVENT = "practice-lab:paid-limit";

/** An error from the Worker that keeps its machine-readable code. */
export class ServerError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly replaceable = false,
    /** False when a build that ran short of credits kept nothing to carry on from. */
    readonly resumable = true,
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

/**
 * "…at midnight UTC." in the reader's own clock: "…at 7:00 PM (your time)." when that's still today
 * where they are, "…tomorrow at 9:00 AM (your time)." when it's tomorrow. Unchanged if there's no
 * usable reset time or the message doesn't say "at midnight UTC".
 */
export function inLocalTime(
  message: string,
  resetsAt: string | undefined,
  now = new Date(),
  locale?: string,
  timeZone?: string,
): string {
  const at = resetsAt ? new Date(resetsAt) : null;
  if (!at || Number.isNaN(at.getTime()) || !message.includes("at midnight UTC"))
    return message;
  const day = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(at);
  const when = day(at) === day(now) ? `at ${time}` : `tomorrow at ${time}`;
  return message.replace("at midnight UTC", `${when} (your time)`);
}

/** Throw the Worker's error, telling the app first when it's a paid spending limit. */
export function serverError(
  message: string,
  code?: string,
  replaceable = false,
  resetsAt?: string,
  resumable = true,
): ServerError {
  if (code === PAID_LIMIT_CODE) notifyPaidLimit(message);
  if (code === PAID_UNCHARGED_LIMIT_CODE)
    return new ServerError(inLocalTime(message, resetsAt), code);
  return new ServerError(message, code, replaceable, resumable);
}
