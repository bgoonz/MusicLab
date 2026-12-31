import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useIsAdmin } from "../admin/access";
import { AccountButton } from "./Account";
import { FEEDBACK_FORM } from "./feedback-form";
import { classes } from "./classes";
import { isHiddenPath, useHiddenPaths, WEB_ONLY_BETA } from "./features";
import { Icon } from "./icons";
import { FILES_NAV, MAIN_NAV, MORE_NAV, type NavItem } from "./nav";
import { useUserSettings } from "./settings";
import { useTheme } from "./theme";
import { IS_NATIVE } from "../platform";
import { useMyFilesHere } from "../files/useMyFilesHere";
import styles from "./Sidebar.module.css";
import { msg, t } from "../i18n";

const c = classes(styles);

const MORE_KEY = "practice-lab:sidebar-more";

/**
 * Frequently used pages stay visible. More remembers its state on this device and opens when you
 * visit one of its pages. On phones, the same navigation appears in a drawer.
 */
export function Sidebar() {
  const { mode, cycle } = useTheme();
  const isAdmin = useIsAdmin() === true;
  const location = useLocation();
  const hidden = useHiddenPaths();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  /** The drawer was opened with a key: the focus goes into it. */
  const byKey = useRef(false);
  // Any link followed closes it, also one to the page it lies over.
  useEffect(() => setMenuOpen(false), [location]);
  useEffect(() => {
    if (!menuOpen) return;
    if (byKey.current) menu.current?.querySelector("a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Closed, it hides what has the focus in it.
      if (menu.current?.contains(document.activeElement))
        menuButton.current?.focus();
      setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const { settings } = useUserSettings();
  const beta = settings.betaFeatures;
  // More is always there (Bryan, 10 December): the pages that are on, then a way to Settings → Beta
  // features while any beta page that this device can show is still off.
  const more = MORE_NAV.filter(
    (item) =>
      !isHiddenPath(item.to, hidden) &&
      (!item.beta || beta.includes(item.beta)),
  );
  const betaOff = MORE_NAV.some(
    (item) =>
      item.beta &&
      !beta.includes(item.beta) &&
      !isHiddenPath(item.to, hidden) &&
      !(IS_NATIVE && (WEB_ONLY_BETA as readonly string[]).includes(item.beta)),
  );

  const onMorePage = more.some(
    (item) =>
      location.pathname === item.to ||
      location.pathname.startsWith(`${item.to}/`),
  );
  const [moreOpen, setMoreOpen] = useState(() => {
    if (onMorePage) return true;
    try {
      return localStorage.getItem(MORE_KEY) === "open";
    } catch {
      return false; // Storage blocked: More starts closed.
    }
  });
  // Arriving on one of More's pages opens it; the button can still close it there.
  useEffect(() => {
    if (onMorePage) setMoreOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only arriving on a page opens More, so the button can still close it there
  }, [location.pathname]);
  const toggleMore = () => {
    const next = !moreOpen;
    setMoreOpen(next);
    try {
      localStorage.setItem(MORE_KEY, next ? "open" : "closed");
    } catch {
      /* fine */
    }
  };

  // My files only where it can work (Chrome and Edge, or the app with FileLibraryPlugin).
  const filesHere = useMyFilesHere();
  const link = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        isActive ||
        item.under?.some(
          (path) =>
            location.pathname === path ||
            location.pathname.startsWith(`${path}/`),
        )
          ? `${c("nav-link")} active`
          : c("nav-link")
      }
      data-testid={item.testId}
    >
      <Icon name={item.icon} />
      <span>{t(item.label)}</span>
    </NavLink>
  );

  return (
    <aside
      className={c(`sidebar${menuOpen ? " menu-open" : ""}`)}
      data-testid="app-header"
    >
      <div className={c("top")}>
        <Link to="/" className={c("brand")}>
          <svg
            width="34"
            height="34"
            viewBox="0 0 34 34"
            aria-hidden="true"
            className={c("logo")}
          >
            <rect width="34" height="34" rx="9" fill="#16181D" />
            <path
              d="M11 26 L15.5 8 H18.5 L23 26 Z"
              fill="none"
              stroke="#FFC24B"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M17 22 L22 12"
              stroke="#F4F4F0"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="22" cy="12" r="1.8" fill="#F4F4F0" />
          </svg>
          <span className={c("brand-name")}>Practice Lab</span>
        </Link>
        <button
          ref={menuButton}
          type="button"
          className={c("menu-button")}
          aria-expanded={menuOpen}
          aria-controls="main-menu"
          aria-label={menuOpen ? t("Close menu") : t("Open menu")}
          data-testid="menu-button"
          onClick={(event) => {
            byKey.current = event.detail === 0;
            setMenuOpen(!menuOpen);
          }}
        >
          <Icon name={menuOpen ? "close" : "menu"} size={22} />
        </button>
      </div>
      <div ref={menu} className={c("menu")} id="main-menu">
        <nav className={c("nav")} aria-label={t("Main")}>
          {MAIN_NAV.map(link)}
          {filesHere && link(FILES_NAV)}
          {(more.length > 0 || betaOff) && (
            <>
              <button
                type="button"
                className={c(`more-button${moreOpen ? " open" : ""}`)}
                aria-expanded={moreOpen}
                aria-controls="more-pages"
                data-testid="all-pages-button"
                onClick={toggleMore}
              >
                <Icon name="more" />
                <span>{t("More")}</span>
              </button>
              <div
                id="more-pages"
                className={c("more")}
                hidden={!moreOpen}
                data-testid="all-pages"
              >
                {more.map(link)}
                {betaOff && (
                  <Link
                    to={{ pathname: "/settings", hash: "beta" }}
                    className={c("nav-link")}
                    data-testid="more-beta-link"
                  >
                    <Icon name="settings" />
                    <span>
                      {more.some((item) => item.beta)
                        ? t("More beta features")
                        : t("Turn on Calendar, Lessons and more")}
                    </span>
                  </Link>
                )}
              </div>
            </>
          )}
        </nav>
        <div className={c("bottom")}>
          {FEEDBACK_FORM && (
            <NavLink
              to="/feedback"
              state={{ from: location.pathname }}
              className={c("nav-link")}
              data-testid="sidebar-feedback"
            >
              <Icon name="feedback" />
              <span>{t("Feedback")}</span>
            </NavLink>
          )}
          <button
            type="button"
            className={c("nav-link")}
            onClick={cycle}
            title={t("Switch between light, dark and your system's setting")}
          >
            <Icon name="theme" />
            <span>
              {mode === "system"
                ? t("Theme: Auto")
                : mode === "dark"
                  ? t("Theme: Dark")
                  : t("Theme: Light")}
            </span>
          </button>
          <NavLink to="/settings" className={c("nav-link")}>
            <Icon name="settings" />
            <span>{t("Settings")}</span>
          </NavLink>
          {isAdmin &&
            link({
              to: "/admin",
              label: msg("Admin"),
              icon: "admin",
              testId: "nav-admin",
            })}
          <div className={c("account")}>
            <AccountButton />
          </div>
        </div>
      </div>
      {menuOpen && (
        <button
          type="button"
          className={c("scrim")}
          aria-label={t("Close menu")}
          tabIndex={-1}
          onClick={() => setMenuOpen(false)}
        />
      )}
    </aside>
  );
}
