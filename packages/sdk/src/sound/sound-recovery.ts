import * as Tone from "tone";
import type { AudioSession } from "./audio-session";
import type { Effects, EffectsInput } from "./effects";
import {
  INSTRUMENTS,
  SOUND_INTERNAL,
  createSound,
  type SoundInternal,
  type Drone,
  type DroneOptions,
  type Instrument,
  type Pitch,
  type Sound,
} from "./sound";
import { SOUND_RENEW, type RenewListener } from "./sound-renew";
import { makeStandIn } from "./tone-stand-in";

/**
 * lab.sound that survives the phone pausing it. After another app (a call, the camera, a video),
 * WebKit can leave the tool's audio context "interrupted" or suspended, with resume() never
 * answering: no clock, no clicks, no notes, and Record waiting for a count-in that never comes
 * (Bryan, 10 December, the Looper on an iPhone). When that happens to a context that has played
 * before, this makes a fresh one and builds the sound on it again, carrying over the volume, the
 * effects, the loaded samples and any drones still sounding; lab.clock moves its transport across
 * (clock.ts, rebind). Tools keep the same lab.sound object throughout.
 *
 * - Coming back to the page (visibilitychange, pageshow) asks the context to resume; if it hasn't
 *   within RESUME_WAIT_MS, the next press makes the fresh context, inside the press, which is when
 *   a phone lets a new one start.
 * - A press that finds the context "interrupted" does the same straight away.
 * - Starting sound (a press, lab.clock.start) on a context that played before and doesn't resume
 *   within RESUME_WAIT_MS makes the fresh context then; if even that one doesn't start, unlock
 *   fails, so the tool can say so (the Looper's sentence), and the next press tries again.
 *
 * Before the context has ever run, unlock waits as long as the browser makes it (a tool may start
 * its clock before the first tap), but each later press asks the context to resume again: on an
 * iPhone the first ask may have come from a finger going down, which isn't a press there.
 */

/** How long a context that played before gets to resume before it is replaced. */
export const RESUME_WAIT_MS = 1000;
/** How long the fresh context gets to start. */
export const FRESH_WAIT_MS = 1500;

export class SoundDidNotStart extends Error {
  constructor() {
    super("The sound didn't start. Press again.");
    this.name = "SoundDidNotStart";
  }
}

interface RecoveryOptions {
  /**
   * Make no audio context until the first press (S-6 of professionalization pass 3): until then the
   * sound and the clock are built on a silent offline stand-in, which the browser doesn't warn about,
   * and the first press moves them to a real context made inside the press, as a renewal does. Off
   * in tests; lab turns it on.
   */
  startOnFirstPress?: boolean;
  /** Make the stand-in context and make it the current one (tests pass their own). */
  standInContext?: () => void;
  /** Make the sound for the current Tone context (tests pass a stand-in). */
  create?: (session: AudioSession) => Sound;
  /** Make a fresh Tone context and make it the current one; returns the old one to close. */
  freshContext?: () => { close(): Promise<unknown> };
  /** The current context's state. */
  state?: () => string;
  /** A start failed (the tool is told, as before). */
  onFail?: () => void;
  /** Ask the current context to resume. */
  resume?: () => Promise<unknown>;
  setTimeout?: (callback: () => void, ms: number) => unknown;
  clearTimeout?: (id: unknown) => void;
}

const toneState = () =>
  (Tone.getContext().rawContext as unknown as { state: string }).state;

/**
 * A silent offline context for Tone until the first press: nothing renders on it, nothing warns.
 * Usually tone-stand-in.ts put one in place before Tone loaded; this keeps it.
 */
function toneStandInContext() {
  if (!Tone.getContext().isOffline) Tone.setContext(makeStandIn());
}

function toneFreshContext() {
  const old = Tone.getContext();
  Tone.setContext(new Tone.Context({ latencyHint: "interactive" }));
  return old as unknown as { close(): Promise<unknown> };
}

export function createRecoverableSound(
  session: AudioSession,
  options: RecoveryOptions = {},
) {
  const create = options.create ?? ((s: AudioSession) => createSound(s));
  const freshContext = options.freshContext ?? toneFreshContext;
  const state = options.state ?? toneState;
  const resume =
    options.resume ??
    (() =>
      (
        Tone.getContext().rawContext as unknown as {
          resume(): Promise<void>;
        }
      ).resume());
  const later =
    options.setTimeout ??
    ((callback: () => void, ms: number) => globalThis.setTimeout(callback, ms));
  const cancel =
    options.clearTimeout ??
    ((id: unknown) =>
      globalThis.clearTimeout(id as ReturnType<typeof setTimeout>));

  // Before the first press: a stand-in context, so the page makes no audio context it may not start.
  let standIn = options.startOnFirstPress === true;
  if (standIn) (options.standInContext ?? toneStandInContext)();
  let engine = create(session);
  /** The context has run at least once: only then is one that won't resume replaced. */
  let ran = false;
  /** The context didn't resume after the page came back: replace it at the next press. */
  let stale = false;
  let starting: Promise<void> | null = null;
  const renewListeners: RenewListener[] = [];
  const buses = new Set<string>();

  /** `promise` settled within `ms` (true), or not yet (false). A rejection passes through. */
  function within(promise: Promise<unknown>, ms: number) {
    return new Promise<boolean>((resolve, reject) => {
      const timer = later(() => resolve(false), ms);
      promise.then(
        () => {
          cancel(timer);
          resolve(true);
        },
        (error: unknown) => {
          cancel(timer);
          reject(error);
        },
      );
    });
  }

  const safely = <T>(read: () => T, fallback: T): T => {
    try {
      return read();
    } catch {
      return fallback;
    }
  };

  // Drones keep sounding across a move: each handle follows the engine it's on now.
  interface Held {
    pitch: Pitch;
    options: DroneOptions;
    inner: Drone;
  }
  const drones = new Set<Held>();

  function drone(pitch: Pitch, droneOptions: DroneOptions = {}): Drone {
    const held: Held = {
      pitch,
      options: { ...droneOptions },
      inner: engine.drone(pitch, droneOptions),
    };
    drones.add(held);
    return {
      setPitch(next, glide) {
        held.pitch = next;
        held.inner.setPitch(next, glide);
      },
      setVolume(volume) {
        held.options.volume = volume;
        held.inner.setVolume(volume);
      },
      stop(fade) {
        if (!drones.delete(held)) return;
        held.inner.stop(fade);
      },
    };
  }

  /** Build the sound again on a fresh context, carrying over what the musician set. */
  function renew() {
    stale = false;
    const old = engine;
    const afters = renewListeners.map((listener) => safely(listener, () => {}));
    const volume = safely(() => old.volume, 1);
    const loaded = (
      [...INSTRUMENTS, "drums"] as (Instrument | "drums")[]
    ).filter((name) => safely(() => old.isLoaded(name), false));
    const effects = [...buses].map(
      (bus) =>
        [bus, safely<Effects | null>(() => old.effects(bus), null)] as const,
    );
    const oldContext = freshContext();
    engine = create(session);
    safely(() => {
      engine.volume = volume;
    }, undefined);
    // What was loaded, or only asked for, loads again on the new engine (from the shared cache).
    const carried = safely(
      () =>
        (old as { [SOUND_INTERNAL]?: SoundInternal })[
          SOUND_INTERNAL
        ]?.snapshot(),
      undefined,
    );
    const into = safely(
      () => (engine as { [SOUND_INTERNAL]?: SoundInternal })[SOUND_INTERNAL],
      undefined,
    );
    if (carried && into) safely(() => into.restore(carried), undefined);
    else void engine.load(...loaded).catch(() => undefined);
    for (const held of drones)
      held.inner = safely(
        () => engine.drone(held.pitch, { ...held.options, fade: 0.05 }),
        held.inner,
      );
    void oldContext.close().catch(() => undefined);
    for (const after of afters) safely(after, undefined);
    // After the clock has put its tempo back: a delay of "8n" is worked out from it.
    for (const [bus, settings] of effects)
      if (settings)
        safely(() => engine.effects(bus, settings as EffectsInput), null);
  }

  /** Ends a first start that is still waiting, once a later press got the context running. */
  let firstStarted: (() => void) | null = null;

  async function start(fresh: boolean) {
    if (!ran) {
      await Promise.race([
        engine.unlock(),
        new Promise<void>((done) => (firstStarted = done)),
      ]);
      firstStarted = null;
      ran = state() === "running";
      return;
    }
    if (!fresh) {
      if (
        (await within(engine.unlock(), RESUME_WAIT_MS)) &&
        state() === "running"
      )
        return;
      if (state() === "running") return;
      renew();
    }
    if ((await within(engine.unlock(), FRESH_WAIT_MS)) && state() === "running")
      return;
    if (state() === "running") return;
    // Not even a fresh context started: say so (the next press makes another).
    stale = true;
    throw new SoundDidNotStart();
  }

  function unlock(): Promise<void> {
    // The first press (or the first start a tool or the app asks for: the frame may autoplay): the
    // real context, made now. If the browser won't start it yet, start waits as below.
    if (standIn) {
      standIn = false;
      renew();
    }
    // A press: replace a context that's interrupted, or didn't come back with the page, now, while
    // the press lets a new one start.
    // Sound that came back by itself after a while (a call that ended) is left alone.
    if (state() === "running") stale = false;
    const fresh = ran && (stale || state() === "interrupted");
    if (fresh) renew();
    if (fresh || !starting) {
      const current: Promise<void> = start(fresh)
        .catch((error: unknown) => {
          safely(() => options.onFail?.(), undefined);
          throw error;
        })
        .finally(() => {
          if (starting === current) starting = null;
        });
      starting = current;
    } else if (!ran && firstStarted) {
      // Sound hasn't run yet and an earlier start is still waiting. On an iPhone the first may have
      // come from a finger going down (the start of a scroll), which isn't a press there, and its
      // resume() can wait for ever: ask again inside this press (Bryan, 10 December: Play did
      // nothing on the metronome).
      const waiting = firstStarted;
      void engine
        .unlock()
        .then(() => {
          if (state() === "running") waiting();
        })
        .catch(() => undefined);
    }
    return starting!;
  }

  /** The page is back (visibilitychange, pageshow): resume, and mark the context if it won't. */
  function pageShown() {
    if (!ran || state() === "running") return;
    const before = engine;
    void within(
      resume().catch(() => undefined),
      RESUME_WAIT_MS,
    ).then(() => {
      if (engine === before && state() !== "running") stale = true;
    });
  }

  // lab.sound's own members; everything else is the current engine's.
  const own: Record<PropertyKey, unknown> = {
    unlock,
    drone,
    effects(bus: string, settings?: EffectsInput) {
      if (settings !== undefined) buses.add(bus);
      return engine.effects(bus, settings);
    },
    stopAll() {
      engine.stopAll();
      drones.clear();
    },
    [SOUND_RENEW]: (listener: RenewListener) => {
      renewListeners.push(listener);
    },
  };
  /** Functions a tool or the SDK put on lab.sound (createLab wraps the sounding ones). */
  const overrides = new Map<PropertyKey, unknown>();
  /** One stable function per engine method, calling whichever engine is current. */
  const forwarders = new Map<PropertyKey, (...args: unknown[]) => unknown>();

  const sound = new Proxy({} as Sound, {
    get(_target, key) {
      if (overrides.has(key)) return overrides.get(key);
      if (key in own) return own[key];
      const value = Reflect.get(engine, key, engine);
      if (typeof value !== "function") return value;
      let forward = forwarders.get(key);
      if (!forward) {
        forward = (...args: unknown[]) =>
          (
            Reflect.get(engine, key, engine) as (...a: unknown[]) => unknown
          ).apply(engine, args);
        forwarders.set(key, forward);
      }
      return forward;
    },
    set(_target, key, value) {
      if (typeof value === "function") overrides.set(key, value);
      else Reflect.set(engine, key, value, engine);
      return true;
    },
    has(_target, key) {
      return overrides.has(key) || key in own || key in engine;
    },
    ownKeys() {
      return [
        ...new Set([
          ...Reflect.ownKeys(engine),
          ...Reflect.ownKeys(own),
          ...overrides.keys(),
        ]),
      ] as (string | symbol)[];
    },
    getOwnPropertyDescriptor(target, key) {
      if (!(overrides.has(key) || key in own || key in engine))
        return undefined;
      return {
        configurable: true,
        enumerable: typeof key === "string",
        writable: true,
        value: (this as ProxyHandler<Sound>).get!(target, key, target),
      };
    },
  });

  return {
    sound,
    pageShown,
    /** For tests: the engine playing now. */
    get engine() {
      return engine;
    },
  };
}
