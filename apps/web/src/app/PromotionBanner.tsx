import { Link, useLocation } from "react-router";
import { PROMOTION_LINK, promotionLive, type Promotion } from "../services/announcement";
import { SiteBanner, useBannerDoc, useDismissed } from "./SiteBanner";

/**
 * The admins' feedback-for-credits promotion, a banner at the top of every page with a button to the
 * reward feedback form. Dismissing hides that version of it on this device.
 */
export function PromotionBanner() {
  const location = useLocation();
  const promotion = useBannerDoc<Promotion>("practice-lab:banner:promotion", (m) => m.watchPromotion);
  const [dismissed, dismiss] = useDismissed("practice-lab:promotion-dismissed", `${promotion?.updatedAt ?? ""}`);
  if (!promotionLive(promotion) || dismissed || location.pathname === "/feedback") return null;
  return (
    <SiteBanner
      tone="promotion"
      icon="feedback"
      text={promotion.text}
      action={<Link to={PROMOTION_LINK} state={{ from: location.pathname }} className="button primary" data-testid="promotion-link">{promotion.linkText || "Give feedback"}</Link>}
      onDismiss={dismiss}
      dismissLabel="Dismiss promotion"
      testId="promotion"
    />
  );
}
