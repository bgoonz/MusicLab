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

/**
 * The promotion banner (announcements/promotion): a second, separate banner that asks for feedback
 * and links to the reward feedback form (/feedback?reward). Admins turn it on and off.
 */
export interface Promotion {
  text: string;
  /** The link's words; it opens the reward feedback form. */
  linkText: string;
  active: boolean;
  updatedAt: number;
}

export const PROMOTION_LIMITS = { text: 300, linkText: 40 } as const;

export const DEFAULT_PROMOTION: Omit<Promotion, "updatedAt"> = {
  text: "I'm looking for brutal but actionable feedback. If I use yours, I'll add $5 of free credits (500) to your account.",
  linkText: "Give feedback",
  active: false,
};

/** The reward feedback form the promotion links to. */
export const PROMOTION_LINK = "/feedback?reward";

export function promotionLive(promotion: Promotion | null): promotion is Promotion {
  return Boolean(promotion?.active && promotion.text.trim());
}
