import type { IconName } from "./icons";

export type NavItem = { to: string; label: string; icon: IconName; end?: boolean; testId?: string };

/**
 * The sidebar's pages and the names it gives them. Tips and Guides call pages by these same names
 * (checked by tour.test.ts), so what the help says matches what people see.
 */
export const MAIN_NAV: readonly NavItem[] = [
  { to: "/", label: "Library", icon: "library", end: true },
  { to: "/community", label: "Community", icon: "community" },
];

/** The pages under More. */
export const MORE_NAV: readonly NavItem[] = [
  { to: "/templates", label: "Templates", icon: "templates" },
  { to: "/calendar", label: "Calendar", icon: "calendar" },
  { to: "/lessons", label: "Lessons", icon: "lessons" },
  { to: "/videos", label: "YouTube library", icon: "video" },
  { to: "/live", label: "Live lessons", icon: "live" },
  { to: "/audio", label: "Your audio", icon: "audio" },
  { to: "/discover", label: "Discover", icon: "discover" },
  { to: "/guides", label: "Guides", icon: "guides" },
];

/** Pages linked at the foot of the sidebar. */
export const FOOT_NAV: readonly { to: string; label: string }[] = [
  { to: "/settings", label: "Settings" },
];
