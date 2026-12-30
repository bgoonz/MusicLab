/**
 * Effects buses for lab.parts and lab.band: EQ, drive, delay and reverb on a whole part, never per
 * note. Nothing is built until an effect is first turned on, so tools without effects pay nothing.
 *
 * A bus is: input → [EQ3] → [distortion] → master, with two sends from after the inserts: its own
 * feedback delay, and the one reverb every bus shares (send/return, so a phone runs one convolver).
 * The reverb's impulse is generated asynchronously; a bus's send joins it only once it's ready, so
 * notes played before then are dry rather than glitchy.
 *
 * The node factory is injected, so the routing is tested in Node with fakes (effects.test.ts).
 */

export interface EqSettings {
  /** dB, -24 to +12 each. */
  low: number;
  mid: number;
  high: number;
}

export interface DelaySettings {
  /** A Tone time ("8n", "4n.") or seconds; 0.01–1.5 s. Tone times use the tempo when set. */
  time: string | number;
  /** 0–0.9. */
  feedback: number;
  /** Send level 0–1. */
  wet: number;
}

/** What `effects()` takes: anything left out stays as it was; null or 0 turns that effect off. */
export interface EffectsInput {
  eq?: Partial<EqSettings> | null;
  /** Reverb send, 0–1. */
  reverb?: number | null;
  /** A delay, or just its send level (0–1) with time "8n" and feedback 0.3. */
  delay?: Partial<DelaySettings> | number | null;
  /** Distortion, 0–1. */
  drive?: number | null;
}

/** The effects a bus has now; null or 0 means off. */
export interface Effects {
  eq: EqSettings | null;
  reverb: number;
  delay: DelaySettings | null;
  drive: number;
}

export const NO_EFFECTS: Effects = Object.freeze({
  eq: null,
  reverb: 0,
  delay: null,
  drive: 0,
});

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

/** Apply a change to a bus's effects, clamping every value to a safe range. Pure. */
export function mergeEffects(
  current: Effects,
  input: EffectsInput = {},
): Effects {
  const next: Effects = { ...current };
  if (input.eq !== undefined) {
    if (input.eq === null) next.eq = null;
    else {
      const base = current.eq ?? { low: 0, mid: 0, high: 0 };
      const band = (key: keyof EqSettings) =>
        clamp(input.eq![key], -24, 12, base[key]);
      const eq = { low: band("low"), mid: band("mid"), high: band("high") };
      next.eq = eq.low === 0 && eq.mid === 0 && eq.high === 0 ? null : eq;
    }
  }
  if (input.reverb !== undefined)
    next.reverb = clamp(input.reverb ?? 0, 0, 1, current.reverb);
  if (input.drive !== undefined)
    next.drive = clamp(input.drive ?? 0, 0, 1, current.drive);
  if (input.delay !== undefined) {
    const given =
      typeof input.delay === "number" ? { wet: input.delay } : input.delay;
    if (given === null) next.delay = null;
    else {
      const base = current.delay ?? { time: "8n", feedback: 0.3, wet: 0.3 };
      const time =
        typeof given.time === "string" && given.time.trim()
          ? given.time.trim()
          : typeof given.time === "number" && Number.isFinite(given.time)
            ? Math.min(1.5, Math.max(0.01, given.time))
            : base.time;
      const delay = {
        time,
        feedback: clamp(given.feedback, 0, 0.9, base.feedback),
        wet: clamp(given.wet, 0, 1, base.wet),
      };
      next.delay = delay.wet > 0 ? delay : null;
    }
  }
  return next;
}

/** Whether any effect is on. */
export const anyEffect = (effects: Effects) =>
  Boolean(
    effects.eq || effects.reverb > 0 || effects.delay || effects.drive > 0,
  );

/** The audio node calls the bus uses (Tone's nodes have them all). */
export interface FxNode {
  connect(destination: never): unknown;
  disconnect(): unknown;
  dispose(): unknown;
}

/** Builds and updates the nodes; sound.ts gives Tone's, tests give fakes. */
export interface FxFactory<N extends FxNode = FxNode> {
  /** Where every bus and the reverb return end up. */
  master(): N;
  gain(value: number): N;
  setGain(node: N, value: number): void;
  eq(settings: EqSettings): N;
  setEq(node: N, settings: EqSettings): void;
  drive(amount: number): N;
  setDrive(node: N, amount: number): void;
  delay(seconds: number, feedback: number): N;
  setDelay(node: N, seconds: number, feedback: number): void;
  /** The shared reverb (fully wet) and when its impulse is ready. */
  reverb(): { node: N; ready: Promise<unknown> };
  /** A Tone time in seconds. */
  seconds(time: string | number): number;
}

interface Bus<N> {
  effects: Effects;
  input: N;
  eq: N | null;
  drive: N | null;
  delaySend: N | null;
  delay: N | null;
  reverbSend: N | null;
  /** Whether the reverb send is joined to the shared reverb yet. */
  reverbJoined: boolean;
}

export function createEffects<N extends FxNode>(factory: FxFactory<N>) {
  const buses = new Map<string, Bus<N>>();
  let reverb: { node: N; ready: Promise<unknown>; isReady: boolean } | null =
    null;
  const link = (from: N, to: N) => from.connect(to as never);
  const delaySeconds = (time: string | number) => {
    let seconds = Number.NaN;
    try {
      seconds = factory.seconds(time);
    } catch {
      /* an unreadable time: the default below */
    }
    return Number.isFinite(seconds)
      ? Math.min(1.5, Math.max(0.01, seconds))
      : 0.25;
  };

  function sharedReverb() {
    if (!reverb) {
      const made = factory.reverb();
      const shared = { ...made, isReady: false };
      reverb = shared;
      link(made.node, factory.master());
      void made.ready.then(
        () => {
          if (reverb !== shared) return;
          shared.isReady = true;
          for (const bus of buses.values()) joinReverb(bus);
        },
        () => {
          /* no impulse: reverb sends stay unconnected (dry) */
        },
      );
    }
    return reverb;
  }

  function joinReverb(bus: Bus<N>) {
    if (bus.reverbSend && !bus.reverbJoined && reverb?.isReady) {
      link(bus.reverbSend, reverb.node);
      bus.reverbJoined = true;
    }
  }

  /** Reconnect a bus's inserts and sends after one is added or removed. */
  function wire(bus: Bus<N>) {
    bus.input.disconnect();
    bus.eq?.disconnect();
    bus.drive?.disconnect();
    let tap = bus.input;
    for (const insert of [bus.eq, bus.drive]) {
      if (insert) {
        link(tap, insert);
        tap = insert;
      }
    }
    link(tap, factory.master());
    if (bus.delaySend) link(tap, bus.delaySend);
    if (bus.reverbSend) link(tap, bus.reverbSend);
  }

  function apply(bus: Bus<N>, next: Effects) {
    let rewire = false;
    // EQ and drive: inserts, built when turned on and removed when off.
    if (next.eq && !bus.eq) {
      bus.eq = factory.eq(next.eq);
      rewire = true;
    } else if (next.eq && bus.eq) factory.setEq(bus.eq, next.eq);
    else if (!next.eq && bus.eq) {
      bus.eq.dispose();
      bus.eq = null;
      rewire = true;
    }
    if (next.drive > 0 && !bus.drive) {
      bus.drive = factory.drive(next.drive);
      rewire = true;
    } else if (next.drive > 0 && bus.drive)
      factory.setDrive(bus.drive, next.drive);
    else if (next.drive <= 0 && bus.drive) {
      bus.drive.dispose();
      bus.drive = null;
      rewire = true;
    }
    // Delay: the bus's own send and delay line.
    if (next.delay && !bus.delay) {
      bus.delaySend = factory.gain(next.delay.wet);
      bus.delay = factory.delay(
        delaySeconds(next.delay.time),
        next.delay.feedback,
      );
      link(bus.delaySend, bus.delay);
      link(bus.delay, factory.master());
      rewire = true;
    } else if (next.delay && bus.delay) {
      factory.setGain(bus.delaySend!, next.delay.wet);
      factory.setDelay(
        bus.delay,
        delaySeconds(next.delay.time),
        next.delay.feedback,
      );
    } else if (!next.delay && bus.delay) {
      bus.delaySend!.dispose();
      bus.delay.dispose();
      bus.delaySend = bus.delay = null;
      rewire = true;
    }
    // Reverb: a send into the shared reverb, joined once its impulse is ready.
    if (next.reverb > 0 && !bus.reverbSend) {
      bus.reverbSend = factory.gain(next.reverb);
      bus.reverbJoined = false;
      sharedReverb();
      joinReverb(bus);
      rewire = true;
    } else if (next.reverb > 0 && bus.reverbSend)
      factory.setGain(bus.reverbSend, next.reverb);
    else if (next.reverb <= 0 && bus.reverbSend) {
      bus.reverbSend.dispose();
      bus.reverbSend = null;
      bus.reverbJoined = false;
      rewire = true;
    }
    bus.effects = next;
    if (rewire) wire(bus);
    // The last bus to stop using the reverb takes it down.
    if (reverb && ![...buses.values(), bus].some((b) => b.reverbSend)) {
      reverb.node.dispose();
      reverb = null;
    }
  }

  return {
    /** Change a bus's effects (see mergeEffects) and return what it has now. Builds the bus on first use. */
    set(name: string, input: EffectsInput = {}): Effects {
      const bus = buses.get(name);
      const next = mergeEffects(bus?.effects ?? NO_EFFECTS, input);
      if (!bus) {
        if (!anyEffect(next)) return next; // nothing on: build nothing
        const made: Bus<N> = {
          effects: NO_EFFECTS,
          input: factory.gain(1),
          eq: null,
          drive: null,
          delaySend: null,
          delay: null,
          reverbSend: null,
          reverbJoined: false,
        };
        buses.set(name, made);
        apply(made, next);
        return next;
      }
      apply(bus, next);
      return next;
    },
    /** A bus's effects now (all off for a bus never set). */
    get(name: string): Effects {
      return buses.get(name)?.effects ?? NO_EFFECTS;
    },
    /**
     * Where a bus's instruments connect, or undefined if it never had an effect on (play dry). Once
     * built, the input stays (a unity gain when every effect is off), so ringing notes aren't cut.
     */
    input(name: string): N | undefined {
      return buses.get(name)?.input;
    },
    /** Resolves when the shared reverb (if any) is ready; reverb sends are dry until then. */
    async ready(): Promise<void> {
      if (reverb) await reverb.ready.catch(() => undefined);
    },
  };
}

export type EffectsEngine = ReturnType<typeof createEffects>;
