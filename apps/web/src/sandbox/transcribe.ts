import {
  TRANSCRIBE_LIMITS,
  type TranscribedNote,
  type Transcription,
} from "@practice-lab/protocol";
import type { TranscribeAnswer, TranscribeJob } from "./transcribe-worker";

/**
 * Notes in a recording the app holds (a take, a loop), heard by Spotify's Basic Pitch (Apache-2.0):
 * a small neural network that hears several notes at once, run with TensorFlow.js. Both load the
 * first time a tool asks (about 2 MB with the model), so nobody else pays for them, and run in a
 * worker so the page and the tool keep going meanwhile. Tools get the notes only, never the audio.
 */

/** Basic Pitch's sample rate. */
export const SAMPLE_RATE = 22_050;
const MODEL_URL = "/models/basic-pitch/model.json";

/** The worker running the model (transcribe-worker.ts), started the first time a tool asks. */
let worker: Worker | null = null;
let jobs = 0;
const waiting = new Map<
  number,
  {
    resolve: (events: BasicPitchEvent[]) => void;
    reject: (error: Error) => void;
  }
>();
type BasicPitchEvent = {
  startTimeSeconds: number;
  durationSeconds: number;
  pitchMidi: number;
  amplitude: number;
};

function startWorker() {
  if (worker) return worker;
  const started = new Worker(
    new URL("./transcribe-worker.ts", import.meta.url),
    { type: "module" },
  );
  started.onmessage = (event: MessageEvent<TranscribeAnswer>) => {
    const job = waiting.get(event.data.id);
    if (!job) return;
    waiting.delete(event.data.id);
    if ("error" in event.data)
      job.reject(new Error(`Couldn't hear the notes: ${event.data.error}`));
    else job.resolve(event.data.events);
  };
  started.onerror = (event) => {
    // The worker itself failed (its script didn't load, say): fail what's waiting and start afresh next time.
    event.preventDefault();
    for (const job of waiting.values())
      job.reject(
        new Error(
          "Couldn't load the note model. Check the connection and try again.",
        ),
      );
    waiting.clear();
    started.terminate();
    if (worker === started) worker = null;
  };
  worker = started;
  return started;
}

/** Basic Pitch's note events for mono samples at SAMPLE_RATE, heard in the worker. */
function runModel(samples: Float32Array): Promise<BasicPitchEvent[]> {
  const id = ++jobs;
  const copy = samples.slice();
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    const job: TranscribeJob = {
      id,
      modelUrl: new URL(MODEL_URL, location.href).href,
      samples: copy,
    };
    startWorker().postMessage(job, [copy.buffer]);
  });
}

/** Mono samples at Basic Pitch's rate: decodeAudioData resamples to the context's rate. */
export async function monoSamples(bytes: ArrayBuffer): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const buffer = await context.decodeAudioData(bytes);
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0);
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++)
      mono[i]! += channel[i]! / buffer.numberOfChannels;
  }
  return mono;
}

/** The part of the samples from `from` to `to` seconds, at most TRANSCRIBE_LIMITS.maxSeconds long. */
export function sliceSeconds(samples: Float32Array, from = 0, to?: number) {
  const start = Math.max(0, Math.floor(from * SAMPLE_RATE));
  const wanted =
    to === undefined ? samples.length : Math.ceil(to * SAMPLE_RATE);
  const end = Math.min(
    samples.length,
    wanted,
    start + TRANSCRIBE_LIMITS.maxSeconds * SAMPLE_RATE,
  );
  return samples.subarray(start, Math.max(start, end));
}

/** Notes from Basic Pitch's events, shifted by `offset` seconds, in time order, within the limits. */
export function toNotes(
  events: {
    startTimeSeconds: number;
    durationSeconds: number;
    pitchMidi: number;
    amplitude: number;
  }[],
  offset: number,
): TranscribedNote[] {
  const notes: TranscribedNote[] = events
    .map((event) => ({
      midi: Math.round(event.pitchMidi),
      time: round(Math.max(0, event.startTimeSeconds + offset)),
      duration: round(Math.max(0, event.durationSeconds)),
      velocity: round(Math.min(1, Math.max(0, event.amplitude))),
    }))
    .filter((note) => note.midi >= 0 && note.midi <= 127)
    .sort((a, b) => a.time - b.time || a.midi - b.midi);
  return notes;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * Transcribe seconds `from`–`to` of the samples (mono, 22 050 Hz). `offset` is added to every
 * note time, so notes come back in the caller's timeline.
 */
export async function transcribeSamples(
  samples: Float32Array,
  options: { from?: number; to?: number; offset?: number } = {},
): Promise<Transcription> {
  const part = sliceSeconds(samples, options.from, options.to);
  const seconds = part.length / SAMPLE_RATE;
  if (part.length < SAMPLE_RATE * 0.1)
    return { notes: [], seconds, truncated: false };
  const events = await runModel(part);
  const notes = toNotes(events, (options.from ?? 0) + (options.offset ?? 0));
  const truncated = notes.length > TRANSCRIBE_LIMITS.maxNotes;
  return {
    notes: notes.slice(0, TRANSCRIBE_LIMITS.maxNotes),
    seconds: Math.round(seconds * 1000) / 1000,
    truncated,
  };
}

/** Transcribe a recorded file (a take's blob): decode, then as transcribeSamples. */
export async function transcribeBlob(
  blob: Blob,
  options: { from?: number; to?: number; offset?: number } = {},
) {
  return transcribeSamples(
    await monoSamples(await blob.arrayBuffer()),
    options,
  );
}
