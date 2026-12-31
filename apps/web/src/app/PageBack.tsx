import { useLocation, useNavigate } from "react-router";
import { classes } from "./classes";
import { Icon } from "./icons";
import { IconButton } from "../ui";
import { IS_NATIVE } from "../platform";
import { leavePage } from "./leave-warning";
import { TAB_PATHS } from "./TabBar";
import styles from "./PageBack.module.css";
import { t } from "../i18n";

const c = classes(styles);

/**
 * A small "←" in the page's top-left corner, across from Share and ?, that goes back to the page you
 * came from. It shows only after moving between pages in the app (the first page of a visit has
 * `location.key` "default"), so it never sends someone off the site.
 */
export function PageBack() {
  const location = useLocation();
  const navigate = useNavigate();
  if (location.key === "default") return null;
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
