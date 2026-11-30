import { Note } from "tonal";
import type { Clock } from "../clock";
import { centsFrom } from "../input/analysis";
import type { Mic } from "../input/mic";
import type { Midi } from "../input/midi";
import type { Notation } from "../notation";
import type { Parts } from "../parts";
import type { Instrument, Pitch, Sound } from "../sound";

interface Deps {
  clock: Clock;
  sound: Sound;
  notation: Notation;
  mic: Mic;
  midi: Midi;
  parts: Parts;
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

export function defineComponents({ clock, sound, notation, mic, midi, parts }: Deps) {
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
      const label = this.getAttribute("label") ?? (this.#playing ? "Stop" : "Play");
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
      this.addEventListener("pointerdown", (event) => {
        const key = (event.target as HTMLElement).closest<HTMLElement>(".lab-key");
        if (!key || !this.contains(key)) return;
        const midi = Number(key.dataset.midi);
        key.classList.add("pressed");
        const release = () => key.classList.remove("pressed");
        window.addEventListener("pointerup", release, { once: true });
        if (this.hasAttribute("sound")) sound.note(midi, "4n", undefined, { instrument: (this.getAttribute("instrument") ?? "piano") as Instrument });
        emit(this, "note", { midi, note: Note.fromMidi(midi), pitchClass: Note.pitchClass(Note.fromMidi(midi)), source: "pointer" });
      });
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
    protected build() {
      this.#tuning = (this.getAttribute("tuning") ?? "E2 A2 D3 G3 B3 E4").split(/\s+/).map((n) => toMidi(n)).filter((m): m is number => m !== null);
      const frets = Math.max(1, Math.min(24, Math.floor(numberAttr(this, "frets", 12))));
      const columns = `48px repeat(${frets}, 1fr)`;
      // Wide enough for a finger per fret; narrower screens scroll the neck sideways.
      this.style.setProperty("--neck-width", `${48 + frets * 40}px`);
      const showLabels = this.hasAttribute("labels");
      let html = `<div class="lab-frets" style="grid-template-columns:${columns}">`;
      // Highest string on top, the way players see the neck.
      for (let s = this.#tuning.length - 1; s >= 0; s--) {
        const open = this.#tuning[s]!;
        const thickness = 1 + (this.#tuning.length - 1 - s) * 0.4;
        for (let f = 0; f <= frets; f++) {
          const name = Note.fromMidi(open + f);
          html += `<button type="button" class="lab-fret${f === 0 ? " open" : ""}" style="--string:${thickness}px" data-string="${s}" data-fret="${f}" aria-label="String ${s + 1} fret ${f} (${name})"><span>${showLabels ? Note.pitchClass(name) : ""}</span></button>`;
        }
      }
      html += `</div><div class="lab-inlays" style="grid-template-columns:${columns}">`;
      for (let f = 0; f <= frets; f++) html += `<i>${[3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(f) ? (f % 12 === 0 ? "••" : "•") : ""}</i>`;
      this.innerHTML = `${html}</div>`;
      this.addEventListener("pointerdown", (event) => {
        const cell = (event.target as HTMLElement).closest<HTMLElement>(".lab-fret");
        if (!cell || !this.contains(cell)) return;
        const string = Number(cell.dataset.string);
        const fret = Number(cell.dataset.fret);
        const midi = this.#tuning[string]! + fret;
        cell.classList.add("pressed");
        window.addEventListener("pointerup", () => cell.classList.remove("pressed"), { once: true });
        if (this.hasAttribute("sound")) sound.note(midi, "4n", undefined, { instrument: (this.getAttribute("instrument") ?? "nylon-guitar") as Instrument });
        emit(this, "note", { string, fret, midi, note: Note.fromMidi(midi), pitchClass: Note.pitchClass(Note.fromMidi(midi)) });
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
        mic.start().catch((error: Error) => { this.querySelector(".lab-tuner-status")!.textContent = error.message; });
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
  /** A note, chord or rest in a `<lab-staff>`, in the order written. */
  interface ScoreEvent {
    index: number;
    /** Bar from 0. */
    bar: number;
    /** Where it starts in its bar, 0–1. */
    at: number;
    /** How long it lasts, as a fraction of a bar. */
    length: number;
    rest: boolean;
  }
  interface ScoreBox { line: number; left: number; top: number; width: number; height: number }

  class Staff extends LabElement {
    static observedAttributes = ["notes", "clef", "key", "abc", "meter", "scale"];
    #renderId = 0;
    #events: ScoreEvent[] = [];
    #elements: Element[][] = [];
    #boxes: ScoreBox[] = [];
    #bars = 0;
    #marks = new Map<number, Mark>();
    #playhead: SVGRectElement | null = null;
    #frame = 0;
    #ready: Promise<void> = Promise.resolve();
    protected build() { this.#redraw(); }
    attributeChangedCallback() { if (this.built) this.#redraw(); }
    #redraw() {
      const drawing = this.#render();
      this.#ready = drawing.catch(() => {});
      void drawing;
    }
    protected subscribe() {
      if (!this.hasAttribute("follow")) return;
      const follow = () => {
        cancelAnimationFrame(this.#frame);
        const tick = () => {
          const heard = clock.barsHeard();
          if (heard === null) return this.playhead(null);
          const position = heard - numberAttr(this, "follow", 0);
          this.playhead(position < 0 || !this.#bars ? null : position % this.#bars);
          this.#frame = requestAnimationFrame(tick);
        };
        tick();
      };
      if (clock.running) follow();
      this.cleanups.push(
        clock.on("start", follow),
        clock.on("stop", () => { cancelAnimationFrame(this.#frame); this.playhead(null); }),
        () => cancelAnimationFrame(this.#frame),
      );
    }
    /** Show notes: items are "E4", "C4+E4+G4" (a chord), "|" (bar line) or "z" (rest). */
    show(notes: string | string[]) {
      this.setAttribute("notes", Array.isArray(notes) ? notes.join(" ") : notes);
    }
    /** Resolves once the latest notes are drawn, so `events` and `mark()` refer to them. */
    get ready(): Promise<void> { return this.#ready; }
    /** Every note, chord and rest drawn, in order: { index, bar, at, length, rest }. */
    get events(): ScoreEvent[] { return this.#events.map((event) => ({ ...event })); }
    /** How many bars are drawn. */
    get bars(): number { return this.#bars; }
    /** Color notes by index (from `events`): "good", "bad", "active" or "hint". Marks stay until cleared or redrawn. */
    mark(indexes: number | number[], mark: Mark = "active") {
      for (const index of Array.isArray(indexes) ? indexes : [indexes]) {
        if (!this.#elements[index]) continue;
        this.#marks.set(index, mark);
        this.#paint(index);
      }
    }
    /** Color every note in a bar. */
    markBar(bar: number, mark: Mark = "active") {
      this.mark(this.#events.filter((event) => event.bar === bar && !event.rest).map((event) => event.index), mark);
    }
    /** Take marks off: all of them, or only one kind. */
    clear(mark?: Mark) {
      for (const [index, kind] of [...this.#marks]) {
        if (mark && kind !== mark) continue;
        this.#marks.delete(index);
        this.#paint(index);
      }
    }
    /** Put the playhead at a position in bars from the start (1.5 is halfway through bar 1); null hides it. */
    playhead(position: number | null) {
      const head = this.#playhead;
      if (!head) return;
      const spot = position === null || !Number.isFinite(position) ? null : this.#spotAt(position);
      if (!spot) { head.style.display = "none"; return; }
      head.style.display = "";
      head.setAttribute("x", String(spot.x - 1.5));
      head.setAttribute("y", String(spot.top));
      head.setAttribute("height", String(spot.height));
    }
    #paint(index: number) {
      const mark = this.#marks.get(index);
      for (const element of this.#elements[index] ?? []) {
        element.classList.remove(...MARKS.map((kind) => `lab-mark-${kind}`));
        if (mark) element.classList.add(`lab-mark-${mark}`);
      }
    }
    /** Where the playhead goes: between one note's left edge and the next, on the first note's line. */
    #spotAt(position: number): { x: number; top: number; height: number } | null {
      const starts = this.#events.map((event) => event.bar + event.at);
      let index = -1;
      for (let i = 0; i < starts.length; i++) if (starts[i]! <= position + 1e-9) index = i;
      if (index < 0) return null;
      const event = this.#events[index]!, box = this.#boxes[index]!;
      if (position > event.bar + event.at + event.length + 1e-9 && index === this.#events.length - 1) return null;
      const next = this.#boxes[index + 1];
      const span = Math.max(1e-9, (starts[index + 1] ?? event.bar + event.at + event.length) - starts[index]!);
      const fraction = Math.min(1, (position - starts[index]!) / span);
      const toX = next && next.line === box.line ? next.left : box.left + box.width + 12;
      return { x: box.left + fraction * (toX - box.left), top: box.top, height: box.height };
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
      let tunes: unknown;
      try {
        tunes = await notation.render(target, abc, { scale, staffwidth: Math.max(80, Math.round(width / scale) - 20) });
      } catch (error) {
        target.remove();
        throw error;
      }
      if (id !== this.#renderId) {
        target.remove();
        return;
      }
      for (const child of [...this.children]) if (child !== target) child.remove();
      this.#index((tunes as unknown[])?.[0], target);
      this.dispatchEvent(new CustomEvent("render"));
    }
    /** Read the drawn notes' timing and positions from abcjs. */
    #index(tune: unknown, target: HTMLElement) {
      this.#events = [];
      this.#elements = [];
      this.#boxes = [];
      this.#marks.clear();
      this.#bars = 0;
      this.#playhead = null;
      type Timing = { type: string; milliseconds: number; millisecondsPerMeasure: number; measureNumber?: number; measureStart?: boolean; elements?: Element[][]; left?: number; top?: number; width?: number; height?: number; line?: number };
      const visual = tune as { setTiming?: (bpm: number) => void; noteTimings?: Timing[] } | undefined;
      const svg = target.querySelector("svg");
      if (!visual?.setTiming || !svg) return;
      try { visual.setTiming(60); } catch { return; }
      const timings = (visual.noteTimings ?? []).filter((t) => t.type === "event" || t.type === "end");
      const perBar = timings[0]?.millisecondsPerMeasure || 1;
      const barStarts = new Map<number, number>();
      for (const t of timings) if (t.type === "event" && t.measureStart && t.measureNumber !== undefined) barStarts.set(t.measureNumber, t.milliseconds);
      timings.forEach((t, i) => {
        if (t.type !== "event") return;
        const bar = t.measureNumber ?? Math.floor(t.milliseconds / perBar);
        const barStart = barStarts.get(bar) ?? bar * perBar;
        const end = timings[i + 1]?.milliseconds ?? t.milliseconds;
        const elements = (t.elements ?? []).flat();
        this.#events.push({
          index: this.#events.length,
          bar,
          at: Number(((t.milliseconds - barStart) / perBar).toFixed(6)),
          length: Number(((end - t.milliseconds) / perBar).toFixed(6)),
          rest: elements.length > 0 && elements.every((element) => element.classList.contains("abcjs-rest")),
        });
        this.#elements.push(elements);
        this.#boxes.push({ line: t.line ?? 0, left: t.left ?? 0, top: t.top ?? 0, width: t.width ?? 0, height: t.height ?? 0 });
        this.#bars = Math.max(this.#bars, bar + 1);
      });
      const head = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      head.setAttribute("class", "lab-staff-playhead");
      head.setAttribute("width", "3");
      head.setAttribute("rx", "1.5");
      head.style.display = "none";
      svg.append(head);
      this.#playhead = head;
    }
  }

  // ---------- <lab-mixer parts="chords, bass, drums" at="bar"> ----------
  // A row per backing part: mute, solo and volume. Without "parts" it lists every part in use.
  class Mixer extends LabElement {
    #names: string[] = [];
    #partNames() {
      const list = (this.getAttribute("parts") ?? "").split(/[\s,]+/).filter(Boolean);
      return list.length ? list : parts.names();
    }
    protected build() {
      const declared = (this.getAttribute("parts") ?? "").split(/[\s,]+/).filter(Boolean);
      if (declared.length) parts.define(...declared);
      this.#render();
    }
    protected subscribe() {
      this.cleanups.push(parts.onChange(() => this.#sync()));
      this.#sync();
    }
    #render() {
      this.#names = this.#partNames();
      this.innerHTML = this.#names.map((name, i) => `
        <div class="lab-mixer-row" data-part="${escapeHtml(name)}">
          <span class="lab-mixer-name">${escapeHtml(name.charAt(0).toUpperCase() + name.slice(1))}</span>
          <button type="button" class="lab-mixer-mute" aria-pressed="false" aria-label="Mute ${escapeHtml(name)}">M</button>
          <button type="button" class="lab-mixer-solo" aria-pressed="false" aria-label="Solo ${escapeHtml(name)}">S</button>
          <input type="range" min="0" max="100" step="1" aria-label="${escapeHtml(name)} volume" data-index="${i}" />
        </div>`).join("");
      for (const row of this.querySelectorAll<HTMLElement>(".lab-mixer-row")) {
        const name = this.#names[Number(row.querySelector("input")!.dataset.index)]!;
        row.querySelector(".lab-mixer-mute")!.addEventListener("click", () => this.#set(name, { mute: !parts.get(name).mute }));
        row.querySelector(".lab-mixer-solo")!.addEventListener("click", () => this.#set(name, { solo: !parts.get(name).solo }));
        row.querySelector("input")!.addEventListener("input", (event) => this.#set(name, { volume: Number((event.target as HTMLInputElement).value) / 100 }));
      }
      this.#sync();
    }
    #set(name: string, change: { mute?: boolean; solo?: boolean; volume?: number }) {
      parts.set(name, change, { at: this.getAttribute("at") === "bar" ? "bar" : "now" });
      emit(this, "change", { part: name, ...parts.get(name) });
    }
    #sync() {
      if (!this.hasAttribute("parts") && this.#names.join("\n") !== parts.names().join("\n")) return this.#render();
      for (const row of this.querySelectorAll<HTMLElement>(".lab-mixer-row")) {
        const input = row.querySelector("input")!;
        const state = parts.get(this.#names[Number(input.dataset.index)]!);
        row.querySelector(".lab-mixer-mute")!.setAttribute("aria-pressed", String(state.mute));
        row.querySelector(".lab-mixer-solo")!.setAttribute("aria-pressed", String(state.solo));
        if (document.activeElement !== input) input.value = String(Math.round(state.volume * 100));
        row.classList.toggle("silent", state.mute);
      }
    }
  }

  const definitions: [string, CustomElementConstructor][] = [
    ["lab-mixer", Mixer],
    ["lab-play-button", PlayButton],
    ["lab-tempo", Tempo],
    ["lab-slider", Slider],
    ["lab-beats", Beats],
    ["lab-pads", Pads],
    ["lab-keyboard", Keyboard],
    ["lab-fretboard", Fretboard],
    ["lab-staff", Staff],
    ["lab-tuner", Tuner],
  ];
  for (const [name, constructor] of definitions) {
    if (!customElements.get(name)) customElements.define(name, constructor);
  }
}
