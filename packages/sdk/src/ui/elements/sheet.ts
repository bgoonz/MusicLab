import { createSheet, sheetText, type Sheet, type SheetInfo, type SheetPlayOptions } from "../../sheet";
import type { Instrument } from "../../sound";
import { LabElement, type Deps } from "./shared";

/**
 * The <lab-sheet> element: a whole MusicXML score that draws and plays, with a cursor on the notes.
 * The musician opens their own file (`picker`), or the tool calls .load(). With `controls` it has
 * its own Play, bars, Loop, Speed, Count-in, Click, parts and zoom; without, the tool drives it.
 */
export function sheet({ clock, sound, midi }: Pick<Deps, "clock" | "sound" | "midi">) {
  // ---------- <lab-sheet controls picker instrument="piano"> ----------
  class LabSheet extends LabElement {
    #sheet: Sheet | null = null;
    #xml = "";
    #fileName = "";
    #view!: HTMLDivElement;
    #status!: HTMLParagraphElement;
    #bar: HTMLDivElement | null = null;
    #fields: Record<string, HTMLInputElement> = {};

    protected build() {
      this.replaceChildren();
      if (this.hasAttribute("controls") || this.hasAttribute("picker")) this.#bar = this.#toolbar();
      this.#status = document.createElement("p");
      this.#status.className = "lab-sheet-status";
      this.#status.setAttribute("role", "status");
      if (this.hasAttribute("picker")) this.#status.textContent = "Open a MusicXML file (.musicxml or .mxl) exported from MuseScore, Sibelius, Finale or Dorico.";
      this.#view = document.createElement("div");
      this.#view.className = "lab-sheet-view";
      this.append(this.#status, this.#view);
    }

    protected subscribe() {
      // Wait mode: keys from a MIDI keyboard move the cursor on.
      this.cleanups.push(midi.onNote((event) => {
        const engine = this.#sheet;
        if (event.type !== "note-on" || !engine?.waiting) return;
        const result = engine.played(event.midi);
        if (result === "wrong") this.#wrong++;
        else this.#right++;
        this.dispatchEvent(new CustomEvent("played", { detail: { midi: event.midi, result } }));
      }));
    }
    #right = 0;
    #wrong = 0;

    disconnectedCallback() {
      super.disconnectedCallback();
      this.#sheet?.stop();
    }

    #engine() {
      if (this.#sheet) return this.#sheet;
      const style = getComputedStyle(this);
      const accent = style.getPropertyValue("--lab-accent").trim() || "#2f6bff";
      this.#sheet = createSheet(this.#view, {
        ink: style.color || undefined,
        cursor: accent,
        voice: {
          now: () => clock.now(),
          parts: async () => {
            await sound.unlock();
            await sound.load(this.#instrument()).catch(() => undefined);
          },
          note: (midi, time, seconds) => sound.note(midi, seconds, time, { instrument: this.#instrument() }),
          click: (time, accent) => sound.click(time, { accent }),
        },
        onMove: (position) => {
          if (this.#fields.where) this.#fields.where.textContent = `Bar ${position.bar}${position.pass ? ` · pass ${position.pass + 1}` : ""}${position.rate !== 1 ? ` · ${Math.round(position.rate * 100)}%` : ""}`;
          this.dataset.bar = String(position.bar);
          this.dispatchEvent(new CustomEvent("move", { detail: position }));
        },
        onStop: () => {
          const waited = this.hasAttribute("waiting");
          this.#setPlaying(false);
          this.dispatchEvent(new CustomEvent("stop", { detail: waited ? { right: this.#right, wrong: this.#wrong } : {} }));
        },
      });
      return this.#sheet;
    }

    #instrument(): Instrument {
      const name = this.getAttribute("instrument");
      return name && (sound.instruments as readonly string[]).includes(name) ? (name as Instrument) : "piano";
    }

    /** Show a score: MusicXML text, or an .musicxml/.mxl file's bytes or Blob. Resolves with its title, bars, parts and tempo. */
    async load(input: string | Blob | ArrayBuffer | Uint8Array, name = input instanceof File ? input.name : "") {
      this.#status.textContent = "Drawing the score…";
      this.#status.classList.remove("lab-bad");
      try {
        const engine = this.#engine();
        const info = await engine.load(input);
        this.#xml = typeof input === "string" ? input : await sheetText(input);
        this.#fileName = name;
        this.#status.textContent = "";
        this.#ready(info);
        this.dispatchEvent(new CustomEvent("load", { detail: info }));
        return info;
      } catch (error) {
        this.#view.replaceChildren();
        const inside = error instanceof Error && error.message.includes("inside Practice Lab");
        this.#status.textContent = inside ? error.message : "This file couldn't be drawn as a score. Export it again as MusicXML (.musicxml or .mxl) and try once more.";
        this.#status.classList.add("lab-bad");
        throw error;
      }
    }

    /** Title, number of bars, part names and starting tempo, once a score is shown; null before. */
    get info(): SheetInfo | null { return this.#sheet?.info ?? null; }
    /** The MusicXML text shown (unzipped), "" before a score is loaded. */
    get xml() { return this.#xml; }
    /** The name of the file the musician opened, if they used the picker. */
    get fileName() { return this.#fileName; }
    get playing() { return (this.#sheet?.playing || this.#sheet?.waiting) ?? false; }
    /** Notes still to play at the cursor in wait mode. */
    get expected() { return this.#sheet?.expected() ?? []; }

    /**
     * Wait mode: the cursor waits on each note until it's played on a MIDI keyboard. Waits for the
     * `parts` given (indexes in info.parts), or with controls for the parts unticked there, or every part.
     * Needs "midi" in the tool's permissions.
     */
    async wait(options: { from?: number; to?: number; loop?: boolean; parts?: number[] } = {}) {
      const engine = this.#sheet;
      if (!engine?.info) return false;
      try {
        await midi.start();
      } catch (error) {
        this.#status.textContent = error instanceof Error ? error.message : "Couldn't start MIDI.";
        return false;
      }
      const values = this.#controlValues();
      const unticked = (engine.info.parts).map((_, i) => i).filter((i) => engine.isMuted(i));
      this.#right = 0;
      this.#wrong = 0;
      const ok = engine.wait({ from: values.from, to: values.to, loop: values.loop, parts: unticked, ...options });
      if (ok) {
        this.toggleAttribute("waiting", true);
        this.#setPlaying(true);
        if (!midi.inputs.length) this.#status.textContent = "Waiting for your notes: plug in a MIDI keyboard.";
      }
      return ok;
    }
    /** The controls' current values: { from, to, loop, countIn, click, rate }, or {} without `controls`. */
    get options(): SheetPlayOptions { return this.#controlValues(); }

    /** Play from the cursor's start: { from, to, loop, countIn, click, rate }. Bars count from 1. With controls, the controls' values fill in what's left out. */
    async play(options: SheetPlayOptions = {}) {
      const engine = this.#sheet;
      if (!engine?.info) return;
      if (!Object.keys(options).length && this.#fields.wait?.checked) {
        await this.wait();
        return;
      }
      await sound.unlock();
      await engine.play({ ...this.#controlValues(), ...options });
      this.#setPlaying(engine.playing);
    }
    stop() { this.#sheet?.stop(); }
    /** Set the controls (with `controls`): { from, to, loop, countIn, click, rate }. Bars past the score's end are trimmed when it loads. */
    configure(options: SheetPlayOptions) {
      const f = this.#fields;
      if (options.from !== undefined && f.from) f.from.value = String(options.from);
      if (options.to !== undefined && f.to) f.to.value = String(options.to);
      if (options.loop !== undefined && f.loop) f.loop.checked = options.loop;
      if (options.countIn !== undefined && f.count) f.count.checked = options.countIn > 0;
      if (options.click !== undefined && f.click) f.click.checked = options.click;
      if (options.ramp !== undefined && f.ramp) f.ramp.checked = options.ramp > 0;
      if (options.rate !== undefined && f.speed) {
        f.speed.value = String(Math.round(Math.min(2, Math.max(0.25, options.rate)) * 100));
        f.speedLabel!.textContent = `${f.speed.value}%`;
      }
      this.#configured = { ...this.#configured, ...options };
    }
    #configured: SheetPlayOptions = {};
    /** Silence a part (by index in info.parts), or bring it back with false. */
    mute(part: number, on = true) {
      this.#sheet?.mute(part, on);
      const box = this.#fields[`part-${part}`];
      if (box) box.checked = !on;
    }
    get zoom() { return this.#sheet?.zoom ?? 1; }
    set zoom(value: number) {
      const engine = this.#engine();
      engine.zoom = value;
      if (this.#fields.zoom) this.#fields.zoom.textContent = `${Math.round(engine.zoom * 100)}%`;
    }

    #setPlaying(on: boolean) {
      this.toggleAttribute("playing", on);
      if (!on) this.toggleAttribute("waiting", false);
      if (!on && this.#status.textContent?.startsWith("Waiting for your notes")) this.#status.textContent = "";
      if (this.#fields.play) this.#fields.play.textContent = on ? "Stop" : "Play";
      if (!on && this.#fields.where) this.#fields.where.textContent = "";
    }

    #controlValues(): SheetPlayOptions {
      const f = this.#fields;
      if (!f.from) return {};
      return {
        from: Number(f.from.value) || 1,
        to: Number(f.to!.value) || undefined,
        loop: f.loop!.checked,
        countIn: f.count!.checked ? 1 : 0,
        click: f.click!.checked,
        rate: Number(f.speed!.value) / 100,
        ramp: f.ramp!.checked ? 0.05 : 0,
        rampTo: 1,
      };
    }

    #ready(info: SheetInfo) {
      const f = this.#fields;
      if (!this.#bar) return;
      this.#bar.querySelectorAll<HTMLElement>("[data-needs-score]").forEach((element) => { element.hidden = false; });
      if (f.from && f.to) {
        const bars = info.bars;
        const from = Math.min(bars, Math.max(1, this.#configured.from ?? 1));
        f.from.max = f.to.max = String(bars);
        f.from.value = String(from);
        f.to.value = String(Math.min(bars, Math.max(from, this.#configured.to ?? bars)));
      }
      if (f.tempo) f.tempo.textContent = `♩ = ${info.bpm}`;
      const parts = f.parts;
      if (parts) {
        parts.hidden = info.parts.length < 2;
        parts.replaceChildren(...info.parts.map((name, index) => {
          const label = document.createElement("label");
          const box = document.createElement("input");
          box.type = "checkbox";
          box.checked = true;
          box.addEventListener("change", () => this.#sheet?.mute(index, !box.checked));
          this.#fields[`part-${index}`] = box;
          label.append(box, ` ${name}`);
          return label;
        }));
      }
    }

    #toolbar() {
      const bar = document.createElement("div");
      bar.className = "lab-sheet-bar lab-row";
      const controls = this.hasAttribute("controls");
      bar.innerHTML = `
        ${this.hasAttribute("picker") ? `<button type="button" data-f="open">Open a score</button><input type="file" hidden data-f="file" accept=".musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml">` : ""}
        ${controls ? `
        <button type="button" class="lab-primary" data-f="play" data-needs-score hidden>Play</button>
        <span class="lab-sheet-group" data-needs-score hidden>Bars
          <input type="number" min="1" value="1" data-f="from" aria-label="First bar">–<input type="number" min="1" value="1" data-f="to" aria-label="Last bar">
          <label><input type="checkbox" data-f="loop"> Loop</label>
          <label title="With Loop: 5% faster each pass, up to full speed"><input type="checkbox" data-f="ramp"> Speed up each pass</label></span>
        <span class="lab-sheet-group" data-needs-score hidden><label>Speed <input type="range" min="25" max="200" step="5" value="100" data-f="speed"></label>
          <span data-f="speedLabel" class="lab-label">100%</span><span data-f="tempo" class="lab-label"></span></span>
        <span class="lab-sheet-group" data-needs-score hidden><label><input type="checkbox" data-f="count" checked> Count-in</label>
          <label><input type="checkbox" data-f="click"> Click</label>
          ${this.hasAttribute("wait") ? `<label title="The cursor waits until you play the notes on a MIDI keyboard. Untick a part to wait only for it."><input type="checkbox" data-f="wait"> Wait for me (MIDI)</label>` : ""}</span>
        <span class="lab-sheet-group" data-f="parts" aria-label="Parts that play" hidden></span>
        <span data-f="where" class="lab-label"></span>
        <span class="lab-sheet-group lab-sheet-zoom" data-needs-score hidden><button type="button" data-f="smaller" aria-label="Smaller">−</button>
          <span data-f="zoom" class="lab-label">100%</span><button type="button" data-f="larger" aria-label="Larger">+</button></span>` : ""}`;
      for (const element of bar.querySelectorAll<HTMLInputElement>("[data-f]")) this.#fields[element.dataset.f!] = element;
      const f = this.#fields;
      f.open?.addEventListener("click", () => f.file!.click());
      f.file?.addEventListener("change", () => {
        const file = f.file!.files?.[0];
        if (file) void this.load(file).catch(() => undefined);
        f.file!.value = "";
      });
      if (controls) {
        f.play!.addEventListener("click", () => (this.playing ? this.stop() : void this.play()));
        const restart = () => { if (this.playing) { this.stop(); void this.play(); } };
        for (const key of ["from", "to", "loop", "ramp", "count", "click", "speed", "wait"]) f[key]?.addEventListener("change", restart);
        f.speed!.addEventListener("input", () => { f.speedLabel!.textContent = `${f.speed!.value}%`; });
        f.smaller!.addEventListener("click", () => { this.zoom = this.zoom - 0.1; });
        f.larger!.addEventListener("click", () => { this.zoom = this.zoom + 0.1; });
      }
      this.append(bar);
      return bar;
    }
  }
  return LabSheet;
}
