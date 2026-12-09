let region: HTMLElement | null = null;

/**
 * Say something to screen readers through one polite, visually hidden status line: a scored
 * attempt, a permission problem, a finished session. Never call it for individual beats.
 * Saying the same text twice is announced twice.
 */
export function announce(text: string) {
  if (typeof document === "undefined") return;
  if (!region || !region.isConnected) {
    region = document.createElement("div");
    region.className = "lab-announcer";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    // Inline, so it stays hidden even before the SDK styles are installed.
    region.style.cssText =
      "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0";
    document.body.append(region);
  }
  const target = region;
  target.textContent = "";
  // A fresh text node on the next frame, so repeating the same words is still announced.
  requestAnimationFrame(() => {
    target.textContent = String(text);
  });
}
