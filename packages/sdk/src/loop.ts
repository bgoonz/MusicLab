/**
 * Loops over a range of bars and tempo ramps between passes. Pure, so it is unit-tested apart
 * from the audio engine; the clock uses it for lab.clock.loop().
 */

export interface TempoRamp {
  /** Tempo of the first pass (written BPM, before the practice speed). */
  start: number;
  /** Tempo to work up to. Passes stay here once it is reached. */
  target: number;
  /** BPM added (or taken off, when target < start) each step. Default 4. */
  step?: number;
  /** Passes at each tempo before the next step. Default 1. */
  every?: number;
}

export interface LoopOptions {
  /** First bar of the loop (from 0). Default 0. */
  from?: number;
  /** Last bar of the loop, inclusive. Default `from`. */
  to?: number;
  /** How many passes to play; omit to loop until stopped. */
  repeats?: number;
  /** After the last pass: "stop" the clock (default) or "continue" past the loop. */
  then?: "stop" | "continue";
  /** Change the tempo between passes, e.g. { start: 60, target: 92, step: 4 }. */
  ramp?: TempoRamp;
}

export interface LoopPlan {
  from: number;
  to: number;
  repeats: number | null;
  then: "stop" | "continue";
  ramp: Required<TempoRamp> | null;
}

/** Check and fill in loop options. Throws RangeError for impossible ranges. */
export function planLoop(options: LoopOptions): LoopPlan {
  const from = options.from ?? 0;
  const to = options.to ?? from;
  if (!Number.isInteger(from) || from < 0) throw new RangeError("loop: from must be a bar number from 0");
  if (!Number.isInteger(to) || to < from) throw new RangeError("loop: to must be a bar number at or after from");
  if (to - from > 999) throw new RangeError("loop: at most 1000 bars");
  const repeats = options.repeats === undefined || options.repeats === Infinity ? null : options.repeats;
  if (repeats !== null && (!Number.isInteger(repeats) || repeats < 1)) throw new RangeError("loop: repeats must be a whole number from 1");
  let ramp: Required<TempoRamp> | null = null;
  if (options.ramp) {
    const { start, target } = options.ramp;
    if (!Number.isFinite(start) || !Number.isFinite(target)) throw new RangeError("loop: ramp start and target must be numbers");
    const step = Math.abs(options.ramp.step ?? 4);
    const every = Math.max(1, Math.floor(options.ramp.every ?? 1));
    if (!(step > 0)) throw new RangeError("loop: ramp step must be more than 0");
    ramp = { start, target, step, every };
  }
  return { from, to, repeats, then: options.then === "continue" ? "continue" : "stop", ramp };
}

/** Written tempo for a pass (from 0) under a ramp. */
export function tempoForPass(pass: number, ramp: Required<TempoRamp>): number {
  const steps = Math.floor(Math.max(0, pass) / ramp.every);
  const direction = ramp.target >= ramp.start ? 1 : -1;
  const tempo = ramp.start + direction * steps * ramp.step;
  return direction > 0 ? Math.min(ramp.target, tempo) : Math.max(ramp.target, tempo);
}

/** How many passes until the ramp reaches its target (the first pass at the target, from 0). */
export function passesToTarget(ramp: Required<TempoRamp>): number {
  return Math.ceil(Math.abs(ramp.target - ramp.start) / ramp.step) * ramp.every;
}

/** Roughly how long (seconds) the passes before the target take, for "about 3 minutes to 92". */
export function secondsToTarget(ramp: Required<TempoRamp>, beatsPerPass: number): number {
  let seconds = 0;
  for (let pass = 0; pass < passesToTarget(ramp); pass++) seconds += (beatsPerPass * 60) / tempoForPass(pass, ramp);
  return seconds;
}
