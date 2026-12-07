import { LabElement, numberAttr, emit, type Deps } from "./shared";

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

/** The <lab-play-button> element, given the SDK services it uses. */
export function playButton({ clock }: Pick<Deps, "clock">) {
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
      // The label already says what a press does ("Stop"), so no aria-pressed: a toggle state on top
      // of a changing label reads as "Stop, pressed" (WAI-ARIA warns against using both).
      this.#button.setAttribute("aria-label", label);
      this.#button.dataset.playing = String(this.#playing);
    }
  }
  return PlayButton;
}
