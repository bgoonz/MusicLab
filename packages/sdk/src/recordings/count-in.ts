import { createCancelable, type CancelableTimers } from "../timing/cancelable";
import { clickCountIn } from "../timing/count-in";

export interface CountInDeps {
  /** Audio-clock time now. */
  now(): number;
  /** A count-in click. */
  click(time: number, accent: boolean): void;
  /** The audio clock's timers, so clicks still to come can be dropped. Without them they all go out at once. */
  timers?: CancelableTimers;
  /** Calls `cancel` whenever the clock stops: what is still to sound goes with it, these clicks too. */
  onClockStop?(cancel: () => void): void;
}

/**
 * The count-ins lab.takes and lab.looper click before they record. A recording that ends or is turned away
 * during its count-in takes the clicks still to come with it.
 */
export function createCountIns(deps: CountInDeps) {
  const going = new Set<() => void>();
  /** Drop the clicks still to come of every count-in. */
  const cancelAll = () => {
    for (const cancel of [...going]) cancel();
  };
  deps.onClockStop?.(cancelAll);
  return {
    /** Click `beats` at `bpm` from now. `at` is the downbeat after them; `cancel` drops the clicks still to come. */
    start(beats: number, bpm: number) {
      const queue = deps.timers && createCancelable(deps.timers);
      const at = clickCountIn(
        {
          now: () => deps.now(),
          click: (time, accent) =>
            queue
              ? queue.run(time, () => deps.click(time, accent))
              : deps.click(time, accent),
        },
        beats,
        bpm,
      );
      const cancel = () => {
        going.delete(cancel);
        queue?.cancel();
      };
      going.add(cancel);
      return { at, cancel };
    },
    cancel: cancelAll,
  };
}

/**
 * When a recording asked to begin at `at` really did: the app begins later when the microphone wasn't open by
 * then (its question was still on screen). `asked` and `startAt` are wall-clock ms; a few ms apart is rounding.
 */
export function beganAt(at: number, asked: number, startAt: number) {
  const late = startAt - asked;
  return late > 20 ? at + late / 1000 : at;
}
