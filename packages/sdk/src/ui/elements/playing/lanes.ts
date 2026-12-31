import { announce } from "../../announce";
import {
  copyItem,
  currentIndex,
  currentWord,
  formatTime,
  itemEnd,
  moveItem,
  readLanes,
  timeNow,
  type Lane,
} from "./lanes-layout";
import { LabElement, escapeHtml, numberAttr, type Deps } from "../shared";

type Source = "media" | "video" | "clock" | null;

/** The <lab-lanes> element, given the SDK services it uses. */
export function lanes({
  clock,
  media,
  video,
}: Pick<Deps, "clock" | "media" | "video">) {
  // The clock's own time for every lane: seconds from the first beat after a count-in, going on through a pause.
  let zero = 0; // the audio time of that first beat
  let playing = false;
  let counting = false;
  let held = 0; // where the last run stopped or paused
  const clockTime = () =>
    !playing ? held : counting ? 0 : Math.max(0, clock.inputTime() - zero);
  clock.on("start", () => {
    // On from the pause; after a stop, the first beat (at once) or the count-in puts it back to 0.
    playing = true;
    counting = false;
    zero = clock.inputTime() - held;
  });
  clock.on("stop", () => {
    held = clockTime();
    playing = false;
  });
  clock.onBeat(
    ({ time, countingIn, pass, passStart }) => {
      counting = countingIn;
      if (!countingIn && pass === 0 && passStart) zero = time;
    },
    { duringCountIn: true },
  );
  // ---------- <lab-lanes source="media" seconds="8" editable> ----------
  class Lanes extends LabElement {
    static observedAttributes = ["seconds", "source", "editable"];
    #lanes: Lane[] = [];
    #state = { time: 0, playing: false, rate: 1 };
    #reportedAt = 0;
    /** The time last drawn: when it changes the strips slide, and a scroll left by the keyboard goes. */
    #drawnAt = -1;
    #frame = 0;
    #current: number[] = [];
    /** The word lit in each lane's current line (-1 for none), so #draw only touches what changed. */
    #currentWord: number[] = [];

    protected build() {
      this.innerHTML = '<div class="lab-lanes-rows"></div>';
      this.addEventListener("click", (event) => {
        const button = (event.target as Element).closest<HTMLElement>(
          ".lab-lane-item",
        );
        if (!button || !this.contains(button)) return;
        const item = this.#item(button);
        if (item) this.seek(item.time);
      });
      this.addEventListener("keydown", (event) => this.#key(event));
      this.#layout();
    }
    protected subscribe() {
      const source = this.#source;
      if (source === "media" || source === "video") {
        const player = source === "media" ? media : video;
        const update = (state: {
          time: number;
          playing: boolean;
          rate?: number;
        }) => {
          this.#state = {
            time: state.time,
            playing: state.playing,
            rate: state.rate ?? 1,
          };
          this.#reportedAt = performance.now();
          this.#loop();
        };
        update(player.state);
        this.cleanups.push(player.onChange(update));
      } else if (source === "clock") {
        const begin = () => {
          this.#state = { time: 0, playing: true, rate: 1 };
          this.#loop();
        };
        if (playing) begin();
        this.cleanups.push(
          clock.on("start", begin),
          clock.on("stop", () => {
            this.#state = { time: this.time, playing: false, rate: 1 };
            this.#draw();
          }),
        );
      }
      const resize = new ResizeObserver(() => this.#layout());
      resize.observe(this);
      this.cleanups.push(
        () => resize.disconnect(),
        () => {
          cancelAnimationFrame(this.#frame);
          this.#frame = 0;
        },
      );
    }
    attributeChangedCallback(name: string) {
      if (!this.built) return;
      if (name === "source" && this.isConnected) {
        // Follow the new source.
        this.disconnectedCallback();
        this.subscribe();
      }
      this.#layout();
    }

    get #source(): Source {
      const source = this.getAttribute("source");
      return source === "media" || source === "video" || source === "clock"
        ? source
        : null;
    }
    /** Seconds shown across the lanes; the playhead sits a quarter of the way in. */
    get seconds() {
      return Math.min(60, Math.max(2, numberAttr(this, "seconds", 8)));
    }
    /** Where the playhead is, in seconds. Settable when there's no source. */
    get time() {
      if (this.#source === "clock")
        return this.#state.playing ? clockTime() : this.#state.time;
      return timeNow(this.#state, this.#reportedAt, performance.now());
    }
    set time(seconds: number) {
      if (this.#source || !Number.isFinite(seconds)) return;
      this.#state = { time: Math.max(0, seconds), playing: false, rate: 1 };
      this.#draw();
    }
    /** The lanes: [{ name, items: [{ time, end?, text, words? }] }]. */
    get lanes(): Lane[] {
      return this.#lanes.map((lane) => ({
        name: lane.name,
        items: lane.items.map(copyItem),
      }));
    }
    /**
     * Show lanes, e.g. [{ name: "Chords", items: [{ time: 0, text: "G" }] }, { name: "Lyrics", items }].
     * A lyric line can carry per-word times, `words: [{ time, text }]`, to light each word as it's sung.
     */
    show(lanes: Parameters<typeof readLanes>[0]) {
      this.#lanes = readLanes(lanes);
      if (this.built) this.#layout();
    }
    /** Add an item at a time (now, by default): tap a chord in while the song plays. */
    place(lane: string | number, text: string, time = this.time) {
      const target =
        typeof lane === "number"
          ? this.#lanes[lane]
          : this.#lanes.find((l) => l.name === lane);
      if (!target || !Number.isFinite(time)) return;
      const item = {
        time: Math.max(0, Math.round(time * 100) / 100),
        text: String(text).slice(0, 200),
      };
      target.items.push(item);
      target.items.sort((a, b) => a.time - b.time);
      this.#changed(`${item.text} placed at ${formatTime(item.time, true)}`);
    }
    /** Jump to a time: fires "seek" with { time } for the tool, which can keep the player where it is
     * (preventDefault), and moves the media or video. */
    seek(seconds: number) {
      const time = Math.max(0, seconds);
      if (!this.#source) this.time = time;
      const stays = !this.dispatchEvent(
        new CustomEvent("seek", { detail: { time }, cancelable: true }),
      );
      if (stays) return;
      if (this.#source === "media") media.seek(time).catch(() => {});
      else if (this.#source === "video") video.seek(time).catch(() => {});
    }

    #item(button: Element) {
      const lane = this.#lanes[Number((button as HTMLElement).dataset.lane)];
      return lane?.items[Number((button as HTMLElement).dataset.index)] ?? null;
    }
    /** Editing by keyboard: Delete removes the focused item, arrows nudge it (Shift: a second). */
    #key(event: KeyboardEvent) {
      if (!this.hasAttribute("editable")) return;
      const button = (event.target as Element).closest<HTMLElement>(
        ".lab-lane-item",
      );
      if (!button) return;
      const laneIndex = Number(button.dataset.lane);
      const lane = this.#lanes[laneIndex];
      const item = this.#item(button);
      if (!lane || !item) return;
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        const at = lane.items.indexOf(item);
        lane.items.splice(at, 1);
        // The focus goes to the item that took its place, or the one before it.
        this.#changed(
          `${item.text} removed`,
          laneIndex,
          Math.min(at, lane.items.length - 1),
        );
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const step =
          (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 1 : 0.1);
        moveItem(item, Math.max(0, Math.round((item.time + step) * 100) / 100));
        if (item.end !== undefined && item.end <= item.time) delete item.end;
        lane.items.sort((a, b) => a.time - b.time);
        this.#changed(
          `${item.text} at ${formatTime(item.time, true)}`,
          laneIndex,
          lane.items.indexOf(item),
        );
      }
    }
    #changed(message: string, focusLane?: number, focusIndex?: number) {
      this.#layout();
      if (focusLane !== undefined)
        this.querySelector<HTMLElement>(
          `.lab-lane-item[data-lane="${focusLane}"][data-index="${focusIndex}"]`,
        )?.focus();
      announce(message);
      this.dispatchEvent(
        new CustomEvent("change", { detail: { lanes: this.lanes } }),
      );
    }

    #loop() {
      if (this.#frame || !this.isConnected) return;
      const tick = () => {
        this.#frame = 0;
        this.#draw();
        if (this.#state.playing && this.isConnected)
          this.#frame = requestAnimationFrame(tick);
      };
      this.#frame = requestAnimationFrame(tick);
    }

    /** Lay the items out along each strip (seconds × pixels per second); #draw only slides the strips. */
    #layout() {
      const rows = this.querySelector(".lab-lanes-rows");
      if (!rows) return;
      const editable = this.hasAttribute("editable");
      rows.innerHTML = this.#lanes
        .map(
          (
            lane,
            l,
          ) => `<div class="lab-lane" role="group" aria-label="${escapeHtml(lane.name)}">
          <span class="lab-lane-name" aria-hidden="true">${escapeHtml(lane.name)}</span>
          <div class="lab-lane-track"><div class="lab-lane-strip">${lane.items
            .map(
              (
                item,
                i,
              ) => `<button type="button" class="lab-lane-item" data-lane="${l}" data-index="${i}"
              aria-label="${escapeHtml(item.text)}, at ${formatTime(item.time)}"${editable ? ' title="Tap to play from here. Arrow keys move it, Delete removes it."' : ""}>${
                // Timed words are drawn one by one so the one being sung can light; the label says the line.
                item.words
                  ? item.words
                      .map(
                        (word, w) =>
                          `<span class="lab-lane-word" data-word="${w}">${escapeHtml(word.text)}</span>`,
                      )
                      .join(" ")
                  : escapeHtml(item.text)
              }</button>`,
            )
            .join("")}</div></div></div>`,
        )
        .join("");
      this.#current = [];
      this.#currentWord = [];
      const track = this.querySelector<HTMLElement>(".lab-lane-track");
      const perSecond = (track?.clientWidth || 400) / this.seconds;
      this.#lanes.forEach((lane, l) => {
        lane.items.forEach((item, i) => {
          const button = rows.querySelector<HTMLElement>(
            `.lab-lane-item[data-lane="${l}"][data-index="${i}"]`,
          )!;
          button.style.left = `${item.time * perSecond}px`;
          button.style.width = `${Math.max(24, (itemEnd(lane.items, i) - item.time) * perSecond - 3)}px`;
        });
      });
      this.#draw();
    }
    /** Slide each strip so the playhead (a quarter of the way in) is at the current time; light what's sounding. */
    #draw() {
      const track = this.querySelector<HTMLElement>(".lab-lane-track");
      if (!track) return;
      const time = this.time;
      const perSecond = track.clientWidth / this.seconds;
      const shift = track.clientWidth * 0.25 - time * perSecond;
      const moved = time !== this.#drawnAt;
      this.#drawnAt = time;
      for (const strip of this.querySelectorAll<HTMLElement>(
        ".lab-lane-strip",
      )) {
        strip.style.transform = `translateX(${shift}px)`;
        // Tabbing to an item out of view scrolls its track; once the time moves, the lanes line up again.
        if (moved && strip.parentElement?.scrollLeft)
          strip.parentElement.scrollLeft = 0;
      }
      this.#lanes.forEach((lane, l) => {
        const index = currentIndex(lane.items, time);
        if (this.#current[l] !== index) {
          this.querySelector(
            `.lab-lane-item[data-lane="${l}"][aria-current]`,
          )?.removeAttribute("aria-current");
          if (index >= 0)
            this.querySelector(
              `.lab-lane-item[data-lane="${l}"][data-index="${index}"]`,
            )?.setAttribute("aria-current", "true");
          this.#current[l] = index;
        }
        this.#lightWord(
          l,
          index,
          index >= 0 ? currentWord(lane.items[index]!.words, time) : -1,
        );
      });
    }
    /**
     * Karaoke: in a line with timed words, the word being sung gets .lab-lane-word-current and the
     * ones before it .lab-lane-word-sung. Only classes change (no aria-current, no announcement), so
     * screen readers aren't told about every word; they hear the line from the item's label.
     */
    #lightWord(lane: number, index: number, word: number) {
      const key = index < 0 || word < 0 ? -1 : index * 1000 + word;
      if (this.#currentWord[lane] === key) return;
      this.#currentWord[lane] = key;
      for (const old of this.querySelectorAll(
        `.lab-lane-item[data-lane="${lane}"] .lab-lane-word-current, .lab-lane-item[data-lane="${lane}"] .lab-lane-word-sung`,
      )) {
        old.classList.remove("lab-lane-word-current", "lab-lane-word-sung");
      }
      if (key < 0) return;
      const words = this.querySelectorAll(
        `.lab-lane-item[data-lane="${lane}"][data-index="${index}"] .lab-lane-word`,
      );
      words.forEach((element, w) => {
        if (w < word) element.classList.add("lab-lane-word-sung");
        else if (w === word) element.classList.add("lab-lane-word-current");
      });
      // A long line can be wider than its item: keep the word being sung in view.
      const current = words[word] as HTMLElement | undefined;
      const button = current?.parentElement;
      if (
        current &&
        button &&
        current.offsetLeft + current.offsetWidth >
          button.scrollLeft + button.clientWidth
      ) {
        button.scrollLeft = current.offsetLeft - 8;
      }
    }
  }
  return Lanes;
}
