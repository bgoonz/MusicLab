import type { RequestMethod } from "@practice-lab/protocol";

/** How long most requests to the app may take before the tool's promise rejects. */
export const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

// Measuring latency plays clicks for several seconds, and may wait for a microphone prompt; saving a
// file waits for the musician to answer the app's "Save …?" dialog.
// lab.takes and lab.looper may wait for the microphone prompt, or for the musician to answer "Save …?" / "Delete …?".
// lab.mic.start and lab.midi.start wait for the browser's prompt: with 10 s they timed out while it was
// still open, and the app opened the microphone anyway once Allow was pressed.
// Hearing the notes of a passage (Basic Pitch) loads a model the first time and, without a GPU, works
// at about the speed of the music: 10 s cut off any passage over a few seconds on a slow device.
const REQUEST_TIMEOUTS: Partial<Record<RequestMethod, number>> = {
  "media.transcribe": 180_000,
  "input.start": 60_000,
  "latency.calibrate": 60_000,
  "file.export": 600_000,
  takes: 600_000,
  looper: 600_000,
};

/** The time a request may take, in ms. */
export function requestTimeout(method: RequestMethod): number {
  return REQUEST_TIMEOUTS[method] ?? DEFAULT_REQUEST_TIMEOUT_MS;
}
