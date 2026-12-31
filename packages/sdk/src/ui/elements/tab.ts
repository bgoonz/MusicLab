import {
  bendLabel,
  nextOnString,
  noteValue,
  parseTab,
  speakLength,
  speakPosition,
  tabTuning,
  writeTab,
  type TabNote,
  type TabPosition,
  type TabToken,
} from "../tab-model";
import {
  escapeHtml,
  LabElement,
  MARKS,
  numberAttr,
  onTap,
  type Mark,
} from "./shared";

/** Drawing units: between strings, per beat, and the narrowest a note's column gets. */
const LINE_GAP = 12;
const BEAT_WIDTH = 28;
const MIN_COLUMN = 20;
const BAR_PAD = 10;
const LEFT = 34;
const RIGHT = 6;
const TOP = 10;
/** Room above the top string for bends, palm mutes and slurs. */
const ABOVE_ROOM = 16;
/** Space between one line of tab and the next. */
const LINE_SPACING = 18;
/** Room under the lowest string for the rhythm's stems, and for a triplet's 3 under those. */
const RHYTHM_ROOM = 18;
const TRIPLET_ROOM = 9;

interface Column {
  token: number;
  note: number;
  x: number;
  width: number;
}
interface Bar {
  index: number;
  columns: Column[];
  width: number;
}
interface Line {
  bars: Bar[];
  y: number;
  stretch: number;
  width: number;
}

/** The <lab-tab> element: guitar or bass tab on its own, with each note's string and fret chosen. */
export function tab() {
  // ---------- <lab-tab notes="3@6 0@5 2@5 | G3@4 | 5@3h 7@3p 5@3s 7@2b" tuning="guitar" capo="2" written scale="1.4" bars-per-line="4" rhythm open> ----------
  class Tab extends LabElement {
    static observedAttributes = [
      "notes",
      "tuning",
      "tab",
      "capo",
      "written",
      "scale",
      "bars-per-line",
      "numbers",
      "rhythm",
      "open",
    ];
    #tokens: TabToken[] = [];
    #marks = new Map<number, Mark>();
    #lines: Line[] = [];
    #top = TOP;
    #barOf: number[] = [];
    #cursor: { index: number; string: number } | null = null;
    #loop: { from: number; to: number } | null = null;
    #playing: number | null = null;
    #width = 0;
    #notesKey = "";
    #notesCache:
      | {
          positions: TabPosition[];
          midi: number[];
          beats: number;
          rest: boolean;
          bar: number;
        }[]
      | null = null;
    /** Empty room (CSS px) kept under the cursor's line, for an editing palette; the line it's under. */
    #room = 0;
    #roomLine = -1;
    #roomTop: number | null = null;

    protected build() {
      this.#render();
    }
    protected subscribe() {
      // Lines follow the width: redraw when it changes enough to move a line break.
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(() => {
        const width = this.clientWidth;
        if (width && Math.abs(width - this.#width) > 8) this.#render();
      });
      observer.observe(this);
      this.cleanups.push(() => observer.disconnect());
      this.cleanups.push(onTap(this, (event) => this.#pick(event)));
    }
    attributeChangedCallback() {
      if (this.built) this.#render();
    }

    /** Show notes, in the text the `notes` attribute takes. */
    show(notes: string | string[]) {
      this.setAttribute(
        "notes",
        Array.isArray(notes) ? notes.join(" ") : notes,
      );
    }
    /**
     * Notes and rests (as `.notes` gives them: { positions, beats }) as text for `.show()` or to save, with a
     * bar line every `bar` beats. A full last bar ends with "|", so the next note starts a new one.
     */
    text(notes: readonly TabNote[], { bar = 4 }: { bar?: number } = {}) {
      return writeTab(notes, bar);
    }
    /**
     * Notes and rests in order (bar lines left out): { positions: [{ string, fret, midi, bend?, hammer?,
     * pull?, slide?, vibrato?, mute?, palmMute?, harmonic? }], midi, beats, rest, held?, bar }. `bar` counts from 0;
     * `held` is a rest in which the note before goes on (tied).
     * The same array until the notes change, so `tab.notes[i]` is cheap; copy a note before changing it.
     */
    get notes() {
      if (this.#notesCache) return this.#notesCache;
      let index = 0;
      return (this.#notesCache = this.#tokens.flatMap((token) => {
        if (token.kind === "bar") return [];
        const positions =
          token.kind === "note" ? token.positions.map((p) => ({ ...p })) : [];
        return [
          {
            positions,
            midi: positions.filter((p) => !p.mute).map((p) => p.midi),
            beats: token.beats,
            rest: token.kind === "rest",
            ...(token.kind === "rest" && token.held ? { held: true } : {}),
            bar: this.#barOf[index++] ?? 0,
          },
        ];
      }));
    }
    /** Number of bars. */
    get bars() {
      return Math.max(1, (this.#barOf.at(-1) ?? 0) + 1);
    }
    /** How many lines the tab is drawn on now. */
    get lines() {
      return this.#lines.length;
    }
    /** Mark notes by index in .notes: "active" (the one playing), "good", "bad" or "hint". */
    highlight(indexes: number | number[], mark: Mark = "active") {
      for (const index of Array.isArray(indexes) ? indexes : [indexes])
        this.#marks.set(index, mark);
      this.#paint();
    }
    /** Clear marks (all, or one kind). */
    clear(mark?: Mark) {
      for (const [index, value] of [...this.#marks])
        if (!mark || value === mark) this.#marks.delete(index);
      this.#paint();
    }
    /** Shade bars `from` to `to` (from 0, inclusive) as the loop; null clears it. */
    loop(from: number | null, to: number | null = from) {
      this.#loop =
        from === null || to === null
          ? null
          : { from: Math.min(from, to), to: Math.max(from, to) };
      this.#drawOverlays();
    }
    /**
     * Shade bar `bar` (from 0) softly as the one being played, under the loop's shading; null clears
     * it. `.barElement(bar)` is the shading, to scroll the bar into view.
     */
    playing(bar: number | null) {
      if (bar === this.#playing) return;
      this.#playing = bar;
      this.#drawOverlays();
    }
    /** The playing bar's shading (see `.playing`), or null. */
    barElement(bar: number) {
      return this.querySelector<SVGRectElement>(
        `.lab-tab-playing[data-bar="${bar}"]`,
      );
    }
    /**
     * Show an editing cursor on note `index` (in .notes) and `string`; null hides it. With the `open`
     * attribute, `notes.length` is the place where the next note goes.
     */
    cursor(index: number | null, string?: number) {
      this.#cursor = index === null ? null : { index, string: string ?? 1 };
      // The room follows the cursor to its line.
      const found = index === null ? null : this.#column(index);
      const line = found ? this.#lines.indexOf(found.line) : -1;
      if (this.#room && line !== this.#roomLine) this.#render();
      else this.#drawOverlays();
      this.#column(index ?? -1)?.element?.scrollIntoView?.({
        block: "nearest",
        inline: "nearest",
      });
    }
    /**
     * Keep `px` of empty room under the line with the cursor (lines below move down), e.g. for an editing
     * palette placed there; 0 removes it. `.roomTop` is where the room starts, in px from the top.
     */
    room(px: number) {
      const next = Math.max(0, Math.round(px));
      if (next === this.#room) return;
      this.#room = next;
      this.#render();
    }
    /** Where the room under the cursor's line starts (px from the element's top), or null. */
    get roomTop() {
      return this.#roomTop;
    }
    /** The drawn group of note `index`, for scrolling it into view. */
    noteElement(index: number) {
      return this.querySelector<SVGGElement>(
        `.lab-tab-note[data-index="${index}"]`,
      );
    }

    #tuning() {
      return (
        this.getAttribute("tuning") || this.getAttribute("tab") || "guitar"
      );
    }

    #column(index: number) {
      for (const line of this.#lines) {
        for (const bar of line.bars) {
          const column = bar.columns.find((c) => c.note === index);
          if (column)
            return { line, bar, column, element: this.noteElement(index) };
        }
      }
      return null;
    }

    #render() {
      const tuning = tabTuning(this.#tuning());
      const notesKey = [
        this.getAttribute("notes"),
        this.#tuning(),
        this.getAttribute("capo"),
        this.hasAttribute("written"),
      ].join("|");
      this.#tokens = parseTab(this.getAttribute("notes"), {
        tuning: this.#tuning(),
        capo: numberAttr(this, "capo", 0),
        written: this.hasAttribute("written"),
      });
      // New notes clear the marks; a redraw for a new width keeps them.
      if (notesKey !== this.#notesKey) {
        this.#marks.clear();
        this.#notesKey = notesKey;
        this.#notesCache = null;
      }
      const tokens = this.#tokens;
      const strings = tuning.length;
      const scale = numberAttr(this, "scale", 1.4);
      this.#width = this.clientWidth;

      // Bars, each a list of columns, as wide as their beats.
      const bars: Bar[] = [{ index: 0, columns: [], width: BAR_PAD }];
      this.#barOf = [];
      let note = 0;
      tokens.forEach((token, t) => {
        if (token.kind === "bar") {
          if (bars.at(-1)!.columns.length)
            bars.push({ index: bars.length, columns: [], width: BAR_PAD });
          return;
        }
        // As wide as its beats, but never narrower than its widest label ("12", "<12>") needs.
        const label =
          token.kind === "note"
            ? Math.max(...token.positions.map((p) => labelOf(p).length))
            : 1;
        const width = Math.max(
          MIN_COLUMN,
          token.beats * BEAT_WIDTH,
          label * 7.2 + 8,
        );
        const bar = bars.at(-1)!;
        bar.columns.push({ token: t, note, x: 0, width });
        bar.width += width;
        this.#barOf[note++] = bar.index;
      });
      // Being written: an empty place after the last note, in a new bar when the last one is full.
      const open = this.hasAttribute("open");
      if (open) {
        const bar = bars.at(-1)!;
        bar.columns.push({ token: -1, note, x: 0, width: BEAT_WIDTH });
        bar.width += BEAT_WIDTH;
      }
      if (bars.length > 1 && !bars.at(-1)!.columns.length) bars.pop();

      // Lines: a fixed number of bars each, or as many as fit the width. A bar too wide for a
      // line on its own is split between notes.
      const perLine = Math.max(
        0,
        Math.floor(numberAttr(this, "bars-per-line", 0)),
      );
      const room =
        this.#width > 0 ? this.#width / scale - LEFT - RIGHT : Infinity;
      const pieces: Bar[] = [];
      for (const bar of bars) {
        if (perLine || bar.width <= room) {
          pieces.push(bar);
          continue;
        }
        let piece: Bar = { index: bar.index, columns: [], width: BAR_PAD };
        for (const column of bar.columns) {
          if (piece.columns.length && piece.width + column.width > room) {
            pieces.push(piece);
            piece = { index: bar.index, columns: [], width: BAR_PAD };
          }
          piece.columns.push(column);
          piece.width += column.width;
        }
        pieces.push(piece);
      }
      const lines: Line[] = [];
      for (const bar of pieces) {
        const line = lines.at(-1);
        const full =
          !line ||
          (perLine
            ? line.bars.length >= perLine
            : line.width + bar.width > room);
        if (full)
          lines.push({ bars: [bar], y: 0, stretch: 1, width: bar.width });
        else {
          line.bars.push(bar);
          line.width += bar.width;
        }
      }

      const above = tokens.some(
        (t) =>
          t.kind === "note" &&
          t.positions.some(
            (p) =>
              p.bend !== undefined ||
              p.palmMute ||
              ((p.hammer || p.pull) && p.string === 1),
          ),
      );
      const top = TOP + (above || lines.length > 1 ? ABOVE_ROOM : 0);
      this.#top = top;
      const staffHeight = (strings - 1) * LINE_GAP;
      const rhythm = this.hasAttribute("rhythm");
      const rhythmRoom = !rhythm
        ? 0
        : tokens.some((t) => t.kind === "note" && noteValue(t.beats).triplet)
          ? RHYTHM_ROOM + TRIPLET_ROOM
          : RHYTHM_ROOM;
      const lineHeight = top + staffHeight + rhythmRoom + LINE_SPACING;
      // Lines but the last fill the width (as printed tab does); a short last line keeps its size.
      const fill = Number.isFinite(room)
        ? room
        : Math.max(...lines.map((l) => l.width));
      // Room under the cursor's line, in drawing units (the drawing is `scale` px per unit).
      const cursorNote = this.#cursor?.index;
      this.#roomLine =
        this.#room && cursorNote !== undefined
          ? lines.findIndex((l) =>
              l.bars.some((b) => b.columns.some((c) => c.note === cursorNote)),
            )
          : -1;
      const roomUnits = this.#roomLine >= 0 ? this.#room / scale : 0;
      lines.forEach((line, i) => {
        line.y =
          i * lineHeight +
          (this.#roomLine >= 0 && i > this.#roomLine ? roomUnits : 0);
        // (Nor does the line being written stretch: its notes would move with each one added.)
        const last = i === lines.length - 1;
        const stretch =
          lines.length > 1 && (!last || (!open && line.width > fill * 0.6))
            ? fill / line.width
            : 1;
        line.stretch = Math.max(1, stretch);
        let x = LEFT;
        for (const bar of line.bars) {
          x += (BAR_PAD / 2) * line.stretch;
          for (const column of bar.columns) {
            column.x =
              x + (Math.min(column.width, MIN_COLUMN + 4) / 2) * line.stretch;
            x += column.width * line.stretch;
          }
          x += (BAR_PAD / 2) * line.stretch;
        }
        line.width = open && last ? Math.max(x - LEFT, fill) : x - LEFT;
      });
      this.#lines = lines;

      const lineY = (line: Line, string: number) =>
        line.y + top + (string - 1) * LINE_GAP;
      const halfWidth = (p: TabPosition) => labelOf(p).length * 3.6 + 2;
      const where = new Map<number, { line: Line; x: number }>();
      for (const line of lines)
        for (const bar of line.bars)
          for (const column of bar.columns)
            where.set(column.token, { line, x: column.x });

      const parts: string[] = [];
      const moves: string[] = [];
      const spoken: string[] = [];
      const total = LEFT + Math.max(...lines.map((l) => l.width)) + RIGHT;
      lines.forEach((line) => {
        const y0 = lineY(line, 1);
        const y1 = lineY(line, strings);
        const right = LEFT + line.width;
        const strokes = Array.from(
          { length: strings },
          (_, s) =>
            `<line x1="4" x2="${right}" y1="${lineY(line, s + 1)}" y2="${lineY(line, s + 1)}"/>`,
        ).join("");
        parts.push(
          `<g class="lab-tab-strings">${strokes}<line x1="4" x2="4" y1="${y0}" y2="${y1}"/><line x1="${right}" x2="${right}" y1="${y0}" y2="${y1}"/></g>`,
        );
        const middle = (y0 + y1) / 2;
        parts.push(
          ["T", "A", "B"]
            .map(
              (letter, i) =>
                `<text class="lab-tab-sign" x="18" y="${middle + (i - 1) * 11}">${letter}</text>`,
            )
            .join(""),
        );
        if (lines.length > 1 && this.getAttribute("numbers") !== "false")
          parts.push(
            `<text class="lab-tab-number" x="4" y="${y0 - 9}">${line.bars[0]!.index + 1}</text>`,
          );
        // Bar lines between bars on this line (the line's ends are drawn above).
        let x = LEFT;
        line.bars.forEach((bar, b) => {
          x += bar.width * line.stretch;
          if (b < line.bars.length - 1 && line.bars[b + 1]!.index !== bar.index)
            parts.push(
              `<line class="lab-tab-bar" x1="${x}" x2="${x}" y1="${y0}" y2="${y1}"/>`,
            );
        });
      });

      if (rhythm)
        for (const line of lines)
          parts.push(
            drawRhythm(tokens, line, {
              bottom: lineY(line, strings),
              middle: lineY(line, Math.ceil(strings / 2)),
            }),
          );

      let index = 0;
      tokens.forEach((token, t) => {
        if (token.kind === "bar") {
          spoken.push("bar line");
          return;
        }
        const at = where.get(t)!;
        const center = at.x;
        if (token.kind === "note") {
          const numbers = token.positions.map((p) => {
            const y = lineY(at.line, p.string);
            const half = halfWidth(p);
            return `<rect x="${center - half}" y="${y - 6}" width="${half * 2}" height="12"/><text x="${center}" y="${y}">${escapeHtml(labelOf(p))}</text>`;
          });
          const said: string[] = [];
          for (const p of token.positions) {
            const next =
              p.hammer || p.pull || p.slide
                ? nextOnString(tokens, t, p.string)
                : null;
            said.push(speakPosition(p, next?.position));
            const y = lineY(at.line, p.string);
            const from = center + halfWidth(p);
            const landing = next ? where.get(next.index) : undefined;
            const sameLine = landing && landing.line === at.line;
            if (p.bend !== undefined) {
              // An arrow curving up from the number to above the top string, with "full", "½"…
              const tip = at.line.y + top - ABOVE_ROOM + 7;
              moves.push(
                `<g class="lab-tab-bend"><path d="M${from} ${y} Q${from + 9} ${y} ${from + 9} ${tip + 3}"/>` +
                  `<path class="lab-tab-head" d="M${from + 6} ${tip + 5} L${from + 9} ${tip} L${from + 12} ${tip + 5}Z"/>` +
                  `<text x="${from + 9}" y="${tip - 4}">${bendLabel(p.bend)}</text></g>`,
              );
            }
            if ((p.hammer || p.pull) && next) {
              // A slur over the two numbers, lettered H or P (to the line's end when the next note wraps).
              const right = sameLine
                ? landing.x
                : Math.min(center + 18, LEFT + at.line.width);
              const lift = y - 7;
              moves.push(
                `<g class="lab-tab-${p.hammer ? "hammer" : "pull"}"><path d="M${center} ${lift} Q${(center + right) / 2} ${lift - 9} ${right} ${lift}"/>` +
                  `<text x="${(center + right) / 2}" y="${lift - 8}">${p.hammer ? "H" : "P"}</text></g>`,
              );
            }
            if (p.slide) {
              const rise = !next ? 3 : next.position.fret >= p.fret ? 3 : -3;
              const end = sameLine
                ? landing.x - halfWidth(next!.position)
                : Math.min(from + 12, LEFT + at.line.width);
              moves.push(
                `<g class="lab-tab-slide"><line x1="${from + 1}" y1="${y + rise}" x2="${end - 1}" y2="${y - rise}"/></g>`,
              );
            }
            if (p.vibrato) {
              const wave = Array.from(
                { length: 4 },
                (_, i) => `q 2 ${i % 2 ? 2.5 : -2.5} 4 0`,
              ).join(" ");
              moves.push(
                `<g class="lab-tab-vibrato"><path d="M${center - 7} ${y - 8} ${wave}"/></g>`,
              );
            }
            if (p.palmMute)
              moves.push(
                `<text class="lab-tab-pm" x="${center}" y="${at.line.y + top - ABOVE_ROOM + 4}">P.M.</text>`,
              );
          }
          parts.push(
            `<g class="lab-tab-note" data-index="${index}" data-bar="${this.#barOf[index]}">${numbers.join("")}</g>`,
          );
          if (rhythm) said.push(speakLength(token.beats));
          spoken.push(said.join(", "));
        } else {
          parts.push(
            `<g class="lab-tab-note lab-tab-rest" data-index="${index}" data-bar="${this.#barOf[index]}"></g>`,
          );
          const what = token.held ? "held" : "rest";
          spoken.push(rhythm ? `${speakLength(token.beats)} ${what}` : what);
        }
        index++;
      });

      const height = lines.length * lineHeight - LINE_SPACING + TOP + roomUnits;
      const label = `Tab, ${strings} strings${lines.length > 1 ? `, ${this.bars} bars on ${lines.length} lines` : ""}${tokens.length ? `: ${spoken.join("; ")}` : ", empty"}`;
      this.innerHTML =
        `<svg viewBox="0 0 ${total} ${height}" width="${Math.round(total * scale)}" height="${Math.round(height * scale)}" role="img" aria-label="${escapeHtml(label)}">` +
        `<g class="lab-tab-overlays"></g>` +
        moves.join("") +
        parts.join("") +
        "</svg>";
      // The room starts just under the cursor line's lowest string (the drawing may be scaled to fit).
      if (this.#roomLine >= 0) {
        const drawn =
          this.querySelector("svg")?.getBoundingClientRect().height ||
          height * scale;
        const unit = drawn / height;
        this.#roomTop = Math.round(
          (lines[this.#roomLine]!.y + top + staffHeight + rhythmRoom + 16) *
            unit,
        );
      } else this.#roomTop = null;
      this.#paint();
      this.#drawOverlays();
    }

    /** The loop's shading and the editing cursor, drawn under the numbers. */
    #drawOverlays() {
      const layer = this.querySelector(".lab-tab-overlays");
      if (!layer) return;
      const strings = tabTuning(this.#tuning()).length;
      const top = this.#top;
      const shapes: string[] = [];
      if (this.#playing !== null) {
        for (const line of this.#lines) {
          let x = LEFT;
          for (const bar of line.bars) {
            const width = bar.width * line.stretch;
            if (bar.index === this.#playing)
              shapes.push(
                `<rect class="lab-tab-playing" data-bar="${bar.index}" x="${x}" y="${line.y + top - 10}" width="${width}" height="${(strings - 1) * LINE_GAP + 20}" rx="3"/>`,
              );
            x += width;
          }
        }
      }
      if (this.#loop) {
        for (const line of this.#lines) {
          let x = LEFT;
          for (const bar of line.bars) {
            const width = bar.width * line.stretch;
            if (bar.index >= this.#loop.from && bar.index <= this.#loop.to) {
              shapes.push(
                `<rect class="lab-tab-loop" x="${x}" y="${line.y + top - 6}" width="${width}" height="${(strings - 1) * LINE_GAP + 12}"/>`,
              );
            }
            x += width;
          }
        }
      }
      if (this.#cursor) {
        const found = this.#column(this.#cursor.index);
        if (found) {
          const string = Math.min(strings, Math.max(1, this.#cursor.string));
          const y = found.line.y + top + (string - 1) * LINE_GAP;
          shapes.push(
            `<rect class="lab-tab-column" x="${found.column.x - 11}" y="${found.line.y + top - 7}" width="22" height="${(strings - 1) * LINE_GAP + 14}" rx="4"/>` +
              `<rect class="lab-tab-cursor" x="${found.column.x - 10}" y="${y - 7}" width="20" height="14" rx="3"/>`,
          );
        }
      }
      layer.innerHTML = shapes.join("");
    }

    /** A tap on the tab: say which note (or rest), bar and string it was nearest. */
    #pick(event: PointerEvent) {
      const svg = this.querySelector("svg");
      const matrix = svg?.getScreenCTM?.();
      if (!svg || !matrix || !this.#lines.length) return;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        matrix.inverse(),
      );
      const strings = tabTuning(this.#tuning()).length;
      const line = this.#lines.reduce((best, l) =>
        Math.abs(point.y - (l.y + this.#top + ((strings - 1) * LINE_GAP) / 2)) <
        Math.abs(
          point.y - (best.y + this.#top + ((strings - 1) * LINE_GAP) / 2),
        )
          ? l
          : best,
      );
      const columns = line.bars.flatMap((bar) =>
        bar.columns.map((column) => ({ bar, column })),
      );
      if (!columns.length) return;
      const nearest = columns.reduce((best, c) =>
        Math.abs(c.column.x - point.x) < Math.abs(best.column.x - point.x)
          ? c
          : best,
      );
      const string = Math.min(
        strings,
        Math.max(1, Math.round((point.y - line.y - this.#top) / LINE_GAP) + 1),
      );
      this.dispatchEvent(
        new CustomEvent("pick", {
          bubbles: true,
          detail: {
            index: nearest.column.note,
            bar: nearest.bar.index,
            string,
          },
        }),
      );
    }

    #paint() {
      for (const group of this.querySelectorAll<SVGGElement>(".lab-tab-note")) {
        const mark = this.#marks.get(Number(group.dataset.index));
        for (const name of MARKS)
          group.classList.toggle(`lab-tab-${name}`, mark === name);
      }
    }
  }
  return Tab;
}

/** What a position shows: its fret, "x" for a dead note, "<12>" for a harmonic. */
function labelOf(p: TabPosition) {
  if (p.mute) return "x";
  if (p.harmonic) return `<${p.fret}>`;
  return String(p.fret);
}

const at = (n: number) => Math.round(n * 100) / 100;
const dot = (x: number, y: number, r = 1.3) =>
  `<circle cx="${at(x)}" cy="${at(y)}" r="${r}" fill="currentColor" stroke="none"/>`;

/**
 * The rhythm of one line, as printed tab shows it: a stem under each note (none for a whole note, a short
 * one for a half), flags or beams for eighths and shorter, joined within a beat, a dot, a triplet's 3; and
 * the rests on the strings.
 */
function drawRhythm(
  tokens: readonly TabToken[],
  line: Line,
  { bottom, middle }: { bottom: number; middle: number },
) {
  const top = bottom + 8;
  const end = bottom + 20;
  const parts: string[] = [];
  for (const bar of line.bars) {
    let beat = 0;
    // Eighths and shorter next to each other in one beat share a beam.
    let beamed: { x: number; flags: number }[] = [];
    let beamBeat = -1;
    const flush = () => {
      const alone = beamed.length === 1;
      beamed.forEach(({ x, flags }, i) => {
        for (let f = 0; f < flags; f++) {
          const y = end - f * 3.5;
          const next = beamed[i + 1];
          const before = beamed[i - 1];
          if (alone)
            parts.push(
              `<path d="M${at(x)} ${y} q4 -1 4.5 -6" stroke-width="1.3"/>`,
            );
          else if (next && next.flags > f)
            parts.push(
              `<line x1="${at(x)}" x2="${at(next.x)}" y1="${y}" y2="${y}" stroke-width="2"/>`,
            );
          else if (!(before && before.flags > f))
            parts.push(
              `<line x1="${at(x)}" x2="${at(next ? x + 5 : x - 5)}" y1="${y}" y2="${y}" stroke-width="2"/>`,
            );
        }
      });
      beamed = [];
    };
    for (const column of bar.columns) {
      const token = tokens[column.token];
      if (!token || token.kind === "bar") continue;
      const { value, dotted, triplet } = noteValue(token.beats);
      const x = column.x;
      const inBeat = Math.floor(beat + 1e-6);
      beat += token.beats;
      if (token.kind === "rest" && !token.held) {
        flush();
        parts.push(drawRest(x, middle, value));
        if (dotted) parts.push(dot(x + 7, middle - 2));
        continue;
      }
      // A note held over from the one before: a tie into its stem.
      if (token.kind === "rest")
        parts.push(
          `<path class="lab-tab-tie" d="M${at(x - 12)} ${bottom + 3} q6 4 12 0"/>`,
        );
      if (value < 4)
        parts.push(
          `<line x1="${at(x)}" x2="${at(x)}" y1="${top}" y2="${value === 2 ? top + 6 : end}"/>`,
        );
      if (dotted) parts.push(dot(x + 4, top + 2));
      if (triplet)
        parts.push(
          `<text x="${at(x)}" y="${end + 6}" stroke="none" style="font-size:7px">3</text>`,
        );
      if (value >= 1) {
        flush();
        continue;
      }
      if (inBeat !== beamBeat) flush();
      beamBeat = inBeat;
      beamed.push({ x, flags: value === 0.5 ? 1 : value === 0.25 ? 2 : 3 });
    }
    flush();
  }
  return `<g class="lab-tab-rhythm" fill="none" stroke="currentColor" stroke-width="1.1">${parts.join("")}</g>`;
}

/** A rest, centred on the string at `y`: a block for a whole or half, a squiggle for a quarter, hooks below that. */
function drawRest(x: number, y: number, value: number) {
  if (value >= 2)
    return `<rect x="${at(x - 4)}" y="${value === 4 ? y : y - 4}" width="8" height="4" fill="currentColor" stroke="none"/>`;
  if (value === 1)
    return `<path d="M${at(x - 2)} ${y - 8} l4 5 q-4 3 0 7 q-5 -1 -2 4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  const hooks = value === 0.5 ? 1 : value === 0.25 ? 2 : 3;
  let path = `<path d="M${at(x + 3)} ${y - 5} L${at(x - 1)} ${y + 8}" stroke-width="1.3" stroke-linecap="round"/>`;
  for (let i = 0; i < hooks; i++) {
    const down = i * 4;
    path +=
      dot(x - 3 - i, y - 4 + down, 1.7) +
      `<path d="M${at(x - 3 - i)} ${y - 3 + down} q3 2 ${at(6 - i * 0.3)} -2" stroke-width="1.1"/>`;
  }
  return path;
}
