import { LabElement, numberAttr, emit, escapeHtml, type Deps } from "../shared";
import { playWords } from "../../parts/model";

const PLAY_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>';
const STOP_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

/** The <lab-play-button> element, given the SDK services it uses. */
export function playButton({ clock, sound }: Pick<Deps, "clock" | "sound">) {
  // ---------- <lab-play-button clock> ----------
  class PlayButton extends LabElement {
    #button!: HTMLButtonElement;
    #playing = false;
    /** The count-in beat showing in the button (1-based), or null. */
    #count: number | null = null;
    /** Play was pressed and is waiting for sounds to load (the clock's "loading"). */
    #loading = false;
    /** What the button shows now, as #render last wrote it. */
    #shown = "";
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
          // Stop silences the music at once, whatever the tool does next: a note already ringing or asked
          // for ahead of time never outlives the press (the clock's own Stop does the same). Not Record,
          // which may stop while something else plays on. Drones are the tool's to stop.
          if (this.playing && this.getAttribute("kind") !== "record")
            sound.cancelScheduled();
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
        this.#loading = false;
        this.playing = clock.running;
      };
      const loading = () => {
        this.#loading = true;
        this.#render();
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
        clock.on("loading", loading),
        counting,
      );
      sync();
    }
    static get observedAttributes() {
      return ["kind", "words", "play-label", "stop-label", "label"];
    }
    attributeChangedCallback() {
      this.#render();
    }
    #render() {
      if (!this.#button) return;
      // kind="play" | "start" | "record" (U3): the standard's words, Play/Start/Record then Stop, shown
      // beside the icon. `words` shows the label beside the icon with any kind (or none).
      const kind = playWords(this.getAttribute("kind"));
      const words = !!kind || this.hasAttribute("words");
      // play-label / stop-label name each state ("Start drone" / "Stop drone"); label names both.
      const named =
        this.getAttribute(this.#playing ? "stop-label" : "play-label") ??
        this.getAttribute("label") ??
        (kind
          ? this.#playing
            ? kind.stop
            : kind.play
          : this.#playing
            ? "Stop"
            : "Play");
      // Waiting for sounds: a turning ring where the icon was, and a press still stops.
      const label = this.#loading ? "Loading sounds…" : named;
      const icon = this.#loading
        ? '<span class="lab-play-loading" aria-hidden="true"></span>'
        : this.#playing && this.#count !== null
          ? `<span class="lab-play-count" aria-hidden="true">${this.#count}</span>`
          : this.#playing
            ? STOP_ICON
            : PLAY_ICON;
      // With words, the words stay what a press does (a press while loading stops), so the button
      // keeps its size.
      const text = this.#loading
        ? (this.getAttribute("stop-label") ??
          this.getAttribute("label") ??
          kind?.stop ??
          "Stop")
        : named;
      const shown = words
        ? `${icon}<span class="lab-play-text" aria-hidden="true">${escapeHtml(text)}</span>`
        : icon;
      // Written only when it changes: a tool may set `playing` ten times a second while it plays, and Safari
      // sends no click when what was pressed on is replaced before the button is let go. What does change
      // under a finger (the count-in) takes no presses itself (pointer-events in styles.ts).
      if (shown !== this.#shown) {
        this.#shown = shown;
        this.#button.innerHTML = shown;
      }
      this.#button.classList.toggle("lab-play-words", words);
      this.#button.classList.toggle(
        "counting",
        this.#playing && this.#count !== null,
      );
      // The label already says what a press does ("Stop"), so no aria-pressed: a toggle state on top
      // of a changing label reads as "Stop, pressed" (WAI-ARIA warns against using both).
      this.#button.setAttribute("aria-label", label);
      this.#button.title = `${label} (K)`;
      this.#button.classList.toggle("loading", this.#loading);
      if (this.#loading) this.#button.setAttribute("aria-busy", "true");
      else this.#button.removeAttribute("aria-busy");
      this.#button.dataset.playing = String(this.#playing);
    }
  }
  return PlayButton;
}
