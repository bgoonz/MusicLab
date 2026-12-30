import { addWorklet } from "../services/raw-mic";
import type { EchoCheck } from "./echo-match";

/**
 * A few seconds of what was played and what the microphone heard, side by side on the lesson's audio context,
 * and the check of one against the other in a Worker. The sound stays in memory on this device and is dropped
 * after the check: it is never sent, stored or logged. Nothing here is connected to the speakers or the call.
 */
export interface Heard {
  played: Float32Array;
  mic: Float32Array;
  rate: number;
}

/**
 * Keeps both inputs (mono) from the first moment the played one sounds, posts them once and stops. Until
 * then it only looks at the level, so a pause in the lesson isn't recorded and checked for nothing.
 */
const RECORDER = `registerProcessor("lesson-echo", class extends AudioWorkletProcessor {
  constructor({ processorOptions: { frames, wait, floor } }) {
    super();
    this.out = [new Float32Array(frames), new Float32Array(frames)];
    this.at = 0;
    this.wait = wait;
    this.floor = floor;
    this.done = false;
    this.port.onmessage = () => { this.done = true; };
  }
  process(inputs) {
    if (this.done) return false;
    const played = inputs[0];
    if (this.at === 0 && this.floor > 0) {
      let loud = false;
      for (const channel of played) for (const v of channel) if (v > this.floor || v < -this.floor) loud = true;
      if (!loud) {
        this.wait -= 128;
        if (this.wait > 0) return true;
        this.done = true;
        this.port.postMessage(null);
        return false;
      }
    }
    const count = Math.min(128, this.out[0].length - this.at);
    for (let i = 0; i < 2; i++) {
      const channels = inputs[i] || [];
      for (const channel of channels)
        for (let j = 0; j < count; j++) this.out[i][this.at + j] += channel[j] / channels.length;
    }
    this.at += count;
    if (this.at < this.out[0].length) return true;
    this.done = true;
    this.port.postMessage(this.out, this.out.map((x) => x.buffer));
    return false;
  }
});`;

const loading = new WeakMap<BaseAudioContext, Promise<void>>();
function ready(context: AudioContext) {
  let load = loading.get(context);
  if (!load) {
    load = addWorklet(context, RECORDER);
    // A failed load can be tried again at the next check.
    load.catch(() => loading.delete(context));
    loading.set(context, load);
  }
  return load;
}

export interface ListenOptions {
  context: AudioContext;
  /** What the speakers play: the other person's stream, or a node (the test sound). */
  played: MediaStream | AudioNode;
  mic: MediaStream;
  seconds: number;
  /** Start only when the played sound is over this peak, and give up after `wait` seconds of quiet. */
  floor?: number;
  wait?: number;
  signal: AbortSignal;
  /** Called when the recording is running, for a sound that has to start inside it. */
  started?: () => void;
}

/** Null when the played side stayed quiet, or `signal` stopped it. */
export async function listen({
  context,
  played,
  mic,
  seconds,
  floor = 0,
  wait = 10,
  signal,
  started,
}: ListenOptions): Promise<Heard | null> {
  await ready(context);
  if (signal.aborted) return null;
  const recorder = new AudioWorkletNode(context, "lesson-echo", {
    numberOfInputs: 2,
    numberOfOutputs: 0,
    processorOptions: {
      frames: Math.round(seconds * context.sampleRate),
      wait: wait * context.sampleRate,
      floor,
    },
  });
  const from =
    played instanceof AudioNode
      ? played
      : context.createMediaStreamSource(played);
  const ear = context.createMediaStreamSource(mic);
  from.connect(recorder, 0, 0);
  ear.connect(recorder, 0, 1);
  let late: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<Heard | null>((resolve) => {
      signal.addEventListener("abort", () => resolve(null), { once: true });
      // The context can stop underneath it (a phone call, a pulled-out device), and then nothing arrives.
      late = setTimeout(() => resolve(null), (wait + seconds + 3) * 1000);
      recorder.port.onmessage = ({
        data,
      }: MessageEvent<[Float32Array, Float32Array] | null>) =>
        resolve(
          data && { played: data[0], mic: data[1], rate: context.sampleRate },
        );
      started?.();
    });
  } finally {
    clearTimeout(late);
    recorder.port.postMessage("stop");
    from.disconnect(recorder);
    ear.disconnect();
  }
}

/** The Worker the checks run in: started at the first one, ended with `close`. */
export class EchoChecker {
  private worker: Worker | null = null;
  private waiting = new Map<number, (check: EchoCheck | null) => void>();
  private next = 0;

  /** Null when it couldn't be checked: then nothing is said. */
  check(heard: Heard): Promise<EchoCheck | null> {
    try {
      this.worker ??= this.start();
    } catch {
      return Promise.resolve(null);
    }
    const id = this.next++;
    const worker = this.worker;
    return new Promise((resolve) => {
      this.waiting.set(id, resolve);
      worker.postMessage({ ...heard, id }, [
        heard.mic.buffer,
        heard.played.buffer,
      ]);
    });
  }

  close() {
    this.worker?.terminate();
    this.worker = null;
    for (const answer of this.waiting.values()) answer(null);
    this.waiting.clear();
  }

  private start() {
    const worker = new Worker(new URL("./echo-worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({
      data,
    }: MessageEvent<{ id: number; check: EchoCheck }>) => {
      this.waiting.get(data.id)?.(data.check);
      this.waiting.delete(data.id);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      this.close();
    };
    return worker;
  }
}
