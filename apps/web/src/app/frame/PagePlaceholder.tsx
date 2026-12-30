import type { ReactNode } from "react";
import { classes } from "../interaction/classes";
import styles from "./PagePlaceholder.module.css";
import { t } from "../../i18n";

const c = classes(styles);

/**
 * What a page shows while its code loads (App.tsx's Suspense, lazy-route.tsx): a still sketch of a page
 * in the page's own colours (a title, a line, two cards) and a quiet "Loading page…", in place of an
 * empty screen (phone app plan M6). No shimmer, so nothing moves for anyone, reduced motion or not.
 * A page whose data loads shows it too (load.tsx), with `children` (a "taking long" note) under the words.
 */
export function PagePlaceholder({ children }: { children?: ReactNode }) {
  return (
    <main className="page" data-testid="page-placeholder">
      <div className={c("sketch")} aria-hidden="true">
        <span className={c("title")} />
        <span className={c("line")} />
      </div>
      <p className={c("words")} role="status">
        {t("Loading page…")}
      </p>
      {children}
      <div className={c("cards")} aria-hidden="true">
        <span className={c("card")} />
        <span className={c("card")} />
      </div>
    </main>
  );
}
