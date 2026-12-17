import { useEffect, useRef, type ReactNode } from "react";
import { classes } from "../app/classes";
import { t } from "../i18n";
import { Button } from "../ui";
import styles from "./ToolFrame.module.css";

const c = classes(styles);

/**
 * The bar the app draws above every tool: Reset and Full screen, plus anything a tool earns (the tuner
 * button). It is the app's own, outside the sandbox, so every tool gets it without changing its code.
 */
export function ToolBar({
  fullPage,
  title,
  onExit,
  onFullScreen,
  onReset,
  children,
}: {
  /**
   * True while the tool covers the window. The bar then becomes full page's own one-row bar: the tool's
   * title, Reset and Exit full screen (the tuner shortcut waits until full page ends).
   */
  fullPage: boolean;
  title?: string;
  onExit?: () => void;
  onFullScreen: () => void;
  onReset: () => void;
  /** Extra buttons, drawn first (left). */
  children?: ReactNode;
}) {
  return (
    <div
      className={c(`tool-bar ${fullPage ? "tool-bar-full-page" : ""}`)}
      data-testid={fullPage ? "full-page-bar" : "tool-bar"}
    >
      {/* Full page shows the name here; so do phones on a tool page, where the page's own title is hidden to
          give the tool the screen (ToolFrame.module.css). Hidden from screen readers there: the h1 still says it. */}
      {(fullPage || title) && (
        <span
          className={c(
            `tool-bar-title ${fullPage ? "" : "tool-bar-title-phone"}`,
          )}
          aria-hidden={fullPage ? undefined : true}
        >
          {title}
        </span>
      )}
      {children}
      <span className={c("tool-bar-gap")} />
      <Button
        size="sm"
        className={c("tool-bar-button")}
        onClick={onReset}
        data-testid="tool-reset"
        icon={
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <path d="M3 4v5h5" />
          </svg>
        }
      >
        <span className={c("tool-bar-label")}>{t("Reset")}</span>
      </Button>
      {!fullPage && (
        <Button
          size="sm"
          className={c("tool-bar-button")}
          onClick={onFullScreen}
          data-testid="tool-full-screen"
          icon={
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          }
        >
          <span className={c("tool-bar-label")}>{t("Full screen")}</span>
        </Button>
      )}
      {fullPage && (
        <Button
          size="sm"
          className={c("tool-bar-button")}
          onClick={onExit}
          data-testid="full-page-exit"
        >
          {t("Exit full screen")}
        </Button>
      )}
    </div>
  );
}

/**
 * While a tool is full page, the browser's Back (button, swipe, Android back) leaves full page instead
 * of the page: entering adds a history entry for the same address, and going back pops it. Leaving
 * another way (Exit, Escape) takes that entry away again, so Back afterwards works as before.
 */
export function useBackLeavesFullPage(on: boolean, leave: () => void) {
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  useEffect(() => {
    if (!on) return;
    // Keep the router's own state (its key and index) so it sees the same page.
    const base = (history.state ?? {}) as Record<string, unknown>;
    history.pushState({ ...base, labFullPage: true }, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      leaveRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      const state = history.state as { labFullPage?: boolean } | null;
      if (!popped && state?.labFullPage) history.back();
    };
  }, [on]);
}
