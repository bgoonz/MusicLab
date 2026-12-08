import { Note } from "tonal";
import type { Instrument, Pitch } from "../../sound";
import { LabElement, numberAttr, toMidi, pitchClassOnly, emit, arrowKeys, MARKS, nameLabel, type Deps, type Mark } from "./shared";

/** The <lab-keyboard> element, given the SDK services it uses. */
export function keyboard({ sound, midi }: Pick<Deps, "sound" | "midi">) {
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
        const label = labels === "all" ? nameLabel(this, name, false) : labels === "c" && m % 12 === 0 ? nameLabel(this, name, true) : "";
        html += `<button type="button" class="lab-key white" data-midi="${m}" aria-label="${name}">${label}</button>`;
      }
      for (let m = from; m <= to; m++) {
        if (![1, 3, 6, 8, 10].includes(m % 12)) continue;
        const leftWhite = whites.indexOf(m - 1);
        if (leftWhite < 0) continue;
        const name = Note.fromMidi(m);
        const label = labels === "all" ? nameLabel(this, name, false) : "";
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
  return Keyboard;
}
