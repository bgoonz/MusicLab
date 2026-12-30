/**
 * The recording's chord path, as the app runs it: the recording decoded to 22 050 Hz mono, Spotify's
 * Basic Pitch model (the one the app serves, apps/web/public/models/basic-pitch) with the settings of
 * apps/web/src/sandbox/transcription/transcribe-worker.ts, the app's own `toNotes`, and then
 * `lab.theory.chordTimeline` (Transcribe by Ear's "Find the chords") and `lab.theory.chordsIn` (its
 * "Guess the notes").
 *
 * Basic Pitch runs on TensorFlow.js's CPU backend here (a browser uses WebGL where it can), about a
 * second for a clip.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BasicPitch } from "@spotify/basic-pitch";
import * as tf from "@tensorflow/tfjs";
import {
  decodePoly,
  type Posterior,
} from "../../../apps/web/src/sandbox/transcription/note-lines";
import { toNotes } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { fullTheory } from "../../../packages/sdk/src/theory/theory-full";

export const MODEL_RATE = 22_050;

const MODEL = fileURLToPath(
  new URL("../../../apps/web/public/models/basic-pitch/", import.meta.url),
);

/** A band-limited resampler (windowed sinc), for the 48 kHz clip going into the model's 22 050 Hz. */
export function resample(input: Float32Array, from: number, to: number) {
  const ratio = from / to;
  const cutoff = Math.min(1, to / from) * 0.95;
  const taps = Math.ceil(16 / cutoff);
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let n = 0; n < out.length; n++) {
    const at = n * ratio;
    let sum = 0;
    for (
      let k = Math.max(0, Math.ceil(at - taps));
      k <= Math.min(input.length - 1, Math.floor(at + taps));
      k++
    ) {
      const x = at - k;
      const sinc =
        x === 0 ? cutoff : Math.sin(Math.PI * cutoff * x) / (Math.PI * x);
      const u = x / taps;
      const window =
        0.42 + 0.5 * Math.cos(Math.PI * u) + 0.08 * Math.cos(2 * Math.PI * u);
      sum += input[k]! * sinc * window;
    }
    out[n] = sum;
  }
  return out;
}

async function loadModel() {
  // Quiet TensorFlow's "install tfjs-node" banner in the test output.
  tf.enableProdMode();
  await tf.setBackend("cpu");
  const json = JSON.parse(readFileSync(`${MODEL}model.json`, "utf8")) as {
    modelTopology: object;
    weightsManifest: { weights: tf.io.WeightsManifestEntry[] }[];
    format?: string;
    generatedBy?: string;
    convertedBy?: string;
    signature?: object;
    userDefinedMetadata?: object;
  };
  const weights = readFileSync(`${MODEL}group1-shard1of1.bin`);
  return tf.loadGraphModel(
    tf.io.fromMemory({
      modelTopology: json.modelTopology,
      weightSpecs: json.weightsManifest.flatMap((g) => g.weights),
      weightData: weights.buffer.slice(
        weights.byteOffset,
        weights.byteOffset + weights.byteLength,
      ) as ArrayBuffer,
      format: json.format,
      generatedBy: json.generatedBy,
      convertedBy: json.convertedBy,
      signature: json.signature as tf.io.ModelArtifacts["signature"],
      userDefinedMetadata:
        json.userDefinedMetadata as tf.io.ModelArtifacts["userDefinedMetadata"],
    }),
  );
}

let model: Promise<BasicPitch> | undefined;
async function basicPitch() {
  model ??= loadModel().then((graph) => new BasicPitch(Promise.resolve(graph)));
  return model;
}

/** The model's output for a clip at any rate: how likely each note is to sound and to start, frame by frame. */
export async function hearClip(
  audio: Float32Array,
  rate: number,
): Promise<Posterior> {
  const bp = await basicPitch();
  const samples = resample(audio, rate, MODEL_RATE);
  const frames: number[][] = [];
  const onsets: number[][] = [];
  // The model leaves its output tensors behind: a scope per clip frees them.
  tf.engine().startScope();
  try {
    await bp.evaluateModel(
      samples,
      (f, o) => {
        frames.push(...f);
        onsets.push(...o);
      },
      () => {},
    );
  } finally {
    tf.engine().endScope();
  }
  return {
    frames: Float32Array.from(frames.flat()),
    onsets: Float32Array.from(onsets.flat()),
    length: frames.length,
  };
}

/** The notes the app's "lab.media.transcribe" would give a tool for a 48 kHz clip. */
export async function transcribeClip(audio: Float32Array, rate: number) {
  return toNotes(decodePoly(await hearClip(audio, rate)), 0);
}

export const theory = fullTheory();

/** Tensors alive, to check the bench doesn't leak. */
export function tensorCount() {
  return tf.memory().numTensors;
}
