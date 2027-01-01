import type { Note, OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import {
  clicksIn,
  countInBeats,
  startsBar,
  noteSeconds,
  performed,
  stepAt,
  stepRange,
  swingOf,
  timeInBar,
  timeSteps,
  type Step,
  type StepNote,
  type SheetPerformance,
  type TimedStep,
} from "./sheet-timing";
import {
  barStep,
  checkIsolation,
  clefBoxes,
  pressedClef,
  sameIsolation,
  shortName,
  staveList,
  staveShown,
  stopFor,
  type SheetIsolation,
  type SheetStave,
} from "./sheet-staves";
import { noteKey, noteLoudness } from "./sheet-loudness";
import { sheetPresses } from "./sheet-press";
import { partSounds, type SheetPartSound } from "./sheet-sounds";

export type { SheetIsolation, SheetStave } from "./sheet-staves";
export type { SheetPartSound } from "./sheet-sounds";
export { isolationFromKey, isolationKey } from "./sheet-staves";

/** OpenSheetMusicDisplay's title height (its default 4) for a title: one of about 38 characters fills an A4 page. */
export function titleHeight(title: string): number {
  return Math.min(4, (4 * 38) / Math.max(1, title.length));
}

/**
 * A whole MusicXML score that draws and plays: OpenSheetMusicDisplay (BSD-3) draws it, a cursor
 * follows the notes, and the notes play through whatever `voice` the caller gives (the SDK's
 * instruments in a tool, a small synth on the sandbox's score page). Bars can be looped, slowed
 * down, counted in and clicked, and parts muted. One part or stave can be shown on its own (`isolate`)
 * while every part still plays.
 *
 * OpenSheetMusicDisplay is about a megabyte, so it loads the first time a sheet is made.
 */

/** What makes the sound. Times are in the audio clock's seconds (`now()`). */
export interface SheetVoice {
  now(): number;
  /**
   * The audio-clock time of what the listener hears right now (behind `now()` by the scheduler's
   * look-ahead and the output's delay). The cursor follows it; without it, the cursor follows `now()`.
   */
  heard?(): number;
  /**
   * Prepare a part per instrument in the score, before the first note. `sounds`: what the score says each
   * part is played on (sheet-sounds.ts), in the same order: a drum part's notes are its drums by where they sit.
   */
  parts?(names: string[], sounds?: SheetPartSound[]): void | Promise<void>;
  /** `loudness` (0 to 1): how loud the score says this note is; left out when it doesn't. */
  note(
    midi: number,
    time: number,
    seconds: number,
    part: number,
    loudness?: number,
  ): void;
  click(time: number, accent: boolean): void;
  /** Called when playback stops, to cut notes still sounding. */
  silence?(): void;
  /** Called when playing jumps to another bar (`seek`), to cut what sounds and what is on its way. */
  jump?(): void;
}

export interface SheetPlayOptions {
  /** First bar (from 1). Default 1. */
  from?: number;
  /** Last bar (from 1), inclusive. Default the last bar. */
  to?: number;
  loop?: boolean;
  /** Bars of count-in clicks before the first note. Default 1. */
  countIn?: number;
  /** A click on every beat while it plays. */
  click?: boolean;
  /** Speed: 1 is the marked tempo. 0.25–2. */
  rate?: number;
  /** Speed trainer, with `loop`: add this much speed each pass (0.05 is 5%), up to `rampTo`. */
  ramp?: number;
  /** The speed the trainer stops at. Default 1. */
  rampTo?: number;
  /**
   * How the score was played, to hear it that way (rate 1 is the player's own time): notes at their own moment, as
   * long and as loud as they were. Left out, the page is played as written.
   */
  performance?: SheetPerformance;
}

export interface SheetPosition {
  /** Bar from 1. */
  bar: number;
  /** Times the range has come round (0 on the first pass). */
  pass: number;
  /** Speed of this pass (1 is the marked tempo). */
  rate: number;
  /** Quarter notes a minute written at the cursor: times `rate` is the tempo heard. 0 in wait mode. */
  bpm: number;
  /** MIDI notes that start at the cursor, every part (muted ones too). */
  notes: number[];
  /** Index of the step (each moment a note starts, repeats unrolled) from the start of the score. */
  step: number;
}

export interface SheetInfo {
  title: string;
  bars: number;
  parts: string[];
  /** Every stave, part by part: a piano part has two (upper and lower), a guitar with tab two. */
  staves: SheetStave[];
  /** Quarter notes a minute at the start, as marked (100 when the score has no mark). */
  bpm: number;
}

/** One bar as drawn, in pixels from the top left of everything in the container (scrolled or not). */
export interface SheetBar {
  /** Bars it stands for, from 1: the same bar twice, or the first and last bar of a joined rest. */
  from: number;
  to: number;
  /** Its line of music, from 0. */
  line: number;
  left: number;
  right: number;
  /** The staves, with a little room around them. */
  top: number;
  bottom: number;
  /** The whole line, with what's written above and below the staves. */
  lineTop: number;
  lineBottom: number;
}

export interface SheetOptions {
  voice: SheetVoice;
  /** Colour of the notes and text. Default near-black. */
  ink?: string;
  /** Colour of the notes playing (their heads, stems and flags). */
  cursor?: string;
  /** Draw the title over the music. Default true; false where the page already shows it. */
  title?: boolean;
  /** Colour of the paper in the "pages" layout. Default white. */
  paper?: string;
  /** Each time the cursor moves: its box relative to the container, and the bar. */
  onMove?(
    position: SheetPosition,
    box: { top: number; bottom: number; left: number; right: number },
  ): void;
  onStop?(): void;
  /**
   * With several staves, each one's clef (and the name before it) is a button: this is what pressing it asks
   * to show, that stave alone or, on the one shown alone, every stave again (null). Without it, no buttons.
   */
  onClef?(target: SheetIsolation | null): void;
}

const MAX_STEPS = 50_000;
const LOOKAHEAD = 0.15;

let osmdModule: Promise<typeof import("opensheetmusicdisplay")> | null = null;
/** What a load says when the drawing code didn't arrive: the file is fine, and the next load asks again. */
export const NOT_LOADED =
  "The score couldn't be drawn. Check your connection and try again.";
function loadOsmd() {
  osmdModule ??= import("opensheetmusicdisplay").catch(() => {
    osmdModule = null;
    throw new Error(NOT_LOADED);
  });
  return osmdModule;
}

/** Text of a MusicXML file: plain .musicxml/.xml, or .mxl unzipped. */
export async function sheetText(
  input: string | Blob | ArrayBuffer | Uint8Array,
): Promise<string> {
  if (typeof input === "string") return input;
  const bytes =
    input instanceof Uint8Array
      ? input
      : new Uint8Array(
          input instanceof Blob ? await input.arrayBuffer() : input,
        );
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const { musicXmlFromMxl } = await import("../saving/zip");
    return musicXmlFromMxl(bytes);
  }
  const { xmlText } = await import("../saving/zip");
  return xmlText(bytes);
}

export interface Sheet {
  load(input: string | Blob | ArrayBuffer | Uint8Array): Promise<SheetInfo>;
  readonly info: SheetInfo | null;
  zoom: number;
  readonly playing: boolean;
  play(options?: SheetPlayOptions): Promise<void>;
  /**
   * While it plays, go on from bar `bar` (from 1) at once, with the same loop, speed and click and no count-in.
   * False when it isn't playing, or the bar is outside the bars that play.
   */
  seek(bar: number): boolean;
  /**
   * While it plays, change the click, loop, speed trainer or speed without starting again: the click
   * and speed change from the next bar line, the loop and speed trainer at the end of the pass, and
   * the count-in at the next play().
   */
  adjust(
    options: Pick<
      SheetPlayOptions,
      "loop" | "click" | "rate" | "ramp" | "rampTo" | "countIn"
    >,
  ): void;
  stop(): void;
  /** Silence a part, or only one stave of it (`staff` from 0: a piano's left hand is 1). */
  mute(part: number, muted?: boolean, staff?: number): void;
  isMuted(part: number, staff?: number): boolean;
  /**
   * Show only one part (`{ part }`) or one stave of it (`{ part, staff }`, staff from 0), or every stave
   * again (null). Only the drawing changes: every part still plays, and playing, the cursor, the loop and
   * the speed carry on. Returns what is shown (null for everything).
   */
  isolate(target: SheetIsolation | null): SheetIsolation | null;
  /** What `isolate` shows: null while every stave is drawn. */
  readonly isolated: SheetIsolation | null;
  /** How many staves the first line of music has as drawn (all of them, or just the isolated ones). */
  readonly drawnStaves: number;
  /** Quarter notes a minute written where bar `bar` (from 1) starts. */
  bpmAt(bar: number): number;
  /** Where every bar is drawn, in order. */
  drawnBars(): SheetBar[];
  /** The bar drawn at a point on the screen (client pixels), or null off the music. */
  barAt(clientX: number, clientY: number): SheetBar | null;
  /** Shade bars `from`–`to` (from 1) until it's called again; null for none. Kept when the score redraws. */
  markBars(range: { from: number; to: number } | null): void;
  /**
   * Wait mode: the cursor stops on each note until it's played (`played(midi)`), with no clock. It waits
   * for the parts in `parts` (indexes) or the staves in `staves`, or every part. Returns false without a score.
   */
  wait(options?: {
    from?: number;
    to?: number;
    parts?: number[];
    staves?: { part: number; staff: number }[];
    loop?: boolean;
  }): boolean;
  readonly waiting: boolean;
  /** In wait mode, the MIDI notes still to play at the cursor. */
  expected(): number[];
  /** In wait mode, a key played: "right" (part of the chord), "next" (the cursor moved on), "wrong", or "end" (the range is done). */
  played(midi: number): "right" | "next" | "wrong" | "end";
  /**
   * "scroll" (default): one long sheet that fits the width, sized for the screen (smaller notes on a
   * phone). "pages": printed pages (A4 portrait) shrunk to the width, as the piece would print.
   */
  layout: SheetLayout;
  /** Redraw at the container's width, e.g. after it was resized while hidden. */
  redraw(): void;
  destroy(): void;
}

export type SheetLayout = "scroll" | "pages";

/** The page width "pages" draws at before shrinking to fit: about a printed page's worth of music. */
const PAGE_WIDTH = 820;

/**
 * How much to scale the drawing for a container `width` px wide. "scroll" keeps notes readable but
 * smaller on narrow screens so a line holds more than a bar or two; "pages" fits a whole page's width.
 */
export function sheetScale(layout: SheetLayout, width: number) {
  if (!(width > 0)) return 1;
  if (layout === "pages") return width / PAGE_WIDTH;
  return Math.min(1, Math.max(0.6, width / 760));
}

export function createSheet(
  container: HTMLElement,
  options: SheetOptions,
): Sheet {
  const { voice } = options;
  let osmd: OpenSheetMusicDisplay | null = null;
  let info: SheetInfo | null = null;
  /** What each part is played on, from the score's part list. */
  let sounds: SheetPartSound[] = [];
  let steps: TimedStep[] = [];
  /** The same as the page has them; `steps` is these, or the performance being played. */
  let written: TimedStep[] = [];
  let zoom = 1;
  let layout: SheetLayout = "scroll";
  let drawnWidth = 0;
  /** Muted parts ("0") and staves ("0.1"). */
  const muted = new Set<string>();
  const muteKey = (part: number, staff?: number) =>
    staff === undefined ? String(part) : `${part}.${staff}`;
  let marked: { from: number; to: number } | null = null;
  let marks: HTMLElement | null = null;
  let clefs: HTMLElement | null = null;
  const presses = sheetPresses(container, (stave) =>
    clefs
      ?.querySelector<HTMLElement>(`button[data-stave="${stave}"]`)
      ?.click(),
  );
  /** The parts' names, as `info.parts` has them. */
  let names: string[] = [];
  let shorts: string[] = [];
  let isolated: SheetIsolation | null = null;
  /** The score's own visibility as loaded (a part or voice the file hides stays hidden). */
  let shownAsLoaded: { voices: boolean[]; staves: boolean[] }[] = [];
  /**
   * Times (in whole notes, as steps' `at`) of the places the cursor stops. With every stave drawn they're
   * the steps' own; with staves hidden the cursor skips moments only hidden staves have, so fewer.
   */
  let stops: number[] = [];
  let stopIndex = 0;
  /** Each step's notes as OpenSheetMusicDisplay has them (ties' later notes too), to colour while they play. */
  let stepNotes: Note[][] = [];
  /** The step whose notes are coloured now (-1: none), and what was coloured, to put back. */
  let lit = -1;
  let litNotes: { setColor(color: string, how: object): void }[] = [];

  // Playback state.
  let playing = false;
  /** Counts play() and stop(): a play() whose sounds were still loading when Stop was pressed never starts. */
  let run = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let frame = 0;
  let cursorIndex = 0;
  let range: NonNullable<ReturnType<typeof stepRange>> | null = null;
  let current: Required<Omit<SheetPlayOptions, "performance">> | null = null;
  /** A speed chosen while playing, waiting for the next bar line. */
  let pendingRate: number | null = null;
  let next = 0;
  let pass = 0;
  // Wait mode.
  let waitState: {
    first: number;
    end: number;
    index: number;
    /** The notes waited for, by part or stave (muteKey), or null for all of them. */
    keys: Set<string> | null;
    loop: boolean;
    pass: number;
    got: Set<number>;
  } | null = null;
  /** Where piece time `p` meets audio time `ctx`; one per pass, oldest first. */
  let segments: { ctx: number; p: number; pass: number; rate: number }[] = [];

  async function ensure() {
    if (osmd) return osmd;
    const { OpenSheetMusicDisplay } = await loadOsmd();
    const ink = options.ink ?? "#1b1d22";
    osmd = new OpenSheetMusicDisplay(container, {
      // Redrawn here instead (watchWidth), so the scale follows the width too.
      autoResize: false,
      backend: "svg",
      drawTitle: options.title ?? true,
      drawingParameters: "compacttight",
      defaultColorMusic: ink,
      defaultColorLabel: ink,
      defaultColorTitle: ink,
      defaultColorRest: ink,
      defaultColorNotehead: ink,
      defaultColorStem: ink,
      followCursor: false,
      cursorsOptions: [
        {
          type: 0,
          // Kept (it walks the score) but not seen: the notes playing are coloured instead (Bryan, 19
          // December). With one stave shown it also stayed put while notes crossing from a hidden staff played.
          color: options.cursor ?? "#2f6bff",
          alpha: 0,
          follow: false,
        },
      ],
    });
    applyLayout(osmd);
    watchWidth();
    return osmd;
  }

  function applyLayout(view: OpenSheetMusicDisplay) {
    view.setOptions(
      layout === "pages"
        ? {
            pageFormat: "A4_P",
            pageBackgroundColor: options.paper ?? "#FFFFFF",
          }
        : { pageFormat: "Endless", pageBackgroundColor: undefined },
    );
  }

  /** Draw at the current width, layout and zoom, keeping the cursor where it was. */
  function draw() {
    if (!osmd || !info) return;
    drawnWidth = container.clientWidth;
    osmd.zoom = zoom * sheetScale(layout, drawnWidth);
    nameStaves(osmd);
    osmd.render();
    relight();
    drawMarks();
    drawClefs();
    if (playing || waitState) {
      try {
        osmd.cursor.update();
      } catch {
        /* the cursor redraws on its next move */
      }
    }
  }

  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  let observer: ResizeObserver | null = null;
  function watchWidth() {
    if (observer || typeof ResizeObserver === "undefined") return;
    observer = new ResizeObserver(() => {
      if (Math.abs(container.clientWidth - drawnWidth) < 8) return;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(draw, 150);
    });
    observer.observe(container);
  }

  /** A position on the quarter-note beat grid of a measure in x/4 (see `Step.grid`); undefined in other meters. */
  function beatGrid(
    sheet: OpenSheetMusicDisplay["Sheet"],
    index: number,
    at: number,
    source: number,
  ) {
    const measure = sheet.SourceMeasures[index];
    const signature = measure?.ActiveTimeSignature;
    if (!measure || !signature || signature.Denominator !== 4) return undefined;
    // Bar line (unrolled), moved back by the missing length in a pickup bar.
    return (
      at -
      (source - measure.AbsoluteTimestamp.RealValue) +
      measure.Duration.RealValue -
      signature.RealValue
    );
  }

  /** Walk the cursor once to list every step, repeats unrolled, with its notes. */
  function collect(
    view: OpenSheetMusicDisplay,
    loud: Map<string, number>,
  ): Step[] {
    const sheet = view.Sheet;
    const instruments = sheet.Instruments;
    const fallback =
      sheet.DefaultStartTempoInBpm > 0 ? sheet.DefaultStartTempoInBpm : 100;
    const cursor = view.cursor;
    const list: Step[] = [];
    stepNotes = [];
    cursor.reset();
    const iterator = cursor.Iterator;
    while (!iterator.EndReached && list.length < MAX_STEPS) {
      const notes: Step["notes"] = [];
      const drawn: Note[] = [];
      const inBar =
        iterator.CurrentSourceTimestamp.RealValue -
        (sheet.SourceMeasures[iterator.CurrentMeasureIndex]?.AbsoluteTimestamp
          .RealValue ?? 0);
      for (const entry of iterator.CurrentVoiceEntries ?? []) {
        if (entry.IsGrace) continue;
        for (const note of entry.Notes) {
          if (note.isRest() || !note.Pitch) continue;
          drawn.push(note);
          const tie = note.NoteTie;
          if (tie && tie.StartNote !== note) continue;
          const length = (tie ? tie.Duration : note.Length)?.RealValue ?? 0;
          const part = Math.max(
            0,
            instruments.indexOf(note.ParentStaff.ParentInstrument),
          );
          // OpenSheetMusicDisplay counts half tones from C0 = 0 an octave low: middle C is 48. A part written
          // away from how it sounds (MusicXML <transpose>: a guitar or a bass guitar an octave up, a
          // clarinet in B flat) plays as it sounds.
          const transpose =
            note.ParentStaff.ParentInstrument.PlaybackTranspose || 0;
          const staff = Math.max(
            0,
            instruments[part]?.Staves.indexOf(note.ParentStaff) ?? 0,
          );
          const loudness = loud.get(
            noteKey(
              part,
              iterator.CurrentMeasureIndex,
              inBar,
              note.halfTone + 12,
            ),
          );
          notes.push({
            midi: note.halfTone + 12 + transpose,
            length,
            part,
            staff,
            ...(loudness !== undefined ? { loudness } : {}),
          });
        }
      }
      const at = iterator.CurrentEnrolledTimestamp.RealValue;
      list.push({
        at,
        bpm: iterator.CurrentBpm > 0 ? iterator.CurrentBpm : fallback,
        measure: iterator.CurrentMeasureIndex,
        notes,
        place:
          iterator.CurrentSourceTimestamp.RealValue -
          (sheet.SourceMeasures[iterator.CurrentMeasureIndex]?.AbsoluteTimestamp
            .RealValue ?? 0),
        grid: beatGrid(
          sheet,
          iterator.CurrentMeasureIndex,
          at,
          iterator.CurrentSourceTimestamp.RealValue,
        ),
      });
      stepNotes.push(drawn);
      cursor.next();
    }
    cursor.reset();
    cursor.hide();
    cursorIndex = 0;
    stopIndex = 0;
    stops = list.map((step) => step.at);
    return list;
  }

  /** Walk the cursor once to list where it stops now (after staves were hidden or shown). */
  function walkStops(view: OpenSheetMusicDisplay) {
    const cursor = view.cursor;
    const list: number[] = [];
    cursor.reset();
    const iterator = cursor.Iterator;
    while (!iterator.EndReached && list.length < MAX_STEPS) {
      list.push(iterator.CurrentEnrolledTimestamp.RealValue);
      cursor.next();
    }
    cursor.reset();
    stopIndex = 0;
    stops = list;
  }

  /** Hide every stave but the isolated ones (or show the score as loaded), as OpenSheetMusicDisplay draws it. */
  function applyVisibility(view: OpenSheetMusicDisplay) {
    // A beam across staves (a piano run from one hand's staff to the other's) is drawn after every
    // staff, aimed at both: with one of them hidden its stems ran up to where that staff would be,
    // long lines over the whole score (Bryan's iPhone, 19 December). With one stave shown, each staff
    // beams its own notes; the graphic is made again for it.
    const crossStaff = !isolated;
    if (view.EngravingRules.RenderCrossStaffBeams !== crossStaff) {
      view.EngravingRules.RenderCrossStaffBeams = crossStaff;
      view.updateGraphic();
    }
    view.Sheet.Instruments.forEach((instrument, part) => {
      const loaded = shownAsLoaded[part];
      const partShown = !isolated || isolated.part === part;
      instrument.Voices.forEach((voice, v) => {
        voice.Visible = partShown && (loaded?.voices[v] ?? true);
      });
      instrument.Staves.forEach((staff, s) => {
        staff.Visible =
          staveShown({ part, staff: s }, isolated) &&
          (loaded?.staves[s] ?? true);
      });
    });
  }

  function measureLength(measure: number) {
    return osmd?.Sheet.SourceMeasures[measure]?.Duration.RealValue ?? 1;
  }

  /** Whether a set of parts and staves holds this note. */
  const hasNote = (keys: Set<string>, note: StepNote) =>
    keys.has(muteKey(note.part)) || keys.has(muteKey(note.part, note.staff));

  /** Every line of music drawn, with where its page starts in container pixels. */
  function drawnLines() {
    const outer = container.getBoundingClientRect();
    return (osmd?.GraphicSheet?.MusicPages ?? []).flatMap((page, p) => {
      const svg = (
        osmd!.Drawer?.Backends?.[p] as
          | { getSvgElement?(): SVGElement }
          | undefined
      )?.getSvgElement?.();
      if (!svg) return [];
      const box = svg.getBoundingClientRect();
      const x =
        box.left - outer.left - container.clientLeft + container.scrollLeft;
      const y = box.top - outer.top - container.clientTop + container.scrollTop;
      return page.MusicSystems.map((system) => ({ system, x, y }));
    });
  }

  /** Every bar drawn, in container pixels. Measured each time: it's asked for on a tap and once a line. */
  function drawnBars(): SheetBar[] {
    if (!osmd || !info) return [];
    const unit = 10 * osmd.zoom;
    const list: SheetBar[] = [];
    drawnLines().forEach(({ system, x, y }, line) => {
      const tops = system.StaffLines.map(
        (staff) => staff.PositionAndShape.AbsolutePosition.y,
      );
      if (!tops.length) return;
      const shape = system.PositionAndShape;
      const top = Math.min(...tops);
      const bottom = Math.max(
        ...system.StaffLines.map((staff, i) => tops[i]! + staff.StaffHeight),
      );
      for (const staves of system.GraphicalMeasures) {
        const measure = staves.find((one) => one?.isVisible?.() ?? !!one);
        const source = measure?.parentSourceMeasure;
        // A change of key or time drawn at the end of a line has no bar of its own.
        if (!measure || !source || measure.IsExtraGraphicalMeasure) continue;
        const width = measure.PositionAndShape.Size.width;
        if (!(width > 0)) continue;
        const from = source.measureListIndex + 1;
        const rest = measure.isMultiRestMeasure()
          ? source.multipleRestMeasures
          : 1;
        const left = measure.PositionAndShape.AbsolutePosition.x;
        list.push({
          from,
          to: from + Math.max(1, rest || 1) - 1,
          line,
          left: x + left * unit,
          right: x + (left + width) * unit,
          top: y + (top - 1.5) * unit,
          bottom: y + (bottom + 1.5) * unit,
          lineTop: y + (shape.AbsolutePosition.y + shape.BorderTop) * unit,
          lineBottom:
            y + (shape.AbsolutePosition.y + shape.BorderBottom) * unit,
        });
      }
    });
    return list;
  }

  /**
   * Each part's name at the head of every line of the page: whole on the first, short after it, and short on
   * every line of a narrow page when it is long (its lines are for the music). A score of one part needs none.
   */
  function nameStaves(view: OpenSheetMusicDisplay) {
    const rules = view.EngravingRules;
    const several = names.length > 1;
    rules.RenderPartNames = several;
    rules.RenderPartAbbreviations = several;
    rules.RenderPartAbbreviationsForSingleStaff = several;
    if (!several) return;
    // About 13 px whatever the scale the music is drawn at.
    rules.InstrumentLabelTextHeight = Math.min(
      2.4,
      Math.max(1.4, 1.3 / view.zoom),
    );
    const narrow = container.clientWidth < 520;
    view.Sheet.Instruments.forEach((instrument, i) => {
      const name = names[i]!;
      const short = shorts[i]!;
      instrument.NameLabel.text = narrow && name.length > 14 ? short : name;
      instrument.NameLabel.print = true;
      instrument.PartAbbreviation = short;
      instrument.PartAbbreviationPrintObject = true;
    });
  }

  /** The buttons over the clefs (SheetOptions.onClef), one a stave on every line. */
  function drawClefs() {
    const active = document.activeElement as HTMLElement | null;
    const held =
      clefs && active && clefs.contains(active) ? active.dataset.stave : null;
    clefs?.remove();
    clefs = null;
    if (!osmd || !info || !options.onClef || info.staves.length < 2) return;
    const unit = 10 * osmd.zoom;
    if (getComputedStyle(container).position === "static")
      container.style.position = "relative";
    clefs = document.createElement("div");
    clefs.className = "lab-sheet-clefs";
    drawnLines().forEach(({ system, x, y }, line) => {
      const staves = system.StaffLines.map((drawn) => {
        const staff = drawn.ParentStaff;
        const at = drawn.PositionAndShape.AbsolutePosition;
        return {
          part: osmd!.Sheet.Instruments.indexOf(staff.ParentInstrument),
          staff: Math.max(0, staff.ParentInstrument.Staves.indexOf(staff)),
          left: x + at.x * unit,
          top: y + at.y * unit,
          bottom: y + (at.y + drawn.StaffHeight) * unit,
        };
      }).sort((a, b) => a.top - b.top);
      const start = x + system.PositionAndShape.AbsolutePosition.x * unit;
      clefBoxes(staves, start, unit).forEach((box, i) => {
        const { part, staff } = staves[i]!;
        const stave = info!.staves.find(
          (one) => one.part === part && one.staff === staff,
        );
        if (!stave) return;
        const target = pressedClef(isolated, stave);
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.stave = `${part}.${staff}`;
        button.title = target
          ? `Show only ${stave.name}`
          : "Show all staves again";
        button.style.left = `${box.left}px`;
        button.style.top = `${box.top}px`;
        button.style.width = `${box.width}px`;
        button.style.height = `${box.height}px`;
        if (line) {
          // The same buttons again for a finger or a mouse: with keys and a screen reader, the first line's do.
          button.tabIndex = -1;
          button.setAttribute("aria-hidden", "true");
        } else {
          button.setAttribute("aria-label", `Show only ${stave.name}`);
          button.setAttribute("aria-pressed", String(!target));
        }
        button.addEventListener("click", (event) => {
          event.stopPropagation(); // not a press on the music
          options.onClef!(target);
        });
        clefs!.append(button);
      });
    });
    container.append(clefs);
    if (held)
      clefs
        .querySelector<HTMLElement>(`[data-stave="${held}"]`)
        ?.focus({ preventScroll: true });
  }

  /** The shading of markBars: one box a line, over the drawing. */
  function drawMarks() {
    marks?.remove();
    marks = null;
    if (!marked || !info) return;
    const lines = new Map<number, SheetBar>();
    for (const bar of drawnBars()) {
      if (bar.to < marked.from || bar.from > marked.to) continue;
      const before = lines.get(bar.line);
      lines.set(
        bar.line,
        before ? { ...before, right: Math.max(before.right, bar.right) } : bar,
      );
    }
    if (getComputedStyle(container).position === "static")
      container.style.position = "relative";
    marks = document.createElement("div");
    marks.className = "lab-sheet-marks";
    marks.setAttribute("aria-hidden", "true");
    for (const { left, top, right, bottom } of lines.values()) {
      const box = document.createElement("div");
      box.style.left = `${left}px`;
      box.style.top = `${top}px`;
      box.style.width = `${right - left}px`;
      box.style.height = `${bottom - top}px`;
      marks.append(box);
    }
    container.append(marks);
  }

  function waitNotes(index: number) {
    const step = steps[index];
    if (!step || !waitState) return [];
    return [
      ...new Set(
        step.notes
          .filter((n) => !waitState!.keys || hasNote(waitState!.keys, n))
          .map((n) => n.midi),
      ),
    ];
  }

  /** The next step from `index` (inclusive) that has notes to wait for, or -1 past the range. */
  function nextWaitStep(index: number) {
    if (!waitState) return -1;
    for (let i = index; i < waitState.end; i++)
      if (waitNotes(i).length) return i;
    return -1;
  }

  function waitAt(index: number) {
    waitState!.index = index;
    waitState!.got.clear();
    moveCursor(index);
  }

  function moveCursor(index: number) {
    if (!osmd) return;
    const cursor = osmd.cursor;
    const target = stopFor(stops, steps[index]?.at ?? 0);
    if (target < stopIndex) {
      cursor.reset();
      stopIndex = 0;
    }
    while (stopIndex < target) {
      cursor.next();
      stopIndex++;
    }
    cursorIndex = index;
    const lights = light(index);
    const element = cursor.cursorElement;
    if ((lights || element) && options.onMove) {
      const box = lights ?? element!.getBoundingClientRect();
      const outer = container.getBoundingClientRect();
      const step = steps[index];
      options.onMove(
        {
          bar: (step?.measure ?? 0) + 1,
          pass: waitState?.pass ?? segments[0]?.pass ?? 0,
          rate: waitState ? 0 : (segments[0]?.rate ?? 1),
          bpm: waitState ? 0 : (step?.bpm ?? 0),
          notes: step?.notes.map((n) => n.midi) ?? [],
          step: index,
        },
        {
          top: box.top - outer.top,
          bottom: box.bottom - outer.top,
          left: box.left - outer.left,
          right: box.right - outer.left,
        },
      );
    }
  }

  /** Colouring a note: its heads, stem and flag; a beam is shared, so it keeps the ink. */
  const coloured = {
    applyToNoteheads: true,
    applyToStem: true,
    applyToFlag: true,
    applyToBeams: false,
    applyToModifiers: false,
    applyToLedgerLines: false,
    applyToTies: false,
    applyToSlurs: false,
    applyToLyrics: false,
  };

  /** After drawing again: the coloured notes were drawn afresh in ink, so colour them again. */
  function relight() {
    const was = lit;
    litNotes = [];
    lit = -1;
    if (was >= 0) light(was);
  }

  /** Put the ink back on the notes coloured. */
  function unlight() {
    const ink = options.ink ?? "#1b1d22";
    for (const note of litNotes) {
      try {
        note.setColor(ink, coloured);
      } catch {
        /* drawn over since */
      }
    }
    litNotes = [];
    lit = -1;
  }

  /**
   * Colour the notes of step `index` that are drawn (a hidden stave's aren't), putting the last ones back.
   * Returns the box around them on screen, or null when none of them is drawn: then the last notes stay
   * coloured, as they may still be sounding.
   */
  function light(index: number): DOMRect | null {
    if (!osmd) return null;
    const rules = osmd.EngravingRules;
    const found: {
      setColor(color: string, how: object): void;
      getNoteheadSVGs?(): HTMLElement[];
    }[] = [];
    for (const note of stepNotes[index] ?? []) {
      let graphical: ReturnType<typeof rules.GNote> | undefined;
      try {
        graphical = rules.GNote(note);
      } catch {
        graphical = undefined;
      }
      if (!graphical || !graphical.isVisible?.()) continue;
      const heads = (
        graphical as unknown as { getNoteheadSVGs?(): HTMLElement[] }
      ).getNoteheadSVGs?.();
      if (!heads?.some((head) => head.isConnected)) continue;
      found.push(graphical as unknown as (typeof found)[number]);
    }
    if (!found.length) return null;
    if (lit !== index) {
      unlight();
      const colour = options.cursor ?? "#2f6bff";
      for (const note of found) {
        try {
          note.setColor(colour, coloured);
          litNotes.push(note);
        } catch {
          /* not an SVG note */
        }
      }
      lit = index;
    }
    let box: DOMRect | null = null;
    for (const note of found) {
      for (const head of note.getNoteheadSVGs?.() ?? []) {
        const r = head.getBoundingClientRect();
        box = box
          ? new DOMRect(
              Math.min(box.left, r.left),
              Math.min(box.top, r.top),
              Math.max(box.right, r.right) - Math.min(box.left, r.left),
              Math.max(box.bottom, r.bottom) - Math.min(box.top, r.top),
            )
          : r;
      }
    }
    return box;
  }

  function secondsPerBeat(measure: number, bpm: number) {
    const signature = osmd?.Sheet.SourceMeasures[measure]?.ActiveTimeSignature;
    const unit = signature?.Denominator || 4;
    return (4 / unit) * (60 / bpm);
  }

  /** The beats a bar really holds: fewer than `beatsIn` in a pickup, or a bar split by a repeat. */
  function beatsLong(measure: number) {
    const signature = osmd?.Sheet.SourceMeasures[measure]?.ActiveTimeSignature;
    return measureLength(measure) * (signature?.Denominator || 4);
  }
  /** Does a short bar lead into the next bar line: the first bar, or the rest of one cut short before it? */
  function isPickup(measure: number): boolean {
    const short = (m: number) => beatsLong(m) < beatsIn(m) - 1e-4;
    return (
      short(measure) &&
      (measure === 0 || (short(measure - 1) && !isPickup(measure - 1)))
    );
  }

  function beatsIn(measure: number) {
    return (
      osmd?.Sheet.SourceMeasures[measure]?.ActiveTimeSignature?.Numerator || 4
    );
  }

  function schedule(ahead = LOOKAHEAD) {
    if (!playing || !range || !current) return;
    const now = voice.now();
    const horizon = now + ahead;
    for (;;) {
      const segment = segments[segments.length - 1]!;
      const rate = segment.rate;
      if (next >= range.end) {
        const endsAt = segment.ctx + (range.endTime - segment.p) / rate;
        if (!current.loop) {
          if (now >= endsAt + (range.rings - range.endTime) / rate) stop();
          return;
        }
        if (endsAt > horizon) return;
        pass++;
        const faster =
          current.ramp > 0
            ? Math.min(Math.max(rate, current.rampTo), rate + current.ramp)
            : rate;
        segments.push({
          ctx: endsAt,
          p: range.startTime,
          pass,
          rate: Math.round(faster * 100) / 100,
        });
        next = range.first;
        continue;
      }
      const step = steps[next]!;
      let at = segment.ctx + (step.time - segment.p) / rate;
      if (at - (step.early ?? 0) / rate > horizon) return;
      const barStart = next === range.first || startsBar(steps, next);
      if (barStart && pendingRate !== null) {
        // A new speed starts on this bar line: what's scheduled already keeps the old one.
        segments.push({ ctx: at, p: step.time, pass, rate: pendingRate });
        pendingRate = null;
        continue;
      }
      if (current.click && barStart) {
        const clicks = clicksIn(beatsLong(step.measure), {
          meter: beatsIn(step.measure),
          pickup: isPickup(step.measure),
        });
        // Each at the music's own time there: a tempo can change inside the bar, and in a swung pickup of a
        // beat and a half the first half beat is played short.
        const unit = measureLength(step.measure) / beatsLong(step.measure);
        for (const click of clicks) {
          const time = timeInBar(steps, next, step.at + click.at * unit);
          voice.click(at + (time - step.time) / rate, click.accent);
        }
      }
      for (const note of step.notes) {
        if (hasNote(muted, note)) continue;
        voice.note(
          note.midi,
          note.late === undefined ? at : Math.max(now, at + note.late / rate),
          Math.max(0.05, noteSeconds(step, note) / rate),
          note.part,
          note.loudness,
        );
      }
      next++;
    }
  }

  function follow() {
    if (!playing || !range) return;
    // The cursor shows what is being heard, which is behind the clock notes are scheduled on.
    const now = voice.heard?.() ?? voice.now();
    while (segments.length > 1 && segments[1]!.ctx <= now) segments.shift();
    const segment = segments[0]!;
    const p =
      now < segment.ctx
        ? segment.p
        : segment.p + (now - segment.ctx) * segment.rate;
    const index = Math.min(
      range.end - 1,
      Math.max(range.first, stepAt(steps, p, cursorIndex)),
    );
    if (index !== cursorIndex) moveCursor(index);
    frame = requestAnimationFrame(follow);
  }

  async function play(request: SheetPlayOptions = {}) {
    if (!osmd || !info || !steps.length) return;
    stop();
    waitState = null;
    pendingRate = null;
    const bars = info.bars;
    const from = clampInt(request.from ?? 1, 1, bars);
    const to = clampInt(request.to ?? bars, from, bars);
    current = {
      from,
      to,
      loop: request.loop ?? false,
      countIn: clampInt(request.countIn ?? 1, 0, 4),
      click: request.click ?? false,
      rate: Math.min(2, Math.max(0.25, request.rate ?? 1)),
      ramp: Math.min(0.5, Math.max(0, request.ramp ?? 0)),
      rampTo: Math.min(2, Math.max(0.25, request.rampTo ?? 1)),
    };
    steps =
      (request.performance?.times.length ?? 0) > 1
        ? performed(written, request.performance!)
        : written;
    range = stepRange(steps, from - 1, to - 1, measureLength);
    if (!range) return;
    const mine = run;
    await voice.parts?.(info.parts, sounds);
    if (mine !== run) return;
    playing = true;
    const first = steps[range.first]!;
    const beat = secondsPerBeat(first.measure, first.bpm) / current.rate;
    const meter = beatsIn(first.measure);
    // A pickup's length as it is played (a swung one is shorter than written).
    const played = first.warp ?? ((position: number) => position);
    const countBeats = countInBeats(current.countIn, {
      meter,
      pickup: isPickup(first.measure)
        ? ((played(first.at + measureLength(first.measure)) -
            played(first.at)) *
            beatsLong(first.measure)) /
          measureLength(first.measure)
        : 0,
    });
    const start = voice.now() + 0.1;
    for (let b = 0; b < countBeats - 1e-4; b++)
      voice.click(start + b * beat, b % meter === 0);
    pass = 0;
    segments = [
      {
        ctx: start + countBeats * beat,
        p: range.startTime,
        pass,
        rate: current.rate,
      },
    ];
    next = range.first;
    osmd.cursor.show();
    moveCursor(range.first);
    schedule();
    timer = setInterval(() => schedule(), 25);
    frame = requestAnimationFrame(follow);
  }

  function stop() {
    run++;
    if (timer) clearInterval(timer);
    timer = null;
    cancelAnimationFrame(frame);
    const was = playing;
    playing = false;
    unlight();
    if (was) {
      voice.silence?.();
      options.onStop?.();
    }
  }

  let loads = 0;
  /** A score that can't be drawn leaves nothing behind: the one before is off the page, so it can't be played. */
  async function load(input: Parameters<Sheet["load"]>[0]) {
    const mine = ++loads;
    try {
      return await read(input);
    } catch (error) {
      if (mine === loads) {
        info = null;
        steps = written = [];
        range = null;
      }
      throw error;
    }
  }
  async function read(input: Parameters<Sheet["load"]>[0]) {
    stop();
    waitState = null;
    marked = null;
    marks?.remove();
    marks = null;
    clefs?.remove();
    clefs = null;
    const xml = await sheetText(input);
    const view = await ensure();
    await view.load(xml);
    sounds = partSounds(xml);
    // A long title is set smaller, so it stays on the page (OpenSheetMusicDisplay doesn't wrap it).
    view.EngravingRules.SheetTitleHeight = titleHeight(
      view.Sheet.TitleString ?? "",
    );
    isolated = null;
    muted.clear(); // the last score's parts
    shownAsLoaded = view.Sheet.Instruments.map((instrument) => ({
      voices: instrument.Voices.map((voice) => voice.Visible),
      staves: instrument.Staves.map((staff) => staff.Visible),
    }));
    drawnWidth = container.clientWidth;
    view.zoom = zoom * sheetScale(layout, drawnWidth);
    names = view.Sheet.Instruments.map(
      (instrument, i) => instrument.Name || `Part ${i + 1}`,
    );
    shorts = view.Sheet.Instruments.map(
      (instrument, i) =>
        instrument.PartAbbreviation?.trim() || shortName(names[i]!),
    );
    nameStaves(view);
    view.render();
    litNotes = [];
    lit = -1;
    const sheet = view.Sheet;
    written = timeSteps(collect(view, noteLoudness(xml)), swingOf(xml));
    steps = written;
    const parts = names;
    const firstBpm = steps[0]?.bpm ?? (sheet.DefaultStartTempoInBpm || 100);
    info = {
      title: sheet.TitleString ?? "",
      bars: sheet.SourceMeasures.length,
      parts,
      staves: staveList(
        parts,
        sheet.Instruments.map((instrument) => instrument.Staves.length),
      ),
      bpm: Math.round(firstBpm),
    };
    drawClefs();
    return info;
  }

  return {
    load,
    get info() {
      return info;
    },
    get zoom() {
      return zoom;
    },
    set zoom(value: number) {
      zoom = Math.min(2, Math.max(0.5, Math.round(value * 10) / 10));
      draw();
    },
    get layout() {
      return layout;
    },
    set layout(value: SheetLayout) {
      if (value !== "scroll" && value !== "pages") return;
      if (value === layout) return;
      layout = value;
      if (osmd) applyLayout(osmd);
      draw();
    },
    get playing() {
      return playing;
    },
    play,
    seek(bar) {
      if (!playing || !range || !osmd) return false;
      const place = barStep(steps, range, bar - 1, cursorIndex);
      if (place < 0) return false;
      voice.jump?.();
      const rate = pendingRate ?? segments.at(-1)?.rate ?? 1;
      pendingRate = null;
      segments = [
        { ctx: voice.now() + 0.06, p: steps[place]!.time, pass, rate },
      ];
      next = place;
      moveCursor(place);
      schedule();
      return true;
    },
    adjust(request) {
      if (!current) return;
      if (request.loop !== undefined) current.loop = request.loop;
      if (request.click !== undefined) current.click = request.click;
      if (request.countIn !== undefined)
        current.countIn = clampInt(request.countIn, 0, 4);
      if (request.ramp !== undefined)
        current.ramp = Math.min(0.5, Math.max(0, request.ramp));
      if (request.rampTo !== undefined)
        current.rampTo = Math.min(2, Math.max(0.25, request.rampTo));
      if (request.rate !== undefined) {
        current.rate = Math.min(2, Math.max(0.25, request.rate));
        if (playing) pendingRate = current.rate;
      }
    },
    stop() {
      stop();
      if (waitState) {
        waitState = null;
        options.onStop?.();
      }
      osmd?.cursor?.hide();
      unlight();
    },
    mute(part, on = true, staff) {
      const key = muteKey(part, staff);
      if (on) muted.add(key);
      else muted.delete(key);
    },
    isMuted: (part, staff) => muted.has(muteKey(part, staff)),
    get isolated() {
      return isolated ? { ...isolated } : null;
    },
    get drawnStaves() {
      return (
        osmd?.GraphicSheet?.MusicPages[0]?.MusicSystems[0]?.StaffLines.length ??
        0
      );
    },
    isolate(target) {
      if (!osmd || !info) return null;
      const next = checkIsolation(target, info.staves);
      if (sameIsolation(next, isolated))
        return isolated ? { ...isolated } : null;
      // Drawing a long score takes a moment: notes for the next second go to the audio clock first, so
      // the music carries on through it.
      schedule(1);
      isolated = next;
      applyVisibility(osmd);
      drawnWidth = container.clientWidth;
      osmd.zoom = zoom * sheetScale(layout, drawnWidth);
      nameStaves(osmd);
      osmd.render();
      relight();
      drawMarks();
      drawClefs();
      const showing = playing || waitState !== null;
      const at = cursorIndex;
      walkStops(osmd);
      cursorIndex = 0;
      if (showing) {
        osmd.cursor.show();
        moveCursor(waitState ? waitState.index : at);
      } else osmd.cursor.hide();
      return isolated ? { ...isolated } : null;
    },
    bpmAt: (bar) =>
      steps.find((step) => step.measure === bar - 1)?.bpm ?? info?.bpm ?? 0,
    drawnBars,
    barAt(clientX, clientY) {
      const { x, y } = presses.at(clientX, clientY);
      const near = (bar: SheetBar) =>
        y < bar.top ? bar.top - y : y > bar.bottom ? y - bar.bottom : 0;
      const hits = drawnBars()
        .filter((bar) => x >= bar.left && x < bar.right && near(bar) <= 40)
        .sort((a, b) => near(a) - near(b));
      return hits[0] ?? null;
    },
    markBars(range) {
      marked = range ? { ...range } : null;
      drawMarks();
    },
    wait(request = {}) {
      if (!osmd || !info || !steps.length) return false;
      stop();
      const from = clampInt(request.from ?? 1, 1, info.bars);
      const to = clampInt(request.to ?? info.bars, from, info.bars);
      const found = stepRange(steps, from - 1, to - 1, measureLength);
      if (!found) return false;
      const keys = new Set([
        ...(request.parts ?? []).map((part) => muteKey(part)),
        ...(request.staves ?? []).map(({ part, staff }) =>
          muteKey(part, staff),
        ),
      ]);
      waitState = {
        first: found.first,
        end: found.end,
        index: found.first,
        keys: keys.size ? keys : null,
        loop: request.loop ?? false,
        pass: 0,
        got: new Set(),
      };
      const first = nextWaitStep(found.first);
      if (first < 0) {
        waitState = null;
        return false;
      }
      osmd.cursor.show();
      waitAt(first);
      return true;
    },
    get waiting() {
      return waitState !== null;
    },
    expected() {
      if (!waitState) return [];
      return waitNotes(waitState.index).filter(
        (midi) => !waitState!.got.has(midi),
      );
    },
    played(midi) {
      if (!waitState) return "wrong";
      const want = waitNotes(waitState.index);
      if (!want.includes(midi)) return "wrong";
      waitState.got.add(midi);
      if (want.some((note) => !waitState!.got.has(note))) return "right";
      let next = nextWaitStep(waitState.index + 1);
      if (next < 0 && waitState.loop) {
        waitState.pass++;
        next = nextWaitStep(waitState.first);
      }
      if (next < 0) {
        waitState = null;
        unlight();
        options.onStop?.();
        return "end";
      }
      waitAt(next);
      return "next";
    },
    redraw() {
      draw();
    },
    destroy() {
      stop();
      presses.stop();
      observer?.disconnect();
      observer = null;
      if (resizeTimer) clearTimeout(resizeTimer);
      osmd?.destroy();
      osmd = null;
    },
  };
}

function clampInt(value: number, min: number, max: number) {
  return Math.min(
    max,
    Math.max(min, Math.round(Number.isFinite(value) ? value : min)),
  );
}
