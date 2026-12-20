/**
 * Timing for playing a MusicXML score (lab.sheet): the steps OpenSheetMusicDisplay's cursor walks through (repeats
 * already unrolled), turned into seconds. Kept apart from the drawing so it can be tested.
 */

export interface StepNote {
  midi: number;
  /** In whole notes, ties joined. */
  length: number;
  /** Index of the instrument (part) in the score. */
  part: number;
  /** Index of its stave in the part (a piano's lower staff is 1). */
  staff?: number;
}

export interface Step {
  /** Position in whole notes from the start, repeats unrolled. */
  at: number;
  /** Quarter notes a minute at this step. */
  bpm: number;
  /** Index of the measure in the score (0 is the first). */
  measure: number;
  notes: StepNote[];
}

export interface TimedStep extends Step {
  /** Seconds from the start at the marked tempo. */
  time: number;
}

const wholeSeconds = (bpm: number) => 240 / (bpm > 0 ? bpm : 100);

/** Seconds for each step; the tempo between two steps is the earlier step's. */
export function timeSteps(steps: Step[]): TimedStep[] {
  const timed: TimedStep[] = [];
  let time = 0;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    if (i > 0) {
      const before = steps[i - 1]!;
      time += Math.max(0, step.at - before.at) * wholeSeconds(before.bpm);
    }
    timed.push({ ...step, time });
  }
  return timed;
}

/** Seconds a note lasts at its step's tempo. */
export function noteSeconds(step: Step, note: StepNote) {
  return note.length * wholeSeconds(step.bpm);
}

/**
 * The steps to play for bars `from`–`to` (measure indexes, inclusive): the first step, the step
 * after the last (or steps.length), and the time span. With repeats a bar can come round more than
 * once; this takes the first pass from `from` to the first time `to` ends.
 */
export function stepRange(
  steps: TimedStep[],
  from: number,
  to: number,
  measureLength: (measure: number) => number,
) {
  const first = steps.findIndex((step) => step.measure === from);
  if (first < 0) return null;
  let end = steps.length;
  for (let i = first + 1; i < steps.length; i++) {
    const step = steps[i]!;
    const before = steps[i - 1]!.measure;
    // Past the last bar, or a repeat jumping back once the last bar is done or to before the first.
    const back =
      step.measure < before && (before === to || step.measure < from);
    if (step.measure > to || back) {
      end = i;
      break;
    }
  }
  const last = steps[end - 1]!;
  const endTime =
    end < steps.length
      ? steps[end]!.time
      : last.time +
        Math.max(
          // The rest of the last bar, so a loop keeps the bar's full length.
          measureEnd(steps, end - 1, measureLength) - last.at,
          ...last.notes.map((note) => note.length),
        ) *
          wholeSeconds(last.bpm);
  return { first, end, startTime: steps[first]!.time, endTime };
}

/** Where (in whole notes, unrolled) the measure of step `index` ends. */
function measureEnd(
  steps: TimedStep[],
  index: number,
  measureLength: (measure: number) => number,
) {
  const measure = steps[index]!.measure;
  let start = index;
  while (start > 0 && steps[start - 1]!.measure === measure) start--;
  return steps[start]!.at + measureLength(measure);
}

/** The step playing at `time` seconds: the last one that has started, from `hint` onwards. */
export function stepAt(steps: TimedStep[], time: number, hint = 0) {
  let index = Math.max(0, Math.min(hint, steps.length - 1));
  if (steps[index] && steps[index]!.time > time) index = 0;
  while (index + 1 < steps.length && steps[index + 1]!.time <= time) index++;
  return index;
}
