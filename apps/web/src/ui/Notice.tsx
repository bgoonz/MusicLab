import { Art, type Drawing } from "../art/Art";
import type { HTMLAttributes, ReactNode } from "react";

type NoticeProps = Omit<HTMLAttributes<HTMLDivElement>, "role"> & {
  /** info (default, accent-tinted), good, warn, bad. */
  tone?: "info" | "good" | "warn" | "bad";
  /** A button or link on the right. */
  action?: ReactNode;
  /** Announce it when it appears: "status" (polite) or "alert" (errors). */
  role?: "status" | "alert";
};

/** A tinted box with a message for the person: something to know, a success, a warning, an error. */
export function Notice({
  tone = "info",
  action,
  className,
  children,
  ...rest
}: NoticeProps) {
  return (
    <div
      className={["notice", tone !== "info" && `tone-${tone}`, className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      <div className="notice-body">{children}</div>
      {action}
    </div>
  );
}

type EmptyStateProps = {
  /** A drawing (src/art) in place of the little staff. */
  art?: Drawing;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
};

/** Nothing here yet: a dashed box with a title, a line and maybe a button. */
export function EmptyState({
  art,
  title,
  children,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={["empty-state", art && "with-art", className]
        .filter(Boolean)
        .join(" ")}
    >
      {art && <Art drawing={art} />}
      {title && <strong>{title}</strong>}
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
