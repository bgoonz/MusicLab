import { Note } from "tonal";
import type { TracePoint } from "../../../input/trace";
import { exactPitch } from "../../../theory/tuning";
import {
  centsOff,
  centsText,
  parseTargets,
  pitchRange,
  strokes,
} from "./trace-layout";
import { LabElement, numberAttr, type Deps } from "../shared";

const WIDTH = 600;
const HEIGHT = 200;

/** The <lab-pitch-trace> element, given the SDK services it uses. */
export function pitchTrace({ mic, tuning }: Pick<Deps, "mic" | "tuning">) {
  // ---------- <lab-pitch-trace live seconds="6" targets="A4" tolerance="20" from="G3" to="C5"> ----------
  class PitchTrace extends LabElement {
    static observedAttributes = [
      "seconds",
      "targets",
      "tolerance",
      "from",
      "to",
    ];
    #points: TracePoint[] = [];
    #backdropKey = "";
    #frame = 0;
    #lastSpoken = 0;
    #pendingDescribe = 0;
    protected build() {
      this.setAttribute("role", "img");
      this.innerHTML = `
        <svg class="lab-trace-plot" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
          <g class="lab-trace-grid"></g><g class="lab-trace-targets"></g><g class="lab-trace-line"></g>
        </svg>
        <div class="lab-trace-labels" aria-hidden="true"></div>`;
      this.#describe();
      this.#draw();
    }
    protected subscribe() {
      this.cleanups.push(() => {
        window.clearTimeout(this.#pendingDescribe);
        this.#pendingDescribe = 0;
      });
      if (!this.hasAttribute("live")) return;
      this.cleanups.push(
        mic.onPitch((reading) =>
          this.add({
            time: reading.time,
            pitch: exactPitch(reading.hz, tuning.current ?? undefined),
            clarity: reading.clarity,
          }),
        ),
      );
    }
    attributeChangedCallback() {
      if (this.built) this.#schedule();
    }
    /** Seconds of pitch shown, newest at the right edge. */
    get seconds() {
      return Math.min(60, Math.max(1, numberAttr(this, "seconds", 6)));
    }
    get targets() {
      return parseTargets(this.getAttribute("targets"));
    }
    /** Cents either side of a target that count as on it (shaded, and drawn in the good colour). */
    get tolerance() {
      return Math.min(100, Math.max(1, numberAttr(this, "tolerance", 20)));
    }
    /** The readings being shown. */
    get points(): TracePoint[] {
      return [...this.#points];
    }
    /** Add one reading ({ time, pitch, clarity? }, pitch as fractional MIDI). */
    add(point: TracePoint) {
      if (!Number.isFinite(point.pitch) || !Number.isFinite(point.time)) return;
      this.#points.push(point);
      this.#trim();
      this.#schedule();
    }
    /** Replace the readings, e.g. with lab.analysis.pitchTrace().points(). */
    show(points: readonly TracePoint[]) {
      this.#points = points
        .filter((p) => Number.isFinite(p.pitch) && Number.isFinite(p.time))
        .sort((a, b) => a.time - b.time);
      this.#trim();
      this.#schedule();
    }
    clear() {
      this.#points = [];
      this.#schedule();
    }
    #trim() {
      const latest = this.#points.at(-1)?.time;
      if (latest === undefined) return;
      const from = latest - this.seconds;
      if (this.#points[0]!.time < from)
        this.#points = this.#points.filter((p) => p.time >= from);
    }
    #schedule() {
      if (this.#frame || !this.built) return;
      this.#frame = requestAnimationFrame(() => {
        this.#frame = 0;
        this.#draw();
        this.#describe();
      });
    }
    #draw() {
      const svg = this.querySelector("svg");
      if (!svg) return;
      const targets = this.targets;
      const fromAttr = this.getAttribute("from");
      const toAttr = this.getAttribute("to");
      const { low, high } = pitchRange(
        this.#points,
        targets,
        fromAttr ? (Note.midi(fromAttr) ?? null) : null,
        toAttr ? (Note.midi(toAttr) ?? null) : null,
      );
      const y = (pitch: number) =>
        HEIGHT - ((pitch - low) / (high - low)) * HEIGHT;
      const latest = this.#points.at(-1)?.time ?? 0;
      const seconds = this.seconds;
      const tolerance = this.tolerance;
      const x = (time: number) => WIDTH - ((latest - time) / seconds) * WIDTH;
      this.#drawBackdrop(low, high, targets, tolerance, y);

      // The trace itself, split at gaps; each stroke coloured by whether it sits on a target.
      svg.querySelector(".lab-trace-line")!.innerHTML = strokes(this.#points)
        .map((stroke) => {
          const onTarget =
            targets.length > 0 &&
            stroke.filter(
              (p) => Math.abs(centsOff(p.pitch, targets).cents) <= tolerance,
            ).length >=
              stroke.length / 2;
          const path = stroke
            .map(
              (p) =>
                `${x(p.time).toFixed(1)},${y(Math.min(high, Math.max(low, p.pitch))).toFixed(1)}`,
            )
            .join(" ");
          return stroke.length === 1
            ? `<circle cx="${x(stroke[0]!.time)}" cy="${y(stroke[0]!.pitch)}" r="2" class="${onTarget ? "on-target" : ""}" />`
            : `<polyline points="${path}" class="${onTarget ? "on-target" : ""}" vector-effect="non-scaling-stroke" />`;
        })
        .join("");
      this.classList.toggle("empty", this.#points.length === 0);
    }
    #drawBackdrop(
      low: number,
      high: number,
      targets: readonly number[],
      tolerance: number,
      y: (pitch: number) => number,
    ) {
      // New readings move the trace. Only a different scale or target changes its backdrop.
      const key = `${low}:${high}:${tolerance}:${targets.join(",")}`;
      if (key === this.#backdropKey) return;
      this.#backdropKey = key;
      // A faint line on every semitone, stronger on C; note names on C and the ends of the range.
      const labels: string[] = [];
      let grid = "";
      for (let midi = Math.ceil(low); midi <= high; midi++) {
        const c = midi % 12 === 0;
        grid += `<line x1="0" x2="${WIDTH}" y1="${y(midi)}" y2="${y(midi)}" class="${c ? "lab-trace-c" : ""}" vector-effect="non-scaling-stroke" />`;
        if (c || midi === Math.ceil(low) || midi === Math.floor(high))
          labels.push(this.#label(midi, y(midi), false));
      }
      this.querySelector(".lab-trace-grid")!.innerHTML = grid;

      const band = tolerance / 100;
      this.querySelector(".lab-trace-targets")!.innerHTML = targets
        .map(
          (t) =>
            `<rect x="0" width="${WIDTH}" y="${y(t + band)}" height="${Math.max(1, y(t - band) - y(t + band))}" class="lab-trace-band" />` +
            `<line x1="0" x2="${WIDTH}" y1="${y(t)}" y2="${y(t)}" class="lab-trace-target" vector-effect="non-scaling-stroke" />`,
        )
        .join("");
      for (const t of targets) labels.push(this.#label(t, y(t), true));
      this.querySelector(".lab-trace-labels")!.innerHTML = labels.join("");
    }
    #label(midi: number, top: number, target: boolean) {
      return `<span class="${target ? "lab-trace-label target" : "lab-trace-label"}" style="top:${((top / HEIGHT) * 100).toFixed(2)}%">${Note.fromMidiSharps(midi).replace("#", "♯")}</span>`;
    }
    /** The accessible name: what the last reading was, at most twice a second. */
    #describe() {
      const now = performance.now();
      const last = this.#points.at(-1);
      if (last && now - this.#lastSpoken < 500) {
        // Too soon after the last update: say the latest once the half second is up.
        this.#pendingDescribe ||= window.setTimeout(
          () => {
            this.#pendingDescribe = 0;
            this.#describe();
          },
          500 - (now - this.#lastSpoken),
        );
        return;
      }
      this.#lastSpoken = now;
      if (!last) {
        this.setAttribute("aria-label", "Pitch trace: nothing heard yet");
        return;
      }
      const { note, cents } = centsOff(last.pitch, this.targets);
      const off =
        cents === 0
          ? "in tune"
          : `${centsText(Math.abs(cents))} ${cents > 0 ? "sharp" : "flat"}`;
      const spoken = (midi: number) =>
        Note.fromMidiSharps(midi).replace("#", " sharp ");
      this.setAttribute(
        "aria-label",
        `Pitch trace: ${spoken(Math.round(last.pitch))}, ${off}${this.targets.length ? ` of ${spoken(note)}` : ""}`,
      );
    }
  }
  return PitchTrace;
}
