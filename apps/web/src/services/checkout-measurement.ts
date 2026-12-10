/**
 * Checkout measurement past `begin_checkout` (investigation 06, 10 December 2026).
 *
 * `begin_checkout` keeps its meaning: the Buy button was pressed (it fires before the Worker is asked
 * for a session, and is a GA4 key event). These events split what happens after it:
 *
 *   checkout_created   the Worker made a Stripe session and the buyer is being sent to it
 *                      { pack, placement, release }. Not proof that Stripe's page showed: a fast
 *                      redirect can also lose this event. The Worker's own record is the count to trust.
 *   checkout_failed    the Worker refused or couldn't be reached     { pack, placement, outcome, release }
 *   checkout_returned  Stripe sent the buyer back                     { pack, placement, outcome, release }
 *                      outcome "bought" (the success address) or "cancelled"; once per order per browser.
 *   purchase           GA4's purchase event, now only after the Worker confirms this account's order was
 *                      paid and credited (GET /free/checkout/order). transaction_id is the Worker's
 *                      random analytics order id, the same for every tab, return and retry, so GA4
 *                      counts one order once. Pack and price come from the Worker's record, not the URL.
 *
 * Nothing here sends a Stripe id, an account or an email: only the pack id, a fixed placement word, a
 * fixed outcome word and the release of this measurement.
 *
 * The orders this browser started are remembered in localStorage (pack and placement, for 7 days), so a
 * paid order whose return never arrived is still confirmed the next time Plan & billing opens.
 */
import type { FunnelParams } from "./funnel";
import { purchaseEventParams } from "./purchase-measurement";

/** Which version of this measurement sent an event, so reports can compare before and after a change. */
export const CHECKOUT_RELEASE = "checkout-v1";

/** The Worker's analytics order id (a random UUID). Anything else in the address is ignored. */
const ORDER_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PACK_ID = /^[a-z0-9_-]{1,32}$/;
const PLACEMENT = /^[a-z_]{1,32}$/;
const PREFIX = "practice-lab:checkout:";
/** How long an unconfirmed order is looked up again before it's forgotten. */
export const REMEMBER_MS = 7 * 24 * 60 * 60 * 1000;
/** At most this many remembered orders are looked up on one visit. */
const MAX_LOOKUPS = 5;
/** Waits between lookups while a just-returned order is still pending (the webhook may be behind). */
export const RETRY_DELAYS_MS = [2_000, 4_000, 8_000, 16_000];

export type CheckoutOutcome = "bought" | "cancelled";

interface Remembered {
  pack: string;
  placement: string;
  at: number;
  /** returned:<outcome> markers and "purchase" once the purchase event went out (or never will). */
  done: string[];
}

export interface OrderAnswer {
  status: "paid" | "pending" | "refunded" | "unknown" | "error";
  pack?: string;
  priceCents?: number;
  currency?: string;
}

export interface CheckoutMeasurementDeps {
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem" | "key"> & {
    readonly length: number;
  } | null;
  send: (event: string, params: FunnelParams) => void;
  lookup: (order: string) => Promise<OrderAnswer>;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

export function isOrderId(value: unknown): value is string {
  return typeof value === "string" && ORDER_ID.test(value);
}

function coarse(value: unknown, pattern: RegExp) {
  return typeof value === "string" && pattern.test(value) ? value : "unknown";
}

export function createdParams(pack: string, placement: string): FunnelParams {
  return {
    pack: coarse(pack, PACK_ID),
    placement: coarse(placement, PLACEMENT),
    release: CHECKOUT_RELEASE,
  };
}

/** A failure in a few fixed words: the HTTP status, or "network" when there was no answer. */
export function failedOutcome(error: unknown): string {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" && Number.isInteger(status)
    ? `http_${status}`
    : "network";
}

function read(
  storage: CheckoutMeasurementDeps["storage"],
  order: string,
): Remembered | null {
  try {
    const raw = storage?.getItem(PREFIX + order);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Remembered>;
    return {
      pack: coarse(value.pack, PACK_ID),
      placement: coarse(value.placement, PLACEMENT),
      at: typeof value.at === "number" ? value.at : 0,
      done: Array.isArray(value.done)
        ? value.done.filter((d): d is string => typeof d === "string")
        : [],
    };
  } catch {
    return null;
  }
}

function write(
  storage: CheckoutMeasurementDeps["storage"],
  order: string,
  value: Remembered,
) {
  try {
    storage?.setItem(PREFIX + order, JSON.stringify(value));
  } catch {
    // Storage full or blocked: measurement only, nothing else depends on it.
  }
}

/** Orders this browser remembers, newest first. Old ones are forgotten on the way. */
function remembered(deps: CheckoutMeasurementDeps): string[] {
  const { storage } = deps;
  if (!storage) return [];
  const found: { order: string; at: number }[] = [];
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    for (const key of keys) {
      const order = key.slice(PREFIX.length);
      const value = read(storage, order);
      if (!isOrderId(order) || !value || deps.now() - value.at > REMEMBER_MS) {
        storage.removeItem(key);
        continue;
      }
      if (!value.done.includes("purchase")) found.push({ order, at: value.at });
    }
  } catch {
    return [];
  }
  return found.sort((a, b) => b.at - a.at).map((f) => f.order);
}

/**
 * Mark a step done for an order, or false if it already was (this tab or another). Storage is shared
 * by a browser's tabs, so two tabs returning to one order send its events once.
 */
function claim(deps: CheckoutMeasurementDeps, order: string, step: string) {
  const value = read(deps.storage, order) ?? {
    pack: "unknown",
    placement: "unknown",
    at: deps.now(),
    done: [],
  };
  if (value.done.includes(step)) return false;
  value.done.push(step);
  write(deps.storage, order, value);
  // Without storage, a tab still sends once (the caller runs once per page load).
  return true;
}

/** The Worker made a session: remember the order and say so. */
export function checkoutCreated(
  deps: Pick<CheckoutMeasurementDeps, "storage" | "send" | "now">,
  order: string | undefined,
  pack: string,
  placement: string,
) {
  try {
    if (isOrderId(order))
      write(deps.storage, order, {
        pack: coarse(pack, PACK_ID),
        placement: coarse(placement, PLACEMENT),
        at: deps.now(),
        done: [],
      });
    deps.send("checkout_created", createdParams(pack, placement));
  } catch {
    // Measurement never gets in the way of paying.
  }
}

export function checkoutFailed(
  deps: Pick<CheckoutMeasurementDeps, "send">,
  pack: string,
  placement: string,
  error: unknown,
) {
  try {
    deps.send("checkout_failed", {
      ...createdParams(pack, placement),
      outcome: failedOutcome(error),
    });
  } catch {
    // Measurement never gets in the way of paying.
  }
}

/** What Stripe's return address says, if it's one of ours. */
export function returnFromAddress(
  search: string,
): { outcome: CheckoutOutcome; order: string | null } | null {
  const params = new URLSearchParams(search);
  const credits = params.get("credits");
  if (credits !== "bought" && credits !== "cancelled") return null;
  const order = params.get("order");
  return { outcome: credits, order: isOrderId(order) ? order : null };
}

/** The address without the order, pack and price, so a reload or a shared link carries none of them. */
export function withoutOrderDetails(search: string): string {
  const params = new URLSearchParams(search);
  for (const key of ["order", "pack", "cents"]) params.delete(key);
  const rest = params.toString();
  return rest ? `?${rest}` : "";
}

/** Look an order up until it settles: now, then after each retry delay while it's pending. */
async function settle(
  deps: CheckoutMeasurementDeps,
  order: string,
  delays: number[],
): Promise<OrderAnswer> {
  let answer = await deps.lookup(order);
  for (const delay of delays) {
    if (answer.status !== "pending" && answer.status !== "error") break;
    await deps.sleep(delay);
    answer = await deps.lookup(order);
  }
  return answer;
}

/** Send `purchase` for a paid order once; forget orders that will never be paid to this account. */
async function confirm(
  deps: CheckoutMeasurementDeps,
  order: string,
  delays: number[],
) {
  const answer = await settle(deps, order, delays);
  if (answer.status === "paid") {
    if (
      !isOrderId(order) ||
      typeof answer.priceCents !== "number" ||
      !(answer.priceCents > 0) ||
      typeof answer.pack !== "string" ||
      !PACK_ID.test(answer.pack)
    )
      return;
    if (!claim(deps, order, "purchase")) return;
    deps.send(
      "purchase",
      purchaseEventParams(
        { pack: answer.pack, cents: answer.priceCents },
        order,
        (answer.currency ?? "usd").toUpperCase(),
      ),
    );
  } else if (answer.status === "refunded" || answer.status === "unknown") {
    // Refunded before it was confirmed, or not this account's order: never a purchase.
    claim(deps, order, "purchase");
  }
  // pending or error: try again on a later visit, until it's 7 days old.
}

/**
 * On Plan & billing: report a return from Stripe once, then confirm the returned order (waiting for the
 * webhook a little) and any other order this browser started that hasn't been confirmed yet.
 */
export async function measureCheckoutReturn(
  deps: CheckoutMeasurementDeps,
  search: string,
  canLookUp: boolean,
) {
  try {
    const back = returnFromAddress(search);
    if (back) {
      const value = back.order ? read(deps.storage, back.order) : null;
      const first = back.order
        ? claim(deps, back.order, `returned:${back.outcome}`)
        : true;
      if (first)
        deps.send("checkout_returned", {
          pack: value?.pack ?? "unknown",
          placement: value?.placement ?? "unknown",
          outcome: back.outcome,
          release: CHECKOUT_RELEASE,
        });
    }
    if (!canLookUp) return;
    const returned =
      back?.outcome === "bought" && back.order ? back.order : null;
    if (returned) await confirm(deps, returned, RETRY_DELAYS_MS);
    for (const order of remembered(deps)
      .filter((o) => o !== returned)
      .slice(0, MAX_LOOKUPS))
      await confirm(deps, order, []);
  } catch {
    // Measurement never gets in the way.
  }
}

/** Tests only: what's remembered about an order. */
export function rememberedForTests(
  storage: CheckoutMeasurementDeps["storage"],
  order: string,
) {
  return read(storage, order);
}
