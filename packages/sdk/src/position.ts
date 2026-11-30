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
  /** Transport tick relative to the end of the count-in. */
  tick: number;
  countingIn: boolean;
  isDownbeat: boolean;
}

export function ticksPerBeat(ppq: number, meter: Meter) {
  return (ppq * 4) / meter.unit;
}

export function ticksPerBar(ppq: number, meter: Meter) {
  return ticksPerBeat(ppq, meter) * meter.beats;
}

/**
 * Musical position for a transport tick. Pure, so it is unit-tested apart from the audio engine.
 * The transport always starts at tick 0: first `countInBars` bars of count-in (negative bar
 * numbers), then bar `startBar` (0 unless the clock started at a loop further into the piece).
 */
export function positionAt(
  rawTicks: number,
  options: { ppq: number; meter: Meter; countInBars?: number; stepTicks?: number; startBar?: number },
): Position {
  const perBeat = ticksPerBeat(options.ppq, options.meter);
  const perBar = perBeat * options.meter.beats;
  const sinceCountIn = Math.round(rawTicks) - (options.countInBars ?? 0) * perBar;
  const countingIn = sinceCountIn < 0;
  const tick = countingIn ? sinceCountIn : sinceCountIn + (options.startBar ?? 0) * perBar;
  const bar = Math.floor(tick / perBar);
  const inBar = tick - bar * perBar;
  const beat = Math.floor(inBar / perBeat);
  const step = Math.floor(inBar / (options.stepTicks ?? perBeat));
  return { bar, beat, step, tick, countingIn, isDownbeat: inBar === 0 };
}
