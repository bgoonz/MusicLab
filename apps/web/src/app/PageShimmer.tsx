import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import styles from "./PageShimmer.module.css";

/** How long a page stays open before the shimmer crosses it again. */
export const SHIMMER_EVERY_MS = 5 * 60_000;

/**
 * A faint silver shimmer across the page: once when a page opens, then every five minutes while it
 * stays open (Bryan, 20 December 2026). A new page or a new turn gives the element a new key, which
 * is what starts the CSS animation again. A hidden tab skips its turn, so coming back to the tab
 * does not find a sweep half way across. Pages with a tool or video frame show none (see the CSS).
 */
export function PageShimmer() {
  const { pathname } = useLocation();
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setTurn((n) => n + 1);
    }, SHIMMER_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [pathname]);
  return (
    <div
      key={`${pathname}#${turn}`}
      className={styles.shimmer}
      data-testid="page-shimmer"
      aria-hidden="true"
    >
      <div className={styles.band} />
    </div>
  );
}
