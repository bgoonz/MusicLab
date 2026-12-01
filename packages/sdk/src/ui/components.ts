import { announce } from "./announce";
import { Note } from "tonal";
import type { Clock } from "../clock";
import { centsFrom } from "../input/analysis";
import type { Mic } from "../input/mic";
import type { Midi } from "../input/midi";
import type { Notation } from "../notation";
import type { MatchResult } from "../input/match";
import type { Instrument, Pitch, Sound } from "../sound";

interface Deps {
  clock: Clock;
  sound: Sound;
  notation: Notation;
  mic: Mic;
  midi: Midi;
}

export type Mark = "active" | "good" | "bad" | "hint";
const MARKS: Mark[] = ["active", "good", "bad", "hint"];

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function numberAttr(element: Element, name: string, fallback: number) {
  const value = Number(element.getAttribute(name));
  return element.hasAttribute(name) && Number.isFinite(value) ? value : fallback;
}

function toMidi(pitch: Pitch): number | null {
  if (typeof pitch === "number") return pitch;
  const midi = Note.midi(pitch);
  return midi ?? null;
}

/** Pitch class (0–11) of a note name without octave, e.g. "C#" → 1; null when it has an octave. */
function pitchClassOnly(pitch: Pitch): number | null {
  if (typeof pitch !== "string") return null;
  const parsed = Note.get(pitch);
  return parsed.empty || parsed.oct !== undefined ? null : parsed.chroma;
}

function emit(element: HTMLElement, type: string, detail: unknown) {
  element.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }));
}

/**
 * Keyboard access for an instrument drawn as many buttons (piano keys, frets): one Tab stop, arrow
 * keys to move, Enter or Space to play. Pointer presses play on pointerdown (for low latency), so the
 * click that follows them is ignored; a click from the keyboard (detail 0) plays the cell.
 */
function arrowKeys(host: HTMLElement, selector: string, options: {
  play: (cell: HTMLElement) => void;
  move: (cell: HTMLElement, key: string) => HTMLElement | null | undefined;
  reveal?: (cell: HTMLElement) => void;
}) {
  const cells = [...host.querySelectorAll<HTMLElement>(selector)];
  cells.forEach((cell, i) => { cell.tabIndex = i === 0 ? 0 : -1; });
  const focusable = (cell: HTMLElement) => {
    for (const other of host.querySelectorAll<HTMLElement>(selector)) other.tabIndex = other === cell ? 0 : -1;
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
function scrollCue(host: HTMLElement): () => void {
  const update = () => {
    const max = host.scrollWidth - host.clientWidth;
    host.dataset.scroll = max <= 1 ? "none" : host.scrollLeft <= 1 ? "start" : host.scrollLeft >= max - 1 ? "end" : "middle";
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

/** Base class: builds once on first connect, cleans up subscriptions on disconnect. */
abstract class LabElement extends HTMLElement {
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

export function defineComponents({ clock, sound, notation, mic, midi }: Deps) {
  // ---------- <lab-play-button clock> ----------
  class PlayButton extends LabElement {
    #button!: HTMLButtonElement;
    #playing = false;
    get playing() { return this.#playing; }
    set playing(value: boolean) {
      this.#playing = value;
      this.#render();
    }
    protected build() {
      this.innerHTML = '<button type="button" class="lab-play"></button>';
      this.#button = this.querySelector("button")!;
      this.#button.addEventListener("click", () => {
        if (this.hasAttribute("clock")) {
          void clock.toggle({ countIn: numberAttr(this, "count-in", 0) });
        } else {
          this.playing = !this.playing;
          emit(this, "toggle", { playing: this.playing });
        }
      });
      this.#render();
    }
    protected subscribe() {
      if (!this.hasAttribute("clock")) return;
      const sync = () => { this.playing = clock.running; };
      this.cleanups.push(clock.on("start", sync), clock.on("stop", sync));
      sync();
    }
    #render() {
      if (!this.#button) return;
      // play-label / stop-label name each state ("Start drone" / "Stop drone"); label names both.
      const label = this.getAttribute(this.#playing ? "stop-label" : "play-label") ?? this.getAttribute("label") ?? (this.#playing ? "Stop" : "Play");
      this.#button.innerHTML = this.#playing ? STOP_ICON : PLAY_ICON;
      this.#button.setAttribute("aria-label", label);
      this.#button.setAttribute("aria-pressed", String(this.#playing));
    }
  }

  // ---------- <lab-tempo clock min max value> ----------
  class Tempo extends LabElement {
    #value = 100;
    #range!: HTMLInputElement;
    #label!: HTMLElement;
    #taps: number[] = [];
    get value() { return this.#value; }
    set value(bpm: number) { this.#set(bpm, false); }
    get #min() { return numberAttr(this, "min", 30); }
    get #max() { return numberAttr(this, "max", 240); }
    protected build() {
      this.innerHTML = `
        <div class="lab-tempo-top">
          <button type="button" class="lab-tempo-step" aria-label="Slower">−</button>
          <div class="lab-tempo-value"><strong></strong><span class="lab-label">BPM</span></div>
          <button type="button" class="lab-tempo-step" aria-label="Faster">+</button>
        </div>
        <div class="lab-tempo-bottom">
          <input type="range" aria-label="Tempo" />
          <button type="button" class="lab-tempo-tap">Tap</button>
        </div>`;
      this.#range = this.querySelector("input")!;
      this.#label = this.querySelector("strong")!;
      this.#range.min = String(this.#min);
      this.#range.max = String(this.#max);
      const [slower, faster] = this.querySelectorAll<HTMLButtonElement>(".lab-tempo-step");
      slower!.addEventListener("click", () => this.#set(this.#value - 1, true));
      faster!.addEventListener("click", () => this.#set(this.#value + 1, true));
      this.#range.addEventListener("input", () => this.#set(Number(this.#range.value), true));
      this.querySelector(".lab-tempo-tap")!.addEventListener("click", () => this.#tap());
      const initial = this.hasAttribute("clock") && !this.hasAttribute("value") ? clock.bpm : numberAttr(this, "value", 100);
      this.#set(initial, this.hasAttribute("clock"));
    }
    protected subscribe() {
      if (!this.hasAttribute("clock")) return;
      // Ramps change the tempo continuously, so poll while running.
      const timer = window.setInterval(() => {
        if (clock.running && Math.round(clock.bpm) !== this.#value) this.#set(clock.bpm, false);
      }, 150);
      this.cleanups.push(() => window.clearInterval(timer), clock.on("tempo", () => {
        if (Math.round(clock.bpm) !== this.#value) this.#set(clock.bpm, false);
      }));
    }
    #set(bpm: number, fromUser: boolean) {
      const next = Math.round(Math.min(this.#max, Math.max(this.#min, bpm)));
      this.#value = next;
      if (this.#label) {
        this.#label.textContent = String(next);
        this.#range.value = String(next);
        this.#range.setAttribute("aria-valuetext", `${next} BPM`);
      }
      if (fromUser) {
        if (this.hasAttribute("clock")) clock.bpm = next;
        emit(this, "change", { bpm: next });
      }
    }
    #tap() {
      const now = performance.now();
      this.#taps = this.#taps.filter((t) => now - t < 2500).concat(now).slice(-5);
      if (this.#taps.length < 2) return;
      const gaps = this.#taps.slice(1).map((t, i) => t - this.#taps[i]!);
      this.#set(60_000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length), true);
    }
  }

  // ---------- <lab-slider label min max step value unit> ----------
  class Slider extends LabElement {
    #input!: HTMLInputElement;
    #output!: HTMLOutputElement;
    get value() { return this.#input ? Number(this.#input.value) : numberAttr(this, "value", 0); }
    set value(value: number) {
      if (!this.#input) { this.setAttribute("value", String(value)); return; }
      this.#input.value = String(value);
      this.#show();
    }
    protected build() {
      const label = escapeHtml(this.getAttribute("label") ?? "");
      this.innerHTML = `<label><span class="lab-slider-head"><span class="lab-label">${label}</span><output></output></span><input type="range" /></label>`;
      this.#input = this.querySelector("input")!;
      this.#output = this.querySelector("output")!;
      // Name the slider explicitly: the wrapping label also holds the value, which browsers don't
      // reliably turn into a name. Screen readers hear "Clicks on, 4 bars".
      this.#input.setAttribute("aria-label", this.getAttribute("label") ?? "");
      this.#output.setAttribute("aria-hidden", "true");
      this.#input.min = String(numberAttr(this, "min", 0));
      this.#input.max = String(numberAttr(this, "max", 100));
      this.#input.step = String(numberAttr(this, "step", 1));
      this.#input.value = String(numberAttr(this, "value", 50));
      this.#input.addEventListener("input", () => this.#show());
      this.#show();
    }
    #show() {
      const unit = this.getAttribute("unit");
      this.#output.textContent = `${this.#input.value}${unit ? ` ${unit}` : ""}`;
      this.#input.setAttribute("aria-valuetext", this.#output.textContent);
    }
  }

  // ---------- <lab-beats clock beats> ----------
  class Beats extends LabElement {
    protected build() { this.#render(); }
    protected subscribe() {
      if (!this.hasAttribute("clock")) return;
      let cancelBeat = clock.onBeat(({ beat, ui }) => ui(() => this.highlight(beat)), { duringCountIn: true });
      this.cleanups.push(
        () => cancelBeat(),
        clock.on("stop", () => this.clear()),
        clock.on("meter", () => {
          cancelBeat();
          cancelBeat = clock.onBeat(({ beat, ui }) => ui(() => this.highlight(beat)), { duringCountIn: true });
          this.#render();
        }),
      );
    }
    get count() {
      return this.hasAttribute("beats") ? Math.max(1, Math.floor(numberAttr(this, "beats", 4))) : clock.meter.beats;
    }
    #render() {
      this.innerHTML = Array.from({ length: this.count }, (_, i) => `<span class="lab-beat${i === 0 ? " accent" : ""}"></span>`).join("");
    }
    /** Light beat `index`. With { dim: true } it shows as an outline, e.g. for a silent bar. */
    highlight(index: number, options: { dim?: boolean } = {}) {
      this.querySelectorAll(".lab-beat").forEach((dot, i) => {
        dot.classList.toggle("on", i === index);
        dot.classList.toggle("dim", i === index && !!options.dim);
      });
    }
    clear() { this.querySelectorAll(".lab-beat").forEach((dot) => dot.classList.remove("on", "dim")); }
  }

  // ---------- <lab-pads rows="Kick,Snare" steps="16" pattern="x...|..x."> ----------
  class Pads extends LabElement {
    #value: number[][] = [];
    protected subscribe() { this.cleanups.push(scrollCue(this)); }
    get value() { return this.#value.map((row) => [...row]); }
    set value(rows: number[][]) {
      this.#value = rows.map((row) => row.map((v) => (v === 2 ? 2 : v ? 1 : 0)));
      if (this.built) this.#render();
    }
    get steps() { return Math.max(1, Math.floor(numberAttr(this, "steps", 16))); }
    protected build() {
      const names = (this.getAttribute("rows") ?? "").split(",").map((name) => name.trim()).filter(Boolean);
      const rowCount = Math.max(1, names.length);
      if (this.#value.length === 0) {
        const pattern = (this.getAttribute("pattern") ?? "").split("|");
        this.#value = Array.from({ length: rowCount }, (_, r) =>
          Array.from({ length: this.steps }, (_, s) => {
            const char = pattern[r]?.[s];
            return char === "X" ? 2 : char === "x" ? 1 : 0;
          }));
      }
      this.addEventListener("click", (event) => {
        const pad = (event.target as HTMLElement).closest<HTMLElement>(".lab-pad");
        if (!pad || !this.contains(pad)) return;
        const r = Number(pad.dataset.row);
        const s = Number(pad.dataset.step);
        const row = this.#value[r];
        if (!row) return;
        row[s] = ((row[s] ?? 0) + 1) % 3;
        this.#render();
        emit(this, "change", { value: this.value, row: r, step: s });
      });
      this.#render();
    }
    #render() {
      const names = (this.getAttribute("rows") ?? "").split(",").map((name) => name.trim()).filter(Boolean);
      this.innerHTML = this.#value.map((row, r) => `
        <div class="lab-pads-row">
          ${names.length ? `<span class="lab-pads-name">${escapeHtml(names[r] ?? "")}</span>` : ""}
          ${row.map((v, s) => `<button type="button" class="lab-pad v${v}${s > 0 && s % 4 === 0 ? " group" : ""}${s % 8 === 0 ? " line" : ""}" data-row="${r}" data-step="${s}" aria-label="${escapeHtml(names[r] ?? "Row " + (r + 1))} step ${s + 1}" aria-pressed="${v > 0}"></button>`).join("")}
        </div>`).join("");
    }
    /** Outline step `index` across all rows (the playhead). */
    highlight(index: number) {
      this.querySelectorAll<HTMLElement>(".lab-pad").forEach((pad) => pad.classList.toggle("now", Number(pad.dataset.step) === index));
    }
    clear() { this.querySelectorAll(".lab-pad.now").forEach((pad) => pad.classList.remove("now")); }
  }

  // ---------- <lab-keyboard from="C4" to="B5" sound instrument="piano" labels="c|all|none" midi> ----------
  class Keyboard extends LabElement {
    /** White keys narrower than this show a window of the keyboard with octave buttons instead. */
    static MIN_KEY = 32;
    #whites: number[] = [];
    #start = 0;
    #shown = 0;
    /** With the midi attribute, keys played on a MIDI keyboard light up and fire "note" events too. */
    protected subscribe() {
      const resize = new ResizeObserver(() => this.#fit());
      resize.observe(this);
      this.cleanups.push(() => resize.disconnect());
      if (!this.hasAttribute("midi")) return;
      this.cleanups.push(midi.onNote((played) => {
        const key = this.querySelector<HTMLElement>(`.lab-key[data-midi="${played.midi}"]`);
        if (played.type === "note-off") {
          key?.classList.remove("pressed");
          return;
        }
        key?.classList.add("pressed");
        if (this.hasAttribute("sound")) sound.note(played.midi, "4n", undefined, { instrument: (this.getAttribute("instrument") ?? "piano") as Instrument, velocity: played.velocity });
        emit(this, "note", { midi: played.midi, note: played.note, pitchClass: Note.pitchClass(played.note), source: "midi", time: played.time, velocity: played.velocity });
      }));
    }
    protected build() {
      const from = toMidi(this.getAttribute("from") ?? "C4") ?? 60;
      const to = Math.max(from, toMidi(this.getAttribute("to") ?? "") ?? from + 12 * Math.max(1, numberAttr(this, "octaves", 1)) - 1);
      const labels = this.getAttribute("labels") ?? "c";
      const whites: number[] = [];
      for (let m = from; m <= to; m++) if (![1, 3, 6, 8, 10].includes(m % 12)) whites.push(m);
      const width = 100 / whites.length;
      let html = '<div class="lab-keys">';
      for (const m of whites) {
        const name = Note.fromMidi(m);
        const label = labels === "all" ? Note.pitchClass(name) : labels === "c" && m % 12 === 0 ? name : "";
        html += `<button type="button" class="lab-key white" data-midi="${m}" aria-label="${name}">${label}</button>`;
      }
      for (let m = from; m <= to; m++) {
        if (![1, 3, 6, 8, 10].includes(m % 12)) continue;
        const leftWhite = whites.indexOf(m - 1);
        if (leftWhite < 0) continue;
        const name = Note.fromMidi(m);
        const label = labels === "all" ? Note.pitchClass(name) : "";
        html += `<button type="button" class="lab-key black" data-midi="${m}" aria-label="${name}" style="left:${(leftWhite + 1) * width - width * 0.3}%;width:${width * 0.6}%">${label}</button>`;
      }
      this.#whites = whites;
      this.innerHTML = `<div class="lab-keys-view">${html}</div></div>
        <div class="lab-keys-nav" hidden>
          <button type="button" data-shift="-7" aria-label="Lower octave">‹ Lower</button>
          <span aria-live="polite"></span>
          <button type="button" data-shift="7" aria-label="Higher octave">Higher ›</button>
        </div>`;
      this.addEventListener("click", (event) => {
        const shift = (event.target as HTMLElement).closest<HTMLElement>("[data-shift]");
        if (shift && this.contains(shift)) this.#show(this.#start + Number(shift.dataset.shift));
      });
      const play = (key: HTMLElement) => {
        const midi = Number(key.dataset.midi);
        if (this.hasAttribute("sound")) sound.note(midi, "4n", undefined, { instrument: (this.getAttribute("instrument") ?? "piano") as Instrument });
        emit(this, "note", { midi, note: Note.fromMidi(midi), pitchClass: Note.pitchClass(Note.fromMidi(midi)), source: "pointer" });
      };
      this.addEventListener("pointerdown", (event) => {
        const key = (event.target as HTMLElement).closest<HTMLElement>(".lab-key");
        if (!key || !this.contains(key)) return;
        key.classList.add("pressed");
        const release = () => key.classList.remove("pressed");
        window.addEventListener("pointerup", release, { once: true });
        play(key);
      });
      // Arrow keys step a semitone (Up/Down an octave), bringing the octave window along.
      const keyAt = (midi: number) => this.querySelector<HTMLElement>(`.lab-key[data-midi="${midi}"]`);
      const keysView = this.querySelector<HTMLElement>(".lab-keys-view")!;
      keysView.setAttribute("role", "group");
      keysView.setAttribute("aria-label", "Piano keys. Arrow keys move between notes, Enter or Space plays.");
      arrowKeys(keysView, ".lab-key", {
        play,
        move: (key, pressed) => {
          const midi = Number(key.dataset.midi);
          const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 12, ArrowDown: -12 }[pressed];
          if (pressed === "Home") return keyAt(from);
          if (pressed === "End") return keyAt(to);
          return step ? keyAt(Math.max(from, Math.min(to, midi + step))) : null;
        },
        reveal: (key) => {
          if (this.#shown >= this.#whites.length) return;
          const midi = Number(key.dataset.midi);
          const white = this.#whites.findIndex((w) => w >= midi);
          const index = white < 0 ? this.#whites.length - 1 : white;
          if (index < this.#start || index >= this.#start + this.#shown) this.#show(index - (index % 7));
        },
      });
      // Start keyboard focus on middle C (or the lowest key) rather than wherever the DOM begins.
      const first = keyAt(60) ?? keyAt(from);
      if (first) for (const key of this.querySelectorAll<HTMLElement>(".lab-key")) key.tabIndex = key === first ? 0 : -1;
      this.#fit();
    }
    /** Fit the keys to the width: all of them when they fit, else a window of whole octaves. */
    #fit() {
      const view = this.querySelector<HTMLElement>(".lab-keys-view");
      const width = view?.clientWidth ?? 0;
      if (!view || !width || !this.#whites.length) return;
      const total = this.#whites.length;
      const fits = Math.floor(width / Keyboard.MIN_KEY);
      const shown = fits >= total ? total : Math.min(total, Math.max(7, Math.floor(fits / 7) * 7));
      if (shown === this.#shown) return;
      const first = this.#shown ? this.#start : null;
      this.#shown = shown;
      const keys = this.querySelector<HTMLElement>(".lab-keys")!;
      keys.style.width = `${(total / shown) * 100}%`;
      this.querySelector<HTMLElement>(".lab-keys-nav")!.hidden = shown === total;
      // Start on the octave around middle C when it is in range, else the middle of the range.
      const middleC = this.#whites.indexOf(60);
      this.#show(first ?? (middleC >= 0 ? middleC : Math.floor((total - shown) / 2)));
    }
    #show(start: number) {
      const total = this.#whites.length;
      this.#start = Math.max(0, Math.min(total - this.#shown, start));
      const keys = this.querySelector<HTMLElement>(".lab-keys");
      if (keys) keys.style.transform = `translateX(${(-this.#start / total) * 100}%)`;
      const nav = this.querySelector<HTMLElement>(".lab-keys-nav");
      if (!nav) return;
      const [lower, label, higher] = [...nav.children] as HTMLElement[];
      (lower as HTMLButtonElement).disabled = this.#start === 0;
      (higher as HTMLButtonElement).disabled = this.#start + this.#shown >= total;
      label!.textContent = `${Note.fromMidi(this.#whites[this.#start]!)}–${Note.fromMidi(this.#whites[this.#start + this.#shown - 1]!)}`;
    }
    /** Mark keys: notes with octave ("E4"), pitch classes ("E" = every E) or MIDI numbers. */
    highlight(notes: Pitch | Pitch[], mark: Mark = "active") {
      for (const pitch of Array.isArray(notes) ? notes : [notes]) {
        const chroma = pitchClassOnly(pitch);
        const midi = chroma === null ? toMidi(pitch) : null;
        this.querySelectorAll<HTMLElement>(".lab-key").forEach((key) => {
          const m = Number(key.dataset.midi);
          if ((chroma !== null && m % 12 === chroma) || m === midi) key.classList.add(mark);
        });
        // A specific key outside the window: move the window to it.
        if (midi !== null && this.#shown < this.#whites.length) {
          const white = this.#whites.findIndex((w) => w >= midi);
          const index = white < 0 ? this.#whites.length - 1 : white;
          if (index < this.#start || index >= this.#start + this.#shown) this.#show(index - (index % 7));
        }
      }
    }
    clear(mark?: Mark) {
      this.querySelectorAll(".lab-key").forEach((key) => key.classList.remove(...(mark ? [mark] : MARKS)));
    }
  }

  // ---------- <lab-fretboard tuning="E2 A2 D3 G3 B3 E4" frets="12" sound instrument="nylon-guitar" labels> ----------
  class Fretboard extends LabElement {
    #tuning: number[] = [];
    protected subscribe() { this.cleanups.push(scrollCue(this)); }
    protected build() {
      this.#tuning = (this.getAttribute("tuning") ?? "E2 A2 D3 G3 B3 E4").split(/\s+/).map((n) => toMidi(n)).filter((m): m is number => m !== null);
      const frets = Math.max(1, Math.min(24, Math.floor(numberAttr(this, "frets", 12))));
      const columns = `48px repeat(${frets}, 1fr)`;
      // Wide enough for a finger per fret; narrower screens scroll the neck sideways.
      this.style.setProperty("--neck-width", `${48 + frets * 40}px`);
      const showLabels = this.hasAttribute("labels");
      // Inlays on the neck itself, like a real guitar: one dot at 3, 5, 7, 9, 15…, two at 12 and 24.
      // They sit between strings (rows are 30px tall, after 4px of padding) and under the buttons.
      const strings = this.#tuning.length;
      const between = (row: number) => `${4 + 30 * row}px`;
      const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
      let html = `<div class="lab-frets" style="grid-template-columns:${columns}">`;
      for (const f of INLAYS.filter((f) => f <= frets)) {
        const left = `calc(48px + (100% - 48px) * ${((f - 0.5) / frets).toFixed(4)})`;
        const rows = f % 12 === 0 ? [Math.round(strings / 3), strings - Math.round(strings / 3)] : [strings / 2];
        for (const row of rows) html += `<i class="lab-inlay" aria-hidden="true" style="left:${left};top:${Number.isInteger(row) ? between(row) : "50%"}"></i>`;
      }
      // Highest string on top, the way players see the neck.
      for (let s = this.#tuning.length - 1; s >= 0; s--) {
        const open = this.#tuning[s]!;
        const thickness = 1 + (this.#tuning.length - 1 - s) * 0.4;
        for (let f = 0; f <= frets; f++) {
          const name = Note.fromMidi(open + f);
          // Players number strings from the highest (1) to the lowest. The note is only named when the
          // board shows note names, so a quiz's marked position doesn't give the answer away.
          const label = `String ${this.#tuning.length - s}, ${f === 0 ? "open" : `fret ${f}`}${showLabels ? `, ${name}` : ""}`;
          html += `<button type="button" class="lab-fret${f === 0 ? " open" : ""}" style="--string:${thickness}px" data-string="${s}" data-fret="${f}" aria-label="${label}"><span>${showLabels ? Note.pitchClass(name) : ""}</span></button>`;
        }
      }
      html += `</div><div class="lab-inlays" aria-hidden="true" style="grid-template-columns:${columns}">`;
      // Fret numbers under the inlayed frets, so positions are easy to name.
      for (let f = 0; f <= frets; f++) html += `<i>${INLAYS.includes(f) ? f : ""}</i>`;
      this.innerHTML = `${html}</div>`;
      const play = (cell: HTMLElement) => {
        const string = Number(cell.dataset.string);
        const fret = Number(cell.dataset.fret);
        const midi = this.#tuning[string]! + fret;
        if (this.hasAttribute("sound")) sound.note(midi, "4n", undefined, { instrument: (this.getAttribute("instrument") ?? "nylon-guitar") as Instrument });
        emit(this, "note", { string, fret, midi, note: Note.fromMidi(midi), pitchClass: Note.pitchClass(Note.fromMidi(midi)) });
      };
      this.addEventListener("pointerdown", (event) => {
        const cell = (event.target as HTMLElement).closest<HTMLElement>(".lab-fret");
        if (!cell || !this.contains(cell)) return;
        cell.classList.add("pressed");
        window.addEventListener("pointerup", () => cell.classList.remove("pressed"), { once: true });
        play(cell);
      });
      // Left/Right along the string, Up/Down to the next higher or lower string (as drawn).
      const grid = this.querySelector<HTMLElement>(".lab-frets")!;
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", "Fretboard. Arrow keys move along a string and across strings, Enter or Space plays.");
      const cellAt = (string: number, fret: number) => this.querySelector<HTMLElement>(`.lab-fret[data-string="${string}"][data-fret="${fret}"]`);
      arrowKeys(grid, ".lab-fret", {
        play,
        move: (cell, pressed) => {
          const s = Number(cell.dataset.string);
          const f = Number(cell.dataset.fret);
          if (pressed === "ArrowRight") return cellAt(s, Math.min(frets, f + 1));
          if (pressed === "ArrowLeft") return cellAt(s, Math.max(0, f - 1));
          if (pressed === "ArrowUp") return cellAt(Math.min(this.#tuning.length - 1, s + 1), f);
          if (pressed === "ArrowDown") return cellAt(Math.max(0, s - 1), f);
          if (pressed === "Home") return cellAt(s, 0);
          if (pressed === "End") return cellAt(s, frets);
          return null;
        },
      });
    }
    /**
     * Mark positions: { string, fret } (string 0 = lowest), a note with octave ("A3": exact
     * pitch), a pitch class ("A": every A) or a list of these.
     */
    mark(target: { string: number; fret: number } | Pitch | ({ string: number; fret: number } | Pitch)[], mark: Mark = "active") {
      for (const item of Array.isArray(target) ? target : [target]) {
        const chroma = typeof item === "object" ? null : pitchClassOnly(item);
        const midi = typeof item === "object" || chroma !== null ? null : toMidi(item);
        this.querySelectorAll<HTMLElement>(".lab-fret").forEach((cell) => {
          const s = Number(cell.dataset.string);
          const f = Number(cell.dataset.fret);
          const m = this.#tuning[s]! + f;
          const hit = typeof item === "object" ? item.string === s && item.fret === f : chroma !== null ? m % 12 === chroma : m === midi;
          if (hit) cell.classList.add(mark);
        });
      }
      // On a neck wider than the screen, bring a single marked position into view.
      const only = !Array.isArray(target) || target.length === 1 ? this.querySelectorAll<HTMLElement>(`.lab-fret.${mark}`) : [];
      if (only.length === 1 && this.scrollWidth > this.clientWidth) {
        const cell = only[0]!;
        const box = cell.getBoundingClientRect();
        const left = this.scrollLeft + box.left - this.getBoundingClientRect().left - this.clientWidth / 2 + box.width / 2;
        this.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
      }
    }
    clear(mark?: Mark) {
      this.querySelectorAll(".lab-fret").forEach((cell) => cell.classList.remove(...(mark ? [mark] : MARKS)));
    }
  }

  // ---------- <lab-tuner target="A4" tolerance="10"> ----------
  class Tuner extends LabElement {
    static observedAttributes = ["target"];
    #smoothed: number | null = null;
    #lastHeard = 0;
    #timer = 0;
    protected build() {
      this.innerHTML = `
        <div class="lab-tuner-note"><strong>–</strong><span class="lab-tuner-cents"></span></div>
        <div class="lab-tuner-scale" aria-hidden="true"><span class="lab-tuner-zone"></span><span class="lab-tuner-needle"></span></div>
        <div class="lab-tuner-ticks" aria-hidden="true"><span>−50</span><span>0</span><span>+50</span></div>
        <div class="lab-tuner-status"></div>
        <button type="button" class="lab-primary lab-tuner-start">Start listening</button>`;
      this.querySelector(".lab-tuner-start")!.addEventListener("click", () => {
        mic.start().catch((error: Error) => { this.querySelector(".lab-tuner-status")!.textContent = error.message; announce(error.message); });
      });
      this.#showActive(mic.active);
      this.#idle();
    }
    protected subscribe() {
      this.cleanups.push(
        mic.onChange((active) => this.#showActive(active)),
        mic.onPitch((reading) => {
          const target = this.getAttribute("target");
          const targetMidi = target ? Note.midi(target) : null;
          const cents = targetMidi !== null && targetMidi !== undefined ? centsFrom(reading.hz, targetMidi) : reading.cents;
          // Smooth the needle so it doesn't jitter, but follow real changes quickly.
          this.#smoothed = this.#smoothed === null || Math.abs(cents - this.#smoothed) > 30 ? cents : this.#smoothed * 0.6 + cents * 0.4;
          this.#lastHeard = performance.now();
          this.#show(target && targetMidi !== null ? target : reading.note, this.#smoothed);
          emit(this, "pitch", { ...reading, cents: Math.round(this.#smoothed), inTune: Math.abs(this.#smoothed) <= this.tolerance });
        }),
      );
      // Fade back to idle when the sound stops.
      this.#timer = window.setInterval(() => {
        if (this.#smoothed !== null && performance.now() - this.#lastHeard > 400) this.#idle();
      }, 200);
      this.cleanups.push(() => window.clearInterval(this.#timer));
    }
    attributeChangedCallback() {
      if (this.built) this.#idle();
    }
    get tolerance() {
      return Math.max(1, numberAttr(this, "tolerance", 10));
    }
    #showActive(active: boolean) {
      const button = this.querySelector<HTMLButtonElement>(".lab-tuner-start");
      if (button) button.hidden = active;
      this.classList.toggle("listening", active);
    }
    #idle() {
      this.#smoothed = null;
      this.querySelector(".lab-tuner-note strong")!.textContent = this.getAttribute("target") ?? "–";
      this.querySelector(".lab-tuner-cents")!.textContent = "";
      this.querySelector(".lab-tuner-status")!.textContent = mic.active ? "Play or sing a note" : "";
      this.style.setProperty("--cents", "0");
      this.classList.remove("in-tune", "heard");
    }
    #show(note: string, cents: number) {
      const rounded = Math.round(cents);
      const inTune = Math.abs(cents) <= this.tolerance;
      this.querySelector(".lab-tuner-note strong")!.textContent = note;
      this.querySelector(".lab-tuner-cents")!.textContent = `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded)}¢`;
      this.querySelector(".lab-tuner-status")!.textContent = inTune ? "In tune" : cents > 0 ? "Sharp: bring it down" : "Flat: bring it up";
      this.style.setProperty("--cents", String(Math.max(-50, Math.min(50, cents))));
      this.style.setProperty("--zone", String(this.tolerance));
      this.classList.add("heard");
      this.classList.toggle("in-tune", inTune);
    }
  }

  // ---------- <lab-staff notes="C4 E4 G4" clef="treble" key="C"> ----------
  class Staff extends LabElement {
    static observedAttributes = ["notes", "clef", "key", "abc", "meter", "scale"];
    #renderId = 0;
    protected build() { void this.#render(); }
    attributeChangedCallback() { if (this.built) void this.#render(); }
    /** Show notes: items are "E4", "C4+E4+G4" (a chord), "|" (bar line) or "z" (rest). */
    show(notes: string | string[]) {
      this.setAttribute("notes", Array.isArray(notes) ? notes.join(" ") : notes);
    }
    async #render() {
      const id = ++this.#renderId;
      const raw = this.getAttribute("abc");
      const scale = numberAttr(this, "scale", 1.4);
      const clef = (this.getAttribute("clef") ?? "treble") as "treble" | "bass" | "alto";
      const abc = raw ?? notation.notesToAbc(
        (this.getAttribute("notes") ?? "").split(/\s+/).filter(Boolean).map((token) =>
          token === "z" ? null : token.includes("+") ? token.split("+") : token),
        { clef, key: this.getAttribute("key") ?? "C", meter: this.getAttribute("meter") ?? undefined },
      );
      // abcjs measures text in the live document, so render into an attached element.
      const target = document.createElement("div");
      this.append(target);
      // Lay the staff out at the element's real width; abcjs's default of 740px would be
      // shrunk to fit and come out tiny.
      const width = this.clientWidth || 300;
      try {
        await notation.render(target, abc, { scale, staffwidth: Math.max(80, Math.round(width / scale) - 20) });
      } catch (error) {
        target.remove();
        throw error;
      }
      if (id !== this.#renderId) {
        target.remove();
        return;
      }
      for (const child of [...this.children]) if (child !== target) child.remove();
    }
  }

  // ---------- <lab-score abc="…" clock start-bar="1" selectable> ----------
  interface ScoreNote {
    /** Index among the score's notes and chords (rests aren't counted). */
    index: number;
    /** Measure from 0 within the score. */
    measure: number;
    /** Beats from the start of the score. */
    beat: number;
    /** Length in beats. */
    beats: number;
    /** MIDI numbers sounding (one for a note, several for a chord). */
    pitches: number[];
  }
  type ScoreMark = "active" | "good" | "ok" | "bad" | "hint" | "selected";
  const SCORE_MARKS: ScoreMark[] = ["active", "good", "ok", "bad", "hint", "selected"];

  class Score extends LabElement {
    static observedAttributes = ["abc", "notes", "clef", "key", "meter", "length", "scale", "start-bar"];
    #renderId = 0;
    #notes: (ScoreNote & { elements: Element[] })[] = [];
    #measureElements = new Map<number, Element[]>();
    #marks = new Map<number, { mark: ScoreMark; title?: string }>();
    #selection: { from: number; to: number } | null = null;
    #anchor: number | null = null;
    #beatsPerMeasure = 4;
    #lastWidth = 0;
    #active = -1;

    protected build() {
      // The observer reports the size as soon as the element is laid out, so the first render
      // happens once, at the real width (and a hidden score waits until it's shown). After that it
      // lays out again when the width changes; marks, selection and anchors carry over.
      const observer = new ResizeObserver(() => {
        if (this.clientWidth > 0 && Math.abs(this.clientWidth - this.#lastWidth) > 24) void this.#render();
      });
      observer.observe(this);
      this.cleanups.push(() => observer.disconnect());
    }
    attributeChangedCallback() { if (this.built) { this.#marks.clear(); this.#selection = null; void this.#render(); } }

    protected subscribe() {
      if (!this.hasAttribute("clock")) return;
      // Playhead: light the note being played, on the clock's own timing.
      const cancel = clock.every("16n", ({ bar, beat, step, ui, countingIn }) => {
        if (countingIn) return;
        const perBeat = 16 / clock.meter.unit / 1; // sixteenths per beat
        const position = (bar - this.startBar) * this.#beatsPerMeasure + beat + (step % perBeat) / perBeat;
        const note = this.#notes.find((n) => position >= n.beat - 1e-6 && position < n.beat + n.beats - 1e-6);
        const index = note ? note.index : -1;
        if (index !== this.#active) ui(() => { this.#active = index; this.#paint(); });
      });
      this.cleanups.push(cancel, clock.on("stop", () => { this.#active = -1; this.#paint(); }));
    }

    /** The clock bar where the score's first measure plays (attribute start-bar, default 0). */
    get startBar() { return numberAttr(this, "start-bar", 0); }
    /** Every note and chord: { index, measure, beat, beats, pitches }. */
    get notes(): ScoreNote[] { return this.#notes.map(({ elements: _e, ...note }) => note); }
    get measures() { return this.#measureElements.size; }
    /** The selected measures { from, to } (inclusive, from 0), or null. */
    get selection() { return this.#selection ? { ...this.#selection } : null; }

    /** Select measures (inclusive, from 0), as clicking does; null clears. */
    select(from: number | null, to = from) {
      this.#selection = from === null ? null : { from: Math.min(from, to!), to: Math.max(from, to!) };
      this.#paint();
    }

    /**
     * Expected notes for lab.score.match, played from audio time `start` at `bpm`:
     * { time, pitch, bar, id } where `bar` is the clock bar and `id` the note index.
     */
    expected({ start, bpm, pass, measures }: { start: number; bpm: number; pass?: number; measures?: { from: number; to: number } }) {
      const perBeat = 60 / bpm;
      const offset = measures ? measures.from * this.#beatsPerMeasure : 0;
      return this.#notes
        .filter((n) => !measures || (n.measure >= measures.from && n.measure <= measures.to))
        .map((n) => ({ time: start + (n.beat - offset) * perBeat, pitch: n.pitches[0], bar: this.startBar + n.measure, id: n.index, ...(pass !== undefined ? { pass } : {}) }));
    }

    /** Mark notes by index: "active", "good", "ok", "bad" or "hint". `title` shows on hover. */
    highlight(indexes: number | number[], mark: Exclude<ScoreMark, "selected"> = "active", title?: string) {
      for (const index of Array.isArray(indexes) ? indexes : [indexes]) this.#marks.set(index, { mark, title });
      this.#paint();
    }
    /** Clear marks (all, or one kind). */
    clear(mark?: ScoreMark) {
      for (const [index, value] of [...this.#marks]) if (!mark || value.mark === mark) this.#marks.delete(index);
      if (!mark || mark === "selected") this.#selection = null;
      this.#paint();
    }
    /** Colour notes from a lab.score.match result whose expected notes came from expected(). */
    mark(result: Pick<MatchResult, "results">) {
      for (const note of result.results) {
        if (typeof note.id !== "number" || note.rating === "pending") continue;
        const ms = note.offsetMs === null ? "" : ` ${Math.abs(Math.round(note.offsetMs))} ms ${note.offsetMs < 0 ? "early" : "late"}`;
        const mark = note.rating === "good" ? "good" : note.rating === "ok" ? "ok" : "bad";
        this.#marks.set(note.id, { mark: note.pitchOk === false ? "bad" : mark, title: `${note.rating}${ms}${note.pitchOk === false ? ", wrong note" : ""}` });
      }
      this.#paint();
    }

    /**
     * Where a measure is drawn, relative to this element: { x, y, width, height }. Use it to
     * place annotations; listen for "render" to place them again after the layout changes.
     */
    measureBox(measure: number) {
      const elements = this.#measureElements.get(measure);
      if (!elements?.length) return null;
      const host = this.getBoundingClientRect();
      const boxes = elements.map((e) => e.getBoundingClientRect());
      const left = Math.min(...boxes.map((b) => b.left));
      const top = Math.min(...boxes.map((b) => b.top));
      return { x: left - host.left, y: top - host.top, width: Math.max(...boxes.map((b) => b.right)) - left, height: Math.max(...boxes.map((b) => b.bottom)) - top };
    }

    #paint() {
      for (const note of this.#notes) {
        const mark = note.index === this.#active ? { mark: "active" as ScoreMark } : this.#marks.get(note.index);
        for (const element of note.elements) {
          for (const name of SCORE_MARKS) element.classList.toggle(`lab-score-${name}`, mark?.mark === name);
          if (mark && "title" in mark && mark.title) element.setAttribute("data-title", mark.title);
          else element.removeAttribute("data-title");
        }
      }
      for (const [measure, elements] of this.#measureElements) {
        const on = this.#selection !== null && measure >= this.#selection.from && measure <= this.#selection.to;
        for (const element of elements) element.classList.toggle("lab-score-in-selection", on);
      }
    }

    async #render() {
      const id = ++this.#renderId;
      const scale = numberAttr(this, "scale", 1.3);
      const abc = this.getAttribute("abc") ?? notation.notesToAbc(
        (this.getAttribute("notes") ?? "").split(/\s+/).filter(Boolean).map((token) =>
          token === "z" ? null : token.includes("+") ? token.split("+") : token),
        {
          clef: (this.getAttribute("clef") ?? "treble") as "treble" | "bass" | "alto",
          key: this.getAttribute("key") ?? "C",
          meter: this.getAttribute("meter") ?? "4/4",
          length: this.getAttribute("length") ?? undefined,
        },
      );
      const target = document.createElement("div");
      this.append(target);
      const width = this.clientWidth || 300;
      this.#lastWidth = width;
      let tunes: unknown;
      try {
        tunes = await notation.render(target, abc, {
          scale, staffwidth: Math.max(80, Math.round(width / scale) - 20),
          clickListener: (_element: unknown, _tune: number, classes: string, _analysis: unknown, drag: { step: number } | undefined) => {
            if (!this.hasAttribute("selectable") || (drag && drag.step)) return;
            // abcjs gives the measure across the tune as abcjs-mm, and within the line as abcjs-m.
            const across = /abcjs-mm(\d+)/.exec(classes)?.[1];
            const within = /abcjs-m(\d+)/.exec(classes)?.[1];
            if (across === undefined && within === undefined) return;
            const line = Number(/abcjs-l(\d+)/.exec(classes)?.[1] ?? 0);
            const absolute = across !== undefined ? Number(across) : this.#lineMeasureToAbsolute(line, Number(within));
            if (this.#anchor !== null && this.#selection && this.#selection.from === this.#selection.to && this.#anchor !== absolute) {
              this.select(this.#anchor, absolute);
              this.#anchor = null;
            } else {
              this.#anchor = absolute;
              this.select(absolute, absolute);
            }
            this.dispatchEvent(new CustomEvent("select", { detail: this.selection }));
          },
        });
      } catch (error) {
        target.remove();
        throw error;
      }
      if (id !== this.#renderId) {
        target.remove();
        return;
      }
      for (const child of [...this.children]) if (child !== target) child.remove();
      this.#index(tunes);
      this.#paint();
      this.dispatchEvent(new CustomEvent("render"));
    }

    #lineStarts: number[] = [0];
    #lineMeasureToAbsolute(line: number, measure: number) {
      return (this.#lineStarts[line] ?? 0) + measure;
    }

    /** Work out where each note is in time from abcjs's timing, and which elements draw each measure. */
    #index(tunes: unknown) {
      type Timing = { type: string; milliseconds: number; millisecondsPerMeasure: number; elements?: Element[][]; midiPitches?: { pitch: number; duration?: number }[] };
      const tune = (tunes as { setUpAudio(): unknown; setTiming(bpm: number): void; noteTimings?: Timing[]; getBeatsPerMeasure(): number }[])[0];
      this.#notes = [];
      this.#measureElements.clear();
      if (!tune) return;
      this.#beatsPerMeasure = tune.getBeatsPerMeasure() || 4;
      // Building the (unused) audio sequence is what gives each timing event its pitches.
      tune.setUpAudio();
      tune.setTiming(60);
      const events = (tune.noteTimings ?? []).filter((e) => e.type === "event");
      const sounding = events.filter((e) => e.midiPitches?.length);
      sounding.forEach((event, i) => {
        const measures = event.milliseconds / event.millisecondsPerMeasure;
        const nextEvent = events.find((e) => e.milliseconds > event.milliseconds);
        const endMs = nextEvent?.milliseconds ?? event.milliseconds + (event.midiPitches?.[0]?.duration ?? 0.25) * event.millisecondsPerMeasure;
        const elements = (event.elements ?? []).flat();
        this.#notes.push({
          index: i,
          measure: Math.floor(measures + 1e-6),
          beat: Math.round(measures * this.#beatsPerMeasure * 1000) / 1000,
          beats: Math.round(((endMs - event.milliseconds) / event.millisecondsPerMeasure) * this.#beatsPerMeasure * 1000) / 1000,
          pitches: (event.midiPitches ?? []).map((p) => p.pitch),
          elements,
        });
      });
      // Measures, by the timing of what's in them (rests included), so anchors match the music.
      for (const event of events) {
        const measure = Math.floor(event.milliseconds / event.millisecondsPerMeasure + 1e-6);
        const list = this.#measureElements.get(measure) ?? [];
        list.push(...(event.elements ?? []).flat());
        this.#measureElements.set(measure, list);
      }
      // abcjs numbers measures per line in click classes; remember where each line starts.
      const starts: number[] = [];
      for (const [measure, elements] of [...this.#measureElements].sort((a, b) => a[0] - b[0])) {
        const line = Number(/abcjs-l(\d+)/.exec(elements[0]?.getAttribute("class") ?? "")?.[1] ?? 0);
        if (starts[line] === undefined) starts[line] = measure;
      }
      this.#lineStarts = starts.map((start) => start ?? 0);
    }
  }

  const definitions: [string, CustomElementConstructor][] = [
    ["lab-play-button", PlayButton],
    ["lab-tempo", Tempo],
    ["lab-slider", Slider],
    ["lab-beats", Beats],
    ["lab-pads", Pads],
    ["lab-keyboard", Keyboard],
    ["lab-fretboard", Fretboard],
    ["lab-staff", Staff],
    ["lab-score", Score],
    ["lab-tuner", Tuner],
  ];
  for (const [name, constructor] of definitions) {
    if (!customElements.get(name)) customElements.define(name, constructor);
  }
}
