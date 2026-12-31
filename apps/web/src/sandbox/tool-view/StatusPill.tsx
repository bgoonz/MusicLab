import type { ReactNode } from "react";
import { classes } from "../../app/interaction/classes";
import styles from "./StatusPill.module.css";

const c = classes(styles);

/**
 * The red "listening" or "recording" sign with its Stop button(s), drawn by the app over or above a
 * tool, so a tool can't hide that the microphone is open. One look for all three signs (listening,
 * a take, the looper); `place` says where it sits when it floats over the tool (in the tool bar it
 * sits in the bar's row instead).
 */
export function StatusPill({
  place,
  testId,
  dot = "md",
  children,
}: {
  place: "listening" | "takes" | "looper";
  testId: string;
  /** The pulsing dot: small for listening, larger for recording. */
  dot?: "sm" | "md";
  children: ReactNode;
}) {
  return (
    <div
      className={c(`status-pill at-${place}`)}
      role="status"
      data-testid={testId}
    >
      <span className={c(`status-pill-dot dot-${dot}`)} aria-hidden="true" />
      {children}
    </div>
  );
}

/** A Stop button inside the sign. */
export function StatusPillButton({
  onClick,
  children,
}: {
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={c("status-pill-button")} onClick={onClick}>
      {children}
    </button>
  );
}

/**
 * The sign's words ("Listening to the microphone"). On phones, in the tool bar, they're kept for screen
 * readers but not shown, so the sign fits in the bar's row (ToolFrame.module.css).
 */
export function StatusPillLabel({ children }: { children: ReactNode }) {
  return <span className="status-pill-label">{children}</span>;
}
