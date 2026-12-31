/**
 * Google Analytics events for the path from a visit to a purchase, so the drop-off between steps can be
 * seen (and the steps used in Google Ads). Best effort: nothing is sent off the live site, when Analytics
 * is blocked, or before `services/firebase.ts` connects a sender. No account, email, prompt or payment
 * detail is ever sent; only what kind of step it was.
 *
 *   sign_up / login       a Google sign-in, new account or returning
 *   build_start           an AI build, change or fix began        { mode, source }
 *   build_done            it finished with a tool                 { mode, source }
 *   build_failed          it ended without one (not cancelled)    { mode, source, reason }
 *   build_delivered       that tool was saved and ran with no errors   { mode, source, path, step }
 *   build_delivery_failed  saved or run stopped at a fixed stage   { mode, source, path, step, stage, next }
 *                         (both in workshop/build/delivery.ts; build_done still means "the model returned a tool")
 *   free_builds_used      a signed-in person met the end of their free builds (once a tab)
 *   begin_checkout        a credit pack's checkout was opened     { currency, value, items, placement }
 *   checkout_cancelled    Stripe sent the buyer back without paying (once a tab)
 *   checkout_created      the Worker made the Stripe session      { pack, placement, release }
 *   checkout_failed       it refused or couldn't be reached       { pack, placement, outcome, release }
 *   checkout_returned     Stripe sent the buyer back              { pack, placement, outcome, release }
 *   purchase              the Worker confirmed the order paid     (GA4's purchase parameters)
 *                         (the last four: checkout-measurement.ts, investigation 06)
 */
export type FunnelEvent =
  | "sign_up"
  | "login"
  | "build_start"
  | "build_done"
  | "build_failed"
  | "build_delivered"
  | "build_delivery_failed"
  | "free_builds_used"
  | "begin_checkout"
  | "checkout_cancelled"
  | "checkout_created"
  | "checkout_failed"
  | "checkout_returned"
  | "purchase";

export type FunnelParams = Record<
  string,
  string | number | boolean | { [key: string]: string | number }[]
>;

type Sender = (event: FunnelEvent, params: FunnelParams) => void;

let sender: Sender | null = null;
const sentOnce = new Set<string>();

/** Called by services/firebase.ts once Analytics can be used on this page. */
export function connectFunnel(send: Sender | null) {
  sender = send;
}

export function reportFunnel(event: FunnelEvent, params: FunnelParams = {}) {
  try {
    sender?.(event, params);
  } catch {
    // Measurement never gets in the way.
  }
}

/** Whether events can go anywhere on this page (the live site, with Analytics set up). */
export function funnelConnected() {
  return sender !== null;
}

/** The same event at most once per tab (sessionStorage), e.g. reaching the end of the free builds. */
export function reportFunnelOnce(
  event: FunnelEvent,
  params: FunnelParams = {},
  storage: Pick<Storage, "getItem" | "setItem"> | null = safeSession(),
) {
  const key = `practice-lab:funnel:${event}`;
  if (sentOnce.has(key)) return;
  try {
    if (storage?.getItem(key)) return;
    storage?.setItem(key, "1");
  } catch {
    // Restricted browsers: remember it in memory only.
  }
  sentOnce.add(key);
  reportFunnel(event, params);
}

function safeSession() {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** GA4's recommended `begin_checkout` parameters for a credit pack (the same shape as `purchase`). */
export function checkoutParams(
  pack: { id: string; priceCents: number },
  placement: string,
): FunnelParams {
  const value = pack.priceCents / 100;
  return {
    currency: "USD",
    value,
    placement,
    items: [
      {
        item_id: pack.id,
        item_name: `Credit pack (${pack.id})`,
        item_category: "credits",
        price: value,
        quantity: 1,
      },
    ],
  };
}

/** Why a build failed, in a few fixed words (never the message itself, which may quote the prompt). */
export function failureReason(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && /^[a-z_]{1,32}$/.test(code)) return code;
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === "number") return `http_${status}`;
  return "error";
}

/** Tests only. */
export function resetFunnelForTests() {
  sender = null;
  sentOnce.clear();
}
