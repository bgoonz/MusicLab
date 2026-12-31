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
  /** The time signature of this bar (it changes where the tempo map has meter marks). */
  meter: Meter;
  /** True when this step falls on a beat of the bar's meter. */
  onBeat: boolean;
}

/** Where a meter starts: bar number and musical tick from bar 0. */
export interface MeterSpan {
  bar: number;
  tick: number;
  meter: Meter;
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

export type TempoPlan =
  | { start?: number; step: number; to?: number }
  | { passes: number[] };

/** Turn range options into ticks, validating them. `spans` (from meterSpans) follows meter changes. Pure. */
export function resolveRange(
  options: RangeOptions,
  ppq: number,
  baseMeter: Meter,
  spans?: readonly MeterSpan[] | null,
): TickRange {
  const from =
    typeof options.from === "object" && options.from !== null
      ? options.from
      : { bar: options.from ?? 0, beat: 0 };
  const bar = Number(from.bar);
  const beat = Number(from.beat ?? 0);
  if (!Number.isInteger(bar) || bar < 0)
    throw new RangeError("setRange: from must be a bar number from 0");
  const meter = spans?.length ? meterAt(spans, bar) : baseMeter;
  const perBeat = ticksPerBeat(ppq, meter);
  const perBar = perBeat * meter.beats;
  const barTick = (n: number) =>
    spans?.length ? tickOfBar(spans, n, ppq) : n * perBar;
  if (!Number.isInteger(beat) || beat < 0 || beat >= meter.beats)
    throw new RangeError(`setRange: from.beat must be 0 to ${meter.beats - 1}`);
  let length: number | null = null;
  if (options.bars !== undefined || options.beats !== undefined) {
    if (options.beats !== undefined) {
      const beats = Number(options.beats);
      if (!Number.isInteger(beats) || beats < 1)
        throw new RangeError(
          "setRange: bars or beats must be a whole number of at least 1",
        );
      length = beats * perBeat;
    } else {
      const bars = Number(options.bars);
      if (!Number.isInteger(bars) || bars < 1)
        throw new RangeError(
          "setRange: bars or beats must be a whole number of at least 1",
        );
      length = barTick(bar + bars) - barTick(bar);
    }
  }
  const repeat =
    options.repeat === undefined || options.repeat === Infinity
      ? Infinity
      : Math.floor(Number(options.repeat));
  if (!(repeat >= 1))
    throw new RangeError("setRange: repeat must be at least 1");
  if (length === null && repeat !== Infinity)
    throw new RangeError("setRange: repeat needs a length (bars or beats)");
  return { start: barTick(bar) + beat * perBeat, length, repeat };
}

/**
 * Where each pass of a range starts, and the beat it ends before (beat 0 when it ends with a bar line);
 * null for a range that doesn't loop. `meterOf` gives each bar's meter. Pure.
 */
export function passEdges(
  options: RangeOptions | null | undefined,
  meterOf: (bar: number) => Meter,
): {
  from: { bar: number; beat: number };
  to: { bar: number; beat: number };
} | null {
  if (!options || (options.bars === undefined && options.beats === undefined))
    return null;
  const bar =
    typeof options.from === "object" ? options.from.bar : (options.from ?? 0);
  const beat = typeof options.from === "object" ? (options.from.beat ?? 0) : 0;
  // In quarter notes: a pass can go through several meters.
  const quarters = (n: number) => (meterOf(n).beats * 4) / meterOf(n).unit;
  let left = ((beat + (options.beats ?? 0)) * 4) / meterOf(bar).unit;
  if (options.beats === undefined)
    for (let i = 0; i < options.bars!; i++) left += quarters(bar + i);
  let end = bar;
  while (left >= quarters(end) - 1e-9) left -= quarters(end++);
  return {
    from: { bar, beat },
    to: { bar: end, beat: Math.max(0, (left * meterOf(end).unit) / 4) },
  };
}

/** The tempo for a pass under a tempo plan, starting from `startBpm`. Pure. */
export function passTempo(
  pass: number,
  plan: TempoPlan | undefined,
  startBpm: number,
): number {
  if (!plan) return startBpm;
  if ("passes" in plan)
    return plan.passes.length
      ? plan.passes[Math.min(pass, plan.passes.length - 1)]!
      : startBpm;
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
  options: {
    ppq: number;
    meter: Meter;
    countInBars?: number;
    stepTicks?: number;
    range?: TickRange | null;
    spans?: readonly MeterSpan[] | null;
  },
): Position {
  const spans = options.spans?.length ? options.spans : null;
  // The count-in is in the first bar's meter.
  const first = spans ? spans[0]!.meter : options.meter;
  const elapsed =
    Math.round(rawTicks) -
    (options.countInBars ?? 0) * ticksPerBar(options.ppq, first);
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
  let span: MeterSpan = { bar: 0, tick: 0, meter: first };
  if (spans && tick >= 0) for (const s of spans) if (s.tick <= tick) span = s;
  const meter = span.meter;
  const perBeat = ticksPerBeat(options.ppq, meter);
  const perBar = perBeat * meter.beats;
  const bar = span.bar + Math.floor((tick - span.tick) / perBar);
  const inBar = tick - span.tick - (bar - span.bar) * perBar;
  const beat = Math.floor(inBar / perBeat);
  const step = Math.floor(inBar / (options.stepTicks ?? perBeat));
  return {
    bar,
    beat,
    step,
    tick,
    countingIn: elapsed < 0,
    isDownbeat: inBar === 0,
    pass,
    passStart,
    done,
    meter: { ...meter },
    onBeat: inBar % perBeat === 0,
  };
}

/** A meter as { beats, unit } from { beats, unit } or [beats, unit], checked. */
export function readMeter(
  value: Meter | readonly [number, number],
  label = "meter",
): Meter {
  const [beats, unit] = Array.isArray(value)
    ? value
    : [(value as Meter).beats, (value as Meter).unit ?? 4];
  if (!Number.isInteger(beats) || beats < 1 || beats > 32)
    throw new RangeError(`${label}: beats must be an integer from 1 to 32`);
  if (![1, 2, 4, 8, 16].includes(unit as number))
    throw new RangeError(`${label}: unit must be 1, 2, 4, 8 or 16`);
  return { beats: beats as number, unit: unit as number };
}

/**
 * Where each meter starts under a sorted tempo map: `base` from bar 0, then each mark with a
 * `meter`. Bars count in the meter they're in, so a 3/4 bar is shorter than a 4/4 one. Pure.
 */
export function meterSpans(
  map: readonly TempoMark[] | null | undefined,
  base: Meter,
  ppq: number,
): MeterSpan[] {
  const spans: MeterSpan[] = [{ bar: 0, tick: 0, meter: { ...base } }];
  for (const mark of map ?? []) {
    if (!mark.meter) continue;
    const meter = readMeter(mark.meter);
    const last = spans.at(-1)!;
    if (mark.bar === last.bar) {
      last.meter = meter;
      continue;
    }
    if (last.meter.beats === meter.beats && last.meter.unit === meter.unit)
      continue;
    spans.push({
      bar: mark.bar,
      // The marks are in order, so the last span is the one this bar ends.
      tick: tickOfBar([last], mark.bar, ppq),
      meter,
    });
  }
  // Drop a span that repeats the one before (a bar-0 mark can make the base match the next one).
  return spans.filter(
    (span, i) =>
      i === 0 ||
      span.meter.beats !== spans[i - 1]!.meter.beats ||
      span.meter.unit !== spans[i - 1]!.meter.unit,
  );
}

/** The meter at a bar under meter spans. Pure. */
export function meterAt(spans: readonly MeterSpan[], bar: number): Meter {
  let meter = spans[0]!.meter;
  for (const span of spans) if (span.bar <= bar) meter = span.meter;
  return { ...meter };
}

/** The musical tick where a bar starts under meter spans. Pure. */
export function tickOfBar(
  spans: readonly MeterSpan[],
  bar: number,
  ppq: number,
): number {
  let span = spans[0]!;
  for (const s of spans) if (s.bar <= bar) span = s;
  return span.tick + (bar - span.bar) * ticksPerBar(ppq, span.meter);
}

/**
 * A written change: from `bar` (and optionally `beat`) on, the piece is at `bpm`, and/or from
 * `bar` on it's in `meter` ({ beats: 3, unit: 4 } or [3, 4]; meter changes start a bar).
 */
export interface TempoMark {
  bar: number;
  beat?: number;
  bpm?: number;
  meter?: Meter | readonly [number, number];
}

/** Tempo marks checked and sorted. Pure. */
export function normalizeTempoMap(marks: readonly TempoMark[]): TempoMark[] {
  return marks
    .map((mark, index) => {
      if (!Number.isInteger(mark.bar) || mark.bar < 0)
        throw new RangeError(
          `setTempoMap: mark ${index} needs a bar number from 0`,
        );
      if (
        mark.beat !== undefined &&
        (!Number.isInteger(mark.beat) || mark.beat < 0)
      )
        throw new RangeError(`setTempoMap: mark ${index} has a bad beat`);
      if (mark.bpm === undefined && mark.meter === undefined)
        throw new RangeError(
          `setTempoMap: mark ${index} needs a bpm or a meter`,
        );
      if (
        mark.bpm !== undefined &&
        (!Number.isFinite(mark.bpm) || mark.bpm < 20 || mark.bpm > 400)
      )
        throw new RangeError(
          `setTempoMap: mark ${index} needs a bpm from 20 to 400`,
        );
      if (mark.meter !== undefined && (mark.beat ?? 0) !== 0)
        throw new RangeError(
          `setTempoMap: mark ${index} changes the meter mid-bar (meter changes start a bar)`,
        );
      return {
        bar: mark.bar,
        beat: mark.beat ?? 0,
        ...(mark.bpm !== undefined ? { bpm: mark.bpm } : {}),
        ...(mark.meter !== undefined
          ? { meter: readMeter(mark.meter, `setTempoMap: mark ${index}`) }
          : {}),
      };
    })
    .sort((a, b) => a.bar - b.bar || a.beat! - b.beat!);
}

/** The written tempo at a musical bar and beat under a sorted tempo map, or `fallback` before the first mark. Pure. */
export function tempoAt(
  map: readonly TempoMark[],
  bar: number,
  beat = 0,
  fallback: number,
): number {
  let bpm = fallback;
  for (const mark of map) {
    if (mark.bar < bar || (mark.bar === bar && (mark.beat ?? 0) <= beat))
      bpm = mark.bpm ?? bpm;
    else break;
  }
  return bpm;
}

/**
 * The written tempo for a musical position: a range's tempo plan for that pass wins, then the
 * tempo map, then `base`. The clock plays it times the practice speed. Pure.
 */
export function writtenTempo(
  position: Pick<Position, "bar" | "beat" | "pass">,
  options: {
    plan?: TempoPlan;
    map?: readonly TempoMark[] | null;
    base: number;
  },
): number {
  const fromMap = options.map?.length
    ? tempoAt(
        options.map,
        Math.max(0, position.bar),
        position.beat,
        options.base,
      )
    : options.base;
  return options.plan
    ? passTempo(position.pass, options.plan, fromMap)
    : fromMap;
}
