import type { ShortcutKey } from "@practice-lab/protocol";

/**
 * Space, K and 1–9 pressed on the page around a tool, while nothing on the page has focus, belong to
 * the tool (start/stop, answer): without this, Space scrolls the tool out of view.
 */
const KEYS = new Set<string>([
  " ",
  "k",
  "K",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
]);

export interface PageKey {
  key: string;
  repeat: boolean;
  modified: boolean;
  defaultPrevented: boolean;
  /** Nothing on the page has focus (the body, or nothing). */
  pageFocused: boolean;
  /** A dialog or menu is open over the page. */
  overlay: boolean;
}

/** The key to pass to the tool, or null to leave the page alone. */
export function shortcutFor(
  event: PageKey,
  frame: { top: number; bottom: number },
  viewportHeight: number,
): ShortcutKey | null {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.modified ||
    !event.pageFocused ||
    event.overlay
  )
    return null;
  if (!KEYS.has(event.key)) return null;
  // At least a third of the tool's frame (or 200 px) on screen: the key is meant for what's in view.
  const seen = Math.min(frame.bottom, viewportHeight) - Math.max(frame.top, 0);
  if (seen < Math.min(200, (frame.bottom - frame.top) / 3)) return null;
  return event.key as ShortcutKey;
}

/** Listen on the page; `send` passes the key and says whether the tool took it. Returns a cleanup. */
export function passPageKeys(
  frame: () => HTMLElement | null,
  send: (key: ShortcutKey) => boolean,
): () => void {
  const onKey = (event: KeyboardEvent) => {
    const element = frame();
    if (!element) return;
    const active = document.activeElement;
    const rect = element.getBoundingClientRect();
    const key = shortcutFor(
      {
        key: event.key,
        repeat: event.repeat,
        modified: event.ctrlKey || event.metaKey || event.altKey,
        defaultPrevented: event.defaultPrevented,
        pageFocused:
          !active ||
          active === document.body ||
          active === document.documentElement,
        overlay: Boolean(
          document.querySelector(
            "dialog[open], [role='dialog'], [role='menu']",
          ),
        ),
      },
      rect,
      window.innerHeight,
    );
    if (key && send(key)) event.preventDefault();
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}
