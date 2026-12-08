/// <reference lib="webworker" />
import {
  BasicPitch,
  addPitchBendsToNoteEvents,
  noteFramesToTime,
  outputToNotesPoly,
} from "@spotify/basic-pitch";

/**
 * Basic Pitch in a worker (transcribe.ts starts it), so the page and the tool keep running while the
 * model loads and listens: on a slow device that's several seconds of work. It gets mono samples at
 * 22 050 Hz and answers with Basic Pitch's note events.
 */

export interface TranscribeJob {
  id: number;
  modelUrl: string;
  samples: Float32Array;
}
export type TranscribeAnswer =
  | {
      id: number;
      events: {
        startTimeSeconds: number;
        durationSeconds: number;
        pitchMidi: number;
        amplitude: number;
      }[];
    }
  | { id: number; error: string };

// TensorFlow.js 3 polls the GPU with `if (!window || …) setTimeout(…)`, which throws in a worker,
// where `window` isn't declared. Declared but undefined, it takes the setTimeout path, and
// `typeof window` checks still see no window.
(self as unknown as { window?: undefined }).window = undefined;

let model: BasicPitch | null = null;
/** The job being heard; jobs run one at a time. */
let current: number | null = null;
const answer = (message: TranscribeAnswer) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(message);

// A failure inside TensorFlow.js that nothing awaits would leave the job waiting for ever: fail it.
self.addEventListener("unhandledrejection", (event) => {
  if (current === null) return;
  const reason = (event as PromiseRejectionEvent).reason;
  answer({
    id: current,
    error: reason instanceof Error ? reason.message : "The model failed.",
  });
  current = null;
  model = null;
});

let queue: Promise<void> = Promise.resolve();
self.onmessage = (event: MessageEvent<TranscribeJob>) => {
  queue = queue.then(() => hear(event.data));
};

async function hear({ id, modelUrl, samples }: TranscribeJob) {
  current = id;
  try {
    model ??= new BasicPitch(modelUrl);
    const frames: number[][] = [];
    const onsets: number[][] = [];
    const contours: number[][] = [];
    await model.evaluateModel(
      samples,
      (f, o, c) => {
        frames.push(...f);
        onsets.push(...o);
        contours.push(...c);
      },
      () => {},
    );
    const events = noteFramesToTime(
      addPitchBendsToNoteEvents(
        contours,
        outputToNotesPoly(frames, onsets, 0.25, 0.25, 5),
      ),
    );
    if (current === id) answer({ id, events });
  } catch (error) {
    // A model that failed to load is loaded again next time.
    model = null;
    if (current === id)
      answer({
        id,
        error: error instanceof Error ? error.message : "The model failed.",
      });
  } finally {
    if (current === id) current = null;
  }
}
