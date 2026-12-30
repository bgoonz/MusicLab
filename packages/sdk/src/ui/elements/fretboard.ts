import { Note } from "tonal";
import type { Instrument, Pitch } from "../../sound/sound";
import {
  LabElement,
  numberAttr,
  toMidi,
  pitchClassOnly,
  emit,
  arrowKeys,
  scrollCue,
  onTap,
  MARKS,
  nameLabel,
  type Deps,
  type Mark,
} from "./shared";

interface Position {
  string: number;
  fret: number;
  label?: string | number;
}

/** The <lab-fretboard> element, given the SDK services it uses. */
export function fretboard({ sound }: Pick<Deps, "sound">) {
  // ---------- <lab-fretboard tuning="E2 A2 D3 G3 B3 E4" frets="12" starts="0 0 0 0 0 0" sound instrument="nylon-guitar" labels names key strings> ----------
  class Fretboard extends LabElement {
    #tuning: number[] = [];
    /** The fret each string starts at (a banjo's short fifth string starts at 5); 0 for most. */
    #starts: number[] = [];
    /** The sounding MIDI note at a string and fret, or null where the string doesn't reach. */
    #midiAt(string: number, fret: number) {
      const start = this.#starts[string] ?? 0;
      return fret < start ? null : this.#tuning[string]! + fret - start;
    }
    protected subscribe() {
      this.cleanups.push(scrollCue(this));
    }
    protected build() {
      this.#tuning = (this.getAttribute("tuning") ?? "E2 A2 D3 G3 B3 E4")
        .split(/\s+/)
        .map((n) => toMidi(n))
        .filter((m): m is number => m !== null);
      const frets = Math.max(
        1,
        Math.min(24, Math.floor(numberAttr(this, "frets", 12))),
      );
      const starts = (this.getAttribute("starts") ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .map(Number);
      this.#starts = this.#tuning.map((_, s) =>
        Math.max(0, Math.min(frets - 1, Math.floor(starts[s] ?? 0) || 0)),
      );
      const columns = `48px repeat(${frets}, 1fr)`;
      // Wide enough for a finger per fret; narrower screens scroll the neck sideways.
      this.style.setProperty("--neck-width", `${48 + frets * 40}px`);
      const showLabels = this.hasAttribute("labels");
      // Only the open strings' names, at the nut, so a beginner finds the A string.
      const showStrings = this.hasAttribute("strings");
      // Inlays on the neck itself, like a real guitar: one dot at 3, 5, 7, 9, 15…, two at 12 and 24.
      // They sit between strings (equal rows inside 4px of padding, whatever a phone or tool makes them)
      // and under the buttons.
      const strings = this.#tuning.length;
      const between = (row: number) =>
        `calc(4px + (100% - 8px) * ${(row / strings).toFixed(4)})`;
      const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
      let html = `<div class="lab-frets" style="grid-template-columns:${columns}">`;
      for (const f of INLAYS.filter((f) => f <= frets)) {
        const left = `calc(48px + (100% - 48px) * ${((f - 0.5) / frets).toFixed(4)})`;
        const rows =
          f % 12 === 0
            ? [Math.round(strings / 3), strings - Math.round(strings / 3)]
            : [strings / 2];
        for (const row of rows)
          html += `<i class="lab-inlay" aria-hidden="true" style="left:${left};top:${Number.isInteger(row) ? between(row) : "50%"}"></i>`;
      }
      // Highest string on top, the way players see the neck.
      for (let s = this.#tuning.length - 1; s >= 0; s--) {
        const open = this.#tuning[s]!;
        const thickness = 1 + (this.#tuning.length - 1 - s) * 0.4;
        const start = this.#starts[s]!;
        for (let f = 0; f <= frets; f++) {
          // A string that starts up the neck (a banjo's fifth string) has nothing below its start.
          if (f < start) {
            html +=
              '<span class="lab-fret lab-fret-none" aria-hidden="true"></span>';
            continue;
          }
          const name = Note.fromMidi(open + f - start);
          // Players number strings from the highest (1) to the lowest. The note is only named when the
          // board shows note names, so a quiz's marked position doesn't give the answer away.
          const named = showLabels || (showStrings && f === start);
          const label = `String ${this.#tuning.length - s}, ${f === start ? "open" : `fret ${f}`}${named ? `, ${nameLabel(this, name, true)}` : ""}`;
          html += `<button type="button" class="lab-fret${f === start ? " open" : ""}" style="--string:${thickness}px" data-string="${s}" data-fret="${f}" aria-label="${label}"><span>${named ? nameLabel(this, name, false) : ""}</span></button>`;
        }
      }
      html += `</div><div class="lab-inlays" aria-hidden="true" style="grid-template-columns:${columns}">`;
      // Fret numbers under the inlayed frets, so positions are easy to name.
      for (let f = 0; f <= frets; f++)
        html += `<i>${INLAYS.includes(f) ? f : ""}</i>`;
      this.innerHTML = `${html}</div>`;
      const play = (cell: HTMLElement) => {
        const string = Number(cell.dataset.string);
        const fret = Number(cell.dataset.fret);
        const midi = this.#midiAt(string, fret)!;
        if (this.hasAttribute("sound"))
          sound.note(midi, "4n", sound.pressTime(), {
            instrument: (this.getAttribute("instrument") ??
              "nylon-guitar") as Instrument,
          });
        emit(this, "note", {
          string,
          fret,
          midi,
          note: Note.fromMidi(midi),
          pitchClass: Note.pitchClass(Note.fromMidi(midi)),
        });
      };
      onTap(this, (event) => {
        const cell = (event.target as HTMLElement).closest<HTMLElement>(
          ".lab-fret",
        );
        if (!cell || !this.contains(cell)) return;
        cell.classList.add("pressed");
        if (event.type === "pointerup")
          window.setTimeout(() => cell.classList.remove("pressed"), 120);
        else
          window.addEventListener(
            "pointerup",
            () => cell.classList.remove("pressed"),
            { once: true },
          );
        play(cell);
      });
      // Left/Right along the string, Up/Down to the next higher or lower string (as drawn).
      const grid = this.querySelector<HTMLElement>(".lab-frets")!;
      grid.setAttribute("role", "group");
      grid.setAttribute(
        "aria-label",
        "Fretboard. Arrow keys move along a string and across strings, Enter or Space plays.",
      );
      const cellAt = (string: number, fret: number) =>
        this.querySelector<HTMLElement>(
          `.lab-fret[data-string="${string}"][data-fret="${fret}"]`,
        );
      arrowKeys(grid, ".lab-fret", {
        play,
        move: (cell, pressed) => {
          const s = Number(cell.dataset.string);
          const f = Number(cell.dataset.fret);
          if (pressed === "ArrowRight")
            return cellAt(s, Math.min(frets, f + 1));
          if (pressed === "ArrowLeft")
            return cellAt(s, Math.max(this.#starts[s] ?? 0, f - 1));
          if (pressed === "ArrowUp")
            return cellAt(Math.min(this.#tuning.length - 1, s + 1), f);
          if (pressed === "ArrowDown") return cellAt(Math.max(0, s - 1), f);
          if (pressed === "Home") return cellAt(s, this.#starts[s] ?? 0);
          if (pressed === "End") return cellAt(s, frets);
          return null;
        },
      });
    }
    /**
     * Mark positions: { string, fret } (string 0 = lowest), a note with octave ("A3": exact
     * pitch), a pitch class ("A": every A) or a list of these. A position's `label` is shown in its
     * dot until the mark is cleared, e.g. the finger that holds it.
     */
    mark(
      target: Position | Pitch | (Position | Pitch)[],
      mark: Mark = "active",
    ) {
      for (const item of Array.isArray(target) ? target : [target]) {
        const chroma = typeof item === "object" ? null : pitchClassOnly(item);
        const midi =
          typeof item === "object" || chroma !== null ? null : toMidi(item);
        this.querySelectorAll<HTMLElement>(".lab-fret").forEach((cell) => {
          const s = Number(cell.dataset.string);
          const f = Number(cell.dataset.fret);
          const m = this.#midiAt(s, f) ?? -1;
          const hit =
            typeof item === "object"
              ? item.string === s && item.fret === f
              : chroma !== null
                ? m % 12 === chroma
                : m === midi;
          if (!hit) return;
          cell.classList.add(mark);
          if (typeof item === "object" && item.label !== undefined) {
            const dot = cell.querySelector("span")!;
            dot.dataset.name ??= dot.textContent;
            dot.textContent = String(item.label);
          }
        });
      }
      // On a neck wider than the screen, bring the marked position(s) into view, but only when they are
      // (nearly) out of it: panning on every note makes the neck slide under the eyes, like a hand that
      // never settles. A chord counts as one position (its frets' middle).
      // Only for one position or a chord's positions: every A on the neck, or a scale, isn't one place.
      const items = Array.isArray(target) ? target : [target];
      const marked = [
        ...this.querySelectorAll<HTMLElement>(`.lab-fret.${mark}`),
      ];
      const onePlace =
        marked.length === 1 ||
        (items.length <= 6 && items.every((item) => typeof item === "object"));
      if (marked.length && onePlace && this.scrollWidth > this.clientWidth) {
        const host = this.getBoundingClientRect();
        const boxes = marked.map((cell) => cell.getBoundingClientRect());
        const lo = Math.min(...boxes.map((b) => b.left)) - host.left;
        const hi = Math.max(...boxes.map((b) => b.right)) - host.left;
        const margin = 24;
        if (lo < 48 + margin || hi > this.clientWidth - margin) {
          const left = this.scrollLeft + (lo + hi) / 2 - this.clientWidth / 2;
          const still = window.matchMedia?.(
            "(prefers-reduced-motion: reduce)",
          ).matches;
          this.scrollTo({
            left: Math.max(0, left),
            behavior: still ? "auto" : "smooth",
          });
        }
      }
    }
    clear(mark?: Mark) {
      this.querySelectorAll(".lab-fret").forEach((cell) => {
        cell.classList.remove(...(mark ? [mark] : MARKS));
        const dot = cell.querySelector("span");
        if (
          dot?.dataset.name === undefined ||
          MARKS.some((m) => cell.classList.contains(m))
        )
          return;
        dot.textContent = dot.dataset.name;
        delete dot.dataset.name;
      });
    }
  }
  return Fretboard;
}
