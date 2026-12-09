import type { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import {
  noteSeconds,
  stepAt,
  stepRange,
  timeSteps,
  type Step,
  type TimedStep,
} from "./sheet-timing";

/**
 * A whole MusicXML score that draws and plays: OpenSheetMusicDisplay (BSD-3) draws it, a cursor
 * follows the notes, and the notes play through whatever `voice` the caller gives (the SDK's
 * instruments in a tool, a small synth on the sandbox's score page). Bars can be looped, slowed
 * down, counted in and clicked, and parts muted.
 *
 * OpenSheetMusicDisplay is about a megabyte, so it loads the first time a sheet is made.
 */

/** What makes the sound. Times are in the audio clock's seconds (`now()`). */
export interface SheetVoice {
  now(): number;
  /** Prepare a part per instrument in the score, before the first note. */
  parts?(names: string[]): void | Promise<void>;
  note(midi: number, time: number, seconds: number, part: number): void;
  click(time: number, accent: boolean): void;
  /** Called when playback stops, to cut notes still sounding. */
  silence?(): void;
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
}

export interface SheetPosition {
  /** Bar from 1. */
  bar: number;
  /** Times the range has come round (0 on the first pass). */
  pass: number;
  /** Speed of this pass (1 is the marked tempo). */
  rate: number;
  /** MIDI notes that start at the cursor, every part (muted ones too). */
  notes: number[];
}

export interface SheetInfo {
  title: string;
  bars: number;
  parts: string[];
  /** Quarter notes a minute at the start, as marked (100 when the score has no mark). */
  bpm: number;
}

export interface SheetOptions {
  voice: SheetVoice;
  /** Colour of the notes and text. Default near-black. */
  ink?: string;
  /** Colour of the playing cursor. */
  cursor?: string;
  /** Colour of the paper in the "pages" layout. Default white. */
  paper?: string;
  /** Each time the cursor moves: its box relative to the container, and the bar. */
  onMove?(
    position: SheetPosition,
    box: { top: number; bottom: number; left: number; right: number },
  ): void;
  onStop?(): void;
}

const MAX_STEPS = 50_000;
const LOOKAHEAD = 0.15;

let osmdModule: Promise<typeof import("opensheetmusicdisplay")> | null = null;
function loadOsmd() {
  osmdModule ??= import("opensheetmusicdisplay");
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
    const { musicXmlFromMxl } = await import("./zip");
    return musicXmlFromMxl(bytes);
  }
  const { xmlText } = await import("./zip");
  return xmlText(bytes);
}

export interface Sheet {
  load(input: string | Blob | ArrayBuffer | Uint8Array): Promise<SheetInfo>;
  readonly info: SheetInfo | null;
  zoom: number;
  readonly playing: boolean;
  play(options?: SheetPlayOptions): Promise<void>;
  stop(): void;
  mute(part: number, muted?: boolean): void;
  isMuted(part: number): boolean;
  /**
   * Wait mode: the cursor stops on each note until it's played (`played(midi)`), with no clock.
   * It waits for the parts in `parts` (indexes), or every part. Returns false without a score.
   */
  wait(options?: {
    from?: number;
    to?: number;
    parts?: number[];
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
  let steps: TimedStep[] = [];
  let zoom = 1;
  let layout: SheetLayout = "scroll";
  let drawnWidth = 0;
  const muted = new Set<number>();

  // Playback state.
  let playing = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let frame = 0;
  let cursorIndex = 0;
  let range: NonNullable<ReturnType<typeof stepRange>> | null = null;
  let current: Required<SheetPlayOptions> | null = null;
  let next = 0;
  let pass = 0;
  // Wait mode.
  let waitState: {
    first: number;
    end: number;
    index: number;
    parts: Set<number> | null;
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
      drawTitle: true,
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
          color: options.cursor ?? "#2f6bff",
          alpha: 0.35,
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
    osmd.render();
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

  /** Walk the cursor once to list every step, repeats unrolled, with its notes. */
  function collect(view: OpenSheetMusicDisplay): Step[] {
    const sheet = view.Sheet;
    const instruments = sheet.Instruments;
    const fallback =
      sheet.DefaultStartTempoInBpm > 0 ? sheet.DefaultStartTempoInBpm : 100;
    const cursor = view.cursor;
    const list: Step[] = [];
    cursor.reset();
    const iterator = cursor.Iterator;
    while (!iterator.EndReached && list.length < MAX_STEPS) {
      const notes: Step["notes"] = [];
      for (const entry of iterator.CurrentVoiceEntries ?? []) {
        if (entry.IsGrace) continue;
        for (const note of entry.Notes) {
          if (note.isRest() || !note.Pitch) continue;
          const tie = note.NoteTie;
          if (tie && tie.StartNote !== note) continue;
          const length = (tie ? tie.Duration : note.Length)?.RealValue ?? 0;
          const part = Math.max(
            0,
            instruments.indexOf(note.ParentStaff.ParentInstrument),
          );
          // OpenSheetMusicDisplay counts half tones from C0 = 0 an octave low: middle C is 48.
          notes.push({ midi: note.halfTone + 12, length, part });
        }
      }
      list.push({
        at: iterator.CurrentEnrolledTimestamp.RealValue,
        bpm: iterator.CurrentBpm > 0 ? iterator.CurrentBpm : fallback,
        measure: iterator.CurrentMeasureIndex,
        notes,
      });
      cursor.next();
    }
    cursor.reset();
    cursor.hide();
    cursorIndex = 0;
    return list;
  }

  function measureLength(measure: number) {
    return osmd?.Sheet.SourceMeasures[measure]?.Duration.RealValue ?? 1;
  }

  function waitNotes(index: number) {
    const step = steps[index];
    if (!step || !waitState) return [];
    return [
      ...new Set(
        step.notes
          .filter((n) => !waitState!.parts || waitState!.parts.has(n.part))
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
    if (index < cursorIndex) {
      cursor.reset();
      cursorIndex = 0;
    }
    while (cursorIndex < index) {
      cursor.next();
      cursorIndex++;
    }
    const element = cursor.cursorElement;
    if (element && options.onMove) {
      const box = element.getBoundingClientRect();
      const outer = container.getBoundingClientRect();
      const step = steps[index];
      options.onMove(
        {
          bar: (step?.measure ?? 0) + 1,
          pass: waitState?.pass ?? segments[0]?.pass ?? 0,
          rate: waitState ? 0 : (segments[0]?.rate ?? 1),
          notes: step?.notes.map((n) => n.midi) ?? [],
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

  function secondsPerBeat(measure: number, bpm: number) {
    const signature = osmd?.Sheet.SourceMeasures[measure]?.ActiveTimeSignature;
    const unit = signature?.Denominator || 4;
    return (4 / unit) * (60 / bpm);
  }

  function beatsIn(measure: number) {
    return (
      osmd?.Sheet.SourceMeasures[measure]?.ActiveTimeSignature?.Numerator || 4
    );
  }

  function schedule() {
    if (!playing || !range || !current) return;
    const now = voice.now();
    const horizon = now + LOOKAHEAD;
    for (;;) {
      const segment = segments[segments.length - 1]!;
      const rate = segment.rate;
      if (next >= range.end) {
        const endsAt = segment.ctx + (range.endTime - segment.p) / rate;
        if (!current.loop) {
          if (now >= endsAt) stop();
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
      const at = segment.ctx + (step.time - segment.p) / rate;
      if (at > horizon) return;
      if (
        current.click &&
        (next === range.first || step.measure !== steps[next - 1]!.measure)
      ) {
        const beat = secondsPerBeat(step.measure, step.bpm) / rate;
        const beats = beatsIn(step.measure);
        for (let b = 0; b < beats; b++) voice.click(at + b * beat, b === 0);
      }
      for (const note of step.notes) {
        if (muted.has(note.part)) continue;
        voice.note(
          note.midi,
          at,
          Math.max(0.05, noteSeconds(step, note) / rate),
          note.part,
        );
      }
      next++;
    }
  }

  function follow() {
    if (!playing || !range) return;
    const now = voice.now();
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
    range = stepRange(steps, from - 1, to - 1, measureLength);
    if (!range) return;
    await voice.parts?.(info.parts);
    playing = true;
    const first = steps[range.first]!;
    const beat = secondsPerBeat(first.measure, first.bpm) / current.rate;
    const countBeats = current.countIn * beatsIn(first.measure);
    const start = voice.now() + 0.1;
    for (let b = 0; b < countBeats; b++)
      voice.click(start + b * beat, b % beatsIn(first.measure) === 0);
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
    timer = setInterval(schedule, 25);
    frame = requestAnimationFrame(follow);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    cancelAnimationFrame(frame);
    const was = playing;
    playing = false;
    if (was) {
      voice.silence?.();
      options.onStop?.();
    }
  }

  return {
    async load(input) {
      stop();
      waitState = null;
      const xml = await sheetText(input);
      const view = await ensure();
      await view.load(xml);
      drawnWidth = container.clientWidth;
      view.zoom = zoom * sheetScale(layout, drawnWidth);
      view.render();
      const sheet = view.Sheet;
      steps = timeSteps(collect(view));
      const firstBpm = steps[0]?.bpm ?? (sheet.DefaultStartTempoInBpm || 100);
      info = {
        title: sheet.TitleString ?? "",
        bars: sheet.SourceMeasures.length,
        parts: sheet.Instruments.map(
          (instrument, i) => instrument.Name || `Part ${i + 1}`,
        ),
        bpm: Math.round(firstBpm),
      };
      return info;
    },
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
    stop() {
      stop();
      if (waitState) {
        waitState = null;
        options.onStop?.();
      }
      osmd?.cursor.hide();
    },
    mute(part, on = true) {
      if (on) muted.add(part);
      else muted.delete(part);
    },
    isMuted: (part) => muted.has(part),
    wait(request = {}) {
      if (!osmd || !info || !steps.length) return false;
      stop();
      const from = clampInt(request.from ?? 1, 1, info.bars);
      const to = clampInt(request.to ?? info.bars, from, info.bars);
      const found = stepRange(steps, from - 1, to - 1, measureLength);
      if (!found) return false;
      const parts = request.parts?.length ? new Set(request.parts) : null;
      waitState = {
        first: found.first,
        end: found.end,
        index: found.first,
        parts,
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
