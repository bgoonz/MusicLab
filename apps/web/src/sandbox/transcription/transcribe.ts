import {
  TRANSCRIBE_LIMITS,
  type TranscribedNote,
  type Transcription,
} from "@practice-lab/protocol";
import type {
  HeardNotes,
  TranscribeAnswer,
  TranscribeJob,
} from "./transcribe-worker";

/**
 * Notes in a recording the app holds (a take, a loop), heard by Spotify's Basic Pitch (Apache-2.0):
 * a small neural network that hears several notes at once, run with TensorFlow.js. Both load the
 * first time a tool asks (about 2 MB with the model), so nobody else pays for them, and run in a
 * worker so the page and the tool keep going meanwhile. Tools get the notes only, never the audio.
 */

/** Basic Pitch's sample rate. */
export const SAMPLE_RATE = 22_050;
/** Why a song's request failed when another took its place. */
export const STOPPED_MESSAGE = "Stopped listening.";
const MODEL_URL = "/models/basic-pitch/model.json";

/** The worker running the model (transcribe-worker.ts), started the first time a tool asks. */
let worker: Worker | null = null;
let jobs = 0;
/** The whole song being heard for a score, if any: minutes of work without a GPU. */
let song: number | null = null;
const waiting = new Map<
  number,
  {
    resolve: (heard: HeardNotes) => void;
    onProgress?: (fraction: number) => void;
    reject: (error: Error) => void;
  }
>();
function startWorker() {
  if (worker) return worker;
  const started = new Worker(
    new URL("./transcribe-worker.ts", import.meta.url),
    { type: "module" },
  );
  started.onmessage = (event: MessageEvent<TranscribeAnswer>) => {
    const job = waiting.get(event.data.id);
    if (!job) return;
    if ("progress" in event.data) {
      job.onProgress?.(event.data.progress);
      return;
    }
    waiting.delete(event.data.id);
    if ("error" in event.data)
      job.reject(new Error(`Couldn't hear the notes: ${event.data.error}`));
    else job.resolve(event.data);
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

/** Whether a whole song is being heard, whoever asked for it. */
export const hearingSong = () => song !== null && waiting.has(song);

/**
 * Stop hearing a whole song: its request fails at once, and the next one doesn't wait behind it. The
 * worker is only ended when nothing else is waiting on it; otherwise the song's answer is dropped.
 */
export function cancelSongTranscription() {
  const job = song === null ? undefined : waiting.get(song);
  if (song !== null) waiting.delete(song);
  song = null;
  if (!job) return;
  if (!waiting.size) {
    worker?.terminate();
    worker = null;
  }
  job.reject(new Error(STOPPED_MESSAGE));
}

/** The notes in mono samples at SAMPLE_RATE, heard in the worker, in seconds from the samples' start. */
function runModel(
  samples: Float32Array,
  lines: boolean,
  onProgress?: (fraction: number) => void,
): Promise<HeardNotes> {
  // Another song was opened, or the same one again: only the latest is wanted.
  if (lines) cancelSongTranscription();
  const id = ++jobs;
  if (lines) song = id;
  const copy = samples.slice();
  return new Promise((resolve, reject) => {
    waiting.set(id, {
      resolve,
      reject,
      ...(onProgress ? { onProgress } : {}),
    });
    const job: TranscribeJob = {
      id,
      modelUrl: new URL(MODEL_URL, location.href).href,
      samples: copy,
      ...(lines ? { lines } : {}),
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

/** The part of the samples from `from` to `to` seconds, at most `longest` long. */
export function sliceSeconds(
  samples: Float32Array,
  from = 0,
  to?: number,
  longest: number = TRANSCRIBE_LIMITS.maxSeconds,
) {
  const start = Math.max(0, Math.floor(from * SAMPLE_RATE));
  const wanted =
    to === undefined ? samples.length : Math.ceil(to * SAMPLE_RATE);
  const end = Math.min(samples.length, wanted, start + longest * SAMPLE_RATE);
  return samples.subarray(start, Math.max(start, end));
}

/** Notes shifted by `offset` seconds, in time order, within the limits. */
export function toNotes(
  heard: readonly TranscribedNote[],
  offset: number,
): TranscribedNote[] {
  return heard
    .map((note) => ({
      midi: Math.round(note.midi),
      time: round(Math.max(0, note.time + offset)),
      duration: round(Math.max(0, note.duration)),
      velocity: round(Math.min(1, Math.max(0, note.velocity))),
    }))
    .filter((note) => note.midi >= 0 && note.midi <= 127)
    .sort((a, b) => a.time - b.time || a.midi - b.midi);
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * Transcribe seconds `from`–`to` of the samples (mono, 22 050 Hz). `offset` is added to every
 * note time, so notes come back in the caller's timeline.
 */
export async function transcribeSamples(
  samples: Float32Array,
  options: {
    from?: number;
    to?: number;
    offset?: number;
    /** Also the single lines, and up to a whole song. */
    lines?: boolean;
    onProgress?: (fraction: number) => void;
  } = {},
): Promise<Transcription> {
  const lines = options.lines ?? false;
  const part = sliceSeconds(
    samples,
    options.from,
    options.to,
    lines ? TRANSCRIBE_LIMITS.songSeconds : TRANSCRIBE_LIMITS.maxSeconds,
  );
  // A passage longer than that is heard only at its start, and says so (not for a rounded end).
  const asked = sliceSeconds(samples, options.from, options.to, Infinity);
  const cut = asked.length - part.length > SAMPLE_RATE / 10;
  const seconds = part.length / SAMPLE_RATE;
  if (part.length < SAMPLE_RATE * 0.1)
    return { notes: [], seconds, truncated: false };
  const heard = await runModel(part, lines, options.onProgress);
  const offset = (options.from ?? 0) + (options.offset ?? 0);
  const most = lines ? TRANSCRIBE_LIMITS.songNotes : TRANSCRIBE_LIMITS.maxNotes;
  const take = (list: readonly TranscribedNote[]) =>
    toNotes(list, offset).slice(0, most);
  return {
    notes: take(heard.notes),
    seconds: round(seconds),
    truncated: cut || heard.notes.length > most,
    ...(heard.lines
      ? {
          lines: {
            solo: take(heard.lines.solo),
            melody: take(heard.lines.melody),
            bass: take(heard.lines.bass),
            // A worker from before `struck` leaves it out.
            ...(heard.lines.struck ? { struck: take(heard.lines.struck) } : {}),
          },
        }
      : {}),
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
