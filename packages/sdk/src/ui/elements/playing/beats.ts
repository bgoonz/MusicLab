import { LabElement, emit, letGo, numberAttr, type Deps } from "../shared";

/** How loud a beat is: 2 accent, 1 normal, 0 silent. */
export type BeatLevel = 0 | 1 | 2;

const LEVEL_NAMES = ["silent", "normal", "accent"] as const;

/** A tap on an editable beat: normal → accent → silent → normal, as metronome apps cycle them. */
export function nextBeatLevel(level: BeatLevel): BeatLevel {
  return level === 1 ? 2 : level === 2 ? 0 : 1;
}

/** `levels` stretched or cut to `count` beats: new beats are normal, and beat 1 is an accent by default. */
export function fitBeatLevels(
  levels: readonly number[] | null | undefined,
  count: number,
): BeatLevel[] {
  return Array.from({ length: count }, (_, i) => {
    const level = levels?.[i];
    if (level === 0 || level === 1 || level === 2) return level;
    return i === 0 && !levels?.length ? 2 : 1;
  });
}

/** Levels from text, one character a beat: "X" or ">" accent, "x" or "." normal, "-" or "0" silent ("X.x-"). */
export function parseBeatLevels(text: string | null): BeatLevel[] | null {
  if (!text) return null;
  const levels = [...text.replace(/\s+/g, "")].map((char): BeatLevel | null =>
    char === "X" || char === ">" || char === "2"
      ? 2
      : char === "x" || char === "." || char === "1"
        ? 1
        : char === "-" || char === "0"
          ? 0
          : null,
  );
  return levels.every((level) => level !== null)
    ? (levels as BeatLevel[])
    : null;
}

/** The <lab-beats> element, given the SDK services it uses. */
export function beats({ clock }: Pick<Deps, "clock">) {
  // ---------- <lab-beats clock beats editable levels="X..."> ----------
  class Beats extends LabElement {
    static observedAttributes = ["beats", "levels", "editable"];
    #levels: BeatLevel[] | null = null;
    protected build() {
      this.addEventListener("click", (event) => {
        if (!this.editable) return;
        const dot = (event.target as HTMLElement).closest<HTMLElement>(
          ".lab-beat",
        );
        if (!dot || !this.contains(dot)) return;
        const index = Number(dot.dataset.beat);
        const levels = this.levels;
        levels[index] = nextBeatLevel(levels[index] ?? 1);
        this.#levels = levels;
        // Change the dot in place, so it keeps the keyboard's focus (Enter again cycles it on).
        this.#paint(dot, index);
        letGo(event, dot);
        emit(this, "change", { levels: this.levels, beat: index });
      });
      this.#render();
    }
    attributeChangedCallback(name: string, old: string | null, now: string) {
      if (!this.built || (name !== "levels" && old === now)) return;
      if (name === "levels") this.#levels = null; // newer than what was tapped in
      this.#render();
    }
    protected subscribe() {
      // The number of dots follows the clock's meter (unless `beats` fixes it), lit or not.
      if (!this.hasAttribute("clock")) {
        this.cleanups.push(
          clock.on("meter", () => {
            if (!this.hasAttribute("beats")) this.#render();
          }),
        );
        return;
      }
      // During a count-in the lit dot shows its number (1 2 3 4), so the count can be seen as well as heard.
      const onBeat = ({
        beat,
        countingIn,
        ui,
      }: {
        beat: number;
        countingIn: boolean;
        ui: (fn: () => void) => void;
      }) =>
        ui(() => {
          this.highlight(beat);
          this.#counting(countingIn ? beat : null);
        });
      let cancelBeat = clock.onBeat(onBeat, { duringCountIn: true });
      this.cleanups.push(
        () => cancelBeat(),
        clock.on("stop", () => this.clear()),
        clock.on("meter", () => {
          cancelBeat();
          cancelBeat = clock.onBeat(onBeat, { duringCountIn: true });
          this.#render();
        }),
      );
    }
    get count() {
      return this.hasAttribute("beats")
        ? Math.max(1, Math.floor(numberAttr(this, "beats", 4)))
        : clock.meter.beats;
    }
    /** Whether tapping a beat changes its level. */
    get editable() {
      return this.hasAttribute("editable");
    }
    /** Each beat's level, 2 accent, 1 normal, 0 silent (one per beat; beat 1 accented by default). */
    get levels(): BeatLevel[] {
      return fitBeatLevels(
        this.#levels ?? parseBeatLevels(this.getAttribute("levels")),
        this.count,
      );
    }
    set levels(levels: readonly number[]) {
      this.#levels = fitBeatLevels(levels, Math.max(levels.length, 1));
      if (!this.built) return;
      // As many dots as before stay where they are: a tool that answers a press by setting the levels (the Metronome)
      // would otherwise take the keyboard's place away.
      const dots = this.querySelectorAll<HTMLElement>(".lab-beat");
      if (dots.length === this.count)
        dots.forEach((dot, i) => this.#paint(dot, i));
      else this.#render();
    }
    /** The level of beat `index` (wraps, so a bar's beat number works whatever the meter). */
    level(index: number): BeatLevel {
      const levels = this.levels;
      return (
        levels[((index % levels.length) + levels.length) % levels.length] ?? 1
      );
    }
    #render() {
      const levels = this.levels;
      const tag = this.editable ? "button" : "span";
      if (this.editable) {
        this.setAttribute("role", "group");
        if (!this.hasAttribute("aria-label"))
          this.setAttribute(
            "aria-label",
            "Beats: tap one to accent or silence it",
          );
      }
      this.innerHTML = levels
        .map(
          (_, i) =>
            `<${tag}${this.editable ? ' type="button"' : ""} class="lab-beat" data-beat="${i}"></${tag}>`,
        )
        .join("");
      this.querySelectorAll<HTMLElement>(".lab-beat").forEach((dot, i) =>
        this.#paint(dot, i),
      );
    }
    #paint(dot: HTMLElement, index: number) {
      const level = this.levels[index] ?? 1;
      dot.classList.toggle("accent", level === 2);
      dot.classList.toggle("mute", level === 0);
      if (this.editable) {
        dot.setAttribute(
          "aria-label",
          `Beat ${index + 1}, ${LEVEL_NAMES[level]}`,
        );
        dot.title = `Beat ${index + 1}: ${LEVEL_NAMES[level]}. Tap to change`;
      }
    }
    /** Light beat `index`. With { dim: true } it shows as an outline, e.g. for a silent bar. */
    highlight(index: number, options: { dim?: boolean } = {}) {
      this.querySelectorAll(".lab-beat").forEach((dot, i) => {
        dot.classList.toggle("on", i === index);
        dot.classList.toggle("dim", i === index && !!options.dim);
      });
    }
    clear() {
      this.querySelectorAll(".lab-beat").forEach((dot) =>
        dot.classList.remove("on", "dim"),
      );
      this.#counting(null);
    }
    /** Number the count-in beat `index` (null: the count-in is over). */
    #counting(index: number | null) {
      this.classList.toggle("counting", index !== null);
      this.querySelectorAll<HTMLElement>(".lab-beat").forEach((dot, i) => {
        // The same text node throughout: Safari loses a press on a dot whose text is replaced meanwhile.
        const number = i === index ? String(i + 1) : "";
        if (dot.firstChild) dot.firstChild.nodeValue = number;
        else if (number) dot.append(number);
      });
    }
  }
  return Beats;
}
