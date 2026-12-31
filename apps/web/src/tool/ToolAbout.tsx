import { t } from "../i18n";
import { useState, type ReactNode } from "react";
import { classes } from "../app/interaction/classes";
import { Icon } from "../app/frame/icons";
import { Modal } from "../app/interaction/dialogs/Modal";
import { IconButton } from "../ui";
import styles from "./ToolAbout.module.css";

const c = classes(styles);

/**
 * The iOS and Android app's tool screen is the tool and nothing else, so it fits one screen and never
 * scrolls under a thumb mid-exercise. Everything the website shows around a tool (what it is, how to
 * practice, its actions, ratings) is one tap away: this row under the tool opens it as a sheet.
 * Only the app's build renders it (ToolPage.tsx, PracticePage.tsx); the website keeps it all on the page.
 */
export function ToolAbout({
  title,
  summary,
  open: openProp,
  onOpenChange,
  children,
}: {
  /** The tool's name, the sheet's heading. */
  title: string;
  /** One short line under "About this tool": its category, say. */
  summary?: ReactNode;
  /** Open from outside too (the ⋯ menu's "About this tool"); otherwise the row opens it. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const [own, setOwn] = useState(false);
  const open = openProp ?? own;
  const setOpen = (next: boolean) => {
    setOwn(next);
    onOpenChange?.(next);
  };
  return (
    <>
      <button
        type="button"
        className={c("about-row")}
        data-testid="tool-about"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="info" size={20} />
        <span className={c("about-text")}>
          <strong>{t("About this tool")}</strong>
          {summary && <span className={c("about-summary")}>{summary}</span>}
        </span>
        <Icon name="arrow" size={16} />
      </button>
      {open && (
        <Modal
          className={c("about-sheet")}
          aria-labelledby="tool-about-title"
          data-testid="tool-about-sheet"
          onClose={() => setOpen(false)}
        >
          <div className={c("about-head")}>
            <h2 id="tool-about-title">{title}</h2>
            <IconButton
              label={t("Close")}
              data-testid="tool-about-close"
              onClick={() => setOpen(false)}
            >
              <Icon name="close" size={20} />
            </IconButton>
          </div>
          <div className={c("about-body")}>{children}</div>
        </Modal>
      )}
    </>
  );
}
