import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import { announcementLive, type Announcement } from "../services/announcement";
import { useServices } from "./services";
import { BannerText } from "./BannerText";

const DISMISSED = "practice-lab:announcement-dismissed";

/** The admins' site-wide announcement, if there is one. Dismissing hides that text on this device. */
export function AnnouncementBanner() {
  const { loadDb } = useServices();
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED) ?? "");

  // Listening opens a Firestore channel; it waits until the page is on screen.
  useEffect(() => {
    if (!loadDb) return;
    let active = true;
    let stop: (() => void) | undefined;
    const cancel = afterStartup(() => {
      void Promise.all([loadDb(), import("../services/moderation")]).then(([db, { watchAnnouncement }]) => {
        if (active) stop = watchAnnouncement(db, setAnnouncement);
      }).catch(() => {});
    });
    return () => {
      active = false;
      cancel();
      stop?.();
    };
  }, [loadDb]);

  if (!announcementLive(announcement)) return null;
  const id = `${announcement.updatedAt}`;
  if (dismissed === id) return null;
  return (
    <div className={`announcement ${announcement.tone}`} role={announcement.tone === "warning" ? "alert" : "status"} data-testid="announcement">
      <BannerText text={announcement.text} whole={announcement.tone === "warning"} />
      <button
        type="button"
        className="link"
        aria-label="Dismiss announcement"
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
