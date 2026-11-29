import * as Tone from "tone";
import { positionAt, ticksPerBar, type Meter, type Position } from "./position";
import type { Sound } from "./sound";

export interface BeatInfo extends Position {
  /** Audio-clock time of this event. Pass it to lab.sound calls so they land exactly on time. */
  time: number;
  bpm: number;
  /** Run a visual update when this event is actually heard, not when it is scheduled. */
  ui(update: () => void): void;
}

export type BeatCallback = (info: BeatInfo) => void;
export type ClockEvent = "start" | "stop" | "tempo" | "meter";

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
    });
    return {
      ...position,
      time,
      bpm: transport.bpm.getValueAtTime(time),
      ui: (update) => {
        draw.schedule(update, time);
      },
    };
  }

  const clock = {
    get bpm() {
      return transport.bpm.value;
    },
    set bpm(value: number) {
      if (!Number.isFinite(value)) return;
      transport.bpm.cancelScheduledValues(Tone.now());
      transport.bpm.value = Math.min(MAX_BPM, Math.max(MIN_BPM, value));
      emit("tempo");
    },

    /**
     * Set the tempo, optionally at an exact audio time. Inside a clock callback pass `time`
     * (e.g. setBpm(bpm + 2, time) on a downbeat) so the change lands on the beat.
     */
    setBpm(value: number, time?: number) {
      if (!Number.isFinite(value)) return;
      const bpm = Math.min(MAX_BPM, Math.max(MIN_BPM, value));
      if (time === undefined) {
        clock.bpm = bpm;
        return;
      }
      transport.bpm.setValueAtTime(bpm, time);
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
      if (transport.state === "stopped") {
        countInBars = Math.max(0, Math.min(8, Math.floor(options.countIn ?? 0)));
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
      transport.start("+0.05");
      emit("start");
    },

    /** Stop and rewind to the beginning. */
    stop() {
      if (!running && transport.state === "stopped") return;
      running = false;
      transport.stop();
      if (countInId !== null) transport.clear(countInId);
      countInId = null;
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
      const id = transport.scheduleRepeat((time) => {
        const info = infoAt(time, stepTicks);
        if (info.countingIn && !options.duringCountIn) return;
        try {
          callback(info);
        } catch (error) {
          rethrowLater(error);
        }
      }, interval, 0);
      return () => {
        transport.clear(id);
      };
    },

    /** Call back on every beat of the current meter. */
    onBeat(callback: BeatCallback, options?: EveryOptions) {
      return clock.every(`${meter.unit}n`, callback, options);
    },

    /** Glide the tempo to `bpm` over `seconds`. */
    rampTo(bpm: number, seconds: number) {
      transport.bpm.rampTo(Math.min(MAX_BPM, Math.max(MIN_BPM, bpm)), Math.max(0, seconds));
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

    /** Subscribe to "start", "stop", "tempo" or "meter". Returns an unsubscribe function. */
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
