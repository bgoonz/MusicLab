import {
  LOOPER_EMPTY,
  LOOPER_LIMITS,
  barsToSeconds,
  nextTakeName,
  prepareExport,
  quantizeLoopLength,
  takesRoom,
  type ExportFile,
  type LooperLayer,
  type LooperRequest,
  type LooperState,
} from "@practice-lab/protocol";
import type { StoredTake, TakeStore } from "../services/tool-takes";

/**
 * lab.looper on the app's side: a looper pedal on the app's own AudioContext. The app opens the
 * microphone for each layer, writes the samples straight into the loop (lined up by audio frame and
 * this device's latency), and plays every layer as a looping AudioBufferSourceNode started at the
 * same context time, so layers stay sample-aligned. The tool presses the pedal and hears the state
 * (LooperState); the audio never reaches the sandbox.
 */

// ---------- the browser pieces, injected so the looper can be tested without audio ----------

export interface ParamLike {
  value: number;
  setTargetAtTime(value: number, time: number, constant: number): unknown;
}
export interface NodeLike {
  connect(node: NodeLike | unknown): unknown;
  disconnect(): void;
}
export interface GainLike extends NodeLike {
  gain: ParamLike;
}
export interface BufferLike {
  readonly length: number;
  readonly sampleRate: number;
  copyToChannel(source: Float32Array, channel: number): void;
}
export interface SourceLike extends NodeLike {
  buffer: BufferLike | null;
  loop: boolean;
  playbackRate: { value: number };
  start(when: number, offset?: number): void;
  stop(when?: number): void;
}
export interface LooperContext {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: unknown;
  createBuffer(channels: number, length: number, sampleRate: number): BufferLike;
  createBufferSource(): SourceLike;
  createGain(): GainLike;
  close?(): Promise<void>;
}
export interface MicCapture {
  /**
   * Seconds from a sound being heard to its samples arriving in the capture: the output's and the
   * input's latency and this device's measured microphone latency.
   */
  delay: number;
  stop(): void;
}
export interface LooperEnv {
  /** Wall-clock ms. */
  now(): number;
  /** The app's AudioContext for the looper, created and resumed on first use. */
  context(): Promise<LooperContext>;
  /** The context time whose scheduled sound is heard at wall-clock `ms`. */
  contextTime(context: LooperContext, ms: number): number;
  /** The other way: wall-clock ms at which sound scheduled for `time` is heard. */
  wallTime(context: LooperContext, time: number): number;
  /** Open the microphone into this context; `onSamples` gets each block with its first frame. */
  openMic(context: LooperContext, onSamples: (frame: number, samples: Float32Array) => void): Promise<MicCapture>;
  setInterval(fn: () => void, ms: number): number;
  clearInterval(id: number): void;
}

export interface LooperHostOptions {
  /** The tool's storage key: kept takes are its own by this. */
  owner: string;
  toolTitle: string;
  env: LooperEnv;
  /** Where kept takes go (lab.takes' store). */
  takes: TakeStore;
  /** Offer a WAV through the app's own "Save …?" (the lab.export gate); resolves to whether it was saved. */
  saveFile(file: ExportFile): Promise<boolean>;
  /** Send the state to the tool. */
  onState?(state: LooperState): void;
  /** Takes were added (refresh the takes list). */
  onTakes?(): void;
}

// ---------- the looper ----------

interface Layer {
  id: string;
  number: number;
  data: Float32Array;
  muted: boolean;
  volume: number;
  peak: number;
  gain: GainLike | null;
  source: SourceLike | null;
  forward: BufferLike | null;
  reversed: BufferLike | null;
}

interface Recording {
  layer: Layer;
  first: boolean;
  /** Heard-aligned frames: the first frame recorded, and the end (exclusive; null until "finish" for a free loop). */
  startFrame: number;
  endFrame: number | null;
  /** The frame that is loop position 0 (overdubs); the start frame for a first layer. */
  anchorFrame: number;
  /** Samples captured so far, up to this heard-aligned frame. */
  heardUpTo: number;
  delayFrames: number;
  mic: MicCapture | null;
  /** A free first layer's samples, before its length is known. */
  free: Float32Array | null;
  bars: number | null;
  bpm: number | null;
  beatsPerBar: number | null;
  quantize: "beat" | "bar" | "none" | undefined;
  /** A first look at the layer is already playing (so the loop starts on time). */
  previewed: boolean;
  /** Stop was pressed: keep the layer, but don't play. */
  stopAfter: boolean;
  level: number;
}

/** Minimum time between two recordings starting. */
const START_GAP_MS = 250;
const REFUSED_PAUSE_MS = 10_000;
/** A preview of a layer starts this long (s) before its recording ends, so the loop comes round on time. */
const PREVIEW_AHEAD = 0.35;
/** Changes land this far (s) after now, so every source starts together. */
const LEAD = 0.04;
const TICK_MS = 50;

const newLayerId = () => `layer-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
const mod = (value: number, n: number) => ((value % n) + n) % n;

export class LooperHost {
  readonly #o: LooperHostOptions;
  #ctx: LooperContext | null = null;
  #master: GainLike | null = null;
  #volume = 1;
  #layers: Layer[] = [];
  #redo: Layer[] = [];
  #numbered = 0;
  /** Loop length in frames (0: no loop yet). */
  #frames = 0;
  #bars: number | null = null;
  #bpm: number | null = null;
  #beatsPerBar: number | null = null;
  #speed: 0.5 | 1 = 1;
  #reverse = false;
  /** While playing: at context time `time`, the loop was at frame `pos` and had travelled `travel` frames since play. */
  #play: { time: number; pos: number; travel: number } | null = null;
  #recording: Recording | null = null;
  #starts: number[] = [];
  #refusedAt = -Infinity;
  #ticker: number | null = null;
  #busy = false;
  #disposed = false;
  #state: LooperState = LOOPER_EMPTY;

  constructor(options: LooperHostOptions) {
    this.#o = options;
  }

  get state(): LooperState {
    return this.#state;
  }

  /** Handle a validated request from the tool. `activated`: the musician pressed something in the tool just now. */
  async handle(request: LooperRequest, activated: boolean): Promise<unknown> {
    switch (request.action) {
      case "record": {
        if (!activated) throw new Error("Start recording from a button the musician presses.");
        return this.record(request);
      }
      case "finish":
        this.finish();
        return null;
      case "play":
        await this.play(request.startAt);
        return null;
      case "stop":
        this.stop();
        return null;
      case "layer":
        this.setLayer(request.id, request);
        return null;
      case "remove":
        this.remove(request.id);
        return null;
      case "undo":
        this.undo();
        return null;
      case "redo":
        this.redo();
        return null;
      case "clear":
        this.clear();
        return null;
      case "playback":
        this.playback(request);
        return null;
      case "volume":
        this.setVolume(request.volume);
        return null;
      case "peaks":
        return layerPeaks(this.#find(request.id).data, LOOPER_LIMITS.peaks);
      case "save":
        return this.save(request.name, request.passes);
      case "keep":
        if (!activated) throw new Error("Keep the loop from a button the musician presses.");
        return this.keep(request.name, request.layers === true);
    }
  }

  // ---------- recording ----------

  async record(options: { startAt?: number; bars?: number | null; bpm?: number; beatsPerBar?: number; quantize?: "beat" | "bar" | "none"; passes?: number }): Promise<{ id: string; startAt: number }> {
    const { env } = this.#o;
    if (this.#recording) throw new Error("Already recording a layer. Finish it first.");
    if (this.#layers.length >= LOOPER_LIMITS.maxLayers) throw new Error(`A loop holds ${LOOPER_LIMITS.maxLayers} layers. Undo or delete one first.`);
    if (this.#frames && (this.#speed !== 1 || this.#reverse)) throw new Error("Overdub at normal speed, forwards.");
    const now = env.now();
    if (now - (this.#starts.at(-1) ?? -Infinity) < START_GAP_MS) throw new Error("Wait a moment before recording another layer.");
    if (this.#starts.filter((at) => now - at < 60_000).length >= LOOPER_LIMITS.recordingsPerMinute) throw new Error("Too many recordings in a minute. Wait a little.");
    if (now - this.#refusedAt < REFUSED_PAUSE_MS) throw new Error("The microphone was refused. Allow it in the browser, then try again.");
    const startAt = options.startAt ?? now;
    if (startAt < now - 1_000 || startAt > now + LOOPER_LIMITS.maxLeadMs) throw new Error(`Recording must begin within ${LOOPER_LIMITS.maxLeadMs / 1000} seconds.`);
    const first = this.#frames === 0;
    if (first && options.bars != null && !options.bpm) throw new Error("A loop set in bars needs its tempo.");
    this.#starts = [...this.#starts.filter((at) => now - at < 60_000), now];

    const ctx = await this.#context();
    const rate = ctx.sampleRate;
    const layer = this.#newLayer(first ? 0 : this.#frames);
    const startTime = Math.max(ctx.currentTime + LEAD, env.contextTime(ctx, startAt));
    const startFrame = Math.round(startTime * rate);
    const recording: Recording = {
      layer, first, startFrame, endFrame: null, anchorFrame: startFrame, heardUpTo: -Infinity, delayFrames: 0, mic: null, free: null,
      bars: null, bpm: options.bpm ?? null, beatsPerBar: options.beatsPerBar ?? null, quantize: options.quantize,
      previewed: false, stopAfter: false, level: 0,
    };
    if (first) {
      this.#stopSources(ctx.currentTime);
      this.#play = null;
      if (options.bars != null) {
        const seconds = barsToSeconds(options.bars, options.bpm!, options.beatsPerBar ?? 4);
        if (seconds > LOOPER_LIMITS.maxSeconds) throw new Error(`A loop is at most ${LOOPER_LIMITS.maxSeconds} seconds: use fewer bars or a faster tempo.`);
        if (seconds < LOOPER_LIMITS.minSeconds) throw new Error("That loop is too short.");
        recording.bars = options.bars;
        layer.data = new Float32Array(Math.round(seconds * rate));
        recording.endFrame = startFrame + layer.data.length;
      } else {
        recording.free = new Float32Array(Math.round(LOOPER_LIMITS.maxSeconds * rate));
      }
    } else {
      // An overdub plays the loop from its start if it was stopped, and lines up with it if it's playing.
      if (!this.#play) this.#startPlaying(startTime, 0);
      recording.anchorFrame = Math.round(this.#anchorTime() * rate);
      recording.endFrame = startFrame + (options.passes ?? 1) * this.#frames;
    }
    this.#recording = recording;
    let mic: MicCapture;
    try {
      mic = await env.openMic(ctx, (frame, samples) => this.#capture(recording, frame, samples));
    } catch (error) {
      this.#recording = null;
      this.#refusedAt = env.now();
      this.#emit();
      throw new Error(`Couldn't open the microphone: ${error instanceof Error ? error.message : "refused"}.`);
    }
    if (this.#disposed || this.#recording !== recording) {
      mic.stop();
      throw new Error("Recording was stopped.");
    }
    recording.mic = mic;
    recording.delayFrames = Math.round(mic.delay * rate);
    this.#tick();
    return { id: layer.id, startAt: env.wallTime(ctx, startTime) };
  }

  /** End the recording now (as heard) and keep playing: closes a free loop. */
  finish(stopAfter = false) {
    const recording = this.#recording;
    const ctx = this.#ctx;
    if (!recording || !ctx) return;
    const rate = ctx.sampleRate;
    recording.stopAfter ||= stopAfter;
    const heard = Math.round(this.#o.env.contextTime(ctx, this.#o.env.now()) * rate);
    if (heard <= recording.startFrame) {
      this.#abandon(recording, "Recording was stopped before it began.");
      return;
    }
    if (recording.free) {
      this.#closeFree(recording, heard - recording.startFrame);
      return;
    }
    if (recording.endFrame === null || heard < recording.endFrame) recording.endFrame = heard;
    if (recording.stopAfter) this.#stopPlaying();
  }

  #closeFree(recording: Recording, frames: number) {
    const ctx = this.#ctx!;
    const rate = ctx.sampleRate;
    if (frames / rate < LOOPER_LIMITS.minSeconds) {
      this.#abandon(recording, "The loop was too short to keep.");
      return;
    }
    const length = quantizeLoopLength(frames / rate, { bpm: recording.bpm, beatsPerBar: recording.beatsPerBar, quantize: recording.quantize });
    const n = Math.round(length.seconds * rate);
    const data = new Float32Array(n);
    data.set(recording.free!.subarray(0, n));
    recording.layer.data = data;
    recording.free = null;
    recording.bars = length.bars;
    recording.endFrame = recording.startFrame + n;
    this.#setLength(n, length.bars, recording.bpm, recording.beatsPerBar);
    if (!recording.stopAfter) {
      // The loop comes round at the recording's end; when that has already passed, join it where it is now.
      const end = recording.endFrame / rate;
      const at = Math.max(end, ctx.currentTime + LEAD);
      this.#startPlaying(at, mod(Math.round((at - recording.startFrame / rate) * rate), n), [recording.layer]);
      recording.previewed = true;
    }
    this.#emit();
  }

  #capture(recording: Recording, frame: number, samples: Float32Array) {
    if (this.#recording !== recording) return;
    const from = frame - recording.delayFrames;
    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
      const heard = from + i;
      const sample = samples[i]!;
      sum += sample * sample;
      if (heard < recording.startFrame || (recording.endFrame !== null && heard >= recording.endFrame)) continue;
      if (recording.free) {
        const index = heard - recording.startFrame;
        if (index < recording.free.length) recording.free[index] = sample;
      } else if (recording.first) {
        recording.layer.data[heard - recording.startFrame] = sample;
      } else {
        const index = mod(heard - recording.anchorFrame, recording.layer.data.length);
        recording.layer.data[index] = recording.layer.data[index]! + sample;
      }
    }
    recording.level = Math.min(1, Math.sqrt(sum / Math.max(1, samples.length)) * 4);
    recording.heardUpTo = from + samples.length;
  }

  /** Called on every tick while recording: preview the layer before it ends, keep it once every sample is in. */
  #progress(recording: Recording) {
    const ctx = this.#ctx!;
    const rate = ctx.sampleRate;
    if (recording.free) {
      const recorded = recording.heardUpTo - recording.startFrame;
      if (recorded >= recording.free.length) {
        this.#closeFree(recording, recording.free.length);
        this.#emit({ stopped: `The loop reached ${LOOPER_LIMITS.maxSeconds} seconds and closed.` });
      }
      return;
    }
    if (recording.endFrame === null) return;
    const end = recording.endFrame / rate;
    if (!recording.previewed && !recording.stopAfter && ctx.currentTime >= end - PREVIEW_AHEAD) {
      recording.previewed = true;
      if (recording.first) {
        this.#setLength(recording.layer.data.length, recording.bars, recording.bpm, recording.beatsPerBar);
        this.#startPlaying(Math.max(end, ctx.currentTime + LEAD), mod(Math.round((Math.max(end, ctx.currentTime + LEAD) - recording.startFrame / rate) * rate), this.#frames), [recording.layer]);
      } else if (this.#play) {
        this.#startSource(recording.layer, Math.max(end, ctx.currentTime + LEAD), true);
      }
    }
    const timedOut = ctx.currentTime > end + recording.delayFrames / rate + 1.5;
    if (recording.heardUpTo >= recording.endFrame || timedOut) this.#keepLayer(recording);
  }

  #keepLayer(recording: Recording) {
    const ctx = this.#ctx!;
    recording.mic?.stop();
    this.#recording = null;
    const layer = recording.layer;
    layer.peak = layer.data.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
    layer.forward = null;
    layer.reversed = null;
    if (recording.first) this.#setLength(layer.data.length, recording.bars, recording.bpm, recording.beatsPerBar);
    this.#layers.push(layer);
    for (const undone of this.#redo) this.#release(undone);
    this.#redo = [];
    if (recording.first && !this.#play && !recording.stopAfter) {
      this.#startPlaying(ctx.currentTime + LEAD, mod(Math.round((ctx.currentTime + LEAD) * ctx.sampleRate) - recording.startFrame, this.#frames));
    } else if (this.#play) {
      // The finished layer takes over from its preview where they are identical, so the swap can't be heard.
      this.#startSource(layer, ctx.currentTime + LEAD);
    }
    this.#emit({ finished: this.#summary(layer) });
  }

  #abandon(recording: Recording, reason: string) {
    recording.mic?.stop();
    this.#recording = null;
    if (recording.layer.source) recording.layer.source.stop();
    this.#release(recording.layer);
    if (!this.#layers.length) this.#stopPlaying();
    if (!this.#layers.length && !this.#redo.length) this.#reset();
    this.#emit({ stopped: reason });
  }

  // ---------- playing ----------

  async play(startAt?: number) {
    if (!this.#frames || !this.#layers.length) throw new Error("There's no loop to play yet. Record a layer first.");
    const ctx = await this.#context();
    const now = this.#o.env.now();
    const at = Math.min(now + LOOPER_LIMITS.maxLeadMs, Math.max(now, startAt ?? now));
    this.#startPlaying(Math.max(ctx.currentTime + LEAD, this.#o.env.contextTime(ctx, at)), this.#reverse ? this.#frames : 0);
    this.#tick();
  }

  /** Stop playing; a recording in progress ends now and is kept. */
  stop() {
    if (this.#recording) this.finish(true);
    this.#stopPlaying();
    this.#emit();
  }

  #stopPlaying() {
    const ctx = this.#ctx;
    if (!ctx) return;
    this.#stopSources(ctx.currentTime);
    if (this.#recording?.layer.source) this.#recording.layer.source.stop();
    this.#play = null;
  }

  #startPlaying(time: number, pos: number, extra: Layer[] = []) {
    this.#stopSources(time);
    this.#play = { time, pos: mod(pos, this.#frames), travel: 0 };
    for (const layer of [...this.#layers, ...extra]) this.#startSource(layer, time, extra.includes(layer));
    this.#tick();
  }

  /** The loop position (frames) at context time `time`. */
  #position(time: number) {
    const play = this.#play!;
    const rate = this.#ctx!.sampleRate * this.#speed * (this.#reverse ? -1 : 1);
    return mod(play.pos + (time - play.time) * rate, this.#frames);
  }

  /** The context time of a loop start (position 0), playing forwards at normal speed. */
  #anchorTime() {
    const play = this.#play!;
    return play.time - play.pos / this.#ctx!.sampleRate;
  }

  #startSource(layer: Layer, time: number, preview = false) {
    const ctx = this.#ctx!;
    if (!this.#play) return;
    if (preview || !layer.forward) layer.forward = this.#buffer(layer.data);
    if (this.#reverse && (preview || !layer.reversed)) layer.reversed = this.#buffer(layer.data.slice().reverse());
    const buffer = this.#reverse ? layer.reversed! : layer.forward;
    const position = this.#position(time);
    const offset = this.#reverse ? mod(this.#frames - position, this.#frames) : position;
    layer.source?.stop(time);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = this.#speed;
    layer.gain ??= this.#gain(layer);
    source.connect(layer.gain);
    source.start(time, offset / ctx.sampleRate);
    layer.source = source;
  }

  #stopSources(time: number) {
    for (const layer of [...this.#layers, ...this.#redo]) {
      layer.source?.stop(time);
      layer.source = null;
    }
  }

  #buffer(data: Float32Array) {
    const ctx = this.#ctx!;
    const buffer = ctx.createBuffer(1, Math.max(1, data.length), ctx.sampleRate);
    buffer.copyToChannel(data, 0);
    return buffer;
  }

  #gain(layer: Layer) {
    const gain = this.#ctx!.createGain();
    gain.gain.value = layer.muted ? 0 : layer.volume;
    gain.connect(this.#master);
    return gain;
  }

  playback(options: { speed?: 0.5 | 1; reverse?: boolean }) {
    if (this.#recording && ((options.speed ?? 1) !== 1 || options.reverse)) throw new Error("Finish recording before changing the speed or direction.");
    const speed = options.speed ?? this.#speed;
    const reverse = options.reverse ?? this.#reverse;
    if (speed === this.#speed && reverse === this.#reverse) return;
    const ctx = this.#ctx;
    if (ctx && this.#play) {
      const time = ctx.currentTime + LEAD;
      const pos = this.#position(time);
      const travel = this.#travel(time);
      this.#speed = speed;
      this.#reverse = reverse;
      this.#stopSources(time);
      this.#play = { time, pos, travel };
      for (const layer of this.#layers) this.#startSource(layer, time);
    } else {
      this.#speed = speed;
      this.#reverse = reverse;
    }
    this.#emit();
  }

  #travel(time: number) {
    const play = this.#play!;
    return play.travel + Math.max(0, time - play.time) * this.#ctx!.sampleRate * this.#speed;
  }

  // ---------- layers ----------

  setLayer(id: string, change: { muted?: boolean; volume?: number }) {
    const layer = this.#find(id);
    if (change.muted !== undefined) layer.muted = change.muted;
    if (change.volume !== undefined) layer.volume = change.volume;
    const ctx = this.#ctx;
    if (layer.gain && ctx) layer.gain.gain.setTargetAtTime(layer.muted ? 0 : layer.volume, ctx.currentTime, 0.01);
    this.#emit();
  }

  remove(id: string) {
    if (this.#recording) throw new Error("Finish recording before deleting a layer.");
    const layer = this.#find(id);
    this.#layers = this.#layers.filter((other) => other !== layer);
    layer.source?.stop();
    this.#release(layer);
    this.#afterRemoving();
  }

  undo() {
    if (this.#recording) {
      // Undo while recording throws the recording away, as on a pedal.
      this.#abandon(this.#recording, "The layer being recorded was undone.");
      return;
    }
    const layer = this.#layers.pop();
    if (!layer) return;
    layer.source?.stop();
    layer.source = null;
    this.#redo.push(layer);
    this.#afterRemoving();
  }

  redo() {
    if (this.#recording) throw new Error("Finish recording before redoing a layer.");
    const layer = this.#redo.pop();
    if (!layer) return;
    this.#layers.push(layer);
    const ctx = this.#ctx;
    if (ctx && this.#play) this.#startSource(layer, ctx.currentTime + LEAD);
    else if (ctx && this.#layers.length === 1) this.#startPlaying(ctx.currentTime + LEAD, 0);
    this.#emit();
  }

  clear() {
    if (this.#recording) {
      this.#recording.mic?.stop();
      this.#recording.layer.source?.stop();
      this.#release(this.#recording.layer);
      this.#recording = null;
    }
    this.#stopPlaying();
    for (const layer of [...this.#layers, ...this.#redo]) this.#release(layer);
    this.#layers = [];
    this.#redo = [];
    this.#reset();
    this.#emit();
  }

  setVolume(volume: number) {
    this.#volume = volume;
    const ctx = this.#ctx;
    if (this.#master && ctx) this.#master.gain.setTargetAtTime(volume, ctx.currentTime, 0.01);
    this.#emit();
  }

  #afterRemoving() {
    if (!this.#layers.length) {
      this.#stopPlaying();
      if (!this.#redo.length) this.#reset();
    }
    this.#emit();
  }

  #reset() {
    this.#frames = 0;
    this.#bars = null;
    this.#bpm = null;
    this.#beatsPerBar = null;
    this.#numbered = 0;
    this.#play = null;
  }

  #setLength(frames: number, bars: number | null, bpm: number | null, beatsPerBar: number | null) {
    this.#frames = frames;
    this.#bars = bars;
    this.#bpm = bpm;
    this.#beatsPerBar = beatsPerBar;
  }

  #find(id: string) {
    const layer = this.#layers.find((candidate) => candidate.id === id);
    if (!layer) throw new Error("There's no layer with that id.");
    return layer;
  }

  #newLayer(frames: number): Layer {
    this.#numbered += 1;
    return { id: newLayerId(), number: this.#numbered, data: new Float32Array(frames), muted: false, volume: 1, peak: 0, gain: null, source: null, forward: null, reversed: null };
  }

  #release(layer: Layer) {
    layer.gain?.disconnect();
    layer.gain = null;
    layer.source = null;
    layer.forward = null;
    layer.reversed = null;
  }

  // ---------- saving ----------

  /** The loop as heard: unmuted layers at their volumes, the loop's volume, its speed and direction. */
  mix(passes = 1): { samples: Float32Array; sampleRate: number } {
    if (!this.#frames || !this.#layers.length || !this.#ctx) throw new Error("There's no loop to save yet.");
    const one = new Float32Array(this.#frames);
    for (const layer of this.#layers) {
      if (layer.muted || layer.volume === 0) continue;
      const gain = layer.volume * this.#volume;
      for (let i = 0; i < one.length; i++) one[i] = one[i]! + layer.data[i]! * gain;
    }
    if (this.#reverse) one.reverse();
    const samples = new Float32Array(one.length * passes);
    for (let pass = 0; pass < passes; pass++) samples.set(one, pass * one.length);
    // Half speed is the same samples played at half the rate.
    return { samples, sampleRate: Math.round(this.#ctx.sampleRate * this.#speed) };
  }

  async save(name?: string, passes = 1): Promise<{ saved: boolean; name: string }> {
    if (this.#recording) throw new Error("Finish recording before saving the loop.");
    if (this.#busy) throw new Error("Already saving. Wait for an answer.");
    const perPass = this.#frames * 2;
    const most = Math.max(1, Math.floor((24_000_000 - 44) / Math.max(1, perPass)));
    const { samples, sampleRate } = this.mix(Math.min(passes, most));
    const prepared = prepareExport({ name: name ?? "Loop", type: "wav", data: encodeWav(samples, sampleRate) });
    if (!prepared.ok) throw new Error(prepared.error);
    this.#busy = true;
    try {
      const saved = await this.#o.saveFile(prepared.file);
      return { saved, name: prepared.file.name };
    } finally {
      this.#busy = false;
    }
  }

  /** Keep the mixed loop, and with `layers` each layer, as takes on this device. Resolves to the new takes' ids. */
  async keep(name?: string, layers = false): Promise<{ ids: string[] }> {
    if (this.#recording) throw new Error("Finish recording before keeping the loop.");
    if (this.#busy) throw new Error("Already keeping the loop. Wait a moment.");
    const ctx = this.#ctx;
    if (!ctx || !this.#layers.length) throw new Error("There's no loop to keep yet.");
    this.#busy = true;
    try {
      const existing = await this.#o.takes.all();
      const mine = existing.filter((take) => take.owner === this.#o.owner);
      const base = name ?? nextTakeName(mine).replace(/^Take/, "Loop");
      const mix = this.mix(1);
      const items: { name: string; samples: Float32Array; sampleRate: number; layer: number | null }[] = [{ name: base, ...mix, layer: null }];
      if (layers) for (const layer of this.#layers) items.push({ name: `${base} · layer ${layer.number}`.slice(0, 60), samples: layer.data, sampleRate: ctx.sampleRate, layer: layer.number });
      const ids: string[] = [];
      const kept: StoredTake[] = [...existing];
      for (const item of items) {
        const room = takesRoom(kept);
        if (!room.ok) throw new Error(room.error);
        const blob = new Blob([encodeWav(item.samples, item.sampleRate)], { type: "audio/wav" });
        const take: StoredTake = {
          id: `take-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`, owner: this.#o.owner, tool: this.#o.toolTitle,
          name: item.name.slice(0, 60), note: "", createdAt: Date.now() + ids.length, duration: item.samples.length / item.sampleRate,
          startBar: null, bpm: this.#bpm ? this.#bpm * this.#speed : null, rate: 1, refStart: null, offset: 0, mime: "audio/wav",
          bytes: blob.size, blob, peaks: layerPeaks(item.samples, 200), data: { looper: { layer: item.layer, layers: this.#layers.length, bars: this.#bars } },
        };
        await this.#o.takes.put(take);
        kept.push(take);
        ids.push(take.id);
      }
      this.#o.onTakes?.();
      return { ids };
    } finally {
      this.#busy = false;
    }
  }

  dispose() {
    this.#disposed = true;
    this.#recording?.mic?.stop();
    this.#recording = null;
    this.#stopPlaying();
    if (this.#ticker !== null) this.#o.env.clearInterval(this.#ticker);
    this.#ticker = null;
    void this.#ctx?.close?.().catch(() => {});
  }

  // ---------- internals ----------

  async #context() {
    if (this.#ctx) return this.#ctx;
    const ctx = await this.#o.env.context();
    if (this.#disposed) {
      void ctx.close?.();
      throw new Error("The tool was closed.");
    }
    if (this.#ctx) return this.#ctx;
    this.#ctx = ctx;
    this.#master = ctx.createGain();
    this.#master.gain.value = this.#volume;
    this.#master.connect(ctx.destination);
    return ctx;
  }

  #summary(layer: Layer): LooperLayer {
    return { id: layer.id, number: layer.number, muted: layer.muted, volume: layer.volume, peak: Math.min(1, Math.round(layer.peak * 1000) / 1000) };
  }

  #tick() {
    this.#emit();
    if (this.#ticker !== null) return;
    this.#ticker = this.#o.env.setInterval(() => {
      if (this.#recording && this.#ctx) this.#progress(this.#recording);
      if (!this.#recording && !this.#play) {
        if (this.#ticker !== null) this.#o.env.clearInterval(this.#ticker);
        this.#ticker = null;
      }
      this.#emit();
    }, TICK_MS);
  }

  #emit(extra: Pick<LooperState, "finished" | "stopped"> = {}) {
    if (this.#disposed) return;
    const ctx = this.#ctx;
    const recording = this.#recording;
    const rate = ctx?.sampleRate ?? 48_000;
    const length = this.#frames / rate;
    let status: LooperState["status"];
    if (recording) {
      const waiting = ctx ? ctx.currentTime < recording.startFrame / rate : true;
      status = waiting ? "waiting" : recording.first ? "recording" : "overdubbing";
    } else if (!this.#layers.length) status = "empty";
    else status = this.#play ? "playing" : "stopped";
    let start: number | null = null;
    let position = 0;
    let pass = 0;
    if (ctx && this.#play && this.#frames) {
      const now = Math.max(ctx.currentTime, this.#play.time);
      const pos = this.#position(now);
      position = pos / rate;
      const intoPass = (this.#reverse ? this.#frames - pos : pos) / (rate * this.#speed);
      start = Math.round(this.#o.env.wallTime(ctx, now - intoPass));
      pass = Math.floor(this.#travel(now) / this.#frames);
    }
    const round = (value: number) => Math.round(value * 1000) / 1000;
    const state: LooperState = {
      status,
      length: round(Math.min(LOOPER_LIMITS.maxSeconds, length)),
      bars: this.#bars,
      beatsPerBar: this.#frames ? this.#beatsPerBar : recording?.beatsPerBar ?? null,
      bpm: this.#frames ? this.#bpm : recording?.bpm ?? null,
      start,
      position: round(Math.min(LOOPER_LIMITS.maxSeconds, position)),
      pass: Math.min(1_000_000, pass),
      speed: this.#speed,
      reverse: this.#reverse,
      volume: this.#volume,
      layers: this.#layers.map((layer) => this.#summary(layer)),
      redo: this.#redo.length,
      recording: recording && ctx ? { id: recording.layer.id, endsAt: recording.endFrame === null ? null : Math.round(this.#o.env.wallTime(ctx, recording.endFrame / rate)) } : null,
      level: round(recording?.level ?? 0),
      ...extra,
    };
    this.#state = state;
    this.#o.onState?.(state);
  }
}

/** The loudest sample in each of `buckets` slices, 0–1. */
export function layerPeaks(data: Float32Array, buckets: number): number[] {
  if (!data.length) return [];
  const count = Math.min(buckets, data.length);
  const size = data.length / count;
  const peaks: number[] = [];
  for (let b = 0; b < count; b++) {
    let peak = 0;
    for (let i = Math.floor(b * size); i < Math.floor((b + 1) * size); i++) peak = Math.max(peak, Math.abs(data[i]!));
    peaks.push(Math.round(Math.min(1, peak) * 1000) / 1000);
  }
  return peaks;
}

/** 16-bit mono PCM WAV. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i); };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, Math.round(sample < 0 ? sample * 0x8000 : sample * 0x7fff), true);
  }
  return bytes;
}

// ---------- the real browser ----------

/** Collects the microphone in blocks of 2048 frames, each with its first frame on the context's clock. */
const WORKLET = `class LabLooperInput extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(2048); this.filled = 0; this.first = 0; }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    const size = channel ? channel.length : 128;
    if (this.filled === 0) this.first = currentFrame;
    if (channel) this.block.set(channel, this.filled); else this.block.fill(0, this.filled, this.filled + size);
    this.filled += size;
    if (this.filled >= this.block.length) {
      this.port.postMessage({ frame: this.first, samples: this.block }, [this.block.buffer]);
      this.block = new Float32Array(2048);
      this.filled = 0;
    }
    return true;
  }
}
registerProcessor("lab-looper-input", LabLooperInput);`;

const wallClock = () => performance.timeOrigin + performance.now();

/** The real browser: one AudioContext, the microphone without voice processing, an AudioWorklet. */
export function browserLooperEnv(latencyMs: () => number): LooperEnv {
  const loaded = new WeakSet<object>();
  const stampOf = (context: AudioContext) => {
    const stamp = context.getOutputTimestamp?.();
    return stamp?.contextTime !== undefined && stamp.performanceTime !== undefined && stamp.performanceTime > 0 ? stamp : null;
  };
  return {
    now: wallClock,
    async context() {
      const context = new AudioContext({ latencyHint: "interactive" });
      await context.resume();
      return context as unknown as LooperContext;
    },
    contextTime(context, ms) {
      const raw = context as unknown as AudioContext;
      const stamp = stampOf(raw);
      if (stamp) return stamp.contextTime! + (ms - performance.timeOrigin - stamp.performanceTime!) / 1000;
      return raw.currentTime + (ms - wallClock()) / 1000 - (raw.outputLatency || 0);
    },
    wallTime(context, time) {
      const raw = context as unknown as AudioContext;
      const stamp = stampOf(raw);
      if (stamp) return performance.timeOrigin + stamp.performanceTime! + (time - stamp.contextTime!) * 1000;
      return wallClock() + (time - raw.currentTime + (raw.outputLatency || 0)) * 1000;
    },
    async openMic(context, onSamples) {
      const raw = context as unknown as AudioContext;
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("this browser can't use the microphone here");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      try {
        if (!loaded.has(raw)) {
          const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
          try {
            await raw.audioWorklet.addModule(url);
          } finally {
            URL.revokeObjectURL(url);
          }
          loaded.add(raw);
        }
      } catch (error) {
        for (const track of stream.getTracks()) track.stop();
        throw error;
      }
      const source = raw.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(raw, "lab-looper-input", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      // The worklet must reach the output to keep running; its output is silent.
      const sink = raw.createGain();
      sink.gain.value = 0;
      source.connect(node).connect(sink).connect(raw.destination);
      node.port.onmessage = (event: MessageEvent<{ frame: number; samples: Float32Array }>) => onSamples(event.data.frame, event.data.samples);
      const track = stream.getAudioTracks()[0];
      const inputLatency = (track?.getSettings() as { latency?: number } | undefined)?.latency ?? 0.01;
      const outputLatency = raw.outputLatency || raw.baseLatency || 0;
      return {
        delay: outputLatency + inputLatency + latencyMs() / 1000,
        stop() {
          node.port.onmessage = null;
          source.disconnect();
          node.disconnect();
          sink.disconnect();
          for (const t of stream.getTracks()) t.stop();
        },
      };
    },
    setInterval: (fn, ms) => window.setInterval(fn, ms),
    clearInterval: (id) => window.clearInterval(id),
  };
}
