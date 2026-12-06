import { useLocation, useNavigate } from "react-router";
import { classes } from "./classes";
import { Icon } from "./icons";
import styles from "./PageBack.module.css";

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
  return (
    <button type="button" className={c("page-back")} aria-label="Back" title="Back to the previous page" data-testid="page-back"
      onClick={() => void navigate(-1)}>
      <Icon name="arrow" size={16} />
    </button>
  );
}
