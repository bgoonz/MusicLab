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
  "tool-start" | "tool-stop" | "start" | "pause" | "resume";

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

export const timerCounting = (state: DrillTimer) =>
  state.started && state.held === "none";

/** A short line saying why the timer isn't counting, or null while it counts. */
export function timerStatus(state: DrillTimer): string | null {
  if (!state.started) return "Ready: starts when the tool plays";
  if (state.held === "you") return "Paused";
  if (state.held === "tool") return "Paused while the tool is stopped";
  return null;
}
