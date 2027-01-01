import { useEffect, useState } from "react";
import type { NumberedThought } from "./ai-progress";
import { t } from "../../i18n";
import styles from "./Thinking.module.css";

/** How long a sentence stays at least: time to read it without hurry. */
export const readingMs = (text: string) =>
  Math.min(7_000, 2_500 + text.length * 30);
/** More than this many still to come: the page fell behind, so it goes on with the newer ones. */
const WAITING = 3;

/** The sentence to show after `shown`, or undefined while there is no newer one. */
export function nextThought(
  thoughts: readonly NumberedThought[],
  shown: NumberedThought | null,
): NumberedThought | undefined {
  return thoughts.filter((one) => one.n > (shown?.n ?? 0)).slice(-WAITING)[0];
}

/**
 * What the AI is thinking while it builds (docs/plans/ai-and-money/live-thinking.md): one sentence at a time, each fading in over
 * the one before. The area keeps its height from the start of the build to its end, with or without words, so
 * nothing on the page moves, and it has no frame, so while there is nothing to say there is nothing to see.
 *
 * Plain text that passed the filter (packages/generator/src/thinking.ts). Screen readers are left alone: it sits in
 * the build's status area, which they read out at every change. Page help doesn't send it on either.
 */
export function Thinking({
  thoughts = [],
}: {
  thoughts?: readonly NumberedThought[];
}) {
  const [shown, setShown] = useState<{
    thought: NumberedThought;
    since: number;
  } | null>(null);
  const next = nextThought(thoughts, shown?.thought ?? null);
  useEffect(() => {
    if (!next) return;
    const show = () => setShown({ thought: next, since: Date.now() });
    if (!shown) return show();
    const left = shown.since + readingMs(shown.thought.text) - Date.now();
    const timer = window.setTimeout(show, Math.max(0, left));
    return () => window.clearTimeout(timer);
  }, [next, shown]);
  const thought = shown?.thought;
  return (
    <div
      className={styles.thinking}
      aria-hidden="true"
      data-help-private
      data-testid="ai-thinking"
    >
      {thought && (
        <>
          <span className={styles.label}>
            {thought.lang === "en"
              ? t("english thoughts\u0004What it's working on")
              : t("What it's working on")}
          </span>
          <span key={thought.n} className={styles.thought} lang={thought.lang}>
            {thought.text}
          </span>
        </>
      )}
    </div>
  );
}
