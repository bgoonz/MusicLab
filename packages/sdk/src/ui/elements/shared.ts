/** What the lab-* elements share: the services they use, small helpers and the base class. */
import { Note } from "tonal";
import type { Clock } from "../../timing/clock";
import type { Timing } from "../../timing/timing";
import type { Mic } from "../../input/mic";
import type { Midi } from "../../input/midi";
import type { Notation } from "../../score/notation";
import { TAB_PADDING } from "../../score/tab-padding";
import type { Pitch, Sound } from "../../sound/sound";
import type { createMedia } from "../../recordings/media";
import type { createVideo } from "../../recordings/video";
import type { TuningOptions } from "../../theory/tuning";
import { noteLabel, type NamingSystem } from "../../theory/note-names";
import type { View } from "../../view";
import type { Memory } from "../../saving/memory";

export interface Deps {
  clock: Clock;
  timing: Timing;
  sound: Sound;
  notation: Notation;
  mic: Mic;
  midi: Midi;
  /** The tool's own tuning from lab.tuning.set(), or null. */
  tuning: { readonly current: Readonly<TuningOptions> | null };
  media: ReturnType<typeof createMedia>;
  video: ReturnType<typeof createVideo>;
  view: View;
  memory: Memory;
}

export type Mark = "active" | "good" | "bad" | "hint";
export const MARKS: Mark[] = ["active", "good", "bad", "hint"];

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function numberAttr(element: Element, name: string, fallback: number) {
  const value = Number(element.getAttribute(name));
  return element.hasAttribute(name) && Number.isFinite(value)
    ? value
    : fallback;
}

export function toMidi(pitch: Pitch): number | null {
  if (typeof pitch === "number") return pitch;
  const midi = Note.midi(pitch);
  return midi ?? null;
}

/** Pitch class (0–11) of a note name without octave, e.g. "C#" → 1; null when it has an octave. */
export function pitchClassOnly(pitch: Pitch): number | null {
  if (typeof pitch !== "string") return null;
  const parsed = Note.get(pitch);
  return parsed.empty || parsed.oct !== undefined ? null : parsed.chroma;
}

export function emit(element: HTMLElement, type: string, detail: unknown) {
  element.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }));
}

/**
 * Keyboard access for an instrument drawn as many buttons (piano keys, frets): one Tab stop, arrow
 * keys to move, Enter or Space to play. Pointer presses play on pointerdown (for low latency), so the
 * click that follows them is ignored; a click from the keyboard (detail 0) plays the cell.
 */
export function arrowKeys(
  host: HTMLElement,
  selector: string,
  options: {
    play: (cell: HTMLElement) => void;
    move: (cell: HTMLElement, key: string) => HTMLElement | null | undefined;
    reveal?: (cell: HTMLElement) => void;
  },
) {
  const cells = [...host.querySelectorAll<HTMLElement>(selector)];
  cells.forEach((cell, i) => {
    cell.tabIndex = i === 0 ? 0 : -1;
  });
  const focusable = (cell: HTMLElement) => {
    for (const other of host.querySelectorAll<HTMLElement>(selector))
      other.tabIndex = other === cell ? 0 : -1;
  };
  host.addEventListener("focusin", (event) => {
    const cell = (event.target as HTMLElement).closest<HTMLElement>(selector);
    if (cell && host.contains(cell)) focusable(cell);
  });
  host.addEventListener("click", (event) => {
    if (event.detail !== 0) return;
    const cell = (event.target as HTMLElement).closest<HTMLElement>(selector);
    if (!cell || !host.contains(cell)) return;
    cell.classList.add("pressed");
    setTimeout(() => cell.classList.remove("pressed"), 150);
    options.play(cell);
  });
  host.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const cell = (event.target as HTMLElement).closest<HTMLElement>(selector);
    if (!cell || !host.contains(cell)) return;
    const next = options.move(cell, event.key);
    if (!next) return;
    event.preventDefault();
    focusable(next);
    options.reveal?.(next);
    next.focus({ preventScroll: Boolean(options.reveal) });
  });
}

/**
 * For an element that scrolls sideways inside itself (a long neck, a wide pad grid): keeps
 * data-scroll at "none", "start", "middle" or "end", so the styles can fade the edge with more to see.
 */
/**
 * Call `handler` on a press that is a tap, not the start of a scroll. A mouse or pen acts on press (an
 * instrument should sound when the button goes down); a finger acts when it lifts having moved less
 * than 10 px, so swiping across a tab or neck on a phone scrolls without picking. Returns a cleanup.
 */
export function onTap(
  element: HTMLElement,
  handler: (event: PointerEvent) => void,
) {
  let start: { id: number; x: number; y: number } | null = null;
  const down = (event: PointerEvent) => {
    if (event.pointerType !== "touch") {
      if (event.button === 0) handler(event);
      return;
    }
    start = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const up = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.id) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    start = null;
    if (moved < 10) handler(event);
  };
  const cancel = () => {
    start = null;
  };
  element.addEventListener("pointerdown", down);
  element.addEventListener("pointerup", up);
  element.addEventListener("pointercancel", cancel);
  return () => {
    element.removeEventListener("pointerdown", down);
    element.removeEventListener("pointerup", up);
    element.removeEventListener("pointercancel", cancel);
  };
}

/**
 * The fret each string of a fretboard starts at, from its starts="5 0 0 0 0" (a banjo's short fifth string
 * starts at 5): one for each string, 0 when it says nothing.
 */
export function readStarts(element: Element, strings: number, frets: number) {
  const starts = (element.getAttribute("starts") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map(Number);
  return Array.from({ length: strings }, (_, s) =>
    Math.max(0, Math.min(frets - 1, Math.floor(starts[s] ?? 0) || 0)),
  );
}

export function scrollCue(host: HTMLElement): () => void {
  const update = () => {
    const max = host.scrollWidth - host.clientWidth;
    host.dataset.scroll =
      max <= 1
        ? "none"
        : host.scrollLeft <= 1
          ? "start"
          : host.scrollLeft >= max - 1
            ? "end"
            : "middle";
  };
  host.addEventListener("scroll", update, { passive: true });
  const resize = new ResizeObserver(update);
  resize.observe(host);
  update();
  return () => {
    host.removeEventListener("scroll", update);
    resize.disconnect();
  };
}

/** The render option for an element's tab="guitar" | "bass", tuning="…" and capo="2" attributes. */
export function tabOption(
  element: Element,
  notation: Pick<Deps["notation"], "tablature">,
) {
  const tab = element.getAttribute("tab");
  if (!tab) return {};
  return {
    tablature: notation.tablature(tab, {
      tuning: element.getAttribute("tuning"),
      capo: numberAttr(element, "capo", 0),
    }),
    paddingbottom: TAB_PADDING,
  };
}

/** Base class: builds once on first connect, cleans up subscriptions on disconnect. */
export abstract class LabElement extends HTMLElement {
  protected built = false;
  protected cleanups: (() => void)[] = [];
  connectedCallback() {
    if (!this.built) {
      this.built = true;
      this.build();
    }
    this.subscribe();
  }
  disconnectedCallback() {
    for (const cleanup of this.cleanups.splice(0)) cleanup();
  }
  protected abstract build(): void;
  protected subscribe(): void {}
}

/**
 * A labels attribute ("I IV V6/5 -") as a list: words in order, "-" for none, "_" for a space
 * inside one ("V_of_V"). The inverse of formatLabels.
 */
export function parseLabels(text: string | null): (string | null)[] {
  return (text ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word === "-" ? null : word.replace(/_/g, " ")));
}

/** Labels as the attribute writes them: spaces become "_", none becomes "-". */
export function formatLabels(labels: readonly (string | null | undefined)[]) {
  return labels
    .map((label) => {
      const text = (label ?? "").trim().replace(/\s+/g, "_");
      return text || "-";
    })
    .join(" ");
}

/**
 * A key's or fret's label: the plain letter name (as before), or with `names` (and `key`,
 * `middle-c`) set on the element, the note in that naming system: <lab-keyboard labels="all"
 * names="solfege">, <lab-fretboard labels names="movable-do" key="G">.
 */
export function nameLabel(
  element: Element,
  note: string,
  withOctave: boolean,
): string {
  const names = element.getAttribute("names") as NamingSystem | null;
  const middleC = Number(element.getAttribute("middle-c")) as 3 | 4 | 5;
  if (!names && !middleC) return withOctave ? note : Note.pitchClass(note);
  try {
    // By number, so the key spells it (F# is 7 in G, not a flat 1); without a key it stays as written.
    const key = element.getAttribute("key");
    return noteLabel((key && Note.midi(note)) || note, {
      names: names ?? "letter",
      key: key ?? undefined,
      octave: withOctave ? "scientific" : "none",
      ...(middleC === 3 || middleC === 5 ? { middleC } : {}),
    });
  } catch {
    return withOctave ? note : Note.pitchClass(note);
  }
}

/**
 * A dot or pad pressed with the mouse gives Space back to Play and Stop: focused, it would take the next Space as another
 * press of its own. Pressed from the keyboard (a click with detail 0) it keeps the focus.
 */
export function letGo(event: Event, pressed: HTMLElement): void {
  if ((event as UIEvent).detail > 0) pressed.blur();
}
