import { useEffect, useRef } from "react";
import { classes } from "../../app/interaction/classes";
import styles from "../tool-view/StatusPill.module.css";

const c = classes(styles);

/**
 * A small live bar in the listening sign: how loud the microphone hears you. Without it a missed note
 * can't be told apart from a dead or muted microphone. Updated straight on the element (about 40 times
 * a second), not through React state.
 */
export function LevelMeter({
  subscribe,
}: {
  subscribe: (listener: (level: number) => void) => (() => void) | undefined;
}) {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let shown = 0;
    const stop = subscribe((level) => {
      // Rise at once, fall gently, on a scale where speech or a quiet guitar fills about half.
      const loud = Math.min(1, Math.sqrt(level) * 1.4);
      shown = loud > shown ? loud : Math.max(loud, shown * 0.85);
      bar.current?.style.setProperty("--level", shown.toFixed(3));
    });
    return () => stop?.();
  }, [subscribe]);
  return (
    <span
      className={c("level-meter")}
      aria-hidden="true"
      data-testid="mic-level"
    >
      <span ref={bar} className={c("level-meter-bar")} />
    </span>
  );
}
