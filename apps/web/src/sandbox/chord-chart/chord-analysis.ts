import { ANALYZE_LIMITS, type ChordAnalysis } from "@practice-lab/protocol";
import type { ChordAnswer, ChordJob } from "./chord-worker";
import { SAMPLE_RATE } from "../transcription/transcribe";

/**
 * lab.media.analyze's work on the app's side: one passage of decoded samples (mono, SAMPLE_RATE) sent
 * to chord-worker.ts, with progress, a Cancel that stops the worker at once (its memory goes with it),
 * and a time limit, so nothing waits for ever. One analysis at a time: a new one stops the last.
 */

export const MEMORY_MESSAGE =
  "This device ran out of memory finding the chords. Choose a shorter passage and try again.";
export const CANCELLED_MESSAGE = "Stopped finding the chords.";
export const TIME_LIMIT_MESSAGE = `Finding the chords took more than ${ANALYZE_LIMITS.timeLimit / 60} minutes, so it stopped. Choose a shorter passage and try again.`;

let worker: Worker | null = null;
let running: {
  id: number;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
} | null = null;
let jobs = 0;

function stop(error: Error) {
  worker?.terminate();
  worker = null;
  if (!running) return;
  clearTimeout(running.timer);
  running.reject(error);
  running = null;
}

/** Whether an analysis is running, whoever asked for it. */
export const findingChords = () => running !== null;

/** Stop the analysis running now, if any; its promise rejects with "Stopped…". */
export function cancelChordAnalysis() {
  stop(new Error(CANCELLED_MESSAGE));
}

/** The beat analysis of seconds `from`–`to` of the samples; times come back in the file's timeline. */
export function analyseSamples(
  samples: Float32Array,
  range: { from: number; to: number },
  onProgress: (fraction: number) => void,
): Promise<ChordAnalysis> {
  if (running) cancelChordAnalysis();
  const start = Math.max(0, Math.floor(range.from * SAMPLE_RATE));
  const end = Math.min(samples.length, Math.ceil(range.to * SAMPLE_RATE));
  let part: Float32Array;
  try {
    part = samples.slice(start, Math.max(start, end));
  } catch {
    return Promise.reject(new Error(MEMORY_MESSAGE));
  }
  const id = ++jobs;
  return new Promise<ChordAnalysis>((resolve, reject) => {
    const timer = setTimeout(
      () => stop(new Error(TIME_LIMIT_MESSAGE)),
      ANALYZE_LIMITS.timeLimit * 1000,
    );
    running = { id, reject, timer };
    if (!worker) {
      worker = new Worker(new URL("./chord-worker.ts", import.meta.url), {
        type: "module",
      });
    }
    const current = worker;
    current.onmessage = (event: MessageEvent<ChordAnswer>) => {
      const answer = event.data;
      if (running?.id !== answer.id) return;
      if ("progress" in answer) return onProgress(answer.progress);
      clearTimeout(running.timer);
      running = null;
      if ("analysis" in answer) resolve(answer.analysis);
      else
        reject(
          new Error(answer.reason === "memory" ? MEMORY_MESSAGE : answer.error),
        );
    };
    current.onerror = (event) => {
      event.preventDefault();
      stop(
        new Error(
          "Finding the chords stopped on this device (it may have run out of memory, or lost the connection). Choose a shorter passage and try again.",
        ),
      );
    };
    const job: ChordJob = {
      id,
      samples: part,
      rate: SAMPLE_RATE,
      offset: start / SAMPLE_RATE,
    };
    current.postMessage(job, [part.buffer]);
  });
}
