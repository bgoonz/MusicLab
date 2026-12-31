/**
 * Sounds asked for well ahead of time (lab.band queues a whole bar on each downbeat) go to Web Audio
 * only shortly before they're due, so Stop can still drop them: once a note is handed to Web Audio,
 * nothing can cancel it. Pure apart from the timer functions it's given.
 */

/** Sounds due within this many seconds of `now()` are handed over straight away. */
export const HAND_OVER_AHEAD = 0.15;
/** Later ones are handed over this many seconds before they're due (clear of the timer's jitter). */
const HAND_OVER_LEAD = 0.1;

export interface CancelableTimers {
  /** Seconds, on the same clock as the times passed to `run`. */
  now(): number;
  setTimeout(callback: () => void, seconds: number): number;
  clearTimeout(id: number): void;
}

export function createCancelable(timers: CancelableTimers) {
  const pending = new Set<number>();
  return {
    /**
     * Play `play` at audio time `at`: now if it's close, else just before `at` unless cancelled. With
     * `whenDue`, not before `now()` reaches `at`: for what would only hold it in a timer of its own.
     */
    run(at: number, play: () => void, whenDue = false) {
      const ahead = at - timers.now();
      if (!(ahead > (whenDue ? 0 : HAND_OVER_AHEAD))) {
        play();
        return;
      }
      const id = timers.setTimeout(
        () => {
          pending.delete(id);
          play();
        },
        ahead - (whenDue ? 0 : HAND_OVER_LEAD),
      );
      pending.add(id);
    },

    /** Drop every sound not yet handed to Web Audio. */
    cancel() {
      for (const id of pending) timers.clearTimeout(id);
      pending.clear();
    },

    get pending() {
      return pending.size;
    },
  };
}
