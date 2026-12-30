import { Link, useLocation } from "react-router";
import { classes } from "../interaction/classes";
import { Icon } from "./icons";
import { MAIN_NAV, type NavItem } from "../nav";
import { IS_NATIVE } from "../../platform";
import styles from "./TabBar.module.css";
import { msg, t } from "../../i18n";

const c = classes(styles);

const TABS: readonly NavItem[] = [
  ...MAIN_NAV,
  { to: "/settings", label: msg("Settings"), icon: "settings" },
];
/** The tabs' own pages, which show no back button in the app (PageBack.tsx). */
export const TAB_PATHS: readonly string[] = TABS.map((tab) => tab.to);

/** Pages reached from a tab other than Library: the start of their address, and the tab they belong to. */
const SECTIONS: readonly (readonly [prefix: string, tab: string])[] = [
  ["/community", "/community"],
  ["/discover", "/community"],
  ["/u/", "/community"],
  ["/profile", "/community"],
  ["/posts", "/community"],
  ["/templates", "/templates"],
  ["/practice/", "/templates"],
  ["/settings", "/settings"],
  ["/about", "/settings"],
  ["/accuracy", "/settings"],
  ["/guides", "/settings"],
  ["/start", "/settings"],
  ["/terms", "/settings"],
  ["/privacy", "/settings"],
  ["/feedback", "/settings"],
];

/**
 * The tab a page belongs to, so the tab stays lit on the pages under it (a template open from Templates),
 * as in other phone apps. Your own things (tools, routines, calendar, lessons) are under Library.
 */
export function tabFor(pathname: string): string {
  const match = SECTIONS.find(
    ([prefix]) =>
      pathname === prefix ||
      pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`),
  );
  return match ? match[1] : "/";
}

/**
 * What tapping a tab does, as in iPhone apps (phone app plan M5):
 * - "open": another tab opens at its first page.
 * - "first-page": the lit tab, on a page under it, goes back to the tab's first page (an ordinary link).
 * - "scroll-top": the lit tab, on its first page already, scrolls that page to the top.
 * A tab doesn't remember the page it was on: the app has one history, which the back swipe and the ← button
 * follow, so a remembered page would go "back" into another tab (docs/plans/professional-phone-app.md, M5).
 */
export function tabTap(
  pathname: string,
  tab: string,
): "open" | "first-page" | "scroll-top" {
  if (pathname === tab) return "scroll-top";
  return tabFor(pathname) === tab ? "first-page" : "open";
}

/** Scrolls the page to the top: smoothly, or at once when the phone asks for reduced motion. */
function scrollPageToTop() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
}

/**
 * The iOS and Android app's tab bar along the bottom of a phone screen, like other phone apps. Only the app
 * renders it (App.tsx, IS_NATIVE), and only on phone-sized screens; tablets keep the sidebar. On phones it
 * is the app's whole navigation: the top bar has no menu button there (Sidebar.module.css).
 */
export function TabBar() {
  const { pathname } = useLocation();
  const current = tabFor(pathname);
  return (
    <nav className={c("tab-bar")} aria-label={t("Tabs")} data-testid="tab-bar">
      {TABS.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          onClick={(event) => {
            // The app only, as is the tab bar; the website has none.
            if (!IS_NATIVE || tabTap(pathname, tab.to) !== "scroll-top") return;
            event.preventDefault();
            scrollPageToTop();
          }}
          className={c("tab")}
          // "page" on the tab's own page, "true" on a page under it: both draw the tab lit.
          aria-current={
            pathname === tab.to
              ? "page"
              : current === tab.to
                ? "true"
                : undefined
          }
          data-testid={`tab-${tab.label.toLowerCase()}`}
        >
          <Icon name={tab.icon} size={24} />
          <span>{t(tab.label)}</span>
        </Link>
      ))}
    </nav>
  );
}
