import { NavLink } from "react-router";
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

/**
 * The iOS and Android app's tab bar along the bottom of a phone screen, like other phone apps. Only the app
 * renders it (App.tsx, IS_NATIVE), and only on phone-sized screens; tablets keep the sidebar.
 */
export function TabBar() {
  return (
    <nav className={c("tab-bar")} aria-label="Tabs" data-testid="tab-bar">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={c("tab")}
          data-testid={`tab-${tab.label.toLowerCase()}`}
        >
          <Icon name={tab.icon} size={24} />
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
