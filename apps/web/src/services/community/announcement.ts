export interface Announcement {
  text: string;
  tone: "info" | "warning";
  /** Hide after this time (ms since 1970); null to show until removed. */
  until: number | null;
  updatedAt: number;
  /** Optional button: its words, and the page in this site it opens (a path such as /feedback?reward). */
  linkText?: string;
  link?: string;
}

/** An announcement button may only open a page on this site. */
export const ANNOUNCEMENT_LINK =
  /^\/(?:[A-Za-z0-9_.?=&-][A-Za-z0-9_./?=&-]{0,198})?$/;

/** The announcement's button, when it has a usable one. */
export function announcementButton(
  announcement: Announcement,
): { text: string; to: string } | null {
  const text = announcement.linkText?.trim();
  const to = announcement.link?.trim();
  return text && to && ANNOUNCEMENT_LINK.test(to) ? { text, to } : null;
}

/** Whether an announcement should show now. */
export function announcementLive(
  announcement: Announcement | null,
  now = Date.now(),
): announcement is Announcement {
  return Boolean(
    announcement &&
    announcement.text.trim() &&
    (announcement.until === null || announcement.until > now),
  );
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

/**
 * Off by default (Bryan, 16 December: the feedback-for-credits banner made the site look
 * unprofessional). The text only fills the admin editor, ready for an admin to show a new one.
 */
export const DEFAULT_PROMOTION: Omit<Promotion, "updatedAt"> = {
  text: "Tell us what would make Practice Lab better. If we use your idea, we'll add 500 free credits to your account.",
  linkText: "Give feedback",
  active: false,
};

/** The promotion to show: the admins' saved one or, until an admin saves one, the default (off). */
export function effectivePromotion(saved: Promotion | null): Promotion {
  return saved ?? { ...DEFAULT_PROMOTION, updatedAt: 0 };
}

/** The reward feedback form the promotion links to. */
export const PROMOTION_LINK = "/feedback?reward";

export function promotionLive(
  promotion: Promotion | null,
): promotion is Promotion {
  return Boolean(promotion?.active && promotion.text.trim());
}
