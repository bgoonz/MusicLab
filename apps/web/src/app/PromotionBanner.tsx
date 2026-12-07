import { Link, useLocation, useNavigate } from "react-router";
import { Button, buttonClass } from "../ui";
import { PROMOTION_LINK, effectivePromotion, promotionLive, type Promotion } from "../services/announcement";
import { useServices } from "./services";
import { SiteBanner, useBannerDoc, useDismissed } from "./SiteBanner";

/**
 * The feedback-for-credits promotion, a banner at the top of every page for everyone, signed in or
 * not. Its button opens the reward feedback form; signed out, it first opens Google sign-in (an
 * account is needed for the credits) and then the form. Dismissing hides that version on this device.
 */
export function PromotionBanner() {
  const location = useLocation();
  const navigate = useNavigate();
  const { auth, user } = useServices();
  const promotion = effectivePromotion(useBannerDoc<Promotion>("practice-lab:banner:promotion", (m) => m.watchPromotion));
  const [dismissed, dismiss] = useDismissed("practice-lab:promotion-dismissed", `${promotion.updatedAt}`);
  if (!promotionLive(promotion) || dismissed || location.pathname === "/feedback") return null;

  const label = promotion.linkText || "Give feedback";
  const open = () => navigate(PROMOTION_LINK, { state: { from: location.pathname } });
  const action = user.isGuest ? (
    <Button
      variant="primary"
      size="sm"
      data-testid="promotion-link"
      onClick={() => {
        // Google sign-in has to open from this click. The form opens behind it at the same time and
        // turns into the form to write in as soon as they're signed in (or offers sign-in again).
        void auth.signIn().catch(() => {});
        open();
      }}
    >
      {label}
    </Button>
  ) : (
    <Link to={PROMOTION_LINK} state={{ from: location.pathname }} className={buttonClass({ variant: "primary", size: "sm" }, "button")} data-testid="promotion-link">{label}</Link>
  );

  return (
    <SiteBanner
      tone="promotion"
      icon="feedback"
      text={promotion.text}
      action={action}
      onDismiss={dismiss}
      dismissLabel="Dismiss promotion"
      testId="promotion"
    />
  );
}
