import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { classes } from "../interaction/classes";
import { Icon } from "./icons";
import { IconButton } from "../../ui";
import { IS_NATIVE } from "../../platform";
import { leavePage } from "./leave-warning";
import { TAB_PATHS } from "./TabBar";
import styles from "./PageBack.module.css";
import { t } from "../../i18n";

const c = classes(styles);

interface Place {
  key: string;
  pathname: string;
  hash: string;
}
/** The page shown last, and whether it had a page to go back to. */
let last: { pathname: string; back: boolean } | null = null;

/**
 * Whether there is a page of the app to go back to. The first page of a visit has the key "default", and so has
 * a jump link on any page (a plain "#part" address): that one keeps the answer of the page it is on.
 */
export function hasPageBefore(
  { key, pathname, hash }: Place,
  before: typeof last,
): boolean {
  if (key !== "default") return true;
  return hash !== "" && before?.pathname === pathname && before.back;
}

/**
 * A small "←" in the page's top-left corner, across from Share and ?, that goes back to the page you
 * came from. It shows only after moving between pages in the app (hasPageBefore), so it never sends someone off the site.
 */
export function PageBack() {
  const location = useLocation();
  const navigate = useNavigate();
  const back = hasPageBefore(location, last);
  useEffect(() => {
    last = { pathname: location.pathname, back };
  }, [location.pathname, back]);
  if (!back) return null;
  // In the app, a tab's own page is a starting point, like the first page of a visit: the tab bar moves between them.
  if (IS_NATIVE && TAB_PATHS.includes(location.pathname)) return null;
  return (
    <IconButton
      label={t("Back")}
      title={t("Back to the previous page")}
      size="sm"
      className={c("page-back")}
      data-testid="page-back"
      onClick={() => leavePage(() => void navigate(-1))}
    >
      <Icon name="arrow" size={16} />
    </IconButton>
  );
}
