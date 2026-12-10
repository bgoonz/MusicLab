import { Link, useLocation } from "react-router";
import { classes } from "./classes";
import { Icon } from "./icons";
import { MAIN_NAV, type NavItem } from "./nav";
import styles from "./TabBar.module.css";

const c = classes(styles);

const TABS: readonly NavItem[] = [
  ...MAIN_NAV,
  { to: "/settings", label: "Settings", icon: "settings" },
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
 * The iOS and Android app's tab bar along the bottom of a phone screen, like other phone apps. Only the app
 * renders it (App.tsx, IS_NATIVE), and only on phone-sized screens; tablets keep the sidebar. On phones it
 * is the app's whole navigation: the top bar has no menu button there (Sidebar.module.css).
 */
export function TabBar() {
  const { pathname } = useLocation();
  const current = tabFor(pathname);
  return (
    <nav className={c("tab-bar")} aria-label="Tabs" data-testid="tab-bar">
      {TABS.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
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
          <span>{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
