import type { BetaFeature } from "@practice-lab/protocol";
import type { IconName } from "./icons";
import { msg } from "../i18n";

/** `beta`: listed only when the musician turns that beta feature on in Settings. `label` is English: show it with t(). */
export type NavItem = {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  testId?: string;
  beta?: BetaFeature;
  /** Pages under this one: the sidebar marks it as the current page there too. */
  under?: readonly string[];
};

/**
 * The sidebar's pages and the names it gives them. Tips and Guides call pages by these same names
 * (checked by tour.test.ts), so what the help says matches what people see.
 */
export const MAIN_NAV: readonly NavItem[] = [
  {
    to: "/",
    label: msg("Library"),
    icon: "library",
    end: true,
    under: ["/tools"],
  },
  { to: "/community", label: msg("Community"), icon: "community" },
  { to: "/templates", label: msg("Templates"), icon: "templates" },
];

/**
 * Your tools: what you've made, your routines and what you used last (/tools). Not in the sidebar: a link at
 * the top of the Library page opens it, and the sidebar marks Library while you're there (Bryan, 20 December).
 * Not a tab in the phone app, whose Library lists the same things.
 */
export const TOOLS_NAV: NavItem = {
  to: "/tools",
  label: msg("Your tools"),
  icon: "build",
  testId: "library-your-tools",
};

/**
 * My files (docs/plans/my-files.md): in the sidebar's main list, after MAIN_NAV, so it is always in sight on
 * the website and on tablets. Not in MAIN_NAV, which is also the phone app's tab bar: there it is a row on
 * Library and in Settings, and every save's toast opens it (Bryan, 16 December).
 */
export const FILES_NAV: NavItem = {
  to: "/files",
  label: msg("My files"),
  icon: "folder",
  testId: "nav-my-files",
};

/** The pages under More. Beta pages are listed once turned on in Settings; More links there while any are off. */
export const MORE_NAV: readonly NavItem[] = [
  {
    to: "/calendar",
    label: msg("Calendar"),
    icon: "calendar",
    beta: "calendar",
  },
  { to: "/lessons", label: msg("Lessons"), icon: "lessons", beta: "lessons" },
  {
    to: "/videos",
    label: msg("YouTube library"),
    icon: "video",
    beta: "videos",
  },
  { to: "/live", label: msg("Live lessons"), icon: "live", beta: "live" },
  { to: "/audio", label: msg("Your audio"), icon: "audio" },
  { to: "/discover", label: msg("Discover"), icon: "discover" },
];

/** Pages linked at the foot of the sidebar. */
export const FOOT_NAV: readonly { to: string; label: string }[] = [
  { to: "/settings", label: msg("Settings") },
];
