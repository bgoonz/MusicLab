/// <reference lib="webworker" />
import { AnalysisError, analyseChords } from "./chord-features";

/**
 * The chord analysis (chord-features.ts) in a worker, so the page and the tool keep going while it
 * works through a whole song. chord-analysis.ts starts it, sends one passage at a time, and stops it
 * (terminate) to cancel or when it takes too long.
 */

export interface ChordJob {
  id: number;
  samples: Float32Array;
  rate: number;
  offset: number;
}

export type ChordAnswer =
  | { id: number; progress: number }
  | { id: number; analysis: import("@practice-lab/protocol").ChordAnalysis }
  | { id: number; error: string; reason?: string };

const post = (message: ChordAnswer) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(message);

self.onmessage = async (event: MessageEvent<ChordJob>) => {
  const { id, samples, rate, offset } = event.data;
  let last = 0;
  try {
    const analysis = await analyseChords(samples, rate, {
      offset,
      onProgress: (fraction) => {
        // A few updates a second is plenty for a progress bar.
        if (fraction - last < 0.02 && fraction < 1) return;
        last = fraction;
        post({ id, progress: fraction });
      },
    });
    post({ id, analysis });
  } catch (error) {
    post({
      id,
      error: error instanceof Error ? error.message : "The analysis failed.",
      ...(error instanceof AnalysisError ? { reason: error.reason } : {}),
      ...(error instanceof RangeError ? { reason: "memory" } : {}),
    });
  }
};
