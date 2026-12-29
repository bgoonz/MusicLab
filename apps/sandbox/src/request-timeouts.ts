import type { RequestMethod } from "@practice-lab/protocol";

/** How long most requests to the app may take before the tool's promise rejects. */
export const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

// Saving a file waits for the musician to answer the app's "Save …?" dialog.
// lab.takes and lab.looper may wait for the microphone prompt, or for the musician to answer "Save …?" / "Delete …?".
// lab.mic.start and lab.midi.start wait for the browser's prompt: with 10 s they timed out while it was
// still open, and the app opened the microphone anyway once Allow was pressed.
// Hearing the notes of a passage (Basic Pitch) loads a model the first time and, without a GPU, works
// at about the speed of the music: 10 s cut off any passage over a few seconds on a slow device.
const REQUEST_TIMEOUTS: Partial<Record<RequestMethod, number>> = {
  // With `lines` it hears a whole song in one go.
  "media.transcribe": 900_000,
  // The app gives up by itself after ANALYZE_LIMITS.timeLimit (two minutes) and says so; decoding comes first.
  "media.analyze": 180_000,
  // Both also wait for the app's sound check, the first time on these speakers or headphones.
  "input.start": 120_000,
  "latency.calibrate": 120_000,
  "file.export": 600_000,
  // The app's My files chooser stays open until the musician picks or cancels.
  "file.pick": 600_000,
  // Reading a Guitar Pro file loads its reader first.
  "excerpt.open": 60_000,
  takes: 600_000,
  looper: 600_000,
};

/** The time a request may take, in ms. */
export function requestTimeout(method: RequestMethod): number {
  return REQUEST_TIMEOUTS[method] ?? DEFAULT_REQUEST_TIMEOUT_MS;
}
