import type { ToolDirection } from "@practice-lab/protocol";
import { useEffect, useRef, type ReactNode } from "react";
import { classes } from "../../app/interaction/classes";
import { t } from "../../i18n";
import { Button } from "../../ui";
import styles from "../ToolFrame.module.css";

const c = classes(styles);

/** The bar's button look, for buttons a page adds to it (Share, ⋯): icons only on phones, as the bar's own. */
export const TOOL_BAR_BUTTON = c("tool-bar-button");
/** The words beside a bar button's icon: hidden on phones, still read out and found by tests. */
export const TOOL_BAR_LABEL = c("tool-bar-label");

/** What a tool page puts into the bar (tool/ToolPageLayout.tsx, U2 of the intuitive app plan). */
export interface ToolBarParts {
  swipe: (direction: ToolDirection) => void;
  /** Back and the tool's name (the page's h1), first. */
  lead: ReactNode;
  /** Share and ⋯, last. The frame says whether it offers the tuner, which goes in ⋯. */
  tail: (frame: { openTuner: (() => void) | null }) => ReactNode;
}

/**
 * The bar the app draws above every tool. It is the app's own, outside the sandbox, so every tool gets it
 * without changing its code. On a tool page it is the page's only bar, always in this order: back, name,
 * Settings, Reset, Full screen, Share, ⋯ (the page gives the first two and the last two). Elsewhere (a
 * lesson, a routine) it has the tool's Settings, Reset and Full screen.
 */
export function ToolBar({
  fullPage,
  title,
  onExit,
  onFullScreen,
  onReset,
  lead,
  settings,
  tail,
  failed = false,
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
  /** A tool page's back and name, in place of the phone's name; left out in full page. */
  lead?: ReactNode;
  /** The tool's own Settings button (phones), after the gap and before Reset. */
  settings?: ReactNode;
  /** A tool page's Share and ⋯, after Full screen; left out in full page. */
  tail?: ReactNode;
  /** The tool couldn't run: no Reset or Full screen, but the page's own parts stay. */
  failed?: boolean;
  /** Signs drawn first (left): listening, recording. */
  children?: ReactNode;
}) {
  const page = Boolean(lead) && !fullPage;
  return (
    <div
      className={c(`tool-bar ${fullPage ? "tool-bar-full-page" : ""}`)}
      data-testid={fullPage ? "full-page-bar" : "tool-bar"}
    >
      {/* Full page shows the name here; so do phones on a tool page, where the page's own title is hidden to
          give the tool the screen (ToolFrame.module.css). Hidden from screen readers there: the h1 still says it. */}
      {page ? (
        <div className={c("tool-bar-lead")}>{lead}</div>
      ) : (
        (fullPage || title) && (
          <span
            className={c(
              `tool-bar-title ${fullPage ? "" : "tool-bar-title-phone"}`,
            )}
            aria-hidden={fullPage ? undefined : true}
          >
            {title}
          </span>
        )
      )}
      {children}
      <span className={c("tool-bar-gap")} />
      {settings}
      {!failed && (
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
      )}
      {/* One button with other words, so the keyboard stays on it. */}
      {(fullPage || !failed) && (
        <Button
          size="sm"
          className={c("tool-bar-button")}
          onClick={(event) => {
            // Not after a touch or a click: the next Space (a foot pedal's too) is then the tool's.
            if (event.detail !== 0) event.currentTarget.blur();
            if (fullPage) onExit?.();
            else onFullScreen();
          }}
          data-testid={fullPage ? "full-page-exit" : "tool-full-screen"}
          icon={
            fullPage ? undefined : (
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
            )
          }
        >
          {fullPage ? (
            t("Exit full screen")
          ) : (
            <span className={c("tool-bar-label")}>{t("Full screen")}</span>
          )}
        </Button>
      )}
      {page && tail && <div className={c("tool-bar-tail")}>{tail}</div>}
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
