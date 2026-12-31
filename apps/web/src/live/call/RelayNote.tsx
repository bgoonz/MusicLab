import { intlLocale } from "../../i18n";
import { Link } from "react-router";
import { classes } from "../../app/interaction/classes";
import { useIceServers, type RelayOffer } from "./useIceServers";
import { toCredits } from "../../app/credits/Credits";
import { Button, Notice } from "../../ui";
import styles from "../Live.module.css";
import { useNow } from "../useNow";

const c = classes(styles);

const relayCredits = (offer: RelayOffer) =>
  toCredits(offer.hourMicro, offer.creditsPerUsd).toLocaleString(intlLocale());

/**
 * Direct calls are free. When one can't connect, offer the paid relay with its price; while a bought
 * relay hour lasts, say until when.
 */
export function RelayNote({
  relay,
  failed,
}: {
  relay: ReturnType<typeof useIceServers>;
  failed: boolean;
}) {
  const now = useNow(relay.relayUntil !== null);
  const until =
    relay.relayUntil &&
    new Date(relay.relayUntil).toLocaleTimeString(intlLocale(), {
      hour: "numeric",
      minute: "2-digit",
    });
  if (relay.relayUntil && relay.relayUntil > now)
    return (
      <p className={c("muted small")} data-testid="relay-active">
        {failed
          ? `The relay is on until ${until}, but the call still didn't get through. Try another network, or ask the other person to.`
          : `Using the relay until ${until}. After that, reload to connect directly again, or buy another hour.`}
      </p>
    );
  if (!failed)
    return until ? (
      <p className={c("muted small")} data-testid="relay-ended">
        Your relay hour ended at {until}. If the call drops, you can connect
        directly again or buy another hour.
      </p>
    ) : null;
  const offer = relay.offer;
  if (!offer?.available)
    return (
      <p className={c("muted small")}>
        Try another network, or ask the other person to.
      </p>
    );
  return (
    <Notice data-testid="relay-offer">
      <p>
        <strong>Connect through the relay?</strong> It routes the call through
        Cloudflare when a network blocks direct calls. One hour uses{" "}
        {relayCredits(offer)} credits, taken now (up to {offer.dailyHours} hours
        a day). Only one of you needs it.
      </p>
      <div className={c("row")}>
        <Button
          variant="primary"
          data-testid="relay-buy"
          disabled={relay.buying}
          onClick={() => void relay.buyRelay()}
        >
          {relay.buying
            ? "Connecting…"
            : `Use the relay for 1 hour (${relayCredits(offer)} credits)`}
        </Button>
        <Link to="/settings#billing">Buy credits</Link>
      </div>
      {relay.relayError && (
        <p className={c("error")} role="alert">
          {relay.relayError}
        </p>
      )}
    </Notice>
  );
}
