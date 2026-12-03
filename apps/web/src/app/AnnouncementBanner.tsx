import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import { announcementLive, watchAnnouncement, type Announcement } from "../services/moderation";
import { useServices } from "./services";

const DISMISSED = "practice-lab:announcement-dismissed";

/** The admins' site-wide announcement, if there is one. Dismissing hides that text on this device. */
export function AnnouncementBanner() {
  const { db } = useServices();
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED) ?? "");

  // Listening opens a Firestore channel; it waits until the page is on screen.
  useEffect(() => {
    if (!db) return;
    let stop: (() => void) | undefined;
    const cancel = afterStartup(() => { stop = watchAnnouncement(db, setAnnouncement); });
    return () => {
      cancel();
      stop?.();
    };
  }, [db]);

  if (!announcementLive(announcement)) return null;
  const id = `${announcement.updatedAt}`;
  if (dismissed === id) return null;
  return (
    <div className={`announcement ${announcement.tone}`} role={announcement.tone === "warning" ? "alert" : "status"} data-testid="announcement">
      <span>{announcement.text}</span>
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
