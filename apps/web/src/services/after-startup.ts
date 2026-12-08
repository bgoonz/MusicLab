/**
 * Work the first view doesn't need (analytics, the update check, admin announcements, feature flags)
 * waits until the page has loaded and the browser is idle, so it doesn't compete with drawing the
 * page on a slow phone. `timeout` caps the wait for idle time once the page has loaded.
 * Returns a function that cancels the task if it hasn't run yet.
 */
export function afterStartup(task: () => void, timeout = 3000): () => void {
  if (typeof window === "undefined") {
    task();
    return () => {};
  }
  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;
  const run = () => {
    if (!cancelled) task();
  };
  const whenIdle = () => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === "function")
      idleId = window.requestIdleCallback(run, { timeout });
    else timerId = window.setTimeout(run, 200);
  };
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener("load", whenIdle);
    if (idleId !== null) window.cancelIdleCallback(idleId);
    if (timerId !== null) window.clearTimeout(timerId);
  };
}
