import * as Tone from "tone";
import { planLoop, tempoForPass, type LoopOptions, type LoopPlan } from "./loop";
import { positionAt, ticksPerBar, type Meter, type Position } from "./position";
import type { Sound } from "./sound";

export interface BeatInfo extends Position {
  /** Audio-clock time of this event. Pass it to lab.sound calls so they land exactly on time. */
  time: number;
  /** Written tempo (what the music says; the practice speed is applied on top). */
  bpm: number;
  /** Practice speed, 1 = as written. The tempo heard is bpm × speed. */
  speed: number;
  /** Run a visual update when this event is actually heard, not when it is scheduled. */
  ui(update: () => void): void;
}

export type BeatCallback = (info: BeatInfo) => void;
export type ClockEvent = "start" | "stop" | "tempo" | "meter" | "loop";

export interface LoopState {
  from: number;
  to: number;
  /** Passes finished so far (0 during the first pass). */
  pass: number;
  /** Passes planned, or null to loop until stopped. */
  repeats: number | null;
}

export interface EveryOptions {
  /** Also call back during the count-in (default false). */
  duringCountIn?: boolean;
}

export interface StartOptions {
  /** Bars of clicks before bar 0 (default 0). */
  countIn?: number;
}

const MIN_BPM = 20;
const MAX_BPM = 400;
const MIN_SPEED = 0.25;
const MAX_SPEED = 2;
const clampBpm = (bpm: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, bpm));

/** Surface errors from scheduled callbacks without breaking the audio scheduler. */
function rethrowLater(error: unknown) {
  queueMicrotask(() => {
    throw error;
  });
}

export function createClock(sound: Sound) {
  const transport = Tone.getTransport();
  const draw = Tone.getDraw();
  const listeners = new Map<ClockEvent, Set<() => void>>();
  let meter: Meter = { beats: 4, unit: 4 };
  let countInBars = 0;
  let countInId: number | null = null;
  // Practice speed: the transport runs at written tempo × speed.
  let speed = 1;
  // The bar the music starts at after the count-in: 0, or a loop's first bar.
  let startBar = 0;
  let loopPlan: LoopPlan | null = null;
  let pass = 0;
  // Audio time the clock stops at after a loop's last pass; callbacks at or after it are skipped.
  let stopAt: number | null = null;
  let stopId: number | null = null;
  let firstPassId: number | null = null;
  // Our own flag: the transport only reports "started" once its scheduled start time arrives,
  // a few milliseconds after start() returns.
  let running = false;

  transport.bpm.value = 100;
  transport.timeSignature = [meter.beats, meter.unit];

  function emit(event: ClockEvent) {
    for (const listener of listeners.get(event) ?? []) {
      try {
        listener();
      } catch (error) {
        rethrowLater(error);
      }
    }
  }

  function infoAt(time: number, stepTicks?: number): BeatInfo {
    const position = positionAt(transport.getTicksAtTime(time), {
      ppq: transport.PPQ,
      meter,
      countInBars,
      stepTicks,
      startBar,
    });
    return {
      ...position,
      time,
      bpm: Number((transport.bpm.getValueAtTime(time) / speed).toFixed(6)),
      speed,
      ui: (update) => {
        draw.schedule(update, time);
      },
    };
  }

  /** Raw transport ticks where the loop starts and ends, given where the music started. */
  function loopTicks(plan: LoopPlan) {
    const perBar = ticksPerBar(transport.PPQ, meter);
    return {
      start: (countInBars + plan.from - startBar) * perBar,
      end: (countInBars + plan.to + 1 - startBar) * perBar,
    };
  }

  function applyLoopPoints(plan: LoopPlan) {
    const { start, end } = loopTicks(plan);
    transport.setLoopPoints(`${start}i`, `${end}i`);
    transport.loop = true;
  }

  function clearScheduledStop() {
    if (stopId !== null) transport.clear(stopId);
    if (firstPassId !== null) transport.clear(firstPassId);
    stopId = null;
    firstPassId = null;
    stopAt = null;
  }

  /** At the start of each pass (time = when it is heard): ramp the tempo, and end on the last pass. */
  function enterPass(time: number) {
    const plan = loopPlan;
    if (!plan) return;
    if (plan.ramp) transport.bpm.setValueAtTime(clampBpm(tempoForPass(pass, plan.ramp)) * speed, time);
    if (plan.repeats === null || pass < plan.repeats - 1) return;
    // The last pass: play through the loop's end instead of wrapping.
    transport.loop = false;
    if (plan.then === "continue") return;
    const { start, end } = loopTicks(plan);
    const bpm = clampBpm(plan.ramp ? tempoForPass(pass, plan.ramp) : transport.bpm.getValueAtTime(time) / speed) * speed;
    stopAt = time + ((end - start) / transport.PPQ) * (60 / bpm);
    stopId = transport.scheduleOnce((stopTime) => {
      transport.stop(stopTime);
      draw.schedule(() => {
        if (running) clock.stop();
      }, stopTime);
    }, `${end}i`);
  }

  // Tone's repeating events skip the loop's first tick after a wrap, so every() also listens for
  // wraps and fires that step itself (de-duplicated in case Tone fires it too).
  const wrapListeners = new Set<(time: number, loopStartTicks: number) => void>();
  transport.on("loop", (time: number) => {
    if (!loopPlan || !running) return;
    pass += 1;
    enterPass(time);
    draw.schedule(() => emit("loop"), time);
    const { start } = loopTicks(loopPlan);
    for (const listener of wrapListeners) listener(time, start);
  });

  const clock = {
    /** Written tempo. The tempo heard is bpm × speed. */
    get bpm() {
      return Number((transport.bpm.value / speed).toFixed(6));
    },
    set bpm(value: number) {
      if (!Number.isFinite(value)) return;
      transport.bpm.cancelScheduledValues(Tone.now());
      transport.bpm.value = clampBpm(clampBpm(value) * speed);
      emit("tempo");
    },

    /**
     * Practice speed: 0.7 plays everything at 70% of the written tempo, including tempo changes
     * and ramps. 0.25 to 2; 1 = as written.
     */
    get speed() {
      return speed;
    },
    set speed(value: number) {
      if (!Number.isFinite(value)) return;
      const written = transport.bpm.value / speed;
      speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, value));
      transport.bpm.cancelScheduledValues(Tone.now());
      transport.bpm.value = clampBpm(written * speed);
      emit("tempo");
    },

    /** The tempo heard right now: written tempo × practice speed. */
    get effectiveBpm() {
      return transport.bpm.value;
    },

    /**
     * Loop bars `from`–`to` (inclusive, from 0), optionally `repeats` times with a tempo `ramp`
     * between passes; `then: "continue"` plays on after the last pass instead of stopping. Set it
     * before start() and the music starts at `from` (after any count-in). loop(null) ends it.
     */
    loop(options: LoopOptions | null) {
      if (options === null) {
        loopPlan = null;
        transport.loop = false;
        clearScheduledStop();
        emit("loop");
        return;
      }
      const plan = planLoop(options);
      if (running && plan.from < startBar) throw new RangeError("loop: stop the clock first to loop bars before where it started");
      loopPlan = plan;
      pass = 0;
      clearScheduledStop();
      if (running) {
        applyLoopPoints(plan);
        enterPass(Tone.now());
      } else if (plan.ramp) {
        transport.bpm.value = clampBpm(clampBpm(plan.ramp.start) * speed);
        emit("tempo");
      }
      emit("loop");
    },

    /** The loop in effect: { from, to, pass, repeats }, or null. */
    get looping(): LoopState | null {
      return loopPlan ? { from: loopPlan.from, to: loopPlan.to, pass, repeats: loopPlan.repeats } : null;
    },

    /**
     * Set the tempo, optionally at an exact audio time. Inside a clock callback pass `time`
     * (e.g. setBpm(bpm + 2, time) on a downbeat) so the change lands on the beat.
     */
    setBpm(value: number, time?: number) {
      if (!Number.isFinite(value)) return;
      const bpm = clampBpm(value);
      if (time === undefined) {
        clock.bpm = bpm;
        return;
      }
      transport.bpm.setValueAtTime(clampBpm(bpm * speed), time);
      draw.schedule(() => emit("tempo"), time);
    },

    get meter(): Meter {
      return { ...meter };
    },
    /** Set the time signature, e.g. setMeter(3) for 3/4 or setMeter(6, 8). Best changed while stopped. */
    setMeter(beats: number, unit = 4) {
      if (!Number.isInteger(beats) || beats < 1 || beats > 32) throw new RangeError("beats must be an integer from 1 to 32");
      if (![1, 2, 4, 8, 16].includes(unit)) throw new RangeError("unit must be 1, 2, 4, 8 or 16");
      meter = { beats, unit };
      transport.timeSignature = [beats, unit];
      emit("meter");
    },

    /** Swing amount from 0 (straight) to 1, applied to eighth notes. */
    get swing() {
      return transport.swing;
    },
    set swing(amount: number) {
      clock.setSwing(amount);
    },
    /** Swing with a chosen subdivision: "8n" (default) or "16n" for sixteenth-note grooves. */
    setSwing(amount: number, subdivision: "8n" | "16n" = "8n") {
      transport.swingSubdivision = subdivision;
      transport.swing = Math.min(1, Math.max(0, amount));
    },

    get running() {
      return running;
    },

    /** Start (or resume) the clock. Call it from a click or key handler so audio can start. */
    async start(options: StartOptions = {}) {
      if (running) return;
      running = true;
      try {
        await sound.unlock();
      } catch (error) {
        // Don't leave the clock claiming to run when audio couldn't start.
        running = false;
        emit("stop");
        throw error;
      }
      if (!running) return; // stopped while audio was starting
      const fresh = transport.state === "stopped";
      if (fresh) {
        countInBars = Math.max(0, Math.min(8, Math.floor(options.countIn ?? 0)));
        startBar = loopPlan?.from ?? 0;
        pass = 0;
        clearScheduledStop();
        if (loopPlan) applyLoopPoints(loopPlan);
        else transport.loop = false;
        if (countInBars > 0) {
          countInId = transport.scheduleRepeat(
            (time) => {
              const info = infoAt(time);
              if (info.countingIn) sound.click(time, { accent: info.beat === 0 });
            },
            `${meter.unit}n`,
            0,
            `${countInBars * ticksPerBar(transport.PPQ, meter)}i`,
          );
        }
      }
      const startTime = Tone.now() + 0.05;
      transport.start(startTime);
      if (loopPlan && fresh) {
        const perBar = ticksPerBar(transport.PPQ, meter);
        // The first pass begins after the count-in; tempo and last-pass handling start there.
        firstPassId = transport.scheduleOnce((time) => {
          firstPassId = null;
          enterPass(time);
        }, `${countInBars * perBar}i`);
      }
      emit("start");
    },

    /** Stop and rewind to the beginning. */
    stop() {
      if (!running && transport.state === "stopped") return;
      running = false;
      transport.stop();
      if (countInId !== null) transport.clear(countInId);
      countInId = null;
      clearScheduledStop();
      pass = 0;
      draw.cancel(0);
      emit("stop");
    },

    /** Pause, keeping the position. start() resumes. */
    pause() {
      if (!running) return;
      running = false;
      transport.pause();
      emit("stop");
    },

    async toggle(options?: StartOptions) {
      if (clock.running) clock.stop();
      else await clock.start(options);
    },

    /**
     * Call back on every subdivision: "4n" quarter, "8n" eighth, "16n", "8t" eighth triplet,
     * "1m" every bar. Returns a function that cancels it.
     */
    every(interval: string, callback: BeatCallback, options: EveryOptions = {}) {
      const stepTicks = Tone.Time(interval).toTicks();
      if (!(stepTicks > 0)) throw new RangeError(`Invalid interval "${interval}"`);
      let lastTime = -1;
      const fire = (time: number) => {
        if (Math.abs(time - lastTime) < 0.0001) return;
        lastTime = time;
        if (stopAt !== null && time >= stopAt - 0.001) return;
        const info = infoAt(time, stepTicks);
        if (info.countingIn && !options.duringCountIn) return;
        try {
          callback(info);
        } catch (error) {
          rethrowLater(error);
        }
      };
      const id = transport.scheduleRepeat(fire, interval, 0);
      const onWrap = (time: number, loopStartTicks: number) => {
        if (Math.round(loopStartTicks) % Math.round(stepTicks) === 0) fire(time);
      };
      wrapListeners.add(onWrap);
      return () => {
        transport.clear(id);
        wrapListeners.delete(onWrap);
      };
    },

    /** Call back on every beat of the current meter. */
    onBeat(callback: BeatCallback, options?: EveryOptions) {
      return clock.every(`${meter.unit}n`, callback, options);
    },

    /** Glide the tempo to `bpm` over `seconds`. */
    rampTo(bpm: number, seconds: number) {
      transport.bpm.rampTo(clampBpm(clampBpm(bpm) * speed), Math.max(0, seconds));
      emit("tempo");
    },

    /** The position right now, for polling-style UIs. */
    position(): BeatInfo {
      return infoAt(Tone.now());
    },

    /** Audio-clock time the scheduler is working at (slightly ahead of what is heard). */
    now() {
      return Tone.now();
    },

    /**
     * Audio-clock time of what the listener hears right now. Use it to time user input (taps,
     * key presses) against the `time` values from clock callbacks: an on-time tap gives
     * inputTime() ≈ the beat's `time`.
     */
    inputTime() {
      const context = Tone.getContext().rawContext as AudioContext;
      return context.currentTime - (context.outputLatency || context.baseLatency || 0);
    },

    /**
     * Where the listener is now, in bars from bar 0 with the fraction (1.5 is halfway through
     * bar 1), for a playhead or anything drawn continuously. Negative during a count-in; null
     * when stopped.
     */
    barsHeard(): number | null {
      if (!running) return null;
      const perBar = ticksPerBar(transport.PPQ, meter);
      const ticks = transport.getTicksAtTime(Math.max(0, clock.inputTime()));
      return startBar + (ticks - countInBars * perBar) / perBar;
    },

    /** Subscribe to "start", "stop", "tempo", "meter" or "loop" (each pass). Returns an unsubscribe function. */
    on(event: ClockEvent, listener: () => void) {
      const set = listeners.get(event) ?? new Set();
      set.add(listener);
      listeners.set(event, set);
      return () => {
        set.delete(listener);
      };
    },
  };

  return clock;
}

export type Clock = ReturnType<typeof createClock>;
