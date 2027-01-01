import type { FreeOffer } from "@practice-lab/protocol";
import { useState } from "react";
import { Link } from "react-router";
import { IS_NATIVE } from "../../platform";
import { CheckoutError, startCheckout } from "../../services/credits/billing";
import { explainError } from "../load-state";
import { checkoutParams, reportFunnel } from "../../services/analytics/funnel";
import {
  checkoutCreated,
  checkoutFailed,
} from "../../services/credits/checkout-measurement";
import { checkoutMeasurement } from "./checkout-measurement-deps";
import { Button } from "../../ui";
import { count, estimatedBuilds, money } from "./credit-math";
import { keepForPayment } from "../../workshop/request/typed-request";
import { useServices } from "../services";
import { useResetOnReturn } from "../interaction/action";
import { t } from "../../i18n";
import { Text } from "../text/RichText";

/** The smallest pack on sale, from the public offer; null when sales are closed or the offer hasn't loaded. */
export function starterPack(offer: Pick<FreeOffer, "packs"> | null) {
  const packs = offer?.packs ?? [];
  return packs.length
    ? packs.reduce((a, b) => (b.priceCents < a.priceCents ? b : a))
    : null;
}

/**
 * "Buy 500 credits, $5.00": straight to Stripe Checkout for the smallest pack, from where the free
 * builds run out, instead of a trip to Settings. Falls back to a Plan & billing link when no pack is on
 * sale (or in the iOS and Android apps, which never sell). The caller warms App Check (useWarmAppCheck).
 */
export function BuyCreditsButton({
  offer,
  placement,
  returnTo,
  label,
}: {
  offer: FreeOffer | null;
  placement: string;
  /** Come back to this page after paying, with what was typed there. Any but a Workshop page gives Settings. */
  returnTo?: string;
  /** The button's first words ("Add credits": "Add credits: 500 for $5.00"). */
  label?: string;
}) {
  const { auth } = useServices();
  const [busy, setBusy] = useState(false);
  // Back from Stripe with the browser's Back button: the button works again (pass 3, W-7).
  useResetOnReturn(() => setBusy(false));
  const [error, setError] = useState("");
  const pack = IS_NATIVE ? null : starterPack(offer);
  if (!pack) return <Link to="/settings#billing">{t("Buy credits")}</Link>;

  async function buy() {
    if (!pack) return;
    setBusy(true);
    setError("");
    reportFunnel("begin_checkout", checkoutParams(pack, placement));
    try {
      const { url, order } = await startCheckout(
        await auth.idToken(),
        pack.id,
        (status) =>
          t("Checkout didn't open (the server answered {status}).", { status }),
        placement,
        returnTo,
      );
      checkoutCreated(checkoutMeasurement(), order, pack.id, placement);
      if (returnTo) keepForPayment(returnTo);
      location.assign(url);
    } catch (e) {
      checkoutFailed(checkoutMeasurement(), pack.id, placement, e);
      // The server's own answer is already plain; a dropped connection says so, not "Load failed".
      setError(e instanceof CheckoutError ? e.message : explainError(e));
      setBusy(false);
    }
  }

  const builds = estimatedBuilds(pack.creditMicro);
  return (
    <span data-testid="buy-credits-inline">
      <Button
        size="sm"
        variant="primary"
        disabled={busy}
        data-testid="buy-credits-now"
        onClick={() => void buy()}
      >
        {busy
          ? t("Opening checkout…")
          : label
            ? t("{label}: {credits} for {price}", {
                label,
                credits: count(pack.priceCents),
                price: money(pack.priceCents),
              })
            : t("Buy {credits} credits, {price}", {
                credits: count(pack.priceCents),
                price: money(pack.priceCents),
              })}
      </Button>{" "}
      <span className="muted small">
        <Text>
          {t("About {count} more builds. [Other packs](/settings#billing)", {
            count: builds,
          })}
        </Text>
      </span>
      {error && (
        <span role="alert" className="small">
          {" "}
          {error}
        </span>
      )}
    </span>
  );
}
