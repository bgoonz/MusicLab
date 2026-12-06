import { announcementLive, type Announcement } from "../services/announcement";
import { SiteBanner, useBannerDoc, useDismissed } from "./SiteBanner";

/** The admins' site-wide announcement, if there is one. Dismissing hides that text on this device. */
export function AnnouncementBanner() {
  const announcement = useBannerDoc<Announcement>("practice-lab:banner:announcement", (m) => m.watchAnnouncement);
  const [dismissed, dismiss] = useDismissed("practice-lab:announcement-dismissed", `${announcement?.updatedAt ?? ""}`);
  if (!announcementLive(announcement) || dismissed) return null;
  const warning = announcement.tone === "warning";
  return (
    <SiteBanner
      tone={warning ? "warning" : "info"}
      icon={warning ? "warning" : "info"}
      text={announcement.text}
      whole={warning}
      onDismiss={dismiss}
      dismissLabel="Dismiss announcement"
      testId="announcement"
    />
  );
}
