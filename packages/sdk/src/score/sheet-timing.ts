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
  /** How loud it plays, 0 to 1, when the score says (sheet-loudness.ts). */
  loudness?: number;
  /** In a performance (`performed`): seconds after its step (before it: negative), and how long it sounds. */
  late?: number;
  seconds?: number;
}

export interface Step {
  /** Position in whole notes from the start, repeats unrolled. */
  at: number;
  /** Quarter notes a minute at this step. */
  bpm: number;
  /** Index of the measure in the score (0 is the first). */
  measure: number;
  notes: StepNote[];
  /** Whole notes from its bar line as written: it goes back when a repeat starts the same bar again. */
  place?: number;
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
  /** In a performance: seconds its first note comes before the step (0 or more). */
  early?: number;
}

/** How a score was played, for hearing it that way: the page rounds every note to its place and to one tempo. */
export interface SheetPerformance {
  /** When written places sound: [whole notes from the score's start, seconds], both rising; at least two. */
  times: readonly (readonly [at: number, seconds: number])[];
  /**
   * Notes as played, each found by its written place (whole notes from the start), its pitch and its part (the score's
   * parts from 0). Without `part` it is any part's; without `midi`, everything its part has there (a drum kit's hits).
   */
  notes: readonly {
    at: number;
    midi?: number;
    part?: number;
    time: number;
    /** How long it sounds; left out: as long as written. */
    seconds?: number;
    loudness?: number;
  }[];
}

const wholeSeconds = (bpm: number) => 240 / (bpm > 0 ? bpm : 100);

const EPS = 1e-4;

/** The notes a score swings in pairs. */
export type Swing = "eighth" | "16th";
/** The two notes of a swung pair together, in whole notes: a beat of eighths, half a beat of sixteenths. */
const PAIR: Record<Swing, number> = { eighth: 0.25, "16th": 0.125 };

/** The standard swing direction the MusicXML carries (`<swing>` 2:1, for eighths or sixteenths), or null. */
export function swingOf(xml: string): Swing | null {
  const match = /<swing>([\s\S]*?)<\/swing>/.exec(xml);
  if (!match) return null;
  const get = (tag: string) =>
    new RegExp(`<${tag}>\\s*([^<\\s]+)\\s*</${tag}>`).exec(match[1]!)?.[1];
  const type = get("swing-type") ?? "eighth";
  if (get("first") !== "2" || get("second") !== "1") return null;
  return type === "eighth" || type === "16th" ? type : null;
}

/**
 * Where the click falls in a bar, in beats from its first note. A bar shorter than its meter only clicks the
 * beats it has; one that leads into a bar line (a pickup, or the second half of a bar split by a repeat) is
 * counted back from that line, so its beats are the meter's last ones and none is accented.
 */
export function clicksIn(
  beats: number,
  { meter, pickup }: { meter: number; pickup: boolean },
) {
  if (beats >= meter - EPS)
    return Array.from({ length: meter }, (_, at) => ({ at, accent: at === 0 }));
  const clicks: { at: number; accent: boolean }[] = [];
  const first = pickup ? beats - Math.floor(beats + EPS) : 0;
  for (let at = first; at < beats - EPS; at++)
    clicks.push({ at: Math.max(0, at), accent: !pickup && at === 0 });
  return clicks;
}

/**
 * Beats counted in before the first note. A pickup is the end of a bar, so the count is that bar's own beats
 * up to where the pickup begins ("1 2 3", then the pickup on 4). One click gives no tempo: with less than two
 * beats to count, a whole bar goes before them. `pickup` is the pickup's length in beats, 0 without one.
 */
export function countInBeats(
  bars: number,
  { meter, pickup }: { meter: number; pickup: number },
) {
  if (bars <= 0) return 0;
  const beats = bars * meter - pickup;
  return beats < 2 - EPS && pickup > 0 ? beats + meter : beats;
}

/** Whether step `index` is the first of a bar: another bar than the step before, or the same one again. */
export function startsBar(steps: readonly Step[], index: number) {
  const step = steps[index]!;
  const before = steps[index - 1];
  if (!before || step.measure !== before.measure) return true;
  return (
    step.place !== undefined &&
    before.place !== undefined &&
    step.place <= before.place + EPS &&
    step.at > before.at + EPS
  );
}

/**
 * Swung pairs. Inside each pair (a quarter-note beat of eighths, or half of one for sixteenths) the first half
 * is played over two thirds of it and the second half over one third (piecewise linear, so the off-beat note
 * lands at 2/3). Only a pair whose notes all start and end on halves or quarters of it is touched: one with
 * triplets or anything finer is already played as written, so true triplets in a swung tune stay even. Steps
 * without a `grid` (meters other than x/4) are never touched. Barlines and beats do not move.
 */
function swingFor(steps: Step[], pair: number) {
  const straight = new Map<number, boolean>();
  const key = (grid: number, position: number) => {
    const beat = Math.floor((position - grid) / pair + EPS);
    return { beat, id: Math.round((grid + beat * pair) * 1e5) };
  };
  const visit = (grid: number, position: number) => {
    const { beat, id } = key(grid, position);
    const quarters = ((position - grid) / pair - beat) * 4;
    const ok = Math.abs(quarters - Math.round(quarters)) < EPS * 4;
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
    const start = grid + beat * pair;
    const fraction = (position - start) / pair;
    if (straight.get(id) === false || fraction < EPS) return position;
    const warped =
      fraction < 0.5 ? (fraction * 4) / 3 : 2 / 3 + (fraction - 0.5) * (2 / 3);
    // Snap a position at the next beat line back onto it.
    return start + Math.min(1, warped) * pair;
  };
}

/**
 * Seconds for each step; the tempo between two steps is the earlier step's. With `swing`, positions in x/4
 * beats are warped as described at `swingFor`; without it nothing changes.
 */
export function timeSteps(
  steps: Step[],
  swing: Swing | null = null,
): TimedStep[] {
  const timed: TimedStep[] = [];
  const warpFor = swing ? swingFor(steps, PAIR[swing]) : null;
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

/** The steps as they were played: each at its own second, with its notes as early, late, long and loud as they were. */
export function performed(
  steps: readonly Step[],
  { times, notes }: SheetPerformance,
): TimedStep[] {
  const key = (at: number, midi?: number, part?: number) =>
    `${Math.round(at * 960)}:${midi ?? ""}:${part ?? ""}`;
  const played = new Map(notes.map((n) => [key(n.at, n.midi, n.part), n]));
  let k = 0;
  return steps.map(({ ...step }) => {
    // A repeat goes back in neither list: positions are unrolled.
    while (k + 2 < times.length && times[k + 1]![0] <= step.at + EPS) k++;
    const [from, to] = [times[k]!, times[k + 1]!];
    const whole = Math.max(0.01, (to[1] - from[1]) / (to[0] - from[0]));
    const time = from[1] + (step.at - from[0]) * whole;
    const own = step.notes.map((note) => {
      const n =
        played.get(key(step.at, note.midi, note.part)) ??
        played.get(key(step.at, note.midi)) ??
        played.get(key(step.at, undefined, note.part));
      return n
        ? {
            ...note,
            late: n.time - time,
            ...(n.seconds === undefined ? {} : { seconds: n.seconds }),
            ...(n.loudness === undefined ? {} : { loudness: n.loudness }),
          }
        : note;
    });
    return {
      ...step,
      bpm: 240 / whole,
      notes: own,
      time,
      early: Math.max(0, ...own.map((n) => -(n.late ?? 0))),
    };
  });
}

/**
 * When `position` (whole notes, in the bar that step `first` begins) comes round, in the steps' own seconds:
 * from the last step at or before it, so a click stays with the music where the tempo changes inside the bar.
 */
export function timeInBar(
  steps: TimedStep[],
  first: number,
  position: number,
): number {
  let from = first;
  while (
    from + 1 < steps.length &&
    !startsBar(steps, from + 1) &&
    steps[from + 1]!.at <= position + EPS
  )
    from++;
  const { at, time, bpm, warp } = steps[from]!;
  const played = warp ? warp(position) - warp(at) : position - at;
  return time + played * wholeSeconds(bpm);
}

/** Seconds a note lasts at its step's tempo. */
export function noteSeconds(
  step: Step & { warp?: TimedStep["warp"] },
  note: StepNote,
) {
  if (note.seconds !== undefined) return note.seconds;
  const length = step.warp
    ? step.warp(step.at + note.length) - step.warp(step.at)
    : note.length;
  return length * wholeSeconds(step.bpm);
}

/**
 * The steps to play for bars `from`–`to` (measure indexes, inclusive): the first step, the step
 * after the last (or steps.length), and the time span. With repeats a bar can come round more than
 * once; this takes the first pass from `from` to the first time `to` ends. The whole score is played with
 * all its repeats, also one of the last section (A A B B).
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
  const whole = first === 0 && steps.every((step) => step.measure <= to);
  for (let i = first + 1; !whole && i < steps.length; i++) {
    const step = steps[i]!;
    const before = steps[i - 1]!.measure;
    // Past the last bar, or a repeat jumping back once the last bar is done or to before the first.
    const back =
      (step.measure < before && (before === to || step.measure < from)) ||
      (step.measure === to && before === to && startsBar(steps, i));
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
  // As played, the last notes ring on past the bar line, which a loop doesn't wait for.
  const rings = Math.max(
    endTime,
    ...steps
      .slice(Math.max(first, end - 8), end)
      .flatMap((step) =>
        step.notes.map((n) =>
          n.seconds === undefined ? 0 : step.time + (n.late ?? 0) + n.seconds,
        ),
      ),
  );
  return { first, end, startTime: steps[first]!.time, endTime, rings };
}

/** Where (in whole notes, unrolled) the measure of step `index` ends. */
function measureEnd(
  steps: TimedStep[],
  index: number,
  measureLength: (measure: number) => number,
) {
  let start = index;
  while (!startsBar(steps, start)) start--;
  return steps[start]!.at + measureLength(steps[index]!.measure);
}

/** The step playing at `time` seconds: the last one that has started, from `hint` onwards. */
export function stepAt(steps: TimedStep[], time: number, hint = 0) {
  let index = Math.max(0, Math.min(hint, steps.length - 1));
  if (steps[index] && steps[index]!.time > time) index = 0;
  while (index + 1 < steps.length && steps[index + 1]!.time <= time) index++;
  return index;
}
