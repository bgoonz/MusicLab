import { classes } from "../app/interaction/classes";
import styles from "./Live.module.css";

const c = classes(styles);

/** A light on each beat of the shared click, timed by CSS from when beat one falls (no work per beat). */
export function BeatLight({ startedAt, bpm }: { startedAt: number; bpm: number }) {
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
}
