// On a direct practice visit the window can finish loading before React has even mounted
// the sandbox. Leave the connection to the tool until it starts, fails or the visitor leaves.
let waiting: Set<() => void> | undefined;
let deadline: number;

export function holdForFirstTool() {
  if (waiting) return;
  waiting = new Set();
  // A broken download, redirect or missing tool must never block background work indefinitely.
  deadline = window.setTimeout(firstToolFinished, 6000);
  window.addEventListener("pagehide", firstToolFinished);
  window.addEventListener("popstate", firstToolFinished);
}

export function firstToolFinished() {
  if (!waiting) return;
  const tasks = waiting;
  waiting = undefined;
  window.clearTimeout(deadline);
  window.removeEventListener("pagehide", firstToolFinished);
  window.removeEventListener("popstate", firstToolFinished);
  for (const task of tasks) task();
}

export function afterFirstTool(task: () => void): () => void {
  const tasks = waiting;
  if (!tasks) {
    task();
    return () => {};
  }
  tasks.add(task);
  return () => {
    tasks.delete(task);
  };
}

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
  let cancelWait: (() => void) | undefined;
  const run = () => {
    if (!cancelled) task();
  };
  const scheduleIdle = () => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === "function")
      idleId = window.requestIdleCallback(run, { timeout });
    else timerId = window.setTimeout(run, 200);
  };
  const whenIdle = () => {
    cancelWait = afterFirstTool(scheduleIdle);
  };
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
  return () => {
    cancelled = true;
    cancelWait?.();
    window.removeEventListener("load", whenIdle);
    if (idleId !== null) window.cancelIdleCallback(idleId);
    if (timerId !== null) window.clearTimeout(timerId);
  };
}
