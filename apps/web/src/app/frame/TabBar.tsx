import { useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router";
import { myFilesHere } from "../../files/flags";
import { classes } from "../interaction/classes";
import { Icon } from "./icons";
import { FILES_NAV, MAIN_NAV, type NavItem } from "../nav";
import { IS_NATIVE } from "../../platform";
import styles from "./TabBar.module.css";
import { msg, t } from "../../i18n";

const c = classes(styles);

/** My files has its tab in every build with the file library (Bryan, 30 December). */
const FILES_TAB = myFilesHere();

const TABS: readonly NavItem[] = [
  ...MAIN_NAV,
  // A name of its own: five tabs share the width of a phone, and some languages need a shorter one ("Dateien").
  ...(FILES_TAB ? [{ ...FILES_NAV, label: msg("tab\u0004My files") }] : []),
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
export function tabFor(pathname: string, filesTab = FILES_TAB): string {
  if (filesTab && /^\/files(\/|$)/.test(pathname)) return FILES_NAV.to;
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
 * follow, so a remembered page would go "back" into another tab (docs/plans/phone-apps/professional-phone-app.md, M5).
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

/** Least room between two labels, in px: half on each side of a tab (TabBar.module.css). */
const LABEL_GAP = 6;

/** How much the labels have to shrink, all alike, to stand side by side in `room` px; 1 when they fit as they are. */
export function labelFit(widths: readonly number[], room: number): number {
  const needed = widths.reduce((sum, width) => sum + width, 0);
  const free = room - widths.length * LABEL_GAP;
  return needed > 0 && free > 0 ? Math.min(1, free / needed) : 1;
}

/**
 * Keeps every label whole on one line. Their width depends on the language, on iOS's text size (global.css) and on
 * Android's own text zoom, which CSS can't see, so they are measured: at their full size, then shrunk if need be.
 */
function useLabelFit() {
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const nav = bar.current;
    if (!nav) return;
    const labels = [...nav.querySelectorAll("span")];
    const fit = () => {
      nav.style.setProperty("--tab-fit", "1");
      const { paddingLeft, paddingRight } = getComputedStyle(nav);
      const room =
        nav.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      const widths = labels.map((label) => label.getBoundingClientRect().width);
      nav.style.setProperty("--tab-fit", String(labelFit(widths, room)));
    };
    fit();
    // Another language, text size or font changes a label; turning the phone changes the bar.
    // In the next frame: resizing what is observed, inside the callback, is reported as an error.
    let frame = 0;
    const watch = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    for (const element of [nav, ...labels]) watch.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, []);
  return bar;
}

/**
 * The iOS and Android app's tab bar along the bottom of a phone screen, like other phone apps. Only the app
 * renders it (App.tsx, IS_NATIVE), and only on phone-sized screens; tablets keep the sidebar. On phones it
 * is the app's whole navigation: the top bar has no menu button there (Sidebar.module.css).
 */
export function TabBar() {
  const { pathname } = useLocation();
  const current = tabFor(pathname);
  const bar = useLabelFit();
  return (
    <nav
      ref={bar}
      className={c("tab-bar")}
      aria-label={t("Tabs")}
      data-testid="tab-bar"
    >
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
          data-testid={
            tab.to === FILES_NAV.to
              ? "tab-my-files"
              : `tab-${tab.label.toLowerCase()}`
          }
        >
          <Icon name={tab.icon} size={24} />
          <span>{t(tab.label)}</span>
        </Link>
      ))}
    </nav>
  );
}
