import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { afterStartup } from "../services/after-startup";
import { PROMOTION_LINK, promotionLive, type Promotion } from "../services/announcement";
import { useServices } from "./services";
import { BannerText } from "./BannerText";

const DISMISSED = "practice-lab:promotion-dismissed";

/**
 * The admins' feedback-for-credits promotion, a banner at the top of every page with a link to the
 * reward feedback form. Dismissing hides that version of it on this device.
 */
export function PromotionBanner() {
  const { loadDb } = useServices();
  const location = useLocation();
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED) ?? "");

  // Listening opens a Firestore channel; it waits until the page is on screen.
  useEffect(() => {
    if (!loadDb) return;
    let active = true;
    let stop: (() => void) | undefined;
    const cancel = afterStartup(() => {
      void Promise.all([loadDb(), import("../services/moderation")]).then(([db, { watchPromotion }]) => {
        if (active) stop = watchPromotion(db, setPromotion);
      }).catch(() => {});
    });
    return () => {
      active = false;
      cancel();
      stop?.();
    };
  }, [loadDb]);

  if (!promotionLive(promotion) || location.pathname === "/feedback") return null;
  const id = `${promotion.updatedAt}`;
  if (dismissed === id) return null;
  return (
    <div className="announcement promotion" role="status" data-testid="promotion">
      <BannerText text={promotion.text} />
      <Link to={PROMOTION_LINK} state={{ from: location.pathname }} className="promotion-link" data-testid="promotion-link">{promotion.linkText || "Give feedback"}</Link>
      <button
        type="button"
        className="link"
        aria-label="Dismiss promotion"
        onClick={() => {
          localStorage.setItem(DISMISSED, id);
          setDismissed(id);
        }}
      >
        Dismiss
      </button>
    </div>
  );
}
