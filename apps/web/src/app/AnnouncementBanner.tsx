import { useEffect, useState } from "react";
import { announcementLive, watchAnnouncement, type Announcement } from "../services/moderation";
import { useServices } from "./services";

const DISMISSED = "practice-lab:announcement-dismissed";

/** The admins' site-wide announcement, if there is one. Dismissing hides that text on this device. */
export function AnnouncementBanner() {
  const { db } = useServices();
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED) ?? "");

  useEffect(() => (db ? watchAnnouncement(db, setAnnouncement) : undefined), [db]);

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
