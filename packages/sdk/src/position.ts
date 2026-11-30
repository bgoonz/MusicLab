export interface Meter {
  /** Beats per bar, e.g. 3 for 3/4. */
  beats: number;
  /** Note value of one beat: 4 = quarter, 8 = eighth. */
  unit: number;
}

export interface Position {
  /** Bar number from 0. Negative during a count-in. */
  bar: number;
  /** Beat within the bar from 0. */
  beat: number;
  /** Index of this subdivision within the bar from 0 (equals `beat` for beat callbacks). */
  step: number;
  /** Musical tick from the start of bar 0 (negative during a count-in). */
  tick: number;
  countingIn: boolean;
  isDownbeat: boolean;
  /** Pass through the clock's range (lab.clock.setRange), from 0. Always 0 without a repeating range. */
  pass: number;
  /** True on the first step of each pass (also when a range starts mid-bar). */
  passStart: boolean;
  /** True past the range's last repeat; the clock stops there and doesn't call back. */
  done: boolean;
}

/** A range in transport ticks, measured from bar 0 (after any count-in). */
export interface TickRange {
  /** Musical tick where each pass starts. */
  start: number;
  /** Length of one pass in ticks, or null to play on from `start` without looping. */
  length: number | null;
  /** How many passes to play (Infinity = until stopped). */
  repeat: number;
}

/** Where to play, in musical terms: lab.clock.setRange({ from, bars | beats, repeat, tempo }). */
export interface RangeOptions {
  /** First bar (from 0), or { bar, beat } to start mid-bar. Default 0. */
  from?: number | { bar: number; beat?: number };
  /** Length of one pass in bars, or `beats` for a length in beats. Leave both out to play on without looping. */
  bars?: number;
  beats?: number;
  /** Passes to play before stopping (default: until stopped). */
  repeat?: number;
  /**
   * Tempo per pass, changed exactly at each pass boundary: `{ start, step, to }` adds `step` BPM
   * each pass (negative to slow down) from `start` (default: the tempo when play is pressed) and
   * holds at `to`; or `{ passes: [bpm, bpm, …] }`, holding the last.
   */
  tempo?: TempoPlan;
}

export type TempoPlan = { start?: number; step: number; to?: number } | { passes: number[] };

/** Turn range options into ticks, validating them. Pure. */
export function resolveRange(options: RangeOptions, ppq: number, meter: Meter): TickRange {
  const perBeat = ticksPerBeat(ppq, meter);
  const perBar = perBeat * meter.beats;
  const from = typeof options.from === "object" && options.from !== null ? options.from : { bar: options.from ?? 0, beat: 0 };
  const bar = Number(from.bar);
  const beat = Number(from.beat ?? 0);
  if (!Number.isInteger(bar) || bar < 0) throw new RangeError("setRange: from must be a bar number from 0");
  if (!Number.isInteger(beat) || beat < 0 || beat >= meter.beats) throw new RangeError(`setRange: from.beat must be 0 to ${meter.beats - 1}`);
  let length: number | null = null;
  if (options.bars !== undefined || options.beats !== undefined) {
    const beats = options.beats !== undefined ? Number(options.beats) : Number(options.bars) * meter.beats;
    if (!Number.isInteger(beats) || beats < 1) throw new RangeError("setRange: bars or beats must be a whole number of at least 1");
    length = beats * perBeat;
  }
  const repeat = options.repeat === undefined || options.repeat === Infinity ? Infinity : Math.floor(Number(options.repeat));
  if (!(repeat >= 1)) throw new RangeError("setRange: repeat must be at least 1");
  if (length === null && repeat !== Infinity) throw new RangeError("setRange: repeat needs a length (bars or beats)");
  return { start: bar * perBar + beat * perBeat, length, repeat };
}

/** The tempo for a pass under a tempo plan, starting from `startBpm`. Pure. */
export function passTempo(pass: number, plan: TempoPlan | undefined, startBpm: number): number {
  if (!plan) return startBpm;
  if ("passes" in plan) return plan.passes.length ? plan.passes[Math.min(pass, plan.passes.length - 1)]! : startBpm;
  const start = plan.start ?? startBpm;
  const bpm = start + plan.step * pass;
  if (plan.to === undefined) return bpm;
  return plan.step >= 0 ? Math.min(plan.to, bpm) : Math.max(plan.to, bpm);
}

export function ticksPerBeat(ppq: number, meter: Meter) {
  return (ppq * 4) / meter.unit;
}

export function ticksPerBar(ppq: number, meter: Meter) {
  return ticksPerBeat(ppq, meter) * meter.beats;
}

/** Musical position for a transport tick. Pure, so it is unit-tested apart from the audio engine. */
/**
 * Musical position for a transport tick. The transport always runs forward (so audio times keep
 * increasing through every pass); with a range, the tick after the count-in is mapped onto the
 * range: `bar`/`beat` are where the music is, `pass` is which time through. Pure, so it is
 * unit-tested apart from the audio engine.
 */
export function positionAt(
  rawTicks: number,
  options: { ppq: number; meter: Meter; countInBars?: number; stepTicks?: number; range?: TickRange | null },
): Position {
  const perBeat = ticksPerBeat(options.ppq, options.meter);
  const perBar = perBeat * options.meter.beats;
  const elapsed = Math.round(rawTicks) - (options.countInBars ?? 0) * perBar;
  const range = options.range;
  let tick = elapsed;
  let pass = 0;
  let passStart = elapsed === 0;
  let done = false;
  if (elapsed >= 0 && range) {
    if (range.length === null) {
      tick = range.start + elapsed;
    } else {
      pass = Math.floor(elapsed / range.length);
      const within = elapsed - pass * range.length;
      tick = range.start + within;
      passStart = within === 0;
      done = pass >= range.repeat;
    }
  }
  const bar = Math.floor(tick / perBar);
  const inBar = tick - bar * perBar;
  const beat = Math.floor(inBar / perBeat);
  const step = Math.floor(inBar / (options.stepTicks ?? perBeat));
  return { bar, beat, step, tick, countingIn: elapsed < 0, isDownbeat: inBar === 0, pass, passStart, done };
}

/** A written tempo change: from `bar` (and optionally `beat`) on, the piece is at `bpm`. */
export interface TempoMark {
  bar: number;
  beat?: number;
  bpm: number;
}

/** Tempo marks checked and sorted. Pure. */
export function normalizeTempoMap(marks: readonly TempoMark[]): TempoMark[] {
  return marks.map((mark, index) => {
    if (!Number.isInteger(mark.bar) || mark.bar < 0) throw new RangeError(`setTempoMap: mark ${index} needs a bar number from 0`);
    if (mark.beat !== undefined && (!Number.isInteger(mark.beat) || mark.beat < 0)) throw new RangeError(`setTempoMap: mark ${index} has a bad beat`);
    if (!Number.isFinite(mark.bpm) || mark.bpm < 20 || mark.bpm > 400) throw new RangeError(`setTempoMap: mark ${index} needs a bpm from 20 to 400`);
    return { bar: mark.bar, beat: mark.beat ?? 0, bpm: mark.bpm };
  }).sort((a, b) => a.bar - b.bar || a.beat! - b.beat!);
}

/** The written tempo at a musical bar and beat under a sorted tempo map, or `fallback` before the first mark. Pure. */
export function tempoAt(map: readonly TempoMark[], bar: number, beat = 0, fallback: number): number {
  let bpm = fallback;
  for (const mark of map) {
    if (mark.bar < bar || (mark.bar === bar && (mark.beat ?? 0) <= beat)) bpm = mark.bpm;
    else break;
  }
  return bpm;
}

/**
 * The written tempo for a musical position: a range's tempo plan for that pass wins, then the
 * tempo map, then `base`. The clock plays it times the practice speed. Pure.
 */
export function writtenTempo(position: Pick<Position, "bar" | "beat" | "pass">, options: { plan?: TempoPlan; map?: readonly TempoMark[] | null; base: number }): number {
  const fromMap = options.map?.length ? tempoAt(options.map, Math.max(0, position.bar), position.beat, options.base) : options.base;
  return options.plan ? passTempo(position.pass, options.plan, fromMap) : fromMap;
}
