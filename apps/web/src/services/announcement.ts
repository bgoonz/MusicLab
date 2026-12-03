export interface Announcement {
  text: string;
  tone: "info" | "warning";
  /** Hide after this time (ms since 1970); null to show until removed. */
  until: number | null;
  updatedAt: number;
}

/** Whether an announcement should show now. */
export function announcementLive(announcement: Announcement | null, now = Date.now()): announcement is Announcement {
  return Boolean(announcement && announcement.text.trim() && (announcement.until === null || announcement.until > now));
}
