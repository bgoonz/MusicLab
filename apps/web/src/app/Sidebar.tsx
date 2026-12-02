import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useIsAdmin } from "../admin/access";
import { AccountButton } from "./Account";
import { useAiOff } from "./settings";
import { classes } from "./classes";
import { isHiddenPath, useHiddenPaths } from "./features";
import { Icon, type IconName } from "./icons";
import { useTheme } from "./theme";
import styles from "./Sidebar.module.css";

const c = classes(styles);

type Item = { to: string; label: string; icon: IconName; end?: boolean; testId?: string };

const MORE_KEY = "practice-lab:sidebar-more";

/**
 * The app's navigation: the pages people use most are always shown, the rest sit under More (open
 * or closed, remembered on this device, and opened by itself on one of its pages). On wide screens
 * it's a sidebar; on phones a slim bar whose menu button opens the same list as a drawer.
 */
export function Sidebar() {
  const { mode, cycle } = useTheme();
  const isAdmin = useIsAdmin() === true;
  const aiOff = useAiOff();
  const location = useLocation();
  const hidden = useHiddenPaths();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const main: Item[] = [
    { to: "/", label: "Library", icon: "library", end: true },
    { to: "/calendar", label: "Calendar", icon: "calendar" },
    { to: "/lessons", label: "Lessons", icon: "lessons" },
    { to: "/community", label: "Community", icon: "community" },
    ...(aiOff ? [] : [{ to: "/new", label: "New tool", icon: "newTool" } as Item]),
  ];
  const more: Item[] = ([
    { to: "/live", label: "Live lessons", icon: "live" },
    { to: "/repertoire", label: "Repertoire", icon: "repertoire" },
    { to: "/audio", label: "Your audio", icon: "audio" },
    { to: "/discover", label: "Discover", icon: "discover" },
    ...(aiOff ? [] : [{ to: "/history", label: "Build history", icon: "history" } as Item]),
    { to: "/start", label: "How it works", icon: "start" },
    { to: "/guides", label: "Guides", icon: "guides" },
    ...(isAdmin ? [{ to: "/admin", label: "Admin", icon: "admin", testId: "nav-admin" } as Item] : []),
  ] as Item[]).filter((item) => !isHiddenPath(item.to, hidden));

  const onMorePage = more.some((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
  const [moreOpen, setMoreOpen] = useState(() => localStorage.getItem(MORE_KEY) === "open");
  const showMore = moreOpen || onMorePage;
  const toggleMore = () => {
    const next = !showMore;
    setMoreOpen(next);
    try { localStorage.setItem(MORE_KEY, next ? "open" : "closed"); } catch { /* fine */ }
  };

  const link = (item: Item) => (
    <NavLink key={item.to} to={item.to} end={item.end} className={c("nav-link")} data-testid={item.testId}>
      <Icon name={item.icon} />
      <span>{item.label}</span>
    </NavLink>
  );

  return (
    <aside className={c(`sidebar${menuOpen ? " menu-open" : ""}`)} data-testid="app-header">
      <div className={c("top")}>
        <Link to="/" className={c("brand")}>Practice Lab</Link>
        <button
          type="button"
          className={c("menu-button")}
          aria-expanded={menuOpen}
          aria-controls="main-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          data-testid="menu-button"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Icon name={menuOpen ? "close" : "menu"} size={22} />
        </button>
      </div>
      <div className={c("menu")} id="main-menu">
        <nav className={c("nav")} aria-label="Main">
          {main.map(link)}
          <button type="button" className={c(`more-button${showMore ? " open" : ""}`)} aria-expanded={showMore} aria-controls="more-pages" data-testid="all-pages-button" onClick={toggleMore}>
            <Icon name="more" />
            <span>More</span>
          </button>
          <div id="more-pages" className={c("more")} hidden={!showMore} data-testid="all-pages">
            {more.map(link)}
          </div>
        </nav>
        <div className={c("bottom")}>
          <button type="button" className={c("nav-link")} onClick={cycle} title="Switch between light, dark and your system's setting">
            <Icon name="theme" />
            <span>Theme: {mode === "system" ? "Auto" : mode === "dark" ? "Dark" : "Light"}</span>
          </button>
          <NavLink to="/settings" className={c("nav-link")}>
            <Icon name="settings" />
            <span>Settings</span>
          </NavLink>
          <div className={c("account")}><AccountButton /></div>
        </div>
      </div>
      {menuOpen && <button type="button" className={c("scrim")} aria-label="Close menu" tabIndex={-1} onClick={() => setMenuOpen(false)} />}
    </aside>
  );
}
