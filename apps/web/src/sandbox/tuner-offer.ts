import type { Tool } from "@practice-lab/protocol";

/**
 * Tools that already show pitch themselves, or only listen for timing (claps and taps), so a tuner is noise
 * there. Tuner and Drone (chromatic-tuner) has the tuner a press away in its Drone too.
 */
const NO_TUNER = new Set([
  "chromatic-tuner",
  "rhythm-reading",
  "gap-click-ramp",
  "polyrhythm-trainer",
  // Note Reader hears a pitch to answer, not to tune.
  "note-reader",
]);

/**
 * Tools that hear an acoustic instrument (a microphone or a recording input such as a guitar into an
 * audio interface) can open the chromatic tuner. A MIDI keyboard never needs tuning, and tools that
 * show pitch already or only listen for rhythm leave it out, so the bar holds only what helps.
 */
export function offersTuner(tool: Pick<Tool, "manifest">): boolean {
  const { id, permissions } = tool.manifest;
  if (NO_TUNER.has(id)) return false;
  return permissions.includes("microphone") || permissions.includes("record");
}
