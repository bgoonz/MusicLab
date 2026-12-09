import { LabElement, numberAttr, emit, type Deps } from "./shared";

const PLAY_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>';
const STOP_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

/** The <lab-play-button> element, given the SDK services it uses. */
export function playButton({ clock }: Pick<Deps, "clock">) {
  // ---------- <lab-play-button clock> ----------
  class PlayButton extends LabElement {
    #button!: HTMLButtonElement;
    #playing = false;
    /** The count-in beat showing in the button (1-based), or null. */
    #count: number | null = null;
    get playing() {
      return this.#playing;
    }
    set playing(value: boolean) {
      this.#playing = value;
      this.#render();
    }
    protected build() {
      // K starts and stops from anywhere in the tool (ui/keys.ts); Space too, where the tool doesn't tap with it.
      this.innerHTML =
        '<button type="button" class="lab-play" aria-keyshortcuts="K"></button>';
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
      const sync = () => {
        this.#count = null;
        this.playing = clock.running;
      };
      // The count-in, beat by beat, in place of the Stop icon: the button is where the eyes are.
      const counting = clock.onBeat(
        ({ beat, countingIn, ui }) =>
          ui(() => {
            const next = countingIn ? beat + 1 : null;
            if (next !== this.#count) {
              this.#count = next;
              this.#render();
            }
          }),
        { duringCountIn: true },
      );
      this.cleanups.push(
        clock.on("start", sync),
        clock.on("stop", sync),
        counting,
      );
      sync();
    }
    #render() {
      if (!this.#button) return;
      // play-label / stop-label name each state ("Start drone" / "Stop drone"); label names both.
      const label =
        this.getAttribute(this.#playing ? "stop-label" : "play-label") ??
        this.getAttribute("label") ??
        (this.#playing ? "Stop" : "Play");
      this.#button.innerHTML =
        this.#playing && this.#count !== null
          ? `<span class="lab-play-count" aria-hidden="true">${this.#count}</span>`
          : this.#playing
            ? STOP_ICON
            : PLAY_ICON;
      this.#button.classList.toggle(
        "counting",
        this.#playing && this.#count !== null,
      );
      // The label already says what a press does ("Stop"), so no aria-pressed: a toggle state on top
      // of a changing label reads as "Stop, pressed" (WAI-ARIA warns against using both).
      this.#button.setAttribute("aria-label", label);
      this.#button.title = `${label} (K)`;
      this.#button.dataset.playing = String(this.#playing);
    }
  }
  return PlayButton;
}
