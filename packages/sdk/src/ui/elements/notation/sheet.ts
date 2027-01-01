import {
  createSheet,
  NOT_LOADED,
  sheetText,
  type Sheet,
  type SheetInfo,
  type SheetIsolation,
  type SheetLayout,
  type SheetPlayOptions,
} from "../../../score/sheet";
import { askWithRetry } from "../../../saving/memory";
import type { Instrument } from "../../../sound/sound";
import { drumAt, instrumentFor } from "../../../score/sheet-sounds";
import { LabElement, type Deps } from "../shared";
import { defaultLibrary, type LibraryEntry } from "../../../score/library";
import { isolationFromKey, isolationKey } from "../../../score/sheet-staves";

/**
 * The <lab-sheet> element: a whole MusicXML score that draws and plays, with a cursor on the notes.
 * The musician opens their own file (`picker`), or the tool calls .load(). With `controls` it has
 * its own Play, bars, Loop, Speed, Count-in, Click, parts, zoom, Pages and Full page; without, the tool
 * drives it. It fits the width (smaller notes on a phone); `layout="pages"` shows printed pages instead.
 * Full page (the app covers its window with the tool) makes the score fill the screen and scroll with
 * the cursor. Every stave has its part's name on every line. In a score with several staves, pressing one's
 * clef shows it alone (every part still plays); a "Show all staves" button, the clef again or the Show list
 * under Practice options brings the rest back. Pressing the music anywhere else moves the playing to that bar.
 * With `look-ahead`, scrolling the music by hand while it plays stops it following until Back to playing.
 */
export function sheet({
  clock,
  sound,
  midi,
  view,
}: Pick<Deps, "clock" | "sound" | "midi" | "view">) {
  // ---------- <lab-sheet controls picker instrument="piano" layout="pages"> ----------
  class LabSheet extends LabElement {
    #sheet: Sheet | null = null;
    #xml = "";
    #fileName = "";
    #view!: HTMLDivElement;
    #showAll!: HTMLButtonElement;
    #back!: HTMLButtonElement;
    #status!: HTMLParagraphElement;
    #bar: HTMLDivElement | null = null;
    #fields: Record<string, HTMLInputElement> = {};

    protected build() {
      this.replaceChildren();
      if (this.hasAttribute("controls") || this.hasAttribute("picker"))
        this.#bar = this.#toolbar();
      this.#status = document.createElement("p");
      this.#status.className = "lab-sheet-status";
      this.#status.setAttribute("role", "status");
      if (this.hasAttribute("picker"))
        this.#status.textContent =
          "Open a MusicXML file (.musicxml or .mxl) exported from MuseScore, Sibelius, Finale or Dorico.";
      this.#view = document.createElement("div");
      this.#view.className = "lab-sheet-view";
      // Over the top of the score, in no row of its own: showing it moves nothing.
      const overlay = document.createElement("div");
      overlay.className = "lab-sheet-isolate";
      this.#showAll = document.createElement("button");
      this.#showAll.type = "button";
      this.#showAll.textContent = "Show all staves";
      this.#showAll.hidden = true;
      this.#showAll.addEventListener("click", () => this.isolate(null));
      overlay.append(this.#showAll);
      this.#view.addEventListener("click", (event) => this.#tapped(event));
      const below = document.createElement("div");
      below.className = "lab-sheet-isolate lab-sheet-back";
      this.#back = document.createElement("button");
      this.#back.type = "button";
      this.#back.textContent = "Back to playing";
      this.#back.hidden = true;
      this.#back.addEventListener("click", () => {
        this.following = true;
        this.#view.focus({ preventScroll: true });
      });
      below.append(this.#back);
      this.append(this.#status, overlay, this.#view, below);
      if (this.hasAttribute("look-ahead")) this.#watchScrolling();
    }

    #following = true;
    #handled = -Infinity; // when the musician last scrolled the music
    /**
     * Whether the view keeps up with the music (where the score scrolls in its own box). False leaves it where
     * the musician put it while the notes go on lighting; true brings the bar playing back to the top. Playing
     * and stopping set it back to true. Fires "follow" with { following }.
     */
    get following() {
      return this.#following;
    }
    set following(on: boolean) {
      if (on === this.#following) return;
      this.#follows(on);
      if (on && this.playing) this.showBar(Number(this.dataset.bar), true);
    }
    #follows(on: boolean) {
      if (on) this.#handled = -Infinity;
      if (on === this.#following) return;
      this.#following = on;
      this.#back.hidden = on;
      this.dispatchEvent(
        new CustomEvent("follow", { detail: { following: on } }),
      );
    }

    /** The musician scrolling the music (never a tap, a pinch, or the view following by itself). */
    #watchScrolling() {
      const box = this.#view;
      box.tabIndex = 0;
      box.setAttribute("role", "region");
      box.setAttribute("aria-label", "The music");
      // A wheel, a finger or a key counts once the music has moved, which its scroll event says: a busy browser
      // may have scrolled before it tells of the wheel, and the button, shown any sooner, could come up under
      // the finger before the browser has chosen what to scroll.
      const handled = () => (this.#handled = performance.now());
      box.addEventListener("scroll", () => {
        if (this.playing && performance.now() - this.#handled < 300)
          this.following = false;
      });
      box.addEventListener(
        "wheel",
        (event) => {
          if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY))
            return;
          if (event.deltaY) handled();
        },
        { passive: true },
      );
      let from: { x: number; y: number } | null = null;
      box.addEventListener(
        "touchstart",
        ({ touches }) => {
          from =
            touches.length === 1
              ? { x: touches[0]!.clientX, y: touches[0]!.clientY }
              : null;
        },
        { passive: true },
      );
      box.addEventListener(
        "touchmove",
        ({ touches }) => {
          if (!from || touches.length !== 1) return;
          const by = from.y - touches[0]!.clientY;
          const across = Math.abs(from.x - touches[0]!.clientX);
          if (Math.abs(by) > 8 && Math.abs(by) > across) handled();
        },
        { passive: true },
      );
      // The scroll bar, pressed with a mouse.
      box.addEventListener("pointerdown", (event) => {
        const x = event.clientX - box.getBoundingClientRect().left;
        if (event.target === box && x > box.clientLeft + box.clientWidth)
          this.following = !this.playing;
      });
      box.addEventListener("keydown", (event) => {
        if (
          [
            "ArrowUp",
            "ArrowDown",
            "PageUp",
            "PageDown",
            "Home",
            "End",
          ].includes(event.key)
        )
          handled();
      });
    }

    /** The bar Play starts from, chosen by a press on the music while it is stopped; 0: none chosen. */
    #from = 0;
    #fromShown = false;
    /** Shades the bar Play starts from while it is stopped (a tool's own markBars is left alone). */
    #showFrom() {
      const on = this.#from > 1 && !this.playing;
      if (!on && !this.#fromShown) return;
      this.#fromShown = on;
      this.markBars(on ? { from: this.#from, to: this.#from } : null);
    }

    /** A press on the music (a clef is a button of its own): the playing goes to that bar. */
    #tapped(event: MouseEvent) {
      const bar = this.#sheet?.barAt(event.clientX, event.clientY);
      if (!bar) return;
      const ours = this.dispatchEvent(
        new CustomEvent("bar", {
          detail: { bar: bar.from, to: bar.to },
          cancelable: true,
        }),
      );
      if (ours && this.getAttribute("tap") !== "bars") this.goTo(bar.from);
    }

    /**
     * Go to a bar (from 1), as a press on the music does: playing goes on from it at once, waiting starts
     * again there, and while it is stopped the next Play starts from it.
     */
    goTo(bar: number) {
      const engine = this.#sheet;
      if (!engine?.info) return;
      const at = Math.min(
        engine.info.bars,
        Math.max(1, Math.round(Number(bar)) || 1),
      );
      const { from, to } = this.#fields;
      if (engine.playing && this.seek(at)) return;
      const past = to && Number(to.value) < at;
      if (past) to.value = String(engine.info.bars);
      if (from) from.value = String(at);
      if (engine.waiting) void this.wait({ ...this.#asked, from: at });
      else if (this.playing) {
        const { to: last = 0, ...rest } = this.#asked;
        void this.play({
          ...rest,
          ...(last >= at ? { to: last } : {}),
          from: at,
          countIn: 0,
        });
      } else {
        this.#from = at;
        this.#showFrom();
      }
    }
    /** What the last play() or wait() was asked for. */
    #asked: SheetPlayOptions = {};

    /**
     * While it plays, go on from this bar at once: same loop, speed and click, no count-in. False when it isn't
     * playing, or the bar isn't among those that play.
     */
    seek(bar: number) {
      const engine = this.#sheet;
      if (!engine?.playing || !engine.seek(bar)) return false;
      this.#line = -1;
      this.#follows(true);
      return true;
    }

    /**
     * Show only one part (`{ part }`) or one stave of it (`{ part, staff }`: a piano's upper staff is 0,
     * lower 1), or every stave again (null). Every part still plays, and playing carries on. Fires
     * "isolate" with { isolated, name }.
     */
    isolate(target: SheetIsolation | null) {
      const engine = this.#sheet;
      if (!engine?.info) return null;
      const before = isolationKey(engine.isolated);
      const shown = engine.isolate(target);
      this.#showIsolation();
      if (isolationKey(shown) !== before)
        this.dispatchEvent(
          new CustomEvent("isolate", {
            detail: { isolated: shown, name: this.#isolationName(shown) },
          }),
        );
      return shown;
    }
    /** What isolate() shows: null while every stave is drawn. */
    get isolated(): SheetIsolation | null {
      return this.#sheet?.isolated ?? null;
    }
    set isolated(value: SheetIsolation | null) {
      this.isolate(value);
    }

    #isolationName(shown: SheetIsolation | null) {
      const info = this.#sheet?.info;
      if (!shown || !info) return "";
      return shown.staff === undefined
        ? (info.parts[shown.part] ?? "")
        : (info.staves.find(
            (stave) => stave.part === shown.part && stave.staff === shown.staff,
          )?.name ?? "");
    }

    #showIsolation() {
      const shown = this.#sheet?.isolated ?? null;
      this.#showAll.hidden = !shown;
      this.#showAll.title = shown
        ? `Showing only ${this.#isolationName(shown)}. Every part still plays.`
        : "";
      this.toggleAttribute("isolated", !!shown);
      this.dataset.staves = String(this.#sheet?.drawnStaves ?? 0);
      const select = this.#fields.show as unknown as
        | HTMLSelectElement
        | undefined;
      if (select) select.value = isolationKey(shown);
    }

    protected subscribe() {
      this.cleanups.push(view.onChange((on) => this.#fullPage(on)));
      // Wait mode: keys from a MIDI keyboard move the cursor on.
      this.cleanups.push(
        midi.onNote((event) => {
          const engine = this.#sheet;
          if (event.type !== "note-on" || !engine?.waiting) return;
          // Counted first: the last note ends the run, whose stop event carries the count.
          this.#right++;
          const result = engine.played(event.midi);
          if (result === "wrong") {
            this.#right--;
            this.#wrong++;
          }
          this.dispatchEvent(
            new CustomEvent("played", { detail: { midi: event.midi, result } }),
          );
        }),
      );
    }
    #right = 0;
    #wrong = 0;

    disconnectedCallback() {
      super.disconnectedCallback();
      this.stop();
      if (this.hasAttribute("full-page"))
        void view.setFullPage(false).catch(() => undefined);
    }

    static get observedAttributes() {
      return ["layout"];
    }
    attributeChangedCallback(name: string) {
      if (name === "layout" && this.#sheet)
        this.#sheet.layout = this.#layoutAttr();
    }
    #layoutAttr(): SheetLayout {
      return this.getAttribute("layout") === "pages" ? "pages" : "scroll";
    }
    /** "scroll" (fits the width) or "pages" (printed pages). Also the `layout` attribute. */
    get layout(): SheetLayout {
      return this.#layoutAttr();
    }
    set layout(value: SheetLayout) {
      if (value === "pages") this.setAttribute("layout", "pages");
      else this.removeAttribute("layout");
      if (this.#fields.pages)
        this.#fields.pages.setAttribute(
          "aria-pressed",
          String(value === "pages"),
        );
    }

    /** True while the app shows this tool full page. */
    get fullPage() {
      return this.hasAttribute("full-page");
    }
    /** Ask the app to show the tool full page, with the score filling the screen (after a press). */
    async setFullPage(on: boolean) {
      try {
        return await view.setFullPage(on);
      } catch {
        return false;
      }
    }
    #fullPage(on: boolean) {
      this.toggleAttribute("full-page", on);
      if (this.#fields.full)
        this.#fields.full.textContent = on ? "Exit full screen" : "Full screen";
      if (this.#fields.full)
        this.#fields.full.setAttribute("aria-pressed", String(on));
      this.#sheet?.redraw();
    }

    /**
     * Where the score scrolls in its own box (full page, or `scrolls`), keep the music playing in view.
     * `box` is where the notes are now, from the top of what shows.
     */
    #follow(bar: number, box: { top: number; bottom: number }) {
      if (!this.#following) return;
      if (this.hasAttribute("scrolls")) return this.showBar(bar);
      if (!this.hasAttribute("full-page")) return;
      const room = this.#view.clientHeight;
      if (box.top < 0 || box.bottom > room)
        this.#scrollTo(this.#view.scrollTop + box.top - room * 0.2);
    }
    #scrollTo(top: number) {
      this.#view.scrollTo({
        top: Math.max(0, top),
        behavior: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")
          .matches
          ? "auto"
          : "smooth",
      });
    }
    /** The line of music showBar() showed last: scrolling by hand within a line is left alone. */
    #line = -1;
    /**
     * With `scrolls`: bring the line of music holding `bar` into view, with the line after it where there
     * is room, so the eye can read ahead. Does nothing while the music stays on the same line, unless `always`.
     */
    showBar(bar: number, always = false) {
      const engine = this.#sheet;
      if (!engine?.info) return;
      const bars = engine.drawnBars();
      const here = bars.find((one) => bar >= one.from && bar <= one.to);
      if (!here || (here.line === this.#line && !always)) return;
      this.#line = here.line;
      const { scrollTop, clientHeight } = this.#view;
      const after = bars.find((one) => one.line === here.line + 1);
      const bottom = (after ?? here).lineBottom;
      if (
        always ||
        here.lineTop < scrollTop ||
        bottom > scrollTop + clientHeight
      )
        this.#scrollTo(here.lineTop - 8);
    }
    /**
     * Where the line of music holding `bar` (from 1) is drawn, in the window's pixels, or null: for a page that
     * scrolls the score in a box of its own.
     */
    lineBox(bar: number): { top: number; bottom: number } | null {
      const line = this.#sheet
        ?.drawnBars()
        .find((one) => bar >= one.from && bar <= one.to);
      if (!line) return null;
      const view = this.#view;
      const from =
        view.getBoundingClientRect().top + view.clientTop - view.scrollTop;
      return { top: from + line.lineTop, bottom: from + line.lineBottom };
    }
    /** The MusicXML text of a file (.mxl too) without drawing it: what `.xml` would be once loaded. */
    async textOf(input: string | Blob | ArrayBuffer | Uint8Array) {
      return typeof input === "string" ? input : sheetText(input);
    }
    /** Shade bars `from`–`to` (from 1), the passage being looped for example; null for none. */
    markBars(range: { from: number; to: number } | null) {
      this.#sheet?.markBars(range);
    }

    #engine() {
      if (this.#sheet) return this.#sheet;
      const style = getComputedStyle(this);
      // The notes playing take the colour of the keys lit on the keyboard: the accent is the ink's own colour.
      const accent =
        style.getPropertyValue("--lab-key-lit").trim() ||
        style.getPropertyValue("--lab-accent").trim() ||
        "#2f6bff";
      const paper =
        style.getPropertyValue("--lab-surface").trim() ||
        style.getPropertyValue("--lab-bg").trim() ||
        undefined;
      this.#sheet = createSheet(this.#view, {
        ink: style.color || undefined,
        cursor: accent,
        title: !this.hasAttribute("no-title"),
        onClef: (target) => this.isolate(target),
        ...(paper ? { paper } : {}),
        voice: {
          now: () => clock.now(),
          heard: () => clock.inputTime(),
          // Each part on its own instrument, as the score names it (the drums on the kit); the `instrument`
          // attribute, when set, plays every pitched part instead.
          parts: async (_names, sounds = []) => {
            await sound.unlock();
            const chosen = this.#chosen();
            this.#sounds = sounds.map((part) =>
              part.drums
                ? "drums"
                : (chosen ?? (instrumentFor(part) as Instrument)),
            );
            const needed = new Set([...this.#sounds, this.#instrument()]);
            await Promise.all(
              [...needed].map((name) =>
                sound.load(name).catch(() => undefined),
              ),
            );
          },
          note: (midi, time, seconds, part, loudness) => {
            const on = this.#sounds[part] ?? this.#instrument();
            const how = loudness === undefined ? {} : { velocity: loudness };
            if (on === "drums") sound.drum(drumAt(midi), time, how);
            else sound.note(midi, seconds, time, { instrument: on, ...how });
          },
          click: (time, accent) => sound.click(time, { accent }),
          jump: () => sound.cancelScheduled(),
        },
        onMove: (position, box) => {
          this.#follow(position.bar, box);
          if (this.#fields.where)
            this.#fields.where.textContent = `Bar ${position.bar}${position.pass ? ` · pass ${position.pass + 1}` : ""}${position.rate && position.rate !== 1 ? ` · ${Math.round(position.rate * 100)}%` : ""}`;
          this.dataset.bar = String(position.bar);
          this.dispatchEvent(new CustomEvent("move", { detail: position }));
        },
        onStop: () => {
          const waited = this.hasAttribute("waiting");
          this.#setPlaying(this.#isStarting);
          this.dispatchEvent(
            new CustomEvent("stop", {
              detail: waited ? { right: this.#right, wrong: this.#wrong } : {},
            }),
          );
        },
      });
      this.#sheet.layout = this.#layoutAttr();
      return this.#sheet;
    }

    #instrument(): Instrument {
      return this.#chosen() ?? "piano";
    }

    /** The instrument the `instrument` attribute plays every pitched part on, or null to play each its own. */
    #chosen(): Instrument | null {
      const name = this.getAttribute("instrument");
      return name && (sound.instruments as readonly string[]).includes(name)
        ? (name as Instrument)
        : null;
    }

    /** What each part plays on while playing: an instrument, or the drum kit. */
    #sounds: (Instrument | "drums")[] = [];

    #loads = 0;
    /** Show a score: MusicXML text, or an .musicxml/.mxl file's bytes or Blob. Resolves with its title, bars, parts and tempo. */
    async load(
      input: string | Blob | ArrayBuffer | Uint8Array,
      name = input instanceof File ? input.name : "",
    ) {
      const mine = ++this.#loads;
      // What was playing, waiting or loading its sounds was the score before: it ends, and says so.
      if (this.playing) this.stop();
      // The website's spinner beside the words, while the score is drawn (the first time, its drawing code loads).
      const spinner = document.createElement("span");
      spinner.className = "lab-spinner";
      spinner.setAttribute("aria-hidden", "true");
      this.#status.replaceChildren(spinner, "Drawing the score…");
      this.#status.classList.remove("lab-bad");
      this.#status.classList.add("lab-busy");
      try {
        const engine = this.#engine();
        const info = await engine.load(input);
        this.#xml = typeof input === "string" ? input : await sheetText(input);
        this.#fileName = name;
        this.#status.textContent = "";
        this.#status.classList.remove("lab-busy");
        this.#line = -1;
        this.#from = 0;
        this.#fromShown = false;
        this.#view.scrollTop = 0;
        this.#ready(info);
        this.dispatchEvent(new CustomEvent("load", { detail: info }));
        return info;
      } catch (error) {
        if (mine !== this.#loads) throw error; // a newer score is on the page, or on its way
        // Nothing of the score before is left to play, save or count bars in.
        this.#view.replaceChildren();
        this.#xml = this.#fileName = "";
        this.#bar
          ?.querySelectorAll<HTMLElement>("[data-needs-score]")
          .forEach((element) => {
            element.hidden = true;
          });
        const inside =
          error instanceof Error &&
          (error.message.includes("inside Practice Lab") ||
            error.message === NOT_LOADED);
        this.#status.textContent = inside
          ? error.message
          : "This file couldn't be drawn as a score. Export it again as MusicXML (.musicxml or .mxl) and try once more.";
        this.#status.classList.remove("lab-busy");
        this.#status.classList.add("lab-bad");
        throw error;
      }
    }

    /** Title, number of bars, part names and starting tempo, once a score is shown; null before. */
    get info(): SheetInfo | null {
      return this.#sheet?.info ?? null;
    }
    /** The tempo written where bar `bar` (from 1) starts, in quarter notes a minute; 0 before a score is loaded. */
    bpmAt(bar: number) {
      return this.#sheet?.bpmAt(bar) ?? 0;
    }
    /** The MusicXML text shown (unzipped), "" before a score is loaded. */
    get xml() {
      return this.#xml;
    }
    /** The name of the file the musician opened, if they used the picker. */
    get fileName() {
      return this.#fileName;
    }
    /** Playing or waiting, from the press on Play: while the sounds load it counts too, so Stop ends it. */
    get playing() {
      return (
        this.#isStarting ||
        ((this.#sheet?.playing || this.#sheet?.waiting) ?? false)
      );
    }
    /** The run (`#run`) whose sounds are loading; a newer run or a stop makes it out of date. */
    #starting = -1;
    get #isStarting() {
      return this.#starting === this.#run;
    }
    /** Notes still to play at the cursor in wait mode. */
    get expected() {
      return this.#sheet?.expected() ?? [];
    }

    /**
     * Wait mode: the cursor waits on each note until it's played on a MIDI keyboard. Waits for the
     * `parts` given (indexes in info.parts) and `staves` (`{ part, staff }`, one hand of a piano), or with
     * controls for the parts unticked there, or every part.
     * Needs "midi" in the tool's permissions.
     */
    async wait(
      options: {
        from?: number;
        to?: number;
        loop?: boolean;
        parts?: number[];
        staves?: { part: number; staff: number }[];
      } = {},
    ) {
      const engine = this.#sheet;
      if (!engine?.info) return false;
      const run = ++this.#run;
      try {
        await askWithRetry(() => midi.start());
        if (run !== this.#run) return false;
      } catch (error) {
        this.#status.textContent =
          error instanceof Error ? error.message : "Couldn't start MIDI.";
        return false;
      }
      if (engine.waiting) this.stop(); // the run before ends, with its own count
      this.#line = -1;
      this.#follows(true);
      const values = this.#controlValues();
      const unticked = engine.info.parts
        .map((_, i) => i)
        .filter((i) => engine.isMuted(i));
      this.#right = 0;
      this.#wrong = 0;
      this.#asked = options;
      const ok = engine.wait({
        from: values.from,
        to: values.to,
        loop: values.loop,
        parts: unticked,
        ...options,
      });
      if (ok) {
        this.toggleAttribute("waiting", true);
        this.#setPlaying(true);
        if (!midi.inputs.length)
          this.#status.textContent =
            "Waiting for your notes: plug in a MIDI keyboard.";
      }
      return ok;
    }
    /** The controls' current values: { from, to, loop, countIn, click, rate }, or {} without `controls`. */
    get options(): SheetPlayOptions {
      return this.#controlValues();
    }

    /** Play from the cursor's start: { from, to, loop, countIn, click, rate }. Bars count from 1. With controls, the controls' values fill in what's left out. */
    async play(options: SheetPlayOptions = {}) {
      const engine = this.#sheet;
      if (!engine?.info) return;
      if (!Object.keys(options).length && this.#fields.wait?.checked) {
        await this.wait();
        return;
      }
      if (engine.waiting) this.stop(); // the run waiting for notes ends, with its own count
      // Stop pressed while the sounds load: it never starts.
      const run = ++this.#run;
      this.#starting = run;
      this.#setPlaying(true);
      try {
        await sound.unlock();
        if (run !== this.#run) return;
        this.#line = -1;
        this.#follows(true);
        this.#asked = options;
        // Told where to start, the tool has the say from then on.
        if (options.from !== undefined) this.#from = 0;
        await engine.play({
          ...(this.#from ? { from: this.#from } : {}),
          ...this.#controlValues(),
          ...options,
        });
      } finally {
        // A stop or a newer run has already said how things are.
        if (run === this.#run) {
          this.#starting = -1;
          this.#setPlaying(engine.playing);
        }
      }
    }
    #run = 0;
    /**
     * Change the speed, click, loop or speed trainer while it plays, without starting again: the speed and
     * click from the next bar line, the rest at the end of the pass. Without `controls`.
     */
    adjust(options: Parameters<Sheet["adjust"]>[0]) {
      this.#sheet?.adjust(options);
    }
    stop() {
      // Stopped before a note sounded: the engine, not playing yet, has no stop to report.
      const unheard =
        this.#isStarting && !this.#sheet?.playing && !this.#sheet?.waiting;
      this.#run++;
      this.#sheet?.stop();
      if (!unheard) return;
      this.#setPlaying(false);
      this.dispatchEvent(new CustomEvent("stop", { detail: {} }));
    }
    /** Set the controls (with `controls`): { from, to, loop, countIn, click, rate }. Bars past the score's end are trimmed when it loads. */
    configure(options: SheetPlayOptions) {
      const f = this.#fields;
      if (options.from !== undefined && f.from)
        f.from.value = String(options.from);
      if (options.to !== undefined && f.to) f.to.value = String(options.to);
      if (options.loop !== undefined && f.loop) f.loop.checked = options.loop;
      if (options.countIn !== undefined && f.count)
        f.count.checked = options.countIn > 0;
      if (options.click !== undefined && f.click)
        f.click.checked = options.click;
      if (options.ramp !== undefined && f.ramp)
        f.ramp.checked = options.ramp > 0;
      if (options.rate !== undefined && f.speed) {
        f.speed.value = String(
          Math.round(Math.min(2, Math.max(0.25, options.rate)) * 100),
        );
        f.speedLabel!.textContent = `${f.speed.value}%`;
      }
      this.#configured = { ...this.#configured, ...options };
    }
    #configured: SheetPlayOptions = {};
    /** Silence a part (by index in info.parts), or one stave of it (`staff` from 0); bring it back with false. */
    mute(part: number, on = true, staff?: number) {
      this.#sheet?.mute(part, on, staff);
      if (staff !== undefined) return;
      const box = this.#fields[`part-${part}`];
      if (box) box.checked = !on;
    }
    get zoom() {
      return this.#sheet?.zoom ?? 1;
    }
    set zoom(value: number) {
      const engine = this.#engine();
      engine.zoom = value;
      if (this.#fields.zoom)
        this.#fields.zoom.textContent = `${Math.round(engine.zoom * 100)}%`;
    }

    #setPlaying(on: boolean) {
      this.toggleAttribute("playing", on);
      this.#showFrom();
      if (!on) this.#follows(true);
      if (!on) this.toggleAttribute("waiting", false);
      if (!on && this.#status.textContent?.startsWith("Waiting for your notes"))
        this.#status.textContent = "";
      if (this.#fields.play)
        this.#fields.play.textContent = on ? "Stop" : "Play";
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
      this.#showIsolation();
      if (!this.#bar) return;
      this.#bar
        .querySelectorAll<HTMLElement>("[data-needs-score]")
        .forEach((element) => {
          element.hidden = false;
        });
      // Shorter once a score is open, so the main row fits a phone.
      if (f.open) {
        f.open.textContent = "Open";
        f.open.title = "Open another score";
      }
      if (f.pages)
        f.pages.setAttribute("aria-pressed", String(this.layout === "pages"));
      if (f.from && f.to) {
        const bars = info.bars;
        const from = Math.min(bars, Math.max(1, this.#configured.from ?? 1));
        f.from.max = f.to.max = String(bars);
        f.from.value = String(from);
        f.to.value = String(
          Math.min(bars, Math.max(from, this.#configured.to ?? bars)),
        );
      }
      if (f.tempo) f.tempo.textContent = `♩ = ${info.bpm}`;
      const show = f.show as unknown as HTMLSelectElement | undefined;
      if (show) {
        const options = [new Option("All staves", "all")];
        info.parts.forEach((name, part) => {
          const own = info.staves.filter((stave) => stave.part === part);
          if (own.length > 1 && info.parts.length > 1)
            options.push(new Option(`${name} (both staves)`, String(part)));
          for (const stave of own)
            options.push(
              new Option(
                stave.name,
                own.length > 1 ? `${part}.${stave.staff}` : String(part),
              ),
            );
        });
        show.replaceChildren(...options);
        show.value = "all";
        show.closest<HTMLElement>(".lab-sheet-group")!.hidden =
          info.staves.length < 2;
      }
      const parts = f.parts;
      if (parts) {
        parts.hidden = info.parts.length < 2;
        parts.replaceChildren(
          ...info.parts.map((name, index) => {
            const label = document.createElement("label");
            const box = document.createElement("input");
            box.type = "checkbox";
            box.checked = true;
            box.addEventListener("change", () =>
              this.#sheet?.mute(index, !box.checked),
            );
            this.#fields[`part-${index}`] = box;
            label.append(box, ` ${name}`);
            return label;
          }),
        );
      }
    }

    /** The picker's Library list: the score library's MusicXML, shown only once it has loaded. */
    #offerLibrary(select: HTMLSelectElement) {
      void defaultLibrary()
        .list({ format: "musicxml" })
        .then((entries: LibraryEntry[]) => {
          if (!entries.length || !select.isConnected) return;
          const groups = new Map<string, HTMLOptGroupElement>();
          const names: Record<string, string> = {
            voice: "Voice and piano",
            piano: "Piano",
            strings: "Strings",
            violin: "Violin",
            viola: "Viola",
            cello: "Cello",
          };
          for (const e of entries) {
            const label = names[e.instrument] ?? "Other";
            if (!groups.has(label)) {
              const group = document.createElement("optgroup");
              group.label = label;
              groups.set(label, group);
            }
            groups
              .get(label)!
              .append(new Option(`${e.title} (${e.composer})`, e.id));
          }
          select.append(...groups.values());
          select.hidden = false;
          select.addEventListener("change", async () => {
            const entry = entries.find((e) => e.id === select.value);
            select.value = "";
            if (!entry) return;
            // The newest choice wins: a slower one before it is dropped when it arrives.
            const mine = ++this.#loads;
            let file: File;
            try {
              file = await defaultLibrary().open(entry);
            } catch {
              if (mine !== this.#loads) return;
              this.#status.textContent = `“${entry.title}” couldn't be opened. Check your connection and choose it again.`;
              this.#status.classList.remove("lab-busy");
              this.#status.classList.add("lab-bad");
              return;
            }
            if (mine !== this.#loads) return;
            try {
              await this.load(file, entry.file.split("/").pop());
              if (this.#loads === mine + 1)
                this.#status.textContent = `${entry.title}, ${entry.composer}. ${entry.credit} (${entry.license}).`;
            } catch {
              // load() has already said what went wrong.
            }
          });
        });
    }

    #toolbar() {
      const bar = document.createElement("div");
      bar.className = "lab-sheet-bar";
      const controls = this.hasAttribute("controls");
      // One row that always fits a phone (open, play, where, size, pages, full page), then the practice
      // options, folded away on narrow screens so the score keeps most of the screen.
      bar.innerHTML = `
        <div class="lab-sheet-main">
        ${this.hasAttribute("picker") ? `<button type="button" data-f="open">Open a score</button><input type="file" hidden data-f="file" accept=".musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml"><select data-f="library" hidden aria-label="Open a score from the library" title="Free scores that come with Practice Lab"><option value="">Library…</option></select>` : ""}
        ${
          controls
            ? `
        <button type="button" class="lab-primary" data-f="play" data-needs-score hidden>Play</button>
        <span data-f="where" class="lab-label lab-sheet-where" aria-live="off"></span>
        <span class="lab-sheet-group lab-sheet-zoom" data-needs-score hidden><button type="button" data-f="smaller" aria-label="Smaller notes">−</button>
          <span data-f="zoom" class="lab-label">100%</span><button type="button" data-f="larger" aria-label="Larger notes">+</button></span>
        <button type="button" data-f="pages" aria-pressed="false" data-needs-score hidden title="Show the score as printed pages">Pages</button>
        <button type="button" data-f="full" aria-pressed="false" data-needs-score hidden title="Fill the screen with the score">Full screen</button>`
            : ""
        }
        </div>
        ${
          controls
            ? `
        <details class="lab-sheet-more" data-f="more" data-needs-score hidden><summary>Practice options</summary><div class="lab-sheet-options">
        <span class="lab-sheet-group">Bars
          <input type="number" inputmode="numeric" min="1" value="1" data-f="from" aria-label="First bar">–<input type="number" inputmode="numeric" min="1" value="1" data-f="to" aria-label="Last bar"></span>
        <span class="lab-sheet-group"><label><input type="checkbox" data-f="loop"> Loop</label>
          <label title="With Loop: 5% faster each pass, up to full speed"><input type="checkbox" data-f="ramp"> Speed up each pass</label></span>
        <span class="lab-sheet-group"><label>Speed <input type="range" min="25" max="200" step="5" value="100" data-f="speed"></label>
          <span data-f="speedLabel" class="lab-label">100%</span><span data-f="tempo" class="lab-label"></span></span>
        <span class="lab-sheet-group"><label><input type="checkbox" data-f="count" checked> Count-in</label>
          <label><input type="checkbox" data-f="click"> Click</label>
          ${this.hasAttribute("wait") ? `<label title="The cursor waits until you play the notes on a MIDI keyboard. Untick a part to wait only for it."><input type="checkbox" data-f="wait"> Wait for me (MIDI)</label>` : ""}</span>
        <span class="lab-sheet-group" hidden><label title="Press a clef on the score to show its stave alone; every part still plays">Show <select data-f="show"></select></label></span>
        <span class="lab-sheet-group" data-f="parts" aria-label="Parts that play" hidden></span>
        </div></details>`
            : ""
        }`;
      for (const element of bar.querySelectorAll<HTMLInputElement>("[data-f]"))
        this.#fields[element.dataset.f!] = element;
      const f = this.#fields;
      f.open?.addEventListener("click", () => f.file!.click());
      f.file?.addEventListener("change", () => {
        const file = f.file!.files?.[0];
        if (file) void this.load(file).catch(() => undefined);
        f.file!.value = "";
      });
      if (f.library)
        this.#offerLibrary(f.library as unknown as HTMLSelectElement);
      if (controls) {
        // Open on wide screens; folded on phones, where it would push the score off the screen.
        (f.more as unknown as HTMLDetailsElement).open =
          !globalThis.matchMedia?.("(max-width: 520px)").matches;
        f.play!.addEventListener("click", () =>
          this.playing ? this.stop() : void this.play(),
        );
        const restart = () => {
          if (this.playing) {
            this.stop();
            void this.play();
          }
        };
        // The bars and wait mode start again; the rest change while it plays (Sheet.adjust).
        for (const key of ["from", "to", "wait"])
          f[key]?.addEventListener("change", restart);
        const adjust = () => {
          if (this.#sheet?.waiting || this.#isStarting) return restart();
          if (this.#sheet?.playing) this.#sheet.adjust(this.#controlValues());
        };
        for (const key of ["loop", "ramp", "count", "click", "speed"])
          f[key]?.addEventListener("change", adjust);
        f.show?.addEventListener("change", () => {
          this.isolate(isolationFromKey(f.show!.value));
        });
        f.speed!.addEventListener("input", () => {
          f.speedLabel!.textContent = `${f.speed!.value}%`;
        });
        f.smaller!.addEventListener("click", () => {
          this.zoom = this.zoom - 0.1;
        });
        f.larger!.addEventListener("click", () => {
          this.zoom = this.zoom + 0.1;
        });
        f.pages!.addEventListener("click", () => {
          this.layout = this.layout === "pages" ? "scroll" : "pages";
          this.dispatchEvent(
            new CustomEvent("layout", { detail: { layout: this.layout } }),
          );
        });
        f.full!.addEventListener(
          "click",
          () => void this.setFullPage(!this.fullPage),
        );
      }
      this.append(bar);
      return bar;
    }
  }
  return LabSheet;
}
