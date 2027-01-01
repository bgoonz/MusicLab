import type { ActivitySource } from "@practice-lab/protocol";

/** `held`: not played just now, a drone that goes on. */
export type ActivitySender = (
  source: ActivitySource,
  active: boolean,
  held?: boolean,
) => void;

export interface ActivityTimers {
  now(): number;
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const defaultTimers: ActivityTimers = {
  now: () => performance.now(),
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) =>
    clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** How often a sound can be reported (a tool playing notes fast shouldn't flood the host). */
export const SOUND_REPORT_MS = 1_000;
/** A drone is one sound that goes on: it is reported again this often, well inside the host's gap of 30 s. */
export const HELD_REPORT_MS = 10_000;
/** A clock stopped for less than this (e.g. setRange restarting it) isn't reported as stopped. */
export const CLOCK_STOP_GRACE_MS = 750;

/**
 * Tells the host when the tool starts and stops making music, so the routine player can start a
 * drill's timer when the music does. Reports only on changes: the clock's start, its stop (after a
 * short grace so a restart isn't a stop), and at most one sound a second. A drone counts as a sound for as
 * long as it is held and `heard()` (the phone hasn't taken the sound away).
 */
export function createActivityReporter(
  send: ActivitySender,
  timers: ActivityTimers = defaultTimers,
  heard: () => boolean = () => true,
) {
  let clockReported = false;
  let pendingStop: unknown = null;
  let lastSound = -Infinity;
  const held = new Set<object>();
  let again: unknown = null;

  const sound = (held = false) => {
    const now = timers.now();
    if (now - lastSound < SOUND_REPORT_MS) return;
    lastSound = now;
    if (held) send("sound", true, true);
    else send("sound", true);
  };
  const repeat = () => {
    again = timers.setTimeout(() => {
      if (heard()) sound(true);
      repeat();
    }, HELD_REPORT_MS);
  };
  const rest = () => {
    if (held.size || again === null) return;
    timers.clearTimeout(again);
    again = null;
  };

  return {
    clock(active: boolean) {
      if (active) {
        if (pendingStop !== null) {
          timers.clearTimeout(pendingStop);
          pendingStop = null;
        }
        if (!clockReported) {
          clockReported = true;
          send("clock", true);
        }
        return;
      }
      if (!clockReported || pendingStop !== null) return;
      pendingStop = timers.setTimeout(() => {
        pendingStop = null;
        clockReported = false;
        send("clock", false);
      }, CLOCK_STOP_GRACE_MS);
    },
    sound: () => sound(),
    /** A drone started; call what this returns when it stops. */
    hold(): () => void {
      const one = {};
      held.add(one);
      if (again === null) repeat();
      return () => {
        held.delete(one);
        rest();
      };
    },
    /** Every drone stopped at once (lab.sound.stopAll). */
    releaseAll() {
      held.clear();
      rest();
    },
  };
}
