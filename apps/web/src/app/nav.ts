import type { BetaFeature } from "@practice-lab/protocol";
import type { IconName } from "./icons";

/** `beta`: listed only when the musician turns that beta feature on in Settings. */
export type NavItem = {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  testId?: string;
  beta?: BetaFeature;
};

/**
 * The sidebar's pages and the names it gives them. Tips and Guides call pages by these same names
 * (checked by tour.test.ts), so what the help says matches what people see.
 */
export const MAIN_NAV: readonly NavItem[] = [
  { to: "/", label: "Library", icon: "library", end: true },
  { to: "/community", label: "Community", icon: "community" },
  { to: "/templates", label: "Templates", icon: "templates" },
];

/** The pages under More. Beta pages are listed once turned on in Settings; More links there while any are off. */
export const MORE_NAV: readonly NavItem[] = [
  { to: "/calendar", label: "Calendar", icon: "calendar", beta: "calendar" },
  { to: "/lessons", label: "Lessons", icon: "lessons", beta: "lessons" },
  { to: "/videos", label: "YouTube library", icon: "video", beta: "videos" },
  { to: "/live", label: "Live lessons", icon: "live", beta: "live" },
  { to: "/audio", label: "Your audio", icon: "audio" },
  { to: "/discover", label: "Discover", icon: "discover" },
];

/** Pages linked at the foot of the sidebar. */
export const FOOT_NAV: readonly { to: string; label: string }[] = [
  { to: "/settings", label: "Settings" },
];
