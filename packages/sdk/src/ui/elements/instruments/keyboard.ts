import { Note } from "tonal";
import type { Instrument, Pitch } from "../../../sound/sound";
import {
  computerKeys,
  codesFor,
  startingC,
  OCTAVE_DOWN,
  OCTAVE_UP,
} from "../../keys/computer-keys";
import {
  LabElement,
  numberAttr,
  toMidi,
  pitchClassOnly,
  emit,
  arrowKeys,
  MARKS,
  nameLabel,
  type Deps,
  type Mark,
} from "../shared";

/** The <lab-keyboard> element, given the SDK services it uses. */
export function keyboard({ sound, midi }: Pick<Deps, "sound" | "midi">) {
  // ---------- <lab-keyboard from="C4" to="B5" sound instrument="piano" labels="c|all|none" midi computer-keys="off"> ----------
  class Keyboard extends LabElement {
    static observedAttributes = [
      "from",
      "to",
      "octaves",
      "labels",
      "names",
      "key",
      "middle-c",
    ];
    /** White keys narrower than this show a window of the keyboard with octave buttons instead. */
    static MIN_KEY = 32;
    #whites: number[] = [];
    #start = 0;
    #shown = 0;
    #from = 60;
    #to = 71;
    /** Each held note's sources (a finger, a computer key, a MIDI key), so it stays lit until all let go. */
    #holds = new Map<number, number>();
    /** Release functions of notes held from computer keys. */
    #releases = new Map<number, () => void>();
    #base = 60;
    /** The C the computer keyboard's A key plays (Z and X move it by an octave, bringing the window along). */
    get computerBase() {
      return this.#base;
    }
    set computerBase(c: number) {
      this.#base = c;
      this.#reveal(Math.max(this.#from, c));
    }
    get range() {
      return { from: this.#from, to: this.#to };
    }
    /** MIDI numbers of the keys held down right now (mouse, finger, computer key or MIDI), low to high. */
    get held(): number[] {
      return [...this.#holds.keys()].sort((a, b) => a - b);
    }
    #press(midi: number) {
      this.#holds.set(midi, (this.#holds.get(midi) ?? 0) + 1);
      this.querySelector(`.lab-key[data-midi="${midi}"]`)?.classList.add(
        "pressed",
      );
    }
    #lift(midi: number) {
      const count = (this.#holds.get(midi) ?? 0) - 1;
      if (count > 0) {
        this.#holds.set(midi, count);
        return;
      }
      this.#holds.delete(midi);
      this.querySelector(`.lab-key[data-midi="${midi}"]`)?.classList.remove(
        "pressed",
      );
    }
    #detail(midi: number, source: "pointer" | "midi" | "keys") {
      const note = Note.fromMidi(midi);
      return { midi, note, pitchClass: Note.pitchClass(note), source };
    }
    #instrument() {
      return (this.getAttribute("instrument") ?? "piano") as Instrument;
    }
    /** A computer key went down or up (computer-keys.ts calls this): exactly a held key. */
    computerKey(midi: number, down: boolean) {
      if (down) {
        this.#press(midi);
        this.#reveal(midi);
        this.#releases.get(midi)?.();
        if (this.hasAttribute("sound"))
          this.#releases.set(
            midi,
            sound.hold(midi, { instrument: this.#instrument() }),
          );
        emit(this, "note", { ...this.#detail(midi, "keys"), velocity: 0.8 });
      } else {
        this.#lift(midi);
        this.#releases.get(midi)?.();
        this.#releases.delete(midi);
        emit(this, "note-off", this.#detail(midi, "keys"));
      }
    }
    /** Draw the computer-key letters and the octave line when this is the keyboard the keys play. */
    computerKeysChanged() {
      for (const letter of this.querySelectorAll(".lab-key-letter"))
        letter.remove();
      for (const key of this.querySelectorAll(".lab-key[aria-keyshortcuts]"))
        key.removeAttribute("aria-keyshortcuts");
      const row = this.querySelector<HTMLElement>(".lab-keys-typing");
      const playing = computerKeys.isActive(this);
      if (row) row.hidden = !playing || !computerKeys.hasKeyboard;
      if (!playing) return;
      for (const [midi, code] of codesFor(
        this.computerBase,
        this.#from,
        this.#to,
      )) {
        const key = this.querySelector<HTMLElement>(
          `.lab-key[data-midi="${midi}"]`,
        );
        if (!key) continue;
        const letter = computerKeys.letter(code);
        key.setAttribute("aria-keyshortcuts", letter);
        if (!computerKeys.showLetters) continue;
        const mark = document.createElement("span");
        mark.className = "lab-key-letter";
        mark.setAttribute("aria-hidden", "true");
        mark.textContent = letter;
        key.prepend(mark);
      }
      if (!row) return;
      const [octave, toggle] = [
        row.querySelector("output")!,
        row.querySelector("button")!,
      ];
      const top = Math.min(this.#to, this.computerBase + 17);
      octave.textContent = `${Note.fromMidi(Math.max(this.#from, this.computerBase))}–${Note.fromMidi(top)}`;
      row.querySelector(".lab-keys-octave")!.textContent =
        `${computerKeys.letter(OCTAVE_DOWN)} / ${computerKeys.letter(OCTAVE_UP)}`;
      toggle.textContent = computerKeys.letters
        ? "Hide letters"
        : "Show letters";
    }
    /** With the midi attribute, keys played on a MIDI keyboard light up and fire "note" events too. */
    protected subscribe() {
      // Fitting can show or hide the octave buttons, which changes the keyboard's own height: fit on the next
      // frame, not inside the resize notification, or the browser reports a ResizeObserver loop (a keyboard
      // hidden until a recording opens, in Loop a Passage, 20 December 2026).
      let frame = 0;
      const resize = new ResizeObserver(() => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          this.#fit();
        });
      });
      resize.observe(this);
      this.cleanups.push(() => {
        resize.disconnect();
        cancelAnimationFrame(frame);
        frame = 0;
      });
      this.cleanups.push(computerKeys.register(this));
      this.cleanups.push(() => {
        for (const release of this.#releases.values()) release();
        this.#releases.clear();
        this.#holds.clear();
        for (const key of this.querySelectorAll(".lab-key.pressed"))
          key.classList.remove("pressed");
      });
      if (!this.hasAttribute("midi")) return;
      this.cleanups.push(
        midi.onNote((played) => {
          if (played.type === "note-off") {
            if (!this.#holds.has(played.midi)) return;
            this.#lift(played.midi);
            emit(this, "note-off", {
              midi: played.midi,
              note: played.note,
              pitchClass: Note.pitchClass(played.note),
              source: "midi",
              time: played.time,
            });
            return;
          }
          this.#press(played.midi);
          if (this.hasAttribute("sound"))
            sound.note(played.midi, "4n", sound.pressTime(), {
              instrument: this.#instrument(),
              velocity: played.velocity,
            });
          emit(this, "note", {
            midi: played.midi,
            note: played.note,
            pitchClass: Note.pitchClass(played.note),
            source: "midi",
            time: played.time,
            velocity: played.velocity,
          });
        }),
      );
    }
    protected build() {
      this.addEventListener("click", (event) => {
        const shift = (event.target as HTMLElement).closest<HTMLElement>(
          "[data-shift]",
        );
        if (!shift || !this.contains(shift)) return;
        // Read out for these buttons only: the music moves the window too, bar after bar.
        const label = this.querySelector<HTMLElement>(".lab-keys-nav span")!;
        label.setAttribute("aria-live", "polite");
        this.#show(this.#start + Number(shift.dataset.shift));
        setTimeout(() => label.removeAttribute("aria-live"), 1000);
      });
      this.addEventListener("pointerdown", (event) => {
        const key = (event.target as HTMLElement).closest<HTMLElement>(
          ".lab-key",
        );
        if (!key || !this.contains(key)) return;
        const midi = Number(key.dataset.midi);
        this.#press(midi);
        // Only this finger's lift (or its cancelled touch) lets go of this key, not another finger's.
        const release = (up: PointerEvent) => {
          if (up.pointerId !== event.pointerId) return;
          window.removeEventListener("pointerup", release);
          window.removeEventListener("pointercancel", release);
          this.#lift(midi);
          emit(this, "note-off", this.#detail(midi, "pointer"));
        };
        window.addEventListener("pointerup", release);
        window.addEventListener("pointercancel", release);
        this.#play(key);
      });
      this.#draw();
    }
    /** Drawn afresh for the new range or labels: marks, held keys and, where it can, the octaves shown stay. */
    attributeChangedCallback(_name: string, old: string | null, now: string) {
      if (!this.built || old === now) return;
      const marks = [...this.querySelectorAll<HTMLElement>(".lab-key")].flatMap(
        (key) =>
          MARKS.filter((mark) => key.classList.contains(mark)).map(
            (mark) => [key.dataset.midi, mark] as const,
          ),
      );
      const left = this.#shown ? this.#whites[this.#start]! : null;
      this.#draw();
      const at = (midi: number | string | undefined) =>
        this.querySelector(`.lab-key[data-midi="${midi}"]`);
      for (const [midi, mark] of marks) at(midi)?.classList.add(mark);
      for (const midi of this.#holds.keys()) at(midi)?.classList.add("pressed");
      if (left !== null && this.#whites.includes(left))
        this.#show(this.#whites.indexOf(left));
    }
    #play(key: HTMLElement) {
      const midi = Number(key.dataset.midi);
      if (this.hasAttribute("sound"))
        sound.note(midi, "4n", sound.pressTime(), {
          instrument: this.#instrument(),
        });
      emit(this, "note", this.#detail(midi, "pointer"));
    }
    #draw() {
      const asked = toMidi(this.getAttribute("from") ?? "C4") ?? 60;
      const to = Math.max(
        asked,
        toMidi(this.getAttribute("to") ?? "") ??
          asked + 12 * Math.max(1, numberAttr(this, "octaves", 1)) - 1,
      );
      // A black key sits on the white key before it, so a range from F#3 is drawn from F3.
      const from = [1, 3, 6, 8, 10].includes(asked % 12) ? asked - 1 : asked;
      const labels = this.getAttribute("labels") ?? "c";
      if (!this.#whites.length || from !== this.#from || to !== this.#to)
        this.#base = startingC(from, to);
      this.#from = from;
      this.#to = to;
      this.#shown = 0;
      const whites: number[] = [];
      for (let m = from; m <= to; m++)
        if (![1, 3, 6, 8, 10].includes(m % 12)) whites.push(m);
      const width = 100 / whites.length;
      let html = '<div class="lab-keys">';
      for (const m of whites) {
        const name = Note.fromMidi(m);
        const label =
          labels === "all"
            ? nameLabel(this, name, false)
            : labels === "c" && m % 12 === 0
              ? nameLabel(this, name, true)
              : "";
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
          <span></span>
          <button type="button" data-shift="7" aria-label="Higher octave">Higher ›</button>
        </div>
        <div class="lab-keys-typing" hidden>
          <span>Computer keys play <output aria-live="polite"></output> · <span class="lab-keys-octave"></span> octave down / up</span>
          <button type="button" class="lab-keys-letters">Hide letters</button>
        </div>`;
      this.querySelector(".lab-keys-letters")!.addEventListener("click", () => {
        computerKeys.letters = !computerKeys.letters;
      });
      // Arrow keys step a semitone (Up/Down an octave), bringing the octave window along.
      const keyAt = (midi: number) =>
        this.querySelector<HTMLElement>(`.lab-key[data-midi="${midi}"]`);
      const keysView = this.querySelector<HTMLElement>(".lab-keys-view")!;
      keysView.setAttribute("role", "group");
      keysView.setAttribute(
        "aria-label",
        "Piano keys. Arrow keys move between notes, Enter or Space plays. The letter keys A to ' and W E T Y U O P play notes too; Z and X change octave.",
      );
      arrowKeys(keysView, ".lab-key", {
        play: (key) => this.#play(key),
        move: (key, pressed) => {
          const midi = Number(key.dataset.midi);
          const step = {
            ArrowRight: 1,
            ArrowLeft: -1,
            ArrowUp: 12,
            ArrowDown: -12,
          }[pressed];
          if (pressed === "Home") return keyAt(from);
          if (pressed === "End") return keyAt(to);
          return step ? keyAt(Math.max(from, Math.min(to, midi + step))) : null;
        },
        reveal: (key) => this.#reveal(Number(key.dataset.midi)),
      });
      // Tabbed to a key outside the window: the window comes to it, not the browser's own sideways scroll. A
      // finger's press is on a key in view already.
      keysView.addEventListener("focusin", (event) => {
        const key = (event.target as HTMLElement).closest<HTMLElement>(
          ".lab-key",
        );
        if (!key?.matches(":focus-visible")) return;
        this.#reveal(Number(key.dataset.midi));
        keysView.scrollLeft = 0;
      });
      // Start keyboard focus on middle C (or the lowest key) rather than wherever the DOM begins.
      const first = keyAt(60) ?? keyAt(from);
      if (first)
        for (const key of this.querySelectorAll<HTMLElement>(".lab-key"))
          key.tabIndex = key === first ? 0 : -1;
      this.#fit();
      this.computerKeysChanged();
    }
    /** Move the octave window (narrow screens) to show `midi`. */
    #reveal(midi: number) {
      if (this.#shown >= this.#whites.length) return;
      const white = this.#whites.findIndex((w) => w >= midi);
      const index = white < 0 ? this.#whites.length - 1 : white;
      if (index < this.#start || index >= this.#start + this.#shown)
        this.#show(index - (index % 7));
    }
    /** Fit the keys to the width: all of them when they fit, else a window of whole octaves (`fill`: of as many as fit). */
    #fit() {
      const view = this.querySelector<HTMLElement>(".lab-keys-view");
      const width = view?.clientWidth ?? 0;
      // Shown, hidden or resized: the computer keys may now belong to another keyboard.
      if (this.built) queueMicrotask(() => computerKeys.refresh());
      if (!view || !width || !this.#whites.length) return;
      const total = this.#whites.length;
      const fits = Math.floor(width / Keyboard.MIN_KEY);
      const shown =
        fits >= total
          ? total
          : Math.min(
              total,
              Math.max(
                7,
                this.hasAttribute("fill") ? fits : Math.floor(fits / 7) * 7,
              ),
            );
      if (shown === this.#shown) return;
      const first = this.#shown ? this.#start : null;
      this.#shown = shown;
      const keys = this.querySelector<HTMLElement>(".lab-keys")!;
      keys.style.width = `${(total / shown) * 100}%`;
      this.querySelector<HTMLElement>(".lab-keys-nav")!.hidden =
        shown === total;
      // Start on the octave around middle C when it is in range, else the middle of the range.
      const middleC = this.#whites.indexOf(60);
      this.#show(
        first ?? (middleC >= 0 ? middleC : Math.floor((total - shown) / 2)),
      );
    }
    #show(start: number) {
      const total = this.#whites.length;
      this.#start = Math.max(0, Math.min(total - this.#shown, start));
      const keys = this.querySelector<HTMLElement>(".lab-keys");
      if (keys)
        keys.style.transform = `translateX(${(-this.#start / total) * 100}%)`;
      const nav = this.querySelector<HTMLElement>(".lab-keys-nav");
      if (!nav) return;
      const [lower, label, higher] = [...nav.children] as HTMLElement[];
      (lower as HTMLButtonElement).disabled = this.#start === 0;
      (higher as HTMLButtonElement).disabled =
        this.#start + this.#shown >= total;
      label!.textContent = `${Note.fromMidi(this.#whites[this.#start]!)}–${Note.fromMidi(this.#whites[this.#start + this.#shown - 1]!)}`;
    }
    /** Mark keys: notes with octave ("E4"), pitch classes ("E" = every E) or MIDI numbers. */
    highlight(notes: Pitch | Pitch[], mark: Mark = "active") {
      for (const pitch of Array.isArray(notes) ? notes : [notes]) {
        const chroma = pitchClassOnly(pitch);
        const midi = chroma === null ? toMidi(pitch) : null;
        this.querySelectorAll<HTMLElement>(".lab-key").forEach((key) => {
          const m = Number(key.dataset.midi);
          if ((chroma !== null && m % 12 === chroma) || m === midi)
            key.classList.add(mark);
        });
        // A specific key outside the window: move the window to it.
        if (midi !== null) this.#reveal(midi);
      }
    }
    clear(mark?: Mark) {
      this.querySelectorAll(".lab-key").forEach((key) =>
        key.classList.remove(...(mark ? [mark] : MARKS)),
      );
    }
  }
  return Keyboard;
}
