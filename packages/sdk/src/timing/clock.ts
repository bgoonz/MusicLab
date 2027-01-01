import * as Tone from "tone";
import {
  meterAt,
  meterSpans,
  normalizeTempoMap,
  passTempo,
  positionAt,
  resolveRange,
  tempoAt,
  ticksPerBar,
  ticksPerBeat,
  writtenTempo,
  type Meter,
  type MeterSpan,
  type Position,
  type RangeOptions,
  type TempoMark,
  type TickRange,
} from "./position";
import type { Sound } from "../sound/sound";
import { onSoundRenew } from "../sound/sound-renew";
import { browserContext } from "../input/output-time";

export interface BeatInfo extends Position {
  /** Audio-clock time of this event. Pass it to lab.sound calls so they land exactly on time. */
  time: number;
  /** The tempo being played (written tempo × practice speed). Use it for timing maths. */
  bpm: number;
  /** The written tempo here (from lab.clock.bpm, the tempo map or the range's plan). */
  writtenBpm: number;
  /** Run a visual update when this event is actually heard, not when it is scheduled. */
  ui(update: () => void): void;
}

export type BeatCallback = (info: BeatInfo) => void;
/** "loading": start() is waiting for samples the tool or band asked for (lab.sound.whenLoaded). */
export type ClockEvent = "start" | "stop" | "tempo" | "meter" | "loading";

/** The longest start() waits for samples before playing with the synth standing in. */
export const START_LOAD_WAIT_MS = 8000;

export interface EveryOptions {
  /** Also call back during the count-in (default false). */
  duringCountIn?: boolean;
}

export interface StartOptions {
  /** Bars of clicks before bar 0 (default 0). */
  countIn?: number;
  /**
   * The count-in's click, when the tool's own click isn't the default beep: the same `sound` and
   * `volume` the tool passes to lab.sound.click, so the count-in and the beat sound alike. Or set
   * lab.clock.countInClick once.
   */
  click?: CountInClick;
}

export interface CountInClick {
  sound?: "beep" | "wood" | "woodblock" | "claves" | "rim";
  /** 0–1 (default 1). */
  volume?: number;
}

const MIN_BPM = 20;
// Written tempos are kept to 20–400; the played tempo is the written one times speed (5–800), so changing
// speed never changes the written tempo.
const clampBpm = (bpm: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, bpm));
const MAX_BPM = 400;

/** Surface errors from scheduled callbacks without breaking the audio scheduler. */
function rethrowLater(error: unknown) {
  queueMicrotask(() => {
    throw error;
  });
}

/** The browser's own `outputLatency` in seconds, or 0 where it reports none (Safari). */
export function browserOutputLatency() {
  const reported =
    browserContext(Tone.getContext().rawContext).outputLatency || 0;
  return Number.isFinite(reported) && reported > 0 ? reported : 0;
}

/** What the browser reports as the output delay, in seconds: the starting guess, never the truth. */
export function reportedOutputLatency() {
  const context = Tone.getContext().rawContext as AudioContext;
  const reported = browserOutputLatency() || context.baseLatency || 0;
  return Number.isFinite(reported) ? reported : 0;
}

/**
 * `outputOffset` is how many seconds after the audio clock's time the listener hears it (timing.ts:
 * measured for the output in use, else the browser's own figure). Beat visuals wait that long and
 * taps are read back by it, so the light lands on the click and an on-time tap reads as on time.
 */
export function createClock(
  sound: Sound,
  outputOffset: () => number = reportedOutputLatency,
) {
  /** Never throws into the scheduler, and never moves a visual earlier than its sound was scheduled. */
  const visualDelay = () => {
    try {
      const offset = outputOffset();
      return Number.isFinite(offset) ? Math.max(0, offset) : 0;
    } catch {
      return 0;
    }
  };
  // Both change when lab.sound moves to a fresh audio context (sound-recovery.ts): see rebind below.
  let transport = Tone.getTransport();
  let draw = Tone.getDraw();
  const listeners = new Map<ClockEvent, Set<() => void>>();
  let meter: Meter = { beats: 4, unit: 4 };
  let countInBars = 0;
  let countInClick: CountInClick = {};
  let countInId: number | null = null;
  // Where to play (lab.clock.setRange), and what the clock scheduled for it on this run.
  let rangeOptions: RangeOptions | null = null;
  let range: TickRange | null = null;
  let rangeIds: number[] = [];
  /** Calls off the stop at the range's end, once it is due. */
  let cancelEnd: (() => void) | null = null;
  let tempoBeforeRange: number | null = null;
  /** A tempo set by hand while a range's `step` plan plays, and the pass it was set in: the climb goes on from it. */
  let byHand: { bpm: number; pass: number } | null = null;
  // Practice speed (0.25–2) multiplies every written tempo; the tempo map holds written tempos.
  let speed = 1;
  let tempoMap: TempoMark[] | null = null;
  let followerId: number | null = null;
  let lastStart: StartOptions = {};
  // Where each meter starts (the base meter, then the tempo map's meter marks).
  let spans: MeterSpan[] = [{ bar: 0, tick: 0, meter }];
  // Beat callbacks run on the finest beat any meter here has, and call back only on beats.
  const beatSubscriptions = new Set<{
    id: number | null;
    step: number;
    run: (time: number) => void;
  }>();
  // lab.clock.every callbacks, kept so a fresh transport can take them over.
  const everySubscriptions = new Set<{
    id: number;
    interval: string;
    run: (time: number) => void;
  }>();
  // Our own flag: the transport only reports "started" once its scheduled start time arrives,
  // a few milliseconds after start() returns.
  let running = false;
  // Which start() is current: an older one still waiting for audio or samples gives way to it.
  let starts = 0;
  /** The start() that hasn't said "start" yet: it waits for audio or samples. 0 when none does. */
  let unannounced = 0;
  // The audio time of the last stop. Tone still calls back for beats due in its look-ahead when play
  // stopped; a tool that queues a whole bar or loop on one of those would play it after Stop.
  let haltedAt = -Infinity;
  // The subdivision swing applies to, in ticks (Tone's default "8n").
  let swingTicks = transport.PPQ / 2;

  transport.bpm.value = 70;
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

  /** Ticks between beat callbacks: the shortest beat of any meter in play. */
  function beatStep() {
    return Math.min(
      ...spans.map((span) => ticksPerBeat(transport.PPQ, span.meter)),
    );
  }

  function scheduleBeats(subscription: {
    id: number | null;
    step: number;
    run: (time: number) => void;
  }) {
    if (subscription.id !== null) transport.clear(subscription.id);
    subscription.step = beatStep();
    subscription.id = transport.scheduleRepeat(
      subscription.run,
      `${subscription.step}i`,
      0,
    );
  }

  /** Whether this run changes the tempo itself (a map of time signatures alone doesn't). */
  const changesTempo = () =>
    Boolean(
      tempoMap?.some((mark) => mark.bpm !== undefined) ||
      (range?.length && rangeOptions?.tempo),
    );

  /** Work out the meter spans again; beat callbacks follow a change in the finest beat. */
  function updateSpans() {
    spans = meterSpans(tempoMap, meter, transport.PPQ);
    const step = beatStep();
    for (const subscription of beatSubscriptions)
      if (subscription.step !== step) scheduleBeats(subscription);
  }

  /** How late (in ticks) Tone plays a tick with swing on: the off-beat of each pair of subdivisions (Transport.js). */
  function swingDelay(tick: number) {
    if (
      !(transport.swing > 0) ||
      tick % transport.PPQ === 0 ||
      tick % (swingTicks * 2) === 0
    )
      return 0;
    const progress = (tick % (swingTicks * 2)) / (swingTicks * 2);
    return (
      ((swingTicks * 2) / 3) * Math.sin(progress * Math.PI) * transport.swing
    );
  }

  /**
   * The tick a repeating callback every `step` ticks was scheduled for, from the time it was called with.
   * With swing on, that time is late, so reading the tick back from it would land between beats.
   */
  function scheduledTick(time: number, step: number) {
    const heard = transport.getTicksAtTime(time);
    if (!(transport.swing > 0)) return heard;
    let tick = Math.floor((heard + 0.5) / step) * step;
    for (let i = 0; i < 4 && tick >= 0; i++, tick -= step)
      if (Math.abs(tick + swingDelay(tick) - heard) < 2) return tick;
    return heard;
  }

  function infoAt(
    time: number,
    stepTicks?: number,
    ticks = transport.getTicksAtTime(time),
  ): BeatInfo {
    const position = positionAt(ticks, {
      ppq: transport.PPQ,
      meter,
      countInBars,
      stepTicks,
      range,
      spans,
    });
    return {
      ...position,
      time,
      bpm: transport.bpm.getValueAtTime(time),
      writtenBpm: transport.bpm.getValueAtTime(time) / speed,
      ui: (update) => {
        // Tone's drawing loop stops for good at an error, so one in a tool's callback mustn't reach it.
        draw.schedule(() => {
          try {
            update();
          } catch (error) {
            rethrowLater(error);
          }
        }, time + visualDelay());
      },
    };
  }

  /**
   * Resolve the range for this run, set the starting tempo, and schedule the tempo follower (which
   * applies the range's tempo plan and the tempo map exactly on beat boundaries) and the range's end.
   */
  function scheduleRange() {
    range = rangeOptions
      ? resolveRange(rangeOptions, transport.PPQ, meter, spans)
      : null;
    tempoBeforeRange = null;
    byHand = null;
    const offset = countInBars * ticksPerBar(transport.PPQ, spans[0]!.meter);
    const base = transport.bpm.value / speed;
    const tempoFor = (position: Position) => {
      const plan = range?.length ? rangeOptions?.tempo : undefined;
      if (byHand && plan && "step" in plan) {
        const { bpm, pass } = byHand;
        // Already past where the plan ends: it stays there.
        const end = plan.step >= 0 ? Math.max : Math.min;
        const to = plan.to === undefined ? undefined : end(plan.to, bpm);
        return passTempo(
          Math.max(0, position.pass - pass),
          { start: bpm, step: plan.step, ...(to === undefined ? {} : { to }) },
          bpm,
        );
      }
      return writtenTempo(position, { plan, map: tempoMap, base });
    };
    const at = (ticks: number) =>
      positionAt(ticks, {
        ppq: transport.PPQ,
        meter,
        countInBars,
        range,
        spans,
      });
    if (changesTempo()) {
      tempoBeforeRange = base;
      transport.bpm.value = clampBpm(tempoFor(at(offset))) * speed; // the count-in is at the first beat's tempo
      emit("tempo");
    }
    // One tick before each beat, so the change is in place when callbacks on that beat ask for the
    // tempo. Only where the written tempo changes, so tempo changes the player makes stick.
    const perBeat = beatStep();
    followerId = transport.scheduleRepeat(
      (time) => {
        if (!tempoMap?.length && !changesTempo()) return;
        const ticks = Math.round(transport.getTicksAtTime(time)) + 1;
        if (ticks <= offset) return;
        const next = at(ticks);
        const previous = at(ticks - perBeat);
        if (next.done) return;
        if (
          next.isDownbeat &&
          (next.meter.beats !== previous.meter.beats ||
            next.meter.unit !== previous.meter.unit)
        ) {
          draw.schedule(
            () => emit("meter"),
            time + 60 / transport.bpm.getValueAtTime(time) / transport.PPQ,
          );
        }
        if (!changesTempo()) return;
        const written = tempoFor(next);
        if (ticks - perBeat >= offset && written === tempoFor(previous)) return;
        const boundary =
          time + 60 / transport.bpm.getValueAtTime(time) / transport.PPQ - 1e-6;
        transport.bpm.setValueAtTime(clampBpm(written) * speed, boundary);
        draw.schedule(() => emit("tempo"), boundary);
      },
      `${perBeat}i`,
      `${perBeat - 1}i`,
    );
    if (range && range.length !== null && range.repeat !== Infinity) {
      rangeIds.push(
        transport.scheduleOnce(
          (time) => {
            // Not through `draw`: a hidden tab draws nothing, and the range would never end there.
            const context = Tone.getContext();
            const id = context.setTimeout(
              () => {
                cancelEnd = null;
                if (running) clock.stop();
              },
              Math.max(0, time - Tone.immediate()),
            );
            cancelEnd = () => void context.clearTimeout(id);
          },
          `${offset + range.repeat * range.length}i`,
        ),
      );
    }
  }

  /**
   * Drop the ticks Tone hasn't handed out yet, so none is left over after a stop at the time returned.
   * Tone works through time every 50 ms or so. Ticks left over at a stop would come after a quick new
   * start and use up its beats (a silent beat). And a stop within the 0.05 s before play begins makes
   * Tone 15.1 forget the stop before it, so the run before that ticks on over the time not worked
   * through and leaves a beat behind (heard twice in a later run). Without that time neither can happen.
   * Dropping takes no longer after minutes of sleep. Without `_lastUpdate` (another Tone), stop as before.
   */
  function dropWaitingTicks() {
    const now = Tone.now();
    const ticker = (
      transport as unknown as { _clock?: { _lastUpdate?: unknown } }
    )._clock;
    if (typeof ticker?._lastUpdate === "number") ticker._lastUpdate = now;
    return now;
  }

  /** Stop the transport and clear what this run scheduled (stop() without its event). */
  function halt() {
    if (countInId !== null) transport.clear(countInId);
    countInId = null;
    for (const id of rangeIds) transport.clear(id);
    rangeIds = [];
    cancelEnd?.();
    cancelEnd = null;
    if (followerId !== null) transport.clear(followerId);
    followerId = null;
    haltedAt = dropWaitingTicks();
    transport.stop(haltedAt);
    draw.cancel(0);
    // Notes the tool (or lab.band) queued ahead would otherwise play on after Stop.
    sound.cancelScheduled();
    // A range that changed the tempo puts back the tempo play was pressed at.
    if (tempoBeforeRange !== null) {
      transport.bpm.cancelScheduledValues(0);
      transport.bpm.value = clampBpm(tempoBeforeRange) * speed;
      tempoBeforeRange = null;
      emit("tempo");
    }
  }

  /**
   * The body of start(), with `running` already set. `quiet` is a jump (setRange with `countIn`): no
   * start event and no wait for samples, since play never stopped for the tool.
   */
  async function begin(options: StartOptions, quiet: boolean) {
    const mine = ++starts;
    if (!quiet) unannounced = mine;
    try {
      await sound.unlock();
    } catch (error) {
      // Don't leave the clock claiming to run when audio couldn't start.
      running = false;
      emit("stop");
      throw error;
    }
    if (!running || mine !== starts) return; // stopped (and perhaps started again) while audio was starting
    // Samples asked for with lab.sound.loadNotes / loadDrums (lab.band's) still on their way: wait,
    // behind the play button's loading cue, so the first notes aren't synth stand-ins.
    const loading = sound as Partial<
      Pick<Sound, "loading" | "whenLoaded">
    > | null;
    if (
      !quiet &&
      loading?.loading &&
      typeof loading.whenLoaded === "function"
    ) {
      emit("loading");
      await loading.whenLoaded(START_LOAD_WAIT_MS);
      if (!running || mine !== starts) return; // stopped while waiting
    }
    if (transport.state === "stopped") {
      // A jump keeps the start play was pressed with, so a later restart still counts in.
      if (!quiet) lastStart = options;
      countInBars = Math.max(0, Math.min(8, Math.floor(options.countIn ?? 0)));
      scheduleRange();
      if (countInBars > 0) {
        const first = spans[0]!.meter;
        const perBeat = ticksPerBeat(transport.PPQ, first);
        countInId = transport.scheduleRepeat(
          (time) => {
            if (time < haltedAt) return;
            const info = infoAt(time, undefined, scheduledTick(time, perBeat));
            if (info.countingIn)
              sound.click(time, {
                ...(options.click ?? countInClick),
                accent: info.beat === 0,
              });
          },
          `${perBeat}i`,
          0,
          `${countInBars * ticksPerBar(transport.PPQ, first)}i`,
        );
      }
    }
    transport.start("+0.05");
    if (quiet) return;
    unannounced = 0;
    emit("start");
  }

  const clock = {
    /** The written tempo. The clock plays it times `speed`. */
    get bpm() {
      return transport.bpm.value / speed;
    },
    set bpm(value: number) {
      if (!Number.isFinite(value)) return;
      const bpm = clampBpm(value);
      const plan = range?.length ? rangeOptions?.tempo : undefined;
      if (running && tempoBeforeRange !== null && plan && "step" in plan) {
        byHand = { bpm, pass: Math.max(0, clock.position().pass) };
        tempoBeforeRange = bpm; // what Stop goes back to
      }
      transport.bpm.cancelScheduledValues(Tone.now());
      transport.bpm.value = bpm * speed;
      emit("tempo");
    },

    /**
     * Practice speed, 0.25–2 (default 1): 0.7 plays every written tempo (lab.clock.bpm, the tempo
     * map, a range's tempo plan) at 70%. Callbacks get the played `bpm` and the `writtenBpm`.
     */
    get speed() {
      return speed;
    },
    set speed(value: number) {
      if (!Number.isFinite(value)) return;
      const written = transport.bpm.value / speed;
      speed = Math.min(2, Math.max(0.25, value));
      transport.bpm.cancelScheduledValues(Tone.now());
      transport.bpm.value = clampBpm(written) * speed;
      emit("tempo");
    },

    /**
     * Written tempo changes through the piece: [{ bar: 0, bpm: 80 }, { bar: 16, bpm: 96 }] (bars
     * from 0, optional `beat`). Each lands exactly on its beat, scaled by `speed`, and loops replay
     * them. null removes it. Before the first mark, lab.clock.bpm applies.
     */
    setTempoMap(marks: readonly TempoMark[] | null) {
      tempoMap = marks && marks.length ? normalizeTempoMap(marks) : null;
      const before = JSON.stringify(spans);
      // Set while playing, it changes the tempo from here: Stop puts back the one before it.
      if (running && tempoBeforeRange === null && changesTempo())
        tempoBeforeRange = clock.bpm;
      updateSpans();
      emit("tempo");
      if (JSON.stringify(spans) !== before) emit("meter");
    },

    /** The time signature at a bar under the tempo map's meter marks (lab.clock.meter before any). */
    meterAt(bar: number): Meter {
      return meterAt(spans, Math.max(0, Math.floor(bar)));
    },

    /** The written tempo at a bar (and beat) under the tempo map. */
    tempoAt(bar: number, beat = 0) {
      return tempoMap ? tempoAt(tempoMap, bar, beat, clock.bpm) : clock.bpm;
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
      transport.bpm.setValueAtTime(bpm * speed, time);
      draw.schedule(() => emit("tempo"), time);
    },

    get meter(): Meter {
      return { ...meter };
    },
    /** Set the time signature, e.g. setMeter(3) for 3/4 or setMeter(6, 8). Best changed while stopped. */
    setMeter(beats: number, unit = 4) {
      if (!Number.isInteger(beats) || beats < 1 || beats > 32)
        throw new RangeError("beats must be an integer from 1 to 32");
      if (![1, 2, 4, 8, 16].includes(unit))
        throw new RangeError("unit must be 1, 2, 4, 8 or 16");
      meter = { beats, unit };
      transport.timeSignature = [beats, unit];
      updateSpans();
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
      swingTicks =
        subdivision === "16n" ? transport.PPQ / 4 : transport.PPQ / 2;
      transport.swing = Math.min(1, Math.max(0, amount));
    },

    get running() {
      return running;
    },

    /** The click every count-in uses ({ sound, volume }), so it matches the tool's own click. */
    get countInClick() {
      return countInClick;
    },
    set countInClick(click: CountInClick) {
      countInClick = { ...click };
    },

    /** Start (or resume) the clock. Call it from a click or key handler so audio can start. */
    async start(options: StartOptions = {}) {
      if (running) return;
      running = true;
      await begin(options, false);
    },

    /** Stop and rewind to the beginning. */
    stop() {
      if (!running && transport.state === "stopped") return;
      running = false;
      halt();
      emit("stop");
    },

    /**
     * Play a range of bars instead of from bar 0: { from, bars | beats, repeat, tempo }. Bars
     * count from 0; `from` can be { bar, beat }. With a length it loops (`repeat` passes, then
     * stops); without one it plays on from `from`. `tempo` changes the tempo at each pass
     * boundary, e.g. { step: 4, to: 120 }. Callbacks get the musical `bar`/`beat` inside the
     * range plus `pass`; their `time` keeps increasing, so scoring works across passes.
     * null goes back to playing from bar 0. Changing it while paused makes the next start play the new
     * range from its beginning (with that start's count-in). Changing it while running restarts from the count-in;
     * with `{ countIn: 0 }` (or another count) it jumps there at once instead, with that many bars
     * of count-in and no stop or start event.
     */
    setRange(options: RangeOptions | null, jump: { countIn?: number } = {}) {
      if (options) resolveRange(options, transport.PPQ, meter, spans); // validate now, with a clear error
      rangeOptions = options ? { ...options } : null;
      if (!running) {
        // Paused: resuming would carry on in the old range, so the next start plays the new one from its start.
        if (transport.state === "paused") halt();
        return;
      }
      if (jump.countIn === undefined) {
        clock.stop();
        void clock.start(lastStart);
        return;
      }
      halt();
      // Play was pressed but still waits for audio or samples: it goes on, with the new range.
      if (unannounced === starts) return;
      void begin({ ...lastStart, countIn: jump.countIn }, true).catch(
        () => undefined,
      );
    },

    /** The range set with setRange, or null. */
    get range(): RangeOptions | null {
      return rangeOptions ? { ...rangeOptions } : null;
    },

    /** Pause, keeping the position. start() resumes. */
    pause() {
      if (!running) return;
      // The range's last moments: its end has been handed over, so resuming would play on past it for ever.
      if (cancelEnd) return clock.stop();
      running = false;
      haltedAt = Tone.now();
      transport.pause(haltedAt);
      sound.cancelScheduled();
      emit("stop");
    },

    async toggle(options?: StartOptions) {
      if (clock.running) clock.stop();
      else await clock.start(options);
    },

    /**
     * Call back on every subdivision: "4n" quarter, "8n" eighth, "16n", "8t" eighth triplet,
     * "1m" every bar (following meter changes). Returns a function that cancels it.
     */
    every(
      interval: string,
      callback: BeatCallback,
      options: EveryOptions = {},
    ) {
      if (interval === "1m") return beatCallback(callback, options, true);
      const stepTicks = Tone.Time(interval).toTicks();
      if (!(stepTicks > 0))
        throw new RangeError(`Invalid interval "${interval}"`);
      const run = (time: number) => {
        if (time < haltedAt) return;
        const info = infoAt(time, stepTicks, scheduledTick(time, stepTicks));
        if (info.done || (info.countingIn && !options.duringCountIn)) return;
        try {
          callback(info);
        } catch (error) {
          rethrowLater(error);
        }
      };
      const subscription = {
        id: transport.scheduleRepeat(run, interval, 0),
        interval,
        run,
      };
      everySubscriptions.add(subscription);
      return () => {
        everySubscriptions.delete(subscription);
        transport.clear(subscription.id);
      };
    },

    /** Call back on every beat of the bar's meter (following meter changes in the tempo map). */
    onBeat(callback: BeatCallback, options?: EveryOptions) {
      return beatCallback(callback, options ?? {}, false);
    },

    /** Glide the tempo to `bpm` over `seconds`. */
    rampTo(bpm: number, seconds: number) {
      transport.bpm.rampTo(clampBpm(bpm) * speed, Math.max(0, seconds));
      emit("tempo");
    },

    /**
     * Audio time of the next downbeat (or the start of the next pass in a range) after what's
     * being heard, or null when stopped. Use it to make a change land in time.
     */
    nextDownbeat(): number | null {
      if (!running || transport.state !== "started") return null;
      const perBeat = beatStep();
      const longest = Math.max(
        ...spans.map((span) => ticksPerBar(transport.PPQ, span.meter)),
      );
      const now = transport.getTicksAtTime(Tone.now());
      let tick = Math.floor(now / perBeat) * perBeat + perBeat;
      for (let i = 0; i < (2 * longest) / perBeat + 1; i++, tick += perBeat) {
        const position = positionAt(tick, {
          ppq: transport.PPQ,
          meter,
          countInBars,
          range,
          spans,
        });
        if (position.isDownbeat || position.passStart) {
          // The transport's own tick clock knows every scheduled tempo change.
          const internal = (
            transport as unknown as {
              _clock: { getTimeOfTick(tick: number): number };
            }
          )._clock;
          return internal.getTimeOfTick(tick);
        }
      }
      return null;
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
     * inputTime() ≈ the beat's `time`. It allows for the output's delay: the measured one for
     * these speakers or headphones (lab.timing), else what the browser reports.
     */
    inputTime() {
      const context = Tone.getContext().rawContext as AudioContext;
      let offset: number;
      try {
        offset = outputOffset();
      } catch {
        offset = reportedOutputLatency();
      }
      return context.currentTime - (Number.isFinite(offset) ? offset : 0);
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

  /** Beat (or bar) callbacks: run on the finest beat in play, calling back only on beats of the bar's meter. */
  function beatCallback(
    callback: BeatCallback,
    options: EveryOptions,
    bars: boolean,
  ) {
    const subscription = {
      id: null as number | null,
      step: 0,
      run: (time: number) => {
        if (time < haltedAt) return;
        const info = infoAt(
          time,
          undefined,
          scheduledTick(time, subscription.step),
        );
        if (
          !info.onBeat ||
          (bars && !info.isDownbeat) ||
          info.done ||
          (info.countingIn && !options.duringCountIn)
        )
          return;
        try {
          callback(info);
        } catch (error) {
          rethrowLater(error);
        }
      },
    };
    beatSubscriptions.add(subscription);
    scheduleBeats(subscription);
    return () => {
      beatSubscriptions.delete(subscription);
      if (subscription.id !== null) transport.clear(subscription.id);
    };
  }

  /**
   * lab.sound is moving to a fresh audio context (the old one wouldn't resume after the phone was in
   * another app): leave the old transport, and once the new context is in place carry the tempo,
   * meter, swing and every callback over to its transport. A clock that was playing starts again
   * from the top; one that was starting (Record's count-in) just goes on starting.
   */
  function rebind() {
    const playing = running && transport.state === "started";
    if (playing) clock.stop();
    const saved = {
      bpm: transport.bpm.value,
      timeSignature: transport.timeSignature,
      swing: transport.swing,
      swingSubdivision: transport.swingSubdivision,
    };
    try {
      transport.stop();
      transport.cancel(0);
      draw.cancel(0);
    } catch {
      /* the old context may already be closed */
    }
    return () => {
      transport = Tone.getTransport();
      draw = Tone.getDraw();
      haltedAt = -Infinity; // the new context counts time from 0 again
      transport.bpm.value = saved.bpm;
      transport.timeSignature = saved.timeSignature;
      transport.swing = saved.swing;
      transport.swingSubdivision = saved.swingSubdivision;
      for (const subscription of beatSubscriptions) {
        subscription.id = null;
        scheduleBeats(subscription);
      }
      for (const subscription of everySubscriptions)
        subscription.id = transport.scheduleRepeat(
          subscription.run,
          subscription.interval,
          0,
        );
      if (playing) void clock.start(lastStart).catch(() => undefined);
    };
  }
  onSoundRenew(sound, rebind);

  return clock;
}

export type Clock = ReturnType<typeof createClock>;
