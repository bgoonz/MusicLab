import { memo } from "react";
import { classes } from "../../app/interaction/classes";
import styles from "../Live.module.css";

const c = classes(styles);

/**
 * A light on each beat of the shared click, timed by CSS from when beat one falls (no work per beat).
 * Memoized because it has to be: the delay is worked out for the moment the light appears, and a browser counts a
 * changed delay from the animation's start, so drawing it again while it runs would move the light off the beat.
 */
export const BeatLight = memo(function BeatLight({
  startedAt,
  bpm,
}: {
  startedAt: number;
  bpm: number;
}) {
  const beat = 60 / bpm;
  const since = (Date.now() - startedAt) / 1000;
  const delay = since >= 0 ? -(since % beat) : -since;
  return (
    <span
      key={`${startedAt}:${bpm}`}
      className={c("beat-light")}
      aria-hidden="true"
      style={{ animationDuration: `${beat}s`, animationDelay: `${delay}s` }}
    />
  );
});
