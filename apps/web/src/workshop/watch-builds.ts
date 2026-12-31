/** While a build runs that no page here waits for: how often to look whether it has ended. */
export const LOOK_AGAIN_MS = 20_000;
/** Back on this page after at least this long: a build started on another device may be ready. */
export const AWAY_MS = 5 * 60_000;

/**
 * When to look for builds that ended with their page closed: now if one waits, every LOOK_AGAIN_MS while one
 * runs, and on coming back to the page. Never while it is hidden: each look is a request to the Worker.
 */
export function watchForBuilds(
  waiting: boolean,
  look: (stopped: () => boolean) => Promise<{ running: boolean }>,
): () => void {
  let stopped = false;
  let looking = false;
  let running = false;
  let lastLook = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const visible = () => document.visibilityState === "visible";

  async function lookNow() {
    if (looking || stopped) return;
    looking = true;
    clearTimeout(timer);
    try {
      ({ running } = await look(() => stopped));
    } catch {
      // Offline, or the Worker is busy: the next look finds them.
    } finally {
      looking = false;
      lastLook = Date.now();
    }
    if (running && !stopped && visible())
      timer = setTimeout(() => void lookNow(), LOOK_AGAIN_MS);
  }
  const onVisible = () => {
    if (!visible()) clearTimeout(timer);
    else if (running || Date.now() - lastLook >= AWAY_MS) void lookNow();
  };
  document.addEventListener("visibilitychange", onVisible);
  if (waiting) void lookNow();
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
