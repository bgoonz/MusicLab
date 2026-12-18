/// <reference lib="webworker" />
import { BasicPitch } from "@spotify/basic-pitch";
import type { TranscribedNote } from "@practice-lab/protocol";
import {
  BASS,
  MELODY,
  NOTES,
  SOLO,
  decodeLine,
  decodePoly,
  loudness,
  rises,
  type Posterior,
} from "./note-lines";

/**
 * Basic Pitch in a worker (transcribe.ts starts it), so the page and the tool keep running while the
 * model loads and listens: on a slow device that's several seconds of work. It gets mono samples at
 * 22 050 Hz and answers with the notes (note-lines.ts decodes them).
 */

export interface TranscribeJob {
  id: number;
  modelUrl: string;
  samples: Float32Array;
  /** Also the single lines (a whole song for a score). */
  lines?: boolean;
}
export interface HeardNotes {
  notes: TranscribedNote[];
  lines?: {
    solo: TranscribedNote[];
    melody: TranscribedNote[];
    bass: TranscribedNote[];
  };
}
export type TranscribeAnswer =
  | ({ id: number } & HeardNotes)
  | { id: number; progress: number }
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
  // The failed job may never settle: the next one mustn't wait for it.
  queue = Promise.resolve();
});

let queue: Promise<void> = Promise.resolve();
self.onmessage = (event: MessageEvent<TranscribeJob>) => {
  queue = queue.then(() => hear(event.data));
};

async function hear({ id, modelUrl, samples, lines }: TranscribeJob) {
  current = id;
  try {
    model ??= new BasicPitch(modelUrl);
    // Rows go straight into flat arrays: a song's worth of nested arrays takes hundreds of megabytes.
    const frames = new Rows();
    const onsets = new Rows();
    let last = 0;
    await model.evaluateModel(
      samples,
      (f, o) => {
        frames.add(f);
        onsets.add(o);
      },
      (fraction) => {
        if (current !== id || fraction - last < 0.02) return;
        last = fraction;
        answer({ id, progress: Math.min(1, fraction) });
      },
    );
    const heard: Posterior = {
      frames: frames.data,
      onsets: onsets.data,
      length: Math.min(frames.length, onsets.length),
    };
    const result: HeardNotes = { notes: decodePoly(heard) };
    if (lines)
      result.lines = {
        solo: decodeLine(
          {
            ...heard,
            rise: rises(samples, heard.length),
            level: loudness(samples, heard.length),
          },
          SOLO,
        ),
        melody: decodeLine(heard, MELODY),
        bass: decodeLine(heard, BASS),
      };
    if (current === id) answer({ id, ...result });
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

/** Rows of 88 in one growing array. */
class Rows {
  data = new Float32Array(NOTES * 4096);
  length = 0;
  add(rows: number[][]) {
    const need = (this.length + rows.length) * NOTES;
    if (need > this.data.length) {
      const larger = new Float32Array(Math.max(need, this.data.length * 2));
      larger.set(this.data);
      this.data = larger;
    }
    for (const row of rows) this.data.set(row, this.length++ * NOTES);
  }
}
