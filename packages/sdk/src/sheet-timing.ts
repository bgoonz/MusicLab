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
  /**
   * A whole-note position on this step's quarter-note beat grid (x/4 meters only; unset elsewhere). The grid
   * runs back from the bar line, so a pickup bar's beats line up with the bars after it.
   */
  grid?: number;
}

export interface TimedStep extends Step {
  /** Seconds from the start at the marked tempo. */
  time: number;
  /** Set when the score swings: written whole-note position to played position (see `swingTimes`). */
  warp?: (position: number) => number;
}

const wholeSeconds = (bpm: number) => 240 / (bpm > 0 ? bpm : 100);

const BEAT = 0.25;
const EPS = 1e-4;

/** Does the MusicXML carry the standard swing direction for eighths (`<swing>` 2:1, `eighth`)? */
export function hasSwing(xml: string) {
  const match = /<swing>([\s\S]*?)<\/swing>/.exec(xml);
  if (!match) return false;
  const get = (tag: string) =>
    new RegExp(`<${tag}>\\s*([^<\\s]+)\\s*</${tag}>`).exec(match[1]!)?.[1];
  const type = get("swing-type");
  return (
    (type === undefined || type === "eighth") &&
    get("first") === "2" &&
    get("second") === "1"
  );
}

/**
 * Swung eighths. Inside each quarter-note beat the first half is played over two thirds of the beat and the
 * second half over one third (piecewise linear, so the off-beat eighth lands at 2/3). Only a beat whose notes
 * all start and end on eighths or sixteenths (quarter-beat fractions) is touched: a beat with triplets or
 * anything finer is already played as written, so true triplets in a swung tune stay even. Steps without a
 * `grid` (meters other than x/4) are never touched. Barlines and beats do not move.
 */
function swingFor(steps: Step[]) {
  const straight = new Map<number, boolean>();
  const key = (grid: number, position: number) => {
    const beat = Math.floor((position - grid) / BEAT + EPS);
    return { beat, id: Math.round((grid + beat * BEAT) * 1e5) };
  };
  const visit = (grid: number, position: number) => {
    const { beat, id } = key(grid, position);
    const sixteenths = ((position - grid) / BEAT - beat) * 4;
    const ok = Math.abs(sixteenths - Math.round(sixteenths)) < EPS * 4;
    if (!ok) straight.set(id, false);
    else if (!straight.has(id)) straight.set(id, true);
  };
  for (const step of steps) {
    if (step.grid === undefined) continue;
    visit(step.grid, step.at);
    for (const note of step.notes) visit(step.grid, step.at + note.length);
  }
  return (grid: number) => (position: number) => {
    const { beat, id } = key(grid, position);
    const start = grid + beat * BEAT;
    const fraction = (position - start) / BEAT;
    if (straight.get(id) === false || fraction < EPS) return position;
    const warped =
      fraction < 0.5 ? (fraction * 4) / 3 : 2 / 3 + (fraction - 0.5) * (2 / 3);
    // Snap a position at the next beat line back onto it.
    return start + Math.min(1, warped) * BEAT;
  };
}

/**
 * Seconds for each step; the tempo between two steps is the earlier step's. With `swing`, positions in x/4
 * beats are warped as described at `swingFor`; without it nothing changes.
 */
export function timeSteps(steps: Step[], swing = false): TimedStep[] {
  const timed: TimedStep[] = [];
  const warpFor = swing ? swingFor(steps) : null;
  const warpOf = (step: Step) =>
    warpFor && step.grid !== undefined ? warpFor(step.grid) : undefined;
  let time = 0;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    const warp = warpOf(step);
    if (i > 0) {
      const before = steps[i - 1]!;
      const was = warpOf(before);
      const from = was ? was(before.at) : before.at;
      const to = warp ? warp(step.at) : step.at;
      time += Math.max(0, to - from) * wholeSeconds(before.bpm);
    }
    timed.push(warp ? { ...step, time, warp } : { ...step, time });
  }
  return timed;
}

/** Seconds a note lasts at its step's tempo. */
export function noteSeconds(
  step: Step & { warp?: TimedStep["warp"] },
  note: StepNote,
) {
  const length = step.warp
    ? step.warp(step.at + note.length) - step.warp(step.at)
    : note.length;
  return length * wholeSeconds(step.bpm);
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
  // The rest of the last bar, so a loop keeps the bar's full length.
  const endAt = Math.max(
    measureEnd(steps, end - 1, measureLength),
    ...last.notes.map((note) => last.at + note.length),
  );
  const warp = last.warp ?? ((position: number) => position);
  const endTime =
    end < steps.length
      ? steps[end]!.time
      : last.time + (warp(endAt) - warp(last.at)) * wholeSeconds(last.bpm);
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
