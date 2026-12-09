/**
 * Playing <lab-keyboard> from the computer keyboard, the way DAWs do it (Ableton Live's computer MIDI
 * keyboard, Logic's Musical Typing, FL Studio, Bitwig, and most web pianos):
 *
 *     W E   T Y U   O P          black keys
 *    A S D F G H J K L ; '       white keys, A = C
 *    Z = octave down, X = octave up
 *
 * Keys are matched by position (`event.code`), so the layout sits in the same place on AZERTY or
 * QWERTZ keyboards; the letters drawn on the keys come from the browser's layout map when it has one.
 *
 * The pure helpers at the top are unit-tested; `createComputerKeys` wires them to the page.
 */

/** Physical key → semitones above the octave's C. */
export const PIANO_CODES: Readonly<Record<string, number>> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
  Quote: 17,
};
export const OCTAVE_DOWN = "KeyZ";
export const OCTAVE_UP = "KeyX";
/** The letter printed on each key on a US keyboard (used when the browser can't tell us the layout). */
export const US_LETTERS: Readonly<Record<string, string>> = {
  KeyA: "A",
  KeyW: "W",
  KeyS: "S",
  KeyE: "E",
  KeyD: "D",
  KeyF: "F",
  KeyT: "T",
  KeyG: "G",
  KeyY: "Y",
  KeyH: "H",
  KeyU: "U",
  KeyJ: "J",
  KeyK: "K",
  KeyO: "O",
  KeyL: "L",
  KeyP: "P",
  Semicolon: ";",
  Quote: "'",
  KeyZ: "Z",
  KeyX: "X",
};
const SPAN = 17;

/** The C the home row starts on: middle C's octave when it's on the keyboard, else the first C that reaches it. */
export function startingC(from: number, to: number): number {
  if (from <= 60 && 60 <= to) return 60;
  const c = Math.ceil(from / 12) * 12;
  return c <= to ? c : Math.floor(from / 12) * 12;
}

/** The C after an octave shift (`step` = -1 or 1), or the same C when no mapped key would land on the keyboard. */
export function shiftOctave(
  base: number,
  step: number,
  from: number,
  to: number,
): number {
  const next = base + 12 * step;
  return next + SPAN >= from && next <= to ? next : base;
}

/** The MIDI note a physical key plays from `base`, or null for a key that isn't a piano key. */
export function noteForCode(code: string, base: number): number | null {
  const offset = PIANO_CODES[code];
  return offset === undefined ? null : base + offset;
}

/** MIDI note → physical key, for every piano key that lands inside from…to. */
export function codesFor(
  base: number,
  from: number,
  to: number,
): Map<number, string> {
  const result = new Map<number, string>();
  for (const [code, offset] of Object.entries(PIANO_CODES)) {
    const midi = base + offset;
    if (midi >= from && midi <= to) result.set(midi, code);
  }
  return result;
}

// ---------- the page ----------

/** What the coordinator needs from a keyboard element. */
export interface PlayableKeyboard extends HTMLElement {
  /** Play (down) or release (up) a note from a computer key. */
  computerKey(midi: number, down: boolean): void;
  /** The octave moved or this keyboard became (or stopped being) the one the keys play. */
  computerKeysChanged(): void;
  readonly range: { from: number; to: number };
  computerBase: number;
}

const EDITABLE =
  "input, textarea, select, [contenteditable]:not([contenteditable='false'])";
const shown = (element: Element) =>
  element.isConnected &&
  element.getClientRects().length > 0 &&
  !element.closest("[hidden], [inert]");
const LETTERS_KEY = "lab-keyboard-letters";

/** Whether the letters are on (the musician can hide them); remembered on this device. */
function readLetters(): boolean {
  try {
    return localStorage.getItem(LETTERS_KEY) !== "off";
  } catch {
    return true;
  }
}

export function createComputerKeys() {
  const keyboards = new Set<PlayableKeyboard>();
  let lastUsed: PlayableKeyboard | null = null;
  let active: PlayableKeyboard | null = null;
  let letters = readLetters();
  /** A hardware key has been pressed here: show the letters even on a touch screen (a tablet with a keyboard). */
  let typed = false;
  const held = new Map<string, { keyboard: PlayableKeyboard; midi: number }>();
  let layout: Map<string, string> | null = null;
  let installed = false;

  const finePointer = () =>
    typeof matchMedia === "function" &&
    matchMedia("(hover: hover) and (pointer: fine)").matches;

  const enabled = (keyboard: PlayableKeyboard) =>
    keyboard.getAttribute("computer-keys") !== "off" &&
    shown(keyboard) &&
    (!document.querySelector("dialog[open]") ||
      Boolean(keyboard.closest("dialog[open]")));

  /** The keyboard the keys play: the one last touched, else the first on screen (one that sounds, if any). */
  function pick(): PlayableKeyboard | null {
    if (lastUsed && keyboards.has(lastUsed) && enabled(lastUsed))
      return lastUsed;
    const candidates = [...keyboards]
      .filter(enabled)
      .sort((a, b) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1,
      );
    return (
      candidates.find((keyboard) => keyboard.hasAttribute("sound")) ??
      candidates[0] ??
      null
    );
  }

  function refresh() {
    const next = pick();
    if (next === active) return next;
    const previous = active;
    active = next;
    previous?.computerKeysChanged();
    next?.computerKeysChanged();
    return next;
  }

  function releaseAll() {
    for (const [code, { keyboard, midi }] of held) {
      held.delete(code);
      keyboard.computerKey(midi, false);
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    const code = event.code;
    const piano = code in PIANO_CODES;
    if (!piano && code !== OCTAVE_DOWN && code !== OCTAVE_UP) return;
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.isComposing
    )
      return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(EDITABLE)) return;
    const keyboard = refresh();
    if (!keyboard) return;
    event.preventDefault();
    if (!typed) {
      typed = true;
      keyboard.computerKeysChanged();
    }
    if (event.repeat || held.has(code)) return;
    const { from, to } = keyboard.range;
    if (!piano) {
      const next = shiftOctave(
        keyboard.computerBase,
        code === OCTAVE_DOWN ? -1 : 1,
        from,
        to,
      );
      if (next !== keyboard.computerBase) {
        keyboard.computerBase = next;
        keyboard.computerKeysChanged();
      }
      return;
    }
    const midi = noteForCode(code, keyboard.computerBase)!;
    if (midi < from || midi > to) return;
    held.set(code, { keyboard, midi });
    keyboard.computerKey(midi, true);
  }

  function onKeyUp(event: KeyboardEvent) {
    const press = held.get(event.code);
    if (!press) return;
    held.delete(event.code);
    press.keyboard.computerKey(press.midi, false);
  }

  function install() {
    if (installed || typeof window === "undefined") return;
    installed = true;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    // A key let go while the tool wasn't focused never sends keyup: release everything instead.
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) releaseAll();
    });
    const nav = navigator as Navigator & {
      keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> };
    };
    void nav.keyboard
      ?.getLayoutMap?.()
      .then((map) => {
        layout = map;
        active?.computerKeysChanged();
      })
      .catch(() => undefined);
  }

  return {
    /** Called by each keyboard when it's added to the page; returns the cleanup. */
    register(keyboard: PlayableKeyboard) {
      install();
      keyboards.add(keyboard);
      // Clicking or tabbing into a keyboard makes it the one the keys play.
      const touched = () => {
        lastUsed = keyboard;
        refresh();
      };
      keyboard.addEventListener("pointerdown", touched);
      keyboard.addEventListener("focusin", touched);
      queueMicrotask(refresh);
      return () => {
        keyboard.removeEventListener("pointerdown", touched);
        keyboard.removeEventListener("focusin", touched);
        keyboards.delete(keyboard);
        for (const [code, press] of held)
          if (press.keyboard === keyboard) held.delete(code);
        if (lastUsed === keyboard) lastUsed = null;
        if (active === keyboard) {
          active = null;
          refresh();
        }
      };
    },
    /** Re-pick after something on the page changed (a keyboard shown, hidden or turned off). */
    refresh,
    /** Whether `keyboard` is the one the computer keys play right now. */
    isActive(keyboard: PlayableKeyboard) {
      return active === keyboard;
    },
    /** Whether to draw letters on the keys: on, and on a device with a keyboard. */
    get showLetters() {
      return letters && (typed || finePointer());
    },
    /** Whether the hint row shows at all (a device that likely has a hardware keyboard). */
    get hasKeyboard() {
      return typed || finePointer();
    },
    get letters() {
      return letters;
    },
    set letters(on: boolean) {
      letters = on;
      try {
        localStorage.setItem(LETTERS_KEY, on ? "on" : "off");
      } catch {
        /* storage blocked: this visit only */
      }
      for (const keyboard of keyboards) keyboard.computerKeysChanged();
    },
    /** The character printed on a physical key, in the musician's keyboard layout when the browser says. */
    letter(code: string) {
      const fromLayout = layout?.get(code);
      return fromLayout ? fromLayout.toUpperCase() : (US_LETTERS[code] ?? "");
    },
    /** Whether a computer key would play a note on some keyboard on the page (the K shortcut gives way). */
    claims(event: KeyboardEvent) {
      if (!(event.code in PIANO_CODES)) return false;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(EDITABLE)) return false;
      return refresh() !== null;
    },
  };
}

export type ComputerKeys = ReturnType<typeof createComputerKeys>;

/** One per page: every <lab-keyboard> shares it, and the shortcuts ask it before taking K. */
export const computerKeys = createComputerKeys();
