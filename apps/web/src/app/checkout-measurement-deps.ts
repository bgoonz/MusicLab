import type {
  CheckoutMeasurementDeps,
  OrderAnswer,
} from "../services/checkout-measurement";
import { reportFunnel, type FunnelEvent } from "../services/funnel";

function safeLocal() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The browser's side of checkout measurement: localStorage, the funnel sender, real time. */
export function checkoutMeasurement(
  lookup: (order: string) => Promise<OrderAnswer> = async () => ({
    status: "error",
  }),
): CheckoutMeasurementDeps {
  return {
    storage: safeLocal(),
    send: (event, params) => reportFunnel(event as FunnelEvent, params),
    lookup,
    now: () => Date.now(),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
}
