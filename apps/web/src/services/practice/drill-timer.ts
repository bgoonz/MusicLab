import {
  FREE_PLAY_HIDDEN_LIMIT_SECONDS,
  FREE_PLAY_SITTING_MAX_SECONDS,
  FREE_PLAY_SOUND_GAP_SECONDS,
} from "./free-play";

/**
 * When a routine drill's timer runs. It waits ("ready") until the tool starts making music (its
 * clock, a sound, the mic or MIDI, a media or video player) or the musician presses Start drill.
 * It holds while the musician pauses it, and while the tool has stopped playing after it started;
 * it carries on when the tool starts again or the musician presses Resume.
 */
export interface DrillTimer {
  started: boolean;
  /** Why it isn't counting: nothing, the musician's Pause, or the tool having stopped. */
  held: "none" | "you" | "tool";
}

export type DrillTimerEvent =
  | "tool-start"
  | "tool-stop"
  | "start"
  | "pause"
  | "resume";

export const READY_TIMER: DrillTimer = { started: false, held: "none" };

export function drillTimer(
  state: DrillTimer,
  event: DrillTimerEvent,
): DrillTimer {
  switch (event) {
    case "tool-start":
      if (!state.started) return { started: true, held: "none" };
      return state.held === "tool" ? { ...state, held: "none" } : state;
    case "tool-stop":
      return state.started && state.held === "none"
        ? { ...state, held: "tool" }
        : state;
    case "start":
      return state.started ? state : { started: true, held: "none" };
    case "pause":
      return state.started && state.held !== "you"
        ? { ...state, held: "you" }
        : state;
    case "resume":
      return state.started && state.held !== "none"
        ? { ...state, held: "none" }
        : state;
  }
}

/** The counts of a tool's result that grow with each answer. */
type Answers = { attempts?: number; correct?: number; reps?: number };

/**
 * Whether a result is practice by itself, for a tool answered without a sound: more was answered than `before`, and
 * the timer hasn't started, or only answers and sounds keep it going (`alone`). Not while the musician or the stopped
 * tool holds it: a tool's last result comes as it stops.
 */
export function answerCounts(
  state: DrillTimer,
  alone: boolean,
  before: Answers | undefined,
  now: Answers,
): boolean {
  if (state.started && (state.held !== "none" || !alone)) return false;
  return (["attempts", "correct", "reps"] as const).some(
    (count) => (now[count] ?? 0) > (before?.[count] ?? 0),
  );
}

export const timerCounting = (state: DrillTimer) =>
  state.started && state.held === "none";

/** A short line saying why the timer isn't counting, or null while it counts. */
export function timerStatus(state: DrillTimer): string | null {
  if (!state.started) return "Ready: starts when the tool plays";
  if (state.held === "you") return "Paused";
  if (state.held === "tool") return "Paused while the tool is stopped";
  return null;
}

/** The most one drill counts, as for a free-play sitting (three hours): a routine left open overnight isn't practice. */
export const DRILL_MAX_SECONDS = FREE_PLAY_SITTING_MAX_SECONDS;

/**
 * The longest drill a routine can plan, in minutes: the routine editor's minutes box and the planner's
 * schema (protocol `PlannerDrillSchema`). It stays under {@link DRILL_MAX_SECONDS}, so a drill can run
 * over its plan and the cap never cuts a planned drill short.
 */
export const DRILL_PLANNED_MAX_MINUTES = 120;

/**
 * C-5 (Bryan, 16 December 2026): a running drill's time has free play's guards (services/practice/free-play.ts),
 * since it feeds the session, the analytics and the recap a student sends a teacher.
 * - A hidden page counts {@link FREE_PLAY_HIDDEN_LIMIT_SECONDS} at a time, then holds until it shows again.
 * - While only sounds keep the drill going (a quiz, a keyboard: no clock, microphone or player running,
 *   and the musician didn't press Start drill or Resume), time counts until
 *   {@link FREE_PLAY_SOUND_GAP_SECONDS} after the last sound, and holds after that until the next one.
 * - A drill counts at most {@link DRILL_MAX_SECONDS}.
 * Times are milliseconds on one clock (the page uses performance.now()).
 */
export interface DrillGuard {
  /** When the page was hidden, or null while it shows. */
  hiddenAt: number | null;
  /** When the tool last made a sound, while sounds alone keep the drill going; null otherwise. */
  soundAt: number | null;
}

export const OPEN_GUARD: DrillGuard = { hiddenAt: null, soundAt: null };

/** Ticks come four times a second: this long between two on a page that shows, and the device was asleep. */
const ASLEEP_MS = 180_000;

/** Seconds of the running timer between `from` and `to` that count under the guards. */
export function guardedSeconds(
  guard: DrillGuard,
  from: number,
  to: number,
): number {
  if (guard.hiddenAt === null && to - from > ASLEEP_MS) return 0;
  let end = to;
  if (guard.hiddenAt !== null)
    end = Math.min(end, guard.hiddenAt + FREE_PLAY_HIDDEN_LIMIT_SECONDS * 1000);
  if (guard.soundAt !== null)
    end = Math.min(end, guard.soundAt + FREE_PLAY_SOUND_GAP_SECONDS * 1000);
  return Math.max(0, end - from) / 1000;
}

/** A drill's seconds after adding `delta`, never past the cap. */
export const addDrillSeconds = (spent: number, delta: number) =>
  Math.min(DRILL_MAX_SECONDS, spent + delta);

/** Whether the drill has gone quiet: sounds alone kept it going, and none came for the gap. */
export const drillQuiet = (guard: DrillGuard, now: number) =>
  guard.soundAt !== null &&
  now - guard.soundAt > FREE_PLAY_SOUND_GAP_SECONDS * 1000;

/** Said once a drill's planned time is over, while it goes on counting. */
export const TIME_UP_STATUS = "Time's up: finish your phrase";

/** Said while a running drill holds because its tool went quiet. */
export const QUIET_STATUS = "Paused until the tool plays again";
