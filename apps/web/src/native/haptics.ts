import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import type { Feel } from "../services/sound/haptics";

/**
 * The native side of services/sound/haptics.ts (phone app plan M9), installed by native/shell.ts only, so the
 * website never loads it. Each kind is the feedback iOS's own controls give:
 *
 * - "tab": a light impact, as the tab bar has had since M3;
 * - "switch": a selection tick, as a UISwitch or a picker gives;
 * - "done": a success notification;
 * - "warning": a warning notification, for a destructive action confirmed;
 * - "failed": an error notification.
 *
 * iOS's selection tick needs its generator started first (Capacitor's Haptics.swift), so "switch" starts,
 * ticks and ends it, in that order. Every call's failure is swallowed: a tap never breaks anything.
 */
export type HapticsPlugin = Pick<
  typeof Haptics,
  | "impact"
  | "notification"
  | "selectionStart"
  | "selectionChanged"
  | "selectionEnd"
>;

export function nativeHaptics(
  plugin: HapticsPlugin = Haptics,
): (kind: Feel) => void {
  const quietly = (call: Promise<void>) => void call.catch(() => {});
  return (kind) => {
    switch (kind) {
      case "tab":
        return quietly(plugin.impact({ style: ImpactStyle.Light }));
      case "switch":
        // One after the other: sent at once, the bridge may run selectionEnd before the tick.
        return quietly(
          plugin
            .selectionStart()
            .then(() => plugin.selectionChanged())
            .then(() => plugin.selectionEnd()),
        );
      case "done":
        return quietly(plugin.notification({ type: NotificationType.Success }));
      case "warning":
        return quietly(plugin.notification({ type: NotificationType.Warning }));
      case "failed":
        return quietly(plugin.notification({ type: NotificationType.Error }));
    }
  };
}

/** How soon after the person's tap or key an error counts as that action failing. */
export const FAILED_WINDOW_MS = 3000;

/**
 * A failed action: the app shows its errors as alerts (role="alert": a save, a sign-in, an import, a
 * publish that didn't work, 50-odd places). One that appears, or gets its text, within FAILED_WINDOW_MS
 * of a tap, key press or choice is that action failing, and gets one error tap per action. Alerts that
 * come by themselves (a page that failed to load) get none. A tool's frame is another document: its
 * alerts and taps never reach here. Returns a function that stops listening.
 */
export function feelFailedActions(
  feel: (kind: Feel) => void,
  doc: Document = document,
  now: () => number = () => performance.now(),
): () => void {
  let actedAt = -Infinity;
  let felt = true;
  /** The alerts already showing, with their text, when the person last acted. */
  let showing = new Map<Element, string>();
  const alerts = () =>
    new Map(
      [...doc.querySelectorAll('[role="alert"]')]
        .map((alert) => [alert, alert.textContent?.trim() ?? ""] as const)
        .filter(([, text]) => text !== ""),
    );
  const acted = () => {
    actedAt = now();
    felt = false;
    showing = alerts();
  };
  const observer = new MutationObserver(() => {
    if (felt || now() - actedAt > FAILED_WINDOW_MS) return;
    for (const [alert, text] of alerts())
      if (showing.get(alert) !== text) {
        felt = true;
        feel("failed");
        return;
      }
  });
  observer.observe(doc.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["role"],
  });
  // "change": a file chosen in the picker, which can take longer than the window after the tap.
  const events = ["pointerdown", "keydown", "submit", "change"] as const;
  for (const type of events) doc.addEventListener(type, acted, true);
  return () => {
    observer.disconnect();
    for (const type of events) doc.removeEventListener(type, acted, true);
  };
}
