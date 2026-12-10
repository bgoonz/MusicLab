/// <reference lib="webworker" />
/**
 * The Looper's take clean-up (looper-dsp.ts) off the page's thread: fitting the loop's bleed takes
 * 0.3–1.7 s for a 4–24 s take at 48 kHz, which would freeze the page (and on an iPhone the tool's
 * click scheduling) right at the top of the loop.
 */
import { cleanTake, type CleanJob, type CleanAnswer } from "./looper-dsp";

self.onmessage = (event: MessageEvent<CleanJob & { id: number }>) => {
  const { id, ...job } = event.data;
  let answer: CleanAnswer & { id: number };
  try {
    answer = { id, ...cleanTake(job) };
  } catch {
    answer = { id, data: job.take, trimmed: false };
  }
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(answer, [
    answer.data.buffer,
  ]);
};
