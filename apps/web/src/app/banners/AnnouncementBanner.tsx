import { Link, useLocation } from "react-router";
import { buttonClass } from "../../ui";
import {
  announcementButton,
  announcementLive,
  type Announcement,
} from "../../services/community/announcement";
import { SiteBanner, useBannerDoc, useDismissed } from "./SiteBanner";
import { t } from "../../i18n";

/** The admins' site-wide announcement, if there is one. Dismissing hides that text on this device. */
export function AnnouncementBanner() {
  const location = useLocation();
  const announcement = useBannerDoc<Announcement>(
    "practice-lab:banner:announcement",
    "announcements/current",
    (m) => m.watchAnnouncement,
  );
  const [dismissed, dismiss] = useDismissed(
    "practice-lab:announcement-dismissed",
    `${announcement?.updatedAt ?? ""}`,
  );
  if (!announcementLive(announcement) || dismissed) return null;
  const warning = announcement.tone === "warning";
  const button = announcementButton(announcement);
  return (
    <SiteBanner
      tone={warning ? "warning" : "info"}
      icon={warning ? "warning" : "info"}
      text={announcement.text}
      whole={warning}
      action={
        button && location.pathname + location.search !== button.to ? (
          <Link
            to={button.to}
            state={{ from: location.pathname }}
            className={buttonClass(
              { variant: "primary", size: "sm" },
              "button",
            )}
            data-testid="announcement-link"
          >
            {button.text}
          </Link>
        ) : undefined
      }
      onDismiss={dismiss}
      dismissLabel={t("Dismiss announcement")}
      testId="announcement"
    />
  );
}
