import { addWorklet } from "../../services/sound/raw-mic";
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
 * When asked, keeps both inputs (mono) from the first moment the played one sounds, and posts them once. Until
 * then it only looks at the level, so a pause in the lesson isn't recorded and checked for nothing.
 */
const RECORDER = `registerProcessor("lesson-echo", class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.job = null;
    this.open = true;
    this.port.onmessage = ({ data }) => {
      if (data) this.job = { ...data, at: 0, out: [new Float32Array(data.frames), new Float32Array(data.frames)] };
      else this.open = false;
    };
  }
  process(inputs) {
    const job = this.job;
    if (!this.open || !job) return this.open;
    if (job.at === 0 && job.floor > 0) {
      let loud = false;
      for (const channel of inputs[0]) for (const v of channel) if (v > job.floor || v < -job.floor) loud = true;
      if (!loud) {
        job.wait -= 128;
        if (job.wait <= 0) this.finish(null);
        return true;
      }
    }
    const count = Math.min(128, job.frames - job.at);
    for (let i = 0; i < 2; i++) {
      const channels = inputs[i] || [];
      for (const channel of channels)
        for (let j = 0; j < count; j++) job.out[i][job.at + j] += channel[j] / channels.length;
    }
    job.at += count;
    if (job.at >= job.frames) this.finish(job.out);
    return true;
  }
  finish(out) {
    this.job = null;
    this.port.postMessage(out, out ? out.map((x) => x.buffer) : []);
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
  seconds: number;
  /** Start only when the played sound is over this peak, and give up after `wait` seconds of quiet. */
  floor?: number;
  wait?: number;
  signal: AbortSignal;
  /** Called when the recording is running, for a sound that has to start inside it. */
  started?: () => void;
}

/**
 * The microphone beside what the speakers play: the other person's stream, or a node (the test sound). Kept
 * open from one check to the next while delays are being compared: Chromium buffers a stream afresh for every
 * new node, and that alone moves the delay by a block of 10 ms.
 */
export class Ears {
  private constructor(
    private context: AudioContext,
    private from: AudioNode,
    private ear: AudioNode,
    private recorder: AudioWorkletNode,
  ) {}

  static async open(
    context: AudioContext,
    played: MediaStream | AudioNode,
    mic: MediaStream,
  ): Promise<Ears> {
    await ready(context);
    const recorder = new AudioWorkletNode(context, "lesson-echo", {
      numberOfInputs: 2,
      numberOfOutputs: 0,
    });
    const from =
      played instanceof AudioNode
        ? played
        : context.createMediaStreamSource(played);
    const ear = context.createMediaStreamSource(mic);
    from.connect(recorder, 0, 0);
    ear.connect(recorder, 0, 1);
    return new Ears(context, from, ear, recorder);
  }

  /** Null when the played side stayed quiet, or `signal` stopped it. One at a time. */
  async listen({
    seconds,
    floor = 0,
    wait = 10,
    signal,
    started,
  }: ListenOptions): Promise<Heard | null> {
    if (signal.aborted) return null;
    const { port } = this.recorder;
    const rate = this.context.sampleRate;
    let late: ReturnType<typeof setTimeout> | undefined;
    try {
      return await new Promise<Heard | null>((resolve) => {
        signal.addEventListener("abort", () => resolve(null), { once: true });
        // The context can stop underneath it (a phone call, a pulled-out device), and then nothing arrives.
        late = setTimeout(() => resolve(null), (wait + seconds + 3) * 1000);
        port.onmessage = ({
          data,
        }: MessageEvent<[Float32Array, Float32Array] | null>) =>
          resolve(data && { played: data[0], mic: data[1], rate });
        port.postMessage({
          frames: Math.round(seconds * rate),
          wait: wait * rate,
          floor,
        });
        started?.();
      });
    } finally {
      clearTimeout(late);
    }
  }

  close() {
    this.recorder.port.postMessage(null);
    // A test sound may have ended and disconnected itself already; disconnecting twice throws.
    try {
      this.from.disconnect(this.recorder);
    } catch {
      // Nothing left to disconnect.
    }
    this.ear.disconnect();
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
