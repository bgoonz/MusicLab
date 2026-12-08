import type { HTMLAttributes } from "react";

export type Tone = "neutral" | "accent" | "good" | "warn" | "bad";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  /** neutral (default), accent, good, warn, bad, rec (recording), highlight (marigold, "New"). */
  tone?: Tone | "rec" | "highlight";
};

/** A short label: a tool's category, "Beta", "New", "Recording". */
export function Badge({ tone = "neutral", className, ...rest }: BadgeProps) {
  return (
    <span
      className={["badge", tone !== "neutral" && `tone-${tone}`, className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    />
  );
}
