import { Link, useLocation } from "react-router";
import { buttonClass } from "../../ui";
import {
  PROMOTION_LINK,
  effectivePromotion,
  promotionLive,
  type Promotion,
} from "../../services/community/announcement";
import { useServices } from "../services";
import { SiteBanner, useBannerDoc, useDismissed } from "./SiteBanner";
import { t } from "../../i18n";

/**
 * The feedback-for-credits promotion, a banner at the top of every page for signed-in people on their
 * second sign-in or later, or once the account is a day old (`AppUser.returning`). Its button opens the reward feedback form.
 * Dismissing hides that version on this device.
 */
export function PromotionBanner() {
  const location = useLocation();
  const { user } = useServices();
  const promotion = effectivePromotion(
    useBannerDoc<Promotion>(
      "practice-lab:banner:promotion",
      "announcements/promotion",
      (m) => m.watchPromotion,
    ),
  );
  const [dismissed, dismiss] = useDismissed(
    "practice-lab:promotion-dismissed",
    `${promotion.updatedAt}`,
  );
  // Only for people who already have an account and have signed in at least a second time (Bryan,
  // 7 December): first-time visitors shouldn't meet a "help us test" banner.
  if (user.isGuest || !user.returning) return null;
  if (
    !promotionLive(promotion) ||
    dismissed ||
    location.pathname === "/feedback"
  )
    return null;

  const label = promotion.linkText || t("Give feedback");
  const action = (
    <Link
      to={PROMOTION_LINK}
      state={{ from: location.pathname }}
      className={buttonClass({ variant: "primary", size: "sm" }, "button")}
      data-testid="promotion-link"
    >
      {label}
    </Link>
  );

  return (
    <SiteBanner
      tone="promotion"
      icon="feedback"
      text={promotion.text}
      action={action}
      onDismiss={dismiss}
      dismissLabel={t("Dismiss promotion")}
      testId="promotion"
    />
  );
}
