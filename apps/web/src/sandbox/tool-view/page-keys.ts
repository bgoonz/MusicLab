import {
  digitKey,
  PIANO_KEY_CODES,
  type PianoKeyCode,
  type ShortcutKey,
} from "@practice-lab/protocol";

/**
 * Space, 1–9 and ? pressed on the page around a tool, while nothing on the page has focus, belong to
 * the tool (start/stop, answer, its list of keys): without this, Space scrolls the tool out of view. K and the other
 * computer-keyboard piano keys go as piano keys, down and up (pianoKeyFor).
 */
const KEYS = new Set<string>([
  " ",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "?",
]);

export interface PageKey {
  key: string;
  /** The physical key (`event.code`). */
  code?: string;
  shiftKey?: boolean;
  repeat: boolean;
  modified: boolean;
  defaultPrevented: boolean;
  /** Nothing on the page has focus (the body, or nothing). */
  pageFocused: boolean;
  /** A dialog or menu is open over the page. */
  overlay: boolean;
}

/** Whether a key pressed on the page is meant for the tool: nothing else wants it and the tool is in view. */
function forTool(
  event: PageKey,
  frame: { top: number; bottom: number },
  viewportHeight: number,
): boolean {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.modified ||
    !event.pageFocused ||
    event.overlay
  )
    return false;
  // At least a third of the tool's frame (or 200 px) on screen: the key is meant for what's in view.
  const seen = Math.min(frame.bottom, viewportHeight) - Math.max(frame.top, 0);
  return seen >= Math.min(200, (frame.bottom - frame.top) / 3);
}

/** The key to pass to the tool, or null to leave the page alone. */
export function shortcutFor(
  event: PageKey,
  frame: { top: number; bottom: number },
  viewportHeight: number,
): ShortcutKey | null {
  const key = digitKey(event) ?? event.key;
  if (!KEYS.has(key) || !forTool(event, frame, viewportHeight)) return null;
  return key as ShortcutKey;
}

const PIANO = new Set<string>(PIANO_KEY_CODES);

/** The computer-keyboard piano key to pass to the tool on a key going down, or null. */
export function pianoKeyFor(
  event: PageKey,
  frame: { top: number; bottom: number },
  viewportHeight: number,
): PianoKeyCode | null {
  if (!event.code || !PIANO.has(event.code)) return null;
  if (!forTool(event, frame, viewportHeight)) return null;
  return event.code as PianoKeyCode;
}

/**
 * Listen on the page; `send` passes a shortcut and `sendPiano` a piano key going down or up, each
 * saying whether the tool took it. Returns a cleanup.
 */
export function passPageKeys(
  frame: () => HTMLElement | null,
  send: (key: ShortcutKey) => boolean,
  sendPiano: (code: PianoKeyCode, key: string, down: boolean) => boolean = () =>
    false,
): () => void {
  /** Piano keys passed down, so each gets its up (and all of them when the page loses focus). */
  const down = new Map<PianoKeyCode, string>();
  const onKey = (event: KeyboardEvent) => {
    const element = frame();
    if (!element) return;
    const active = document.activeElement;
    const rect = element.getBoundingClientRect();
    const pressed: PageKey = {
      key: event.key,
      code: event.code,
      shiftKey: event.shiftKey,
      repeat: event.repeat,
      modified: event.ctrlKey || event.metaKey || event.altKey,
      defaultPrevented: event.defaultPrevented,
      pageFocused:
        !active ||
        active === document.body ||
        active === document.documentElement,
      overlay: Boolean(
        document.querySelector("dialog[open], [role='dialog'], [role='menu']"),
      ),
    };
    const piano = pianoKeyFor(pressed, rect, window.innerHeight);
    if (piano) {
      if (sendPiano(piano, event.key, true)) {
        down.set(piano, event.key);
        event.preventDefault();
      }
      return;
    }
    // A held piano key repeats: keep it from typing or scrolling, but don't press it again.
    if (event.repeat && down.has(event.code as PianoKeyCode)) {
      event.preventDefault();
      return;
    }
    const key = shortcutFor(pressed, rect, window.innerHeight);
    if (key && send(key)) event.preventDefault();
  };
  const onUp = (event: KeyboardEvent) => {
    const code = event.code as PianoKeyCode;
    const key = down.get(code);
    if (key === undefined) return;
    down.delete(code);
    sendPiano(code, key, false);
  };
  const releaseAll = () => {
    for (const [code, key] of down) sendPiano(code, key, false);
    down.clear();
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onUp);
  window.addEventListener("blur", releaseAll);
  return () => {
    releaseAll();
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onUp);
    window.removeEventListener("blur", releaseAll);
  };
}
