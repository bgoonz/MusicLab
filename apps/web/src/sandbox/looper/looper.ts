import { cutName } from "../../services/files/cut-name";
import {
  micBlockedText,
  micProblem as describeMicProblem,
} from "../../services/sound/mic-access";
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
  type LooperSources,
  type LooperState,
  type Transcription,
} from "@practice-lab/protocol";
import { parseMidiMessage } from "@practice-lab/sdk/analysis";
import { clockShift } from "@practice-lab/sdk/output-time";
import { encodeWav as encodePcmWav } from "@practice-lab/sdk/wav";
import {
  cleanTake,
  playingSpan,
  softClip,
  loudness,
  speakerFeed,
  type BleedReport,
  type CleanAnswer,
  type CleanJob,
} from "./looper-dsp";
import { t } from "../../i18n";
import { IS_NATIVE } from "../../platform";
import { bucketPeaks } from "../../services/recordings/peaks";
import { HEADPHONES_LINE } from "./looper-tip";
import {
  isAndroid,
  isAppleMobile,
  midiUnsupportedText,
} from "../sound-check/midi-support";
import {
  applyGain,
  MAKEUP_TARGET,
  makeupGain,
  peakOf,
} from "../../services/recordings/makeup-gain";
import {
  addWorklet,
  isNoMicrophone,
  mediaDevicesOrThrow,
  rawAudio,
  stopTracks,
} from "../../services/sound/raw-mic";
import {
  onCaptureChange,
  preferPlayback,
} from "../../services/sound/audio-session";
import { inputConstraints } from "../../services/sound/record-input";
import { openDefaultInput, phoneMicEnv } from "../../services/sound/phone-mic";
import { followMic, noteLooper } from "../../services/recordings/looper-report";
import {
  headphoneDelay,
  onOutputChange,
  refreshOutput,
} from "../../services/sound/output-device";
import {
  countingMicFailures,
  type MicFailureReport,
} from "../../services/analytics/failures";
import type {
  StoredTake,
  TakeStore,
} from "../../services/recordings/tool-takes";
import type {
  KeptLoop,
  LoopKeeper,
} from "../../services/recordings/kept-loops";
import {
  SAMPLE_RATE as TRANSCRIBE_RATE,
  transcribeSamples,
} from "../transcription/transcribe";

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
  /** Missing in fakes. */
  cancelScheduledValues?(time: number): unknown;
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
  /** Missing in fakes. */
  onended?: ((event: Event) => unknown) | null;
}
export interface LooperContext {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: unknown;
  createBuffer(
    channels: number,
    length: number,
    sampleRate: number,
  ): BufferLike;
  createBufferSource(): SourceLike;
  createGain(): GainLike;
  /** For the soft clipper on the loop's output (a louder loop while overdubbing). Missing in fakes. */
  createWaveShaper?(): { curve: Float32Array | null } & NodeLike;
  close?(): Promise<void>;
  /**
   * "running", "suspended", "closed", or Safari's own "interrupted" (a call, Siri, or the app in the
   * background). Missing in fakes that never stop.
   */
  readonly state?: string;
  resume?(): Promise<void>;
}
export interface MicCapture {
  /**
   * Seconds from a sound being heard to its samples arriving in the capture: the output's and the
   * input's latency and this device's measured microphone latency.
   */
  delay: number;
  /** The part of `delay` the browser doesn't report (headphones): `contextTime` doesn't know of it. */
  extra?: number;
  /** How many channels the input delivers (an audio interface: often 2 or more). */
  channels?: number;
  stop(): void;
}
export interface LooperEnv {
  /** Wall-clock ms. */
  now(): number;
  /** The app's AudioContext for the looper, created and resumed on first use; one that replaces another at its rate. */
  context(sampleRate?: number): Promise<LooperContext>;
  /** The context time whose scheduled sound is heard at wall-clock `ms`. */
  contextTime(context: LooperContext, ms: number): number;
  /** The other way: wall-clock ms at which sound scheduled for `time` is heard. */
  wallTime(context: LooperContext, time: number): number;
  /** Open the microphone into this context; `onSamples` gets each block with its first frame. */
  openMic(
    context: LooperContext,
    onSamples: (frame: number, samples: Float32Array) => void,
    options?: {
      deviceId?: string;
      channel?: number;
      /** The input stopped by itself (iOS took it back, another app took it, it was unplugged). */
      onEnded?: () => void;
      /** The device's own echo cancelling on (noise suppression and gain control stay off). */
      systemCancel?: boolean;
    },
  ): Promise<MicCapture>;
  /** Audio inputs. `ask` opens the browser's microphone prompt so the names can be shown. */
  listInputs(
    ask: boolean,
  ): Promise<Pick<LooperSources, "permission" | "devices" | "midi">>;
  /** MIDI notes, rendered as audio into the loop. */
  openMidi(
    context: LooperContext,
    onSamples: (frame: number, samples: Float32Array) => void,
  ): Promise<MicCapture>;
  /** The musician's audio file, or null if they cancelled. Mono samples at `sampleRate`. */
  pickFile(): Promise<{ samples: Float32Array; sampleRate: number } | null>;
  /** The notes in mono samples (transcribe.ts). */
  transcribe(samples: Float32Array, sampleRate: number): Promise<Transcription>;
  setInterval(fn: () => void, ms: number): number;
  clearInterval(id: number): void;
  /** A computer goes on hearing its microphone behind another tab; a phone or tablet doesn't. Missing in fakes: no. */
  recordsHidden?: boolean;
  /**
   * Calls `onChange(visible)` when the page is hidden (the app goes to the background) or shown again.
   * Returns the cleanup. Missing in fakes.
   */
  watchPage?(onChange: (visible: boolean) => void): () => void;
  /** Calls `onChange` when the sound may go somewhere else (headphones in or out). Returns the cleanup. Missing in fakes. */
  watchOutput?(onChange: () => void): () => void;
  /**
   * Calls `nudge` when `context` changes state and when a microphone opens or closes on the page
   * (on an iPhone the audio session then changes, which can interrupt or suspend the context).
   * Returns the cleanup. Missing in fakes.
   */
  watchContext?(context: LooperContext, nudge: () => void): () => void;
  /**
   * Clean a take off the page's thread (looper-clean-worker.ts); resolves to null when it can't
   * (the take is then kept as recorded). Missing in fakes: the host cleans it there and then.
   */
  clean?(job: CleanJob): Promise<CleanAnswer | null>;
  /**
   * How long (s) after the context plays a sound it is heard: the output's reported delay, with
   * headphones their measured or known one. The position sent to the tool is the one being heard, so
   * the pedal's ring comes round as the loop does. Missing in fakes: 0.
   */
  heardDelay?(context: LooperContext): number;
}

export interface LooperHostOptions {
  /** The tool's storage key: kept takes are its own by this. */
  owner: string;
  toolTitle: string;
  env: LooperEnv;
  /** Where kept takes go (lab.takes' store). */
  takes: TakeStore;
  /**
   * Offer a WAV through the lab.export gate; resolves to whether it was saved. `pressed`: the musician
   * pressed in the tool just now (the app decides whether that press is enough: one press does it).
   */
  saveFile(file: ExportFile, pressed?: boolean): Promise<boolean>;
  /** Send the state to the tool. */
  onState?(state: LooperState): void;
  /** Takes were added (refresh the takes list). */
  onTakes?(): void;
  /**
   * The tool cleared the loop or deleted a layer: it is kept aside, for `restoreAside` to bring back, until
   * `releaseAside`, a new recording or file, or the next removal. Null: what was aside can't come back any
   * more. Missing: nothing is kept.
   */
  onAside?(aside: LooperAside | null): void;
  /**
   * Keeps the loop on the device after every change and gives it back, stopped, when the tool opens again.
   * Missing (any tool but the app's own Looper): the loop lives as long as the page.
   */
  keeper?: LoopKeeper;
  /** Whether leaving now would lose something: a layer being recorded, or a loop that isn't kept or saved anywhere. */
  onAtRisk?(atRisk: boolean): void;
  /** The browser is asking for the microphone (and it wasn't already allowed). */
  onAsking?(asking: boolean): void;
  /**
   * Where the sound comes out (services/sound/output-route.ts), sent in state.route so the tool can default
   * its "I'm wearing headphones" setting, and whether it is wireless where that is known
   * (state.wireless). Asked at the start and when a recording begins; never throws.
   */
  outputRoute?(): Promise<
    | "speaker"
    | "headphones"
    | "unknown"
    | { route: "speaker" | "headphones" | "unknown"; wireless?: boolean }
  >;
}

/** What a tool took out of the loop, as `onAside` offers it back. */
export interface LooperAside {
  /** The deleted layer's number; null when the whole loop was cleared. */
  layer: number | null;
}

// ---------- the looper ----------

interface Layer {
  id: string;
  number: number;
  data: Float32Array;
  /** The sample rate `data` is counted in: the context's when it was made. */
  rate: number;
  /** What cleaning the take did (#clean). */
  trimmed?: boolean;
  /** The microphone started sending this long (s) after the layer's set start (A4). */
  lateSeconds?: number;
  /** The input's loudest moment before make-up gain (a microphone layer). */
  inputPeak?: number;
  bleedDb?: number;
  bleed?: BleedReport & { systemCancel?: boolean };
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
  /** An overdub pressed while the loop was stopped: it started the loop (at its own start). */
  startedLoop?: boolean;
  /** The length of the undone loop this first layer replaces, for redo if nothing is recorded after all. */
  undone?: {
    frames: number;
    bars: number | null;
    bpm: number | null;
    beatsPerBar: number | null;
    speed: 0.5 | 1;
    reverse: boolean;
  };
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
  /** Ended by Finish, Stop, the phone or silence: only its last samples are awaited, and it is kept without them. */
  ended: boolean;
  level: number;
  /**
   * Make-up gain for a quiet microphone (services/recordings/makeup-gain.ts): decided once most of the layer
   * is in (when its preview starts, or when it's kept), then applied to every later sample. Null
   * until then; 1 for MIDI, which is already at its level.
   */
  boost: number | null;
  /** When the input last sent samples (wall ms): a microphone that stops sending ends the recording. */
  lastHeard: number;
  /**
   * Waiting to hear the input before the layer begins (startOn "sound"): the frame of the press, the
   * end of the quiet moment after it (a key's own click), when to give up, and the last few
   * milliseconds of input, so the layer can begin just before the first loud sample.
   */
  sound: {
    pressFrame: number;
    ignoreUntil: number;
    deadline: number;
    ring: Float32Array;
    /** The quietest 10 ms of the quiet moment, so a faint input still counts as playing. */
    quietest: number;
    window: { peak: number; filled: number; frames: number };
  } | null;
  /**
   * Stop on silence (a first layer begun on sound): the input level that counts as quiet, how long
   * it must stay so, the end of the last loud 10 ms, and the 10 ms being measured. Null otherwise.
   */
  silence: {
    threshold: number;
    frames: number;
    lastLoud: number;
    /** The loudest 10 ms so far: a note's ring 20 dB under it is the end, not more playing. */
    loudest: number;
    window: { peak: number; filled: number; frames: number };
  } | null;
  /** Silence the quiet at either end when it is kept (and cut a free loop's ends, #playedFrames). */
  trim: boolean;
  /** Take the loop's bleed back out when it is kept (overdubs). */
  cancelBleed: boolean;
  /** The loop's volume while it recorded, and the gains of the louder loop (`loudness`), when it had them. */
  volume: number;
  louder: Float32Array | null;
  /** The loop was silent until this began: its count-in, or it started with it. */
  silentBefore: boolean;
  /** The microphone opened with the device's own echo cancelling. */
  systemCancel: boolean;
  /** The fades at the take's ends, in frames (SEAM_S). */
  seam: number;
  /** Fade the take's first frames in: not when it began on the first note (its attack stays whole). */
  fadeIn: boolean;
  /** The frames kept from before the first note, where it began there (SOUND_PREROLL_S, FREE_PREROLL_S). */
  lead: number;
  /**
   * A first layer with no start given (no clock, no count-in): it may begin when the microphone
   * first delivers, instead of at the press (#capture).
   */
  movable: boolean;
  /** The first heard frame the input delivered; null until it does. */
  firstHeard: number | null;
  /** The loudest raw input sample inside the take, before make-up gain. */
  inputPeak: number;
}

/** Minimum time between two recordings starting. */
const START_GAP_MS = 250;
const REFUSED_PAUSE_MS = 10_000;
/** How long (ms) the tool's first command waits for the loop kept on the device. */
const KEPT_WAIT_MS = 3_000;
/** A preview of a layer starts this long (s) before its recording ends, so the loop comes round on time. */
const PREVIEW_AHEAD = 0.35;
/** Changes land this far (s) after now, so every source starts together. */
const LEAD = 0.04;
/** A Play asked for longer ago than this (s) starts where it says, not further in. */
const LATE_MOST_S = 2;
/**
 * The seam: a take fades in over this long, and what is heard for this long after its end is faded
 * out and added at its place in the loop. For a take that fills the loop that is an equal-power
 * crossfade of the end into the start (no tick at the restart); for one cut short, a fade in and out.
 */
const SEAM_S = 0.012;
const QUARTER = Math.PI / 2;
/** A layer that stops fades out over about this long (s): cut mid-wave, a held note ticks. */
const STOP_FADE_S = 0.012;
/**
 * Waiting for sound: how loud counts as playing (sample level), the quiet moment after the press, the
 * input kept from before it, and how long to wait. "Playing" is 6 times the quietest moment after
 * the press, between 0.01 (-40 dBFS: a faint dynamic microphone) and 0.04 (-28 dBFS).
 */
const SOUND_THRESHOLD = 0.04;
const SOUND_THRESHOLD_MIN = 0.01;
const SOUND_OVER_NOISE = 6;
const SOUND_WINDOW_S = 0.01;
const SOUND_IGNORE_S = 0.2;
const SOUND_PREROLL_S = 0.03;
const SOUND_WAIT_S = 30;
/** Stop on silence: quiet for this long (s) by default; never before this much has been recorded; and the ring kept after the last note. */
const SILENCE_S = 2;
const SILENCE_MIN_S = 0.5;
const SILENCE_TAIL_S = 0.15;
/** A free loop closed by a press: the quiet kept before its first note, and how long after the last note's ring a press must come for the loop to end at the ring instead. */
const FREE_PREROLL_S = 0.03;
const FREE_END_SLACK_S = 0.1;
/**
 * A free loop closed by a press: a sound only in this last stretch (s) before the press, after a
 * quiet of at least FREE_TAP_QUIET_S, is the finger landing on the phone (its mic hears the tap;
 * TestFlight 1.0.1 (37): "it trims the silence off if I wait for 5 seconds, but it should do that even
 * if I stop the recording after 3 seconds"), not a note, and doesn't keep the quiet before it.
 */
const FREE_TAP_S = 0.25;
const FREE_TAP_QUIET_S = 0.3;
/** The quietest a free loop's last note counts as playing, against its loudest moment (40 dB under). */
const FREE_END_MIN_OF_PEAK = 0.01;
/** A press's own time (finish `at`) counts when it is at most this old (ms); older, the press ends now. */
const PRESS_WINDOW_MS = 500;
/** A microphone this late (s) past a take's set start is reported (state.finished.lateSeconds). */
const LATE_S = 0.02;
/** The loop's sound is taken out of an overdub at least this long (seconds): a shorter one has too little of it to learn from. */
const BLEED_LEAST_S = 0.5;
/** A loop silent this long (seconds) before a take has stopped sounding: later than any speaker, and its ring gone. */
const QUIET_LEAST_S = 0.8;
/** The soft clipper's input range: its curve covers ±this, so a louder loop rounds off instead of clipping. */
const CLIP_RANGE = 8;
/** The soft clipper's curve (looper-dsp.ts, the same as lab.sound's): unchanged up to its knee. */
export { softClip };
const TICK_MS = 50;
/** A microphone that sends nothing for this long has stopped (iOS took it back, or it was unplugged). */
const SILENT_INPUT_MS = 2_500;
/** At a layer's end, its last samples are at most about this far behind (s), besides the microphone's delay. */
const LAST_SAMPLES_S = 0.25;
/** How long to wait for a stopped context to start again before making a new one. */
const RESUME_WAIT_MS = 1_000;
/** How long (ms) a new context may take to start; slow Bluetooth headphones need a moment. */
const START_WAIT_MS = 4_000;
/** After the context stops: resume again this long after, as iOS settles the audio session. */
const RESUME_RETRIES_MS = [250, 1_000] as const;
const MIC_STOPPED =
  "The microphone stopped sending sound (the phone may have paused it, or another app took it). Press Record to try again.";
/** A recording the phone's interruption stopped before it began (interrupt()). */
const INTERRUPTED = "Recording was stopped: the phone needed the sound.";
const LEFT_APP =
  "Recording stopped because Practice Lab went to the background. Press Record to record again.";
/** An input check stops by itself after this long. */
const MONITOR_MS = 60_000;
interface Monitor {
  mic: MicCapture | null;
  ctx: LooperContext | null;
  startedAt: number;
  openedAt: number;
  level: number;
  hear: (frame: number, samples: Float32Array) => void;
  ended: () => void;
}
/** How long (ms) a microphone opened by an input check can be taken over by a recording. */
const READY_MIC_MS = 10_000;

/** How loud counts as playing, given the quietest moment after the press. */
export function soundThreshold(quietest: number): number {
  if (!Number.isFinite(quietest)) return SOUND_THRESHOLD;
  return Math.min(
    SOUND_THRESHOLD,
    Math.max(SOUND_THRESHOLD_MIN, quietest * SOUND_OVER_NOISE),
  );
}

const newLayerId = () =>
  `layer-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
const mod = (value: number, n: number) => ((value % n) + n) % n;

/**
 * Plain words for a failed microphone open (services/sound/mic-access.ts), plus the looper's other inputs
 * where they help. `refused` is a permission block, which pauses retries.
 */
function micProblem(error: unknown): { text: string; refused: boolean } {
  if (isNoMicrophone(error))
    return {
      text: `${(error as Error).message} Use a MIDI keyboard or an audio file instead.`,
      refused: false,
    };
  const problem = describeMicProblem(error);
  const instead =
    problem.kind === "blocked" ||
    problem.kind === "missing" ||
    problem.kind === "unsupported"
      ? " Or use a MIDI keyboard or an audio file."
      : "";
  return { text: problem.text + instead, refused: problem.kind === "blocked" };
}

function microphoneGranted(): Promise<boolean> {
  const permissions = globalThis.navigator?.permissions;
  if (!permissions?.query) return Promise.resolve(false);
  return permissions.query({ name: "microphone" as PermissionName }).then(
    (status) => status.state === "granted",
    () => false,
  );
}

/** Linear resample to `toRate`, no longer than `maxFrames`. */
export function resampleMono(
  samples: Float32Array,
  fromRate: number,
  toRate: number,
  maxFrames: number,
): Float32Array {
  const frames = Math.min(
    maxFrames,
    Math.max(1, Math.round((samples.length * toRate) / fromRate)),
  );
  if (fromRate === toRate) return samples.slice(0, frames);
  const out = new Float32Array(frames);
  const step = fromRate / toRate;
  const last = samples.length - 1;
  for (let i = 0; i < frames; i++) {
    const pos = Math.min(last, i * step);
    const i0 = Math.floor(pos);
    const i1 = Math.min(last, i0 + 1);
    const frac = pos - i0;
    out[i] = samples[i0]! + (samples[i1]! - samples[i0]!) * frac;
  }
  return out;
}

/** The start of `samples`, padded with silence out to one loop. Longer ones fade out over the last `fade` frames, or the cut ticks. */
export function fitToLoop(
  samples: Float32Array,
  frames: number,
  fade = 0,
): Float32Array {
  const out = new Float32Array(frames);
  out.set(samples.subarray(0, frames));
  const over = Math.min(fade, frames);
  if (samples.length > frames)
    for (let i = 0; i < over; i++)
      out[frames - 1 - i] =
        out[frames - 1 - i]! * Math.sin((i / over) * QUARTER);
  return out;
}

export interface MidiVoice {
  midi: number;
  phase: number;
  amp: number;
  /** 0–1. */
  velocity: number;
  release: boolean;
}

/** Start, restart or release one note in `voices`. */
export function applyMidi(
  voices: MidiVoice[],
  type: "note-on" | "note-off",
  midi: number,
  velocity: number,
) {
  if (type === "note-on" && velocity > 0) {
    const existing = voices.find((voice) => voice.midi === midi);
    if (existing) {
      existing.amp = 1;
      existing.velocity = velocity;
      existing.release = false;
      return;
    }
    voices.push({ midi, phase: 0, amp: 1, velocity, release: false });
    return;
  }
  for (const voice of voices) if (voice.midi === midi) voice.release = true;
}

/** A key pressed or let go, at a frame of the looper's context. */
export interface MidiChange {
  frame: number;
  type: "note-on" | "note-off";
  midi: number;
  velocity: number;
}

/**
 * The `count` frames from `from`, with each waiting key change taking effect at its own frame (one from
 * before `from` came too late for the last block: at once). The changes used are taken out of `changes`.
 */
export function renderMidiBlock(
  voices: MidiVoice[],
  changes: MidiChange[],
  from: number,
  count: number,
  sampleRate: number,
): Float32Array {
  const out = new Float32Array(count);
  let done = 0;
  while (done < count) {
    while (changes.length && changes[0]!.frame <= from + done) {
      const { type, midi, velocity } = changes.shift()!;
      applyMidi(voices, type, midi, velocity);
    }
    const until = changes.length
      ? Math.min(count, changes[0]!.frame - from)
      : count;
    out.set(renderMidiVoices(voices, sampleRate, until - done), done);
    done = until;
  }
  return out;
}

/** A short plucked tone for each sounding note. Advances and drops voices that have faded. */
export function renderMidiVoices(
  voices: MidiVoice[],
  sampleRate: number,
  frames: number,
): Float32Array {
  const out = new Float32Array(frames);
  const held = Math.exp(-0.4 / sampleRate);
  const released = Math.exp(-8 / sampleRate);
  for (let i = 0; i < frames; i++) {
    let sample = 0;
    for (const voice of voices) {
      const freq = 440 * 2 ** ((voice.midi - 69) / 12);
      voice.phase += (2 * Math.PI * freq) / sampleRate;
      if (voice.phase > Math.PI * 2) voice.phase -= Math.PI * 2;
      const amp = voice.amp * Math.max(0.15, voice.velocity);
      sample +=
        Math.sin(voice.phase) * amp + Math.sin(voice.phase * 2) * amp * 0.3;
      voice.amp *= voice.release ? released : held;
    }
    out[i] = Math.max(-1, Math.min(1, sample * 0.4));
  }
  for (let i = voices.length - 1; i >= 0; i--)
    if (voices[i]!.amp < 0.001) voices.splice(i, 1);
  return out;
}

export class LooperHost {
  readonly #o: LooperHostOptions;
  #ctx: LooperContext | null = null;
  #creating: Promise<LooperContext> | null = null;
  /** The loop was playing when its last undone layer went: bringing the first one back starts it again. */
  #redoPlays = false;
  #master: GainLike | null = null;
  #volume = 1;
  /** After #master: at 1, or the louder loop's gains while an overdub records on a speaker (#raise). */
  #lift: GainLike | null = null;
  #louder: { source: SourceLike; amount: GainLike } | null = null;
  /** Layers cleaned while the next take recorded, to swap in when it is over (#clean). */
  #swaps: (() => void)[] = [];
  /** The last overdub cancelled, as recorded, with what the speaker played (saveCheck). */
  #check: { take: Float32Array; reference: Float32Array; rate: number } | null =
    null;
  #layers: Layer[] = [];
  #redo: Layer[] = [];
  /** What the tool cleared or deleted, while it can still come back (options.onAside). */
  #aside: {
    offer: LooperAside;
    layers: Layer[];
    /** Where in the loop they were, and the loop's length and tempo. */
    at: number;
    frames: number;
    bars: number | null;
    bpm: number | null;
    beatsPerBar: number | null;
    speed: 0.5 | 1;
    reverse: boolean;
    playing: boolean;
  } | null = null;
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
  /** A record() call still getting its context ready, before it holds #recording. */
  #starting = 0;
  /** Counts Stops while #starting: that record() gives up. */
  #stops = 0;
  /** Counts interrupt()s: a record() begun before one gives up when it sees the count change. */
  #interrupts = 0;
  #starts: number[] = [];
  #refusedAt = -Infinity;
  #ticker: number | null = null;
  #busy = false;
  #disposed = false;
  #state: LooperState = LOOPER_EMPTY;
  #source: "microphone" | "midi" = "microphone";
  #unwatch: (() => void) | null = null;
  #unwatchOutput: (() => void) | null = null;
  /** The output changed while a take recorded: looked up when it is over. */
  #outputChanged = false;
  /** Stops watching the current context (#watchContext). */
  #unwatchContext: (() => void) | null = null;
  /** The loop is silent between these context times: an overdub's count-in (record's quietFrom). */
  #quiet_: { from: number; until: number } | null = null;
  #deviceId = "";
  #deviceLabel = "Microphone";
  #permission: LooperSources["permission"] = "unknown";
  /** 0: all the input's channels mixed; 1–8: that input alone. */
  #channel = 0;
  /** Channels the input delivered when last opened (0: not opened yet). */
  #channels = 0;
  /**
   * Checking the input: its capture, when it began, its level. A recording that begins soon after takes the
   * open microphone over (`hear`, `ended`), so a count-in started once it is open isn't disturbed by it.
   */
  #monitor: Monitor | null = null;
  /** True until the microphone prompt this call opened has finished. */
  #asking = false;
  /** Where the sound comes out, as far as outputRoute() could tell. */
  #route: "speaker" | "headphones" | "unknown" = "unknown";
  /** Wireless headphones, where the output's name could be read; undefined where it couldn't. */
  #wireless: boolean | undefined = undefined;
  /** The tool's "I'm wearing headphones" setting; null until it says. */
  #headphones: boolean | null = null;
  /** The tool shows the headphones tip itself. */
  #tipShown = false;
  /** Null without one, or once the device couldn't give the kept loop: writing then could take its place. */
  #keeper: LoopKeeper | null;
  /** The kept loop on its way; the tool's commands wait for it. */
  #restoring: Promise<void> | null = null;
  /** The loop as it was last handed to the keeper (#shape), and its sounds once they were kept or saved (#sounds). */
  #keptShape = "";
  #safeSounds = "";
  #keeping = false;
  #atRisk = false;
  /** Each layer's sound numbered, so that one that was cleaned counts as another. */
  #revs = new WeakMap<Float32Array, number>();
  #lastRev = 0;

  constructor(options: LooperHostOptions) {
    this.#o = options;
    this.#unwatch =
      options.env.watchPage?.((visible) => this.#pageChanged(visible)) ?? null;
    this.#unwatchOutput =
      options.env.watchOutput?.(() => {
        // Not under a take: opening the microphone can move a phone's sound a moment, and the click would change.
        if (this.#recording) this.#outputChanged = true;
        else this.#lookUpRoute();
      }) ?? null;
    this.#lookUpRoute();
    this.#keeper = options.keeper ?? null;
    if (this.#keeper) this.#restoring = this.#restore(this.#keeper);
  }

  // ---------- the loop kept on the device ----------

  async #restore(keeper: LoopKeeper) {
    let waited: ReturnType<typeof setTimeout> | undefined;
    try {
      const loop = await Promise.race([
        keeper.load(),
        new Promise<never>((_, reject) => {
          waited = setTimeout(
            () => reject(new Error("No answer in time.")),
            KEPT_WAIT_MS,
          );
        }),
      ]);
      if (loop && !this.#disposed) this.#takeBack(loop);
    } catch {
      this.#keeper = null;
    } finally {
      clearTimeout(waited);
      this.#restoring = null;
    }
    this.#emit();
  }

  #takeBack(loop: KeptLoop) {
    this.#layers = loop.layers
      .slice(0, LOOPER_LIMITS.maxLayers)
      .map(({ rev, ...kept }) => {
        this.#revs.set(kept.data, rev);
        this.#lastRev = Math.max(this.#lastRev, rev);
        const peak = kept.data.reduce(
          (most, sample) => Math.max(most, Math.abs(sample)),
          0,
        );
        return { ...this.#newLayer(0), ...kept, peak };
      });
    this.#renumber();
    this.#setLength(loop.frames, loop.bars, loop.bpm, loop.beatsPerBar);
    this.#speed = loop.speed;
    this.#reverse = loop.reverse;
    this.#volume = loop.volume;
    this.#keptShape = this.#shape();
    this.#safeSounds = this.#sounds();
  }

  #rev({ data }: Layer) {
    let rev = this.#revs.get(data);
    if (rev === undefined) this.#revs.set(data, (rev = ++this.#lastRev));
    return rev;
  }

  /** Which layers there are, and which sound each has. */
  #sounds() {
    return this.#layers
      .map((layer) => `${layer.id}:${this.#rev(layer)}`)
      .join();
  }

  /** All of the loop that is kept: its sounds, and how they are played. */
  #shape() {
    if (!this.#layers.length) return "";
    return [
      this.#sounds(),
      ...this.#layers.map(({ muted, volume }) => `${muted}:${volume}`),
      this.#speed,
      this.#reverse,
      this.#volume,
    ].join("|");
  }

  #keptLoop(): KeptLoop | null {
    if (!this.#layers.length) return null;
    return {
      frames: this.#frames,
      bars: this.#bars,
      bpm: this.#bpm,
      beatsPerBar: this.#beatsPerBar,
      speed: this.#speed,
      reverse: this.#reverse,
      volume: this.#volume,
      layers: this.#layers.map((layer) => ({
        id: layer.id,
        rev: this.#rev(layer),
        data: layer.data,
        rate: layer.rate,
        muted: layer.muted,
        volume: layer.volume,
        ...(layer.inputPeak === undefined
          ? {}
          : { inputPeak: layer.inputPeak }),
      })),
    };
  }

  /** After every change: keep the loop if it isn't kept as it is, and say whether leaving would lose anything. */
  #watchLoop() {
    if (this.#restoring) return;
    if (this.#keeper && !this.#keeping && this.#shape() !== this.#keptShape)
      this.#keepLoop(this.#keeper);
    const atRisk =
      this.#recording !== null ||
      (this.#layers.length > 0 && this.#sounds() !== this.#safeSounds);
    if (atRisk === this.#atRisk) return;
    this.#atRisk = atRisk;
    this.#o.onAtRisk?.(atRisk);
  }

  /** The loop with these sounds is in a file or among the takes: leaving doesn't lose it. */
  #nowSafe(sounds: string) {
    this.#safeSounds = sounds;
    this.#watchLoop();
  }

  #keepLoop(keeper: LoopKeeper) {
    this.#keeping = true;
    // Also when it fails (no room): tried again at the next change, not twenty times a second.
    this.#keptShape = this.#shape();
    const sounds = this.#sounds();
    void keeper
      .save(this.#keptLoop())
      .then(
        () => void (this.#safeSounds = sounds),
        () => {},
      )
      .then(() => {
        this.#keeping = false;
        if (!this.#disposed) this.#watchLoop();
      });
  }

  /** Ask where the sound goes now (headphones may have gone in); a change is sent to the tool. */
  #lookUpRoute() {
    const lookup = this.#o.outputRoute;
    if (!lookup) return;
    Promise.resolve()
      .then(lookup)
      .then(
        (answer) => {
          const { route, wireless } =
            typeof answer === "string"
              ? { route: answer, wireless: undefined }
              : answer;
          if (
            this.#disposed ||
            (route === this.#route && wireless === this.#wireless)
          )
            return;
          this.#route = route;
          this.#wireless = wireless;
          this.#emit();
        },
        () => {
          /* stays as it was */
        },
      );
  }

  get state(): LooperState {
    return this.#state;
  }

  /** Handle a validated request from the tool. `activated`: the musician pressed something in the tool just now. */
  async handle(request: LooperRequest, activated: boolean): Promise<unknown> {
    if (this.#restoring) await this.#restoring;
    switch (request.action) {
      case "record": {
        // A press opened the microphone just now (monitor) for this recording: it still counts.
        if (!activated && !this.#readyMic())
          throw new Error(
            "Start recording from a button the musician presses.",
          );
        try {
          const own = (at?: number) =>
            at === undefined ? undefined : at - clockShift();
          const { id, startAt } = await this.record({
            ...request,
            startAt: own(request.startAt),
            quietFrom: own(request.quietFrom),
          });
          return { id, startAt: startAt + clockShift() };
        } catch (error) {
          // The microphone opened ahead for it doesn't stay open.
          if (!this.#recording) this.stopMonitor();
          throw error;
        }
      }
      case "finish":
        this.finish(
          false,
          request.at === undefined ? undefined : request.at - clockShift(),
        );
        return null;
      case "play":
        await this.play(
          request.startAt === undefined
            ? undefined
            : request.startAt - clockShift(),
          request.from,
        );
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
      case "transcribe":
        return this.transcribe(request.id);
      case "save":
        return request.check
          ? this.saveCheck(request.name, activated)
          : this.save(request.name, request.passes, activated);
      case "keep":
        if (!activated)
          throw new Error("Keep the loop from a button the musician presses.");
        return this.keep(request.name, request.layers === true);
      case "sources":
        if (request.ask && !activated)
          throw new Error(
            "Allow the microphone from a button the musician presses.",
          );
        return this.sources(request.ask === true);
      case "input":
        this.setInput(request);
        return null;
      case "monitor":
        if (request.on && !activated)
          throw new Error(
            "Check the input from a button the musician presses.",
          );
        if (request.on) await this.monitor();
        else this.stopMonitor();
        return null;
      case "counted":
        noteLooper("count-in", { ...request });
        return null;
      case "file":
        if (!activated)
          throw new Error("Choose a file from a button the musician presses.");
        return this.loadFile();
      case "headphones":
        if (
          this.#headphones !== request.on ||
          this.#tipShown !== (request.shown === true)
        ) {
          this.#headphones = request.on;
          this.#tipShown = request.shown === true;
          this.#emit();
        }
        return null;
    }
  }

  // ---------- recording ----------

  async record(options: {
    startAt?: number;
    bars?: number | null;
    bpm?: number;
    beatsPerBar?: number;
    quantize?: "beat" | "bar" | "none";
    passes?: number | null;
    startOn?: "sound";
    quietFrom?: number;
    playAfter?: boolean;
    stopOn?: "silence";
    silenceSeconds?: number;
    trim?: boolean;
    cancelBleed?: boolean;
    louder?: number;
    systemCancel?: boolean;
  }): Promise<{ id: string; startAt: number }> {
    const { env } = this.#o;
    if (this.#recording)
      throw new Error("Already recording a layer. Finish it first.");
    if (this.#layers.length >= LOOPER_LIMITS.maxLayers)
      throw new Error(
        `A loop holds ${LOOPER_LIMITS.maxLayers} layers. Undo or delete one first.`,
      );
    if (this.#layers.length && (this.#speed !== 1 || this.#reverse))
      throw new Error("Overdub at normal speed, forwards.");
    const now = env.now();
    if (now - (this.#starts.at(-1) ?? -Infinity) < START_GAP_MS)
      throw new Error("Wait a moment before recording another layer.");
    if (
      this.#starts.filter((at) => now - at < 60_000).length >=
      LOOPER_LIMITS.recordingsPerMinute
    )
      throw new Error("Too many recordings in a minute. Wait a little.");
    if (now - this.#refusedAt < REFUSED_PAUSE_MS)
      throw new Error(
        `The microphone was refused a moment ago. ${micBlockedText()}`,
      );
    const startAt = options.startAt ?? now;
    if (startAt < now - 1_000 || startAt > now + LOOPER_LIMITS.maxLeadMs)
      throw new Error(
        `Recording must begin within ${LOOPER_LIMITS.maxLeadMs / 1000} seconds.`,
      );
    const first = !this.#layers.length;
    if (first && options.bars != null && !options.bpm)
      throw new Error("A loop set in bars needs its tempo.");
    const seconds =
      first && options.bars != null
        ? barsToSeconds(options.bars, options.bpm!, options.beatsPerBar ?? 4)
        : null;
    if (seconds !== null && seconds > LOOPER_LIMITS.maxSeconds)
      throw new Error(
        `A loop is at most ${LOOPER_LIMITS.maxSeconds} seconds: use fewer bars or a faster tempo.`,
      );
    if (seconds !== null && seconds < LOOPER_LIMITS.minSeconds)
      throw new Error("That loop is too short.");
    if (options.startOn === "sound" && !first)
      throw new Error(
        "Only the first layer can wait for you to play; overdubs line up with the loop.",
      );
    this.#starts = [...this.#starts.filter((at) => now - at < 60_000), now];
    this.#lookUpRoute();
    // An input check holds the input: the recording takes it over (below), or opens its own.
    if (!this.#readyMic() || options.systemCancel) this.stopMonitor();

    const interrupts = this.#interrupts;
    const stops = this.#stops;
    this.#starting += 1;
    let ctx: LooperContext;
    try {
      ctx = await this.#context();
    } finally {
      this.#starting -= 1;
    }
    // The phone took the sound while the context was waking: this recording never begins.
    if (interrupts !== this.#interrupts) throw new Error(INTERRUPTED);
    if (stops !== this.#stops) throw new Error("Recording was stopped.");
    const rate = ctx.sampleRate;
    const undone =
      first && this.#redo.length
        ? {
            frames: this.#frames,
            bars: this.#bars,
            bpm: this.#bpm,
            beatsPerBar: this.#beatsPerBar,
            speed: this.#speed,
            reverse: this.#reverse,
          }
        : undefined;
    // An undone layer brought back while the context was waking: this would no longer be the first.
    if (first && this.#layers.length)
      throw new Error("The loop changed just now. Press Record again.");
    this.#dropAside();
    if (first) this.#reset();
    const layer = this.#newLayer(first ? 0 : this.#frames);
    const startTime = Math.max(
      ctx.currentTime + LEAD,
      env.contextTime(ctx, startAt),
    );
    const startFrame = Math.round(startTime * rate);
    const recording: Recording = {
      layer,
      first,
      undone,
      startFrame,
      endFrame: null,
      anchorFrame: startFrame,
      heardUpTo: -Infinity,
      delayFrames: 0,
      mic: null,
      free: null,
      bars: null,
      bpm: options.bpm ?? null,
      beatsPerBar: options.beatsPerBar ?? null,
      quantize: options.quantize,
      previewed: false,
      // A first layer asked not to play after it closes: as if Stop had been pressed at its end.
      stopAfter: first && options.playAfter === false,
      ended: false,
      level: 0,
      boost: this.#source === "midi" ? 1 : null,
      lastHeard: env.now(),
      sound: null,
      silence: null,
      trim: options.trim !== false,
      cancelBleed: !first && options.cancelBleed === true,
      volume: this.#volume,
      louder: null,
      silentBefore: false,
      systemCancel: !first && options.systemCancel === true,
      seam: Math.max(1, Math.round(SEAM_S * rate)),
      fadeIn: options.startOn !== "sound",
      lead: 0,
      movable:
        first && options.startAt === undefined && options.startOn !== "sound",
      firstHeard: null,
      inputPeak: 0,
    };
    if (first) {
      this.#stopSources(ctx.currentTime);
      this.#play = null;
      if (options.bars != null && seconds !== null) {
        recording.bars = options.bars;
        layer.data = new Float32Array(Math.round(seconds * rate));
        recording.endFrame = startFrame + layer.data.length;
      } else {
        recording.free = new Float32Array(
          Math.round(LOOPER_LIMITS.maxSeconds * rate),
        );
      }
    } else {
      // An overdub plays the loop from its start if it was stopped, and lines up with it if it's playing.
      if (!this.#play) {
        this.#startPlaying(startTime, 0);
        recording.startedLoop = true;
        recording.silentBefore = true;
      }
      recording.anchorFrame = Math.round(this.#anchorTime() * rate);
      // Its count-in has the click alone: the loop drops out until the layer begins, then is heard
      // where it would have been (below).
      // `passes: null` records sound on sound until finish() (the pedal's "until I press again").
      recording.endFrame =
        options.passes === null
          ? null
          : startFrame + (options.passes ?? 1) * this.#frames;
      // On a speaker the loop is played louder while the layer records, so it can be heard over the
      // playing (Bryan, 10 and 28 December).
      if (options.louder && options.louder > 1) {
        recording.louder = loudness(
          this.#mixed(),
          rate,
          Math.min(4, options.louder),
        );
        this.#raise(recording.louder, startTime);
      }
      if (
        options.quietFrom !== undefined &&
        startTime > ctx.currentTime + LEAD
      ) {
        const from = env.contextTime(ctx, options.quietFrom);
        this.#quiet(from, startTime);
        recording.silentBefore ||= startTime - from > QUIET_LEAST_S;
      }
    }
    if (options.startOn === "sound") {
      // Begins when the input is first heard (#hearStart); until then nothing is kept and it can't end.
      recording.sound = {
        pressFrame: startFrame,
        ignoreUntil: startFrame + Math.round(SOUND_IGNORE_S * rate),
        deadline: startFrame + Math.round(SOUND_WAIT_S * rate),
        ring: new Float32Array(Math.max(1, Math.round(SOUND_PREROLL_S * rate))),
        quietest: Infinity,
        window: {
          peak: 0,
          filled: 0,
          frames: Math.max(1, Math.round(SOUND_WINDOW_S * rate)),
        },
      };
      recording.startFrame = Number.MAX_SAFE_INTEGER;
      recording.anchorFrame = Number.MAX_SAFE_INTEGER;
      recording.endFrame = null;
      if (options.stopOn === "silence" && recording.free)
        recording.silence = {
          threshold: 0,
          frames: Math.round(
            Math.min(8, Math.max(0.5, options.silenceSeconds ?? SILENCE_S)) *
              rate,
          ),
          lastLoud: 0,
          loudest: 0,
          window: {
            peak: 0,
            filled: 0,
            frames: Math.max(1, Math.round(SOUND_WINDOW_S * rate)),
          },
        };
    }
    this.#recording = recording;
    let mic: MicCapture;
    const hear = (frame: number, samples: Float32Array) =>
      this.#capture(recording, frame, samples);
    try {
      if (this.#source === "midi") {
        mic = await env.openMidi(ctx, hear);
      } else {
        const onEnded = () => {
          if (this.#recording === recording)
            this.#inputLost(recording, MIC_STOPPED);
        };
        const ready = this.#readyMic();
        if (ready && ready.ctx !== ctx) this.stopMonitor();
        this.#armAsking();
        try {
          if (ready && ready === this.#monitor) {
            mic = ready.mic!;
            ready.hear = hear;
            ready.ended = onEnded;
            this.#monitor = null;
          } else
            mic = await env.openMic(ctx, hear, {
              deviceId: this.#deviceId || undefined,
              channel: this.#channel,
              ...(recording.systemCancel ? { systemCancel: true } : {}),
              onEnded,
            });
          this.#permission = "granted";
          if (mic.channels) this.#channels = Math.min(32, mic.channels);
        } finally {
          this.#clearAsking();
        }
      }
    } catch (error) {
      // Undone while the input was opening (and perhaps recording again): nothing left to put back.
      if (this.#recording === recording) {
        this.#recording = null;
        this.#loud();
        this.#lower();
        // The loop as it was: stopped, if this overdub started it.
        if (recording.startedLoop) this.#stopPlaying();
        this.#lengthBefore(recording);
        this.#afterTake();
      }
      if (this.#source === "midi") {
        this.#emit();
        throw error instanceof Error
          ? error
          : new Error("MIDI couldn't be opened.");
      }
      const problem = micProblem(error);
      if (problem.refused) {
        this.#refusedAt = env.now();
        this.#permission = "denied";
      }
      this.#emit();
      throw new Error(problem.text);
    }
    if (this.#disposed || this.#recording !== recording) {
      mic.stop();
      throw new Error(
        interrupts !== this.#interrupts
          ? INTERRUPTED
          : "Recording was stopped.",
      );
    }
    recording.mic = mic;
    recording.lastHeard = env.now();
    recording.delayFrames = Math.round(mic.delay * rate);
    // Opening the microphone changes an iPhone's audio session, which can stop this context: an
    // overdub's loop then went silent and stayed so (1.0 (6)).
    this.#resumeSoon();
    this.#tick();
    return { id: layer.id, startAt: env.wallTime(ctx, startTime) };
  }

  /** Show the reason under the browser's prompt, only when the microphone isn't already allowed. */
  #armAsking() {
    this.#asking = true;
    void microphoneGranted().then((granted) => {
      if (this.#asking && !granted) this.#o.onAsking?.(true);
    });
  }

  #clearAsking() {
    this.#asking = false;
    this.#o.onAsking?.(false);
  }

  async sources(ask: boolean): Promise<LooperSources> {
    if (ask) this.#armAsking();
    try {
      const listed = await this.#o.env.listInputs(ask);
      // A prompt that already succeeded stays granted: the permission query can lag behind the open.
      if (listed.permission === "denied") this.#permission = "denied";
      else if (
        ask ||
        listed.permission === "granted" ||
        this.#permission === "granted"
      )
        this.#permission = "granted";
      else this.#permission = listed.permission;
      this.#emit();
      return {
        permission: this.#permission,
        devices: listed.devices,
        midi: listed.midi,
        source: this.#source,
        deviceId: this.#deviceId,
      };
    } catch (error) {
      const problem = micProblem(error);
      if (problem.refused) this.#permission = "denied";
      this.#emit();
      throw new Error(problem.text);
    } finally {
      if (ask) this.#clearAsking();
    }
  }

  setInput(request: {
    source: "microphone" | "midi";
    deviceId?: string;
    label?: string;
    channel?: number;
  }) {
    if (this.#recording)
      throw new Error("Finish recording before changing the input.");
    const changed =
      request.source !== this.#source ||
      (request.deviceId !== undefined && request.deviceId !== this.#deviceId) ||
      (request.channel !== undefined && request.channel !== this.#channel);
    if (changed) this.stopMonitor();
    if (request.deviceId !== undefined && request.deviceId !== this.#deviceId)
      this.#channels = 0;
    if (request.channel !== undefined) this.#channel = request.channel;
    this.#source = request.source;
    if (request.source === "microphone") {
      if (request.deviceId !== undefined)
        this.#deviceId = request.deviceId.slice(0, 200);
      this.#deviceLabel = (
        request.label?.trim() || (this.#deviceId ? "Audio input" : "Microphone")
      ).slice(0, 120);
    } else {
      this.#deviceId = "";
      this.#deviceLabel = (request.label?.trim() || "MIDI keyboard").slice(
        0,
        120,
      );
    }
    this.#emit();
  }

  /**
   * Check the input: open it and report its level, without recording, so the musician can set the
   * interface's gain before the first layer. Stops on monitor(false), a recording, or after a minute.
   */
  async monitor(): Promise<void> {
    if (this.#recording)
      throw new Error(
        "Already recording: the level is shown while you record.",
      );
    if (this.#source !== "microphone")
      throw new Error(
        "Choose a microphone or audio interface to check its level.",
      );
    const { env } = this.#o;
    if (env.now() - this.#refusedAt < REFUSED_PAUSE_MS)
      throw new Error(
        `The microphone was refused a moment ago. ${micBlockedText()}`,
      );
    // A check that has been on for a while opens its microphone anew now: a recording can't take over an old
    // one, and opening another under the count-in would change an iPhone's audio in the middle of the clicks.
    if (this.#monitor?.mic && !this.#readyMic()) this.stopMonitor();
    if (this.#monitor) {
      this.#monitor.startedAt = env.now();
      return;
    }
    const monitor: Monitor = {
      mic: null,
      ctx: null,
      startedAt: env.now(),
      openedAt: 0,
      level: 0,
      hear: (_frame, samples) => {
        if (this.#monitor !== monitor) return;
        let sum = 0;
        for (let i = 0; i < samples.length; i++)
          sum += samples[i]! * samples[i]!;
        monitor.level = Math.min(
          1,
          Math.sqrt(sum / Math.max(1, samples.length)) * 4,
        );
      },
      ended: () => {
        if (this.#monitor === monitor) this.stopMonitor();
      },
    };
    this.#monitor = monitor;
    let ctx: LooperContext;
    try {
      ctx = await this.#context();
    } catch (error) {
      // The next press tries again: this check never opened.
      if (this.#monitor === monitor) this.#monitor = null;
      throw error;
    }
    let mic: MicCapture;
    this.#armAsking();
    try {
      mic = await env.openMic(
        ctx,
        (frame, samples) => monitor.hear(frame, samples),
        {
          deviceId: this.#deviceId || undefined,
          channel: this.#channel,
          onEnded: () => monitor.ended(),
        },
      );
      this.#permission = "granted";
      if (mic.channels) this.#channels = Math.min(32, mic.channels);
    } catch (error) {
      if (this.#monitor === monitor) this.#monitor = null;
      const problem = micProblem(error);
      if (problem.refused) {
        this.#refusedAt = env.now();
        this.#permission = "denied";
      }
      this.#emit();
      throw new Error(problem.text);
    } finally {
      this.#clearAsking();
    }
    if (this.#disposed || this.#monitor !== monitor) {
      mic.stop();
      return;
    }
    monitor.mic = mic;
    monitor.ctx = ctx;
    monitor.openedAt = env.now();
    // As in record(): opening the microphone can stop this context on an iPhone.
    this.#resumeSoon();
    this.#tick();
  }

  /**
   * The input check whose open microphone a recording can take over: opened a moment ago, so its delay
   * (worked out as it opened, for the speakers or headphones then in use) still holds.
   */
  #readyMic() {
    const monitor = this.#monitor;
    return monitor?.mic &&
      this.#source === "microphone" &&
      this.#o.env.now() - monitor.openedAt < READY_MIC_MS
      ? monitor
      : null;
  }

  /** Stop checking the input (nothing happens if it wasn't). */
  stopMonitor() {
    const monitor = this.#monitor;
    if (!monitor) return;
    this.#monitor = null;
    monitor.mic?.stop();
    this.#emit();
  }

  /** Add an audio file as a layer. Null when the musician cancels the picker. */
  async loadFile(): Promise<{
    id: string;
    trimmed: boolean;
    cut: boolean;
  } | null> {
    const check = () => {
      if (this.#recording)
        throw new Error("Finish the recording before adding a file.");
      if (this.#layers.length >= LOOPER_LIMITS.maxLayers)
        throw new Error(
          `A loop holds ${LOOPER_LIMITS.maxLayers} layers. Undo or delete one first.`,
        );
      if (this.#layers.length && (this.#speed !== 1 || this.#reverse))
        throw new Error("Add a file at normal speed, forwards.");
    };
    check();
    // Woken in the press: Safari won't start a context made once the file has been chosen and read.
    void this.#context().catch(() => {});
    const picked = await this.#o.env.pickFile();
    if (!picked) return null;
    if (
      !Number.isFinite(picked.sampleRate) ||
      picked.sampleRate <= 0 ||
      !picked.samples.length
    ) {
      throw new Error(
        "That file couldn't be read as audio. Try WAV, MP3, M4A or OGG.",
      );
    }
    const ctx = await this.#context();
    const maxFrames = Math.round(LOOPER_LIMITS.maxSeconds * ctx.sampleRate);
    const samples = resampleMono(
      picked.samples,
      picked.sampleRate,
      ctx.sampleRate,
      maxFrames,
    );
    if (samples.length / ctx.sampleRate < LOOPER_LIMITS.minSeconds)
      throw new Error("That file is too short to loop.");
    const trimmed =
      picked.samples.length / picked.sampleRate >
      LOOPER_LIMITS.maxSeconds + 0.05;
    // A recording, a layer or another speed may have begun while the file was chosen and read.
    check();
    this.#dropAside();
    // With every layer undone, the file sets a new loop's length.
    if (!this.#layers.length) this.#reset();
    const cut = this.#frames > 0 && samples.length > this.#frames;
    const data = this.#frames
      ? fitToLoop(samples, this.#frames, Math.round(SEAM_S * ctx.sampleRate))
      : samples;
    const layer = this.#newLayer(0);
    layer.data = data;
    layer.peak = data.reduce(
      (peak, sample) => Math.max(peak, Math.abs(sample)),
      0,
    );
    if (!this.#frames) this.#setLength(data.length, null, null, null);
    this.#layers.push(layer);
    this.#renumber();
    for (const undone of this.#redo) this.#release(undone);
    this.#redo = [];
    if (!this.#play) this.#startPlaying(ctx.currentTime + LEAD, 0);
    else this.#startSource(layer, ctx.currentTime + LEAD);
    this.#emit({ finished: this.#summary(layer) });
    return { id: layer.id, trimmed, cut };
  }

  /**
   * End the recording now (as heard) and keep playing: closes a free loop. `at` (wall-clock ms): when
   * the musician pressed, if that was within the last half second (on a busy phone the message lands
   * 50–150 ms after the finger).
   */
  finish(stopAfter = false, at?: number) {
    const recording = this.#recording;
    const ctx = this.#ctx;
    // Pressed while the sound was still waking: that recording never begins.
    if (!recording && this.#starting) this.#stops += 1;
    if (!recording || !ctx) return;
    // Its input is still opening, so nothing was played into it: it would record for this long after Stop.
    if (recording.mic === null) {
      this.#abandon(recording, "Recording was stopped before it began.");
      return;
    }
    const rate = ctx.sampleRate;
    recording.stopAfter ||= stopAfter;
    const now = this.#o.env.now();
    const told = at !== undefined && at <= now && at >= now - PRESS_WINDOW_MS;
    // A tool's time is the moment it heard (lab.clock.inputTime), headphones and all. "Now" is only what the
    // browser reports: less the rest, to be in step with the samples.
    const heard = Math.round(
      (this.#o.env.contextTime(ctx, told ? at : now) -
        (told ? 0 : (recording.mic?.extra ?? 0))) *
        rate,
    );
    if (heard <= recording.startFrame) {
      this.#abandon(
        recording,
        recording.sound
          ? "Nothing was heard yet, so nothing was recorded."
          : "Recording was stopped before it began.",
      );
      return;
    }
    if (recording.free) {
      const pressedAt = heard;
      let frames = this.#playedFrames(recording, heard - recording.startFrame);
      // Pressed on the next downbeat: the loop is as long as from the first note to the press, so the moment
      // kept from before that note plays at the loop's end instead of making it longer.
      if (recording.startFrame + frames === pressedAt)
        frames = Math.max(
          Math.min(frames, Math.ceil(LOOPER_LIMITS.minSeconds * rate)),
          frames - recording.lead,
        );
      this.#closeFree(recording, frames);
      return;
    }
    recording.ended = true;
    if (recording.endFrame === null || heard < recording.endFrame)
      recording.endFrame = heard;
    if (recording.stopAfter) this.#stopPlaying();
  }

  /**
   * A free loop closed by a press, with no tempo to round to: the quiet between the last note and
   * the press isn't part of the loop, nor the quiet before the first note when the layer began at
   * the press (Bryan, 11 December: "trim the relative silence on either side"). Returns the loop's
   * length in frames, having moved its start if the front was cut. Anything unsure, a loop rounded
   * to beats or bars, or the trim switched off: `frames`, as pressed.
   */
  #playedFrames(recording: Recording, frames: number): number {
    const rate = this.#rate();
    const free = recording.free;
    const unrounded = recording.quantize === "none" || !recording.bpm;
    if (!free || !recording.trim || !unrounded) return frames;
    // Only what has arrived can be judged (the last moments before the press are still on their way).
    const captured = Math.min(
      frames,
      free.length,
      recording.heardUpTo - recording.startFrame,
    );
    const least = Math.ceil(LOOPER_LIMITS.minSeconds * rate);
    if (!(captured > least)) return frames;
    const gate = {
      preroll: FREE_PREROLL_S,
      tail: SILENCE_TAIL_S,
      byPeak: true,
      minOfPeak: FREE_END_MIN_OF_PEAK,
    };
    const span = playingSpan(free.subarray(0, captured), rate, gate);
    if (!span) return frames;
    let end = frames;
    // The end: only when the ring was heard out (the span stops short of what has arrived) and the
    // press came more than a tenth of a second after it.
    if (span.end < captured && frames - span.end > FREE_END_SLACK_S * rate)
      end = span.end;
    else {
      // The tap on the pedal heard just before the press: judge the end without its last moment, and
      // cut only when a clear quiet came before it (a note begun after a rest and held to the press
      // stays).
      const before = Math.min(captured, frames - Math.round(FREE_TAP_S * rate));
      const quiet = Math.round(FREE_TAP_QUIET_S * rate);
      const ring = Math.round(SILENCE_TAIL_S * rate);
      const early =
        before > least
          ? playingSpan(free.subarray(0, before), rate, gate)
          : null;
      if (early && early.end - ring + quiet <= before) end = early.end;
    }
    // The start: not for a layer begun on its first note, which already starts there.
    const start = recording.fadeIn ? span.start : 0;
    if (end - start < least || (start === 0 && end === frames)) return frames;
    if (start > 0) {
      free.copyWithin(0, start, Math.max(captured, end));
      recording.startFrame += start;
      recording.anchorFrame += start;
      recording.lead = Math.round(FREE_PREROLL_S * rate);
    }
    recording.layer.trimmed = true;
    return end - start;
  }

  #closeFree(recording: Recording, frames: number) {
    const ctx = this.#ctx!;
    const rate = ctx.sampleRate;
    if (frames / rate < LOOPER_LIMITS.minSeconds) {
      this.#abandon(recording, "The loop was too short to keep.");
      return;
    }
    const length = quantizeLoopLength(frames / rate, {
      bpm: recording.bpm,
      beatsPerBar: recording.beatsPerBar,
      quantize: recording.quantize,
    });
    const n = Math.round(length.seconds * rate);
    const free = recording.free!;
    const data = new Float32Array(n);
    data.set(free.subarray(0, n));
    // The seam (SEAM_S), for what is already in: the start fades in, and what was heard just past
    // the end fades out onto the start. #capture does the same for the frames still to come.
    const seam = Math.min(recording.seam, n);
    if (recording.fadeIn)
      for (let i = 0; i < seam; i++)
        data[i] = data[i]! * Math.sin((i / recording.seam) * QUARTER);
    const captured = Math.min(
      free.length,
      recording.heardUpTo - recording.startFrame,
    );
    for (let i = n; i < n + recording.seam && i < captured; i++)
      data[(i - n) % n] =
        data[(i - n) % n]! +
        free[i]! * Math.cos(((i - n + 1) / recording.seam) * QUARTER);
    recording.layer.data = data;
    recording.free = null;
    this.#settleBoost(recording);
    recording.bars = length.bars;
    recording.endFrame = recording.startFrame + n;
    recording.ended = true;
    this.#setLength(n, length.bars, recording.bpm, recording.beatsPerBar);
    if (!recording.stopAfter) {
      // The loop comes round at the recording's end; when that has already passed, join it where it is now.
      const end = recording.endFrame / rate;
      const at = Math.max(end, ctx.currentTime + LEAD);
      this.#startPlaying(
        at,
        mod(Math.round((at - recording.startFrame / rate) * rate), n),
        [recording.layer],
      );
      recording.previewed = true;
    }
    this.#emit();
  }

  /**
   * Waiting for sound: keep the last few milliseconds of input until a sample is loud enough, then
   * begin the layer just before it (copying in what was kept). False while still waiting.
   */
  #hearStart(
    recording: Recording,
    from: number,
    samples: Float32Array,
  ): boolean {
    const sound = recording.sound!;
    const ring = sound.ring;
    for (let i = 0; i < samples.length; i++) {
      const frame = from + i;
      if (frame < sound.pressFrame) continue;
      const sample = samples[i]!;
      if (frame < sound.ignoreUntil || recording.silence) {
        // Measure the room: the quietest 10 ms (a key's click is louder, and short). To stop on
        // silence it carries on all through the wait, the baseline that silence is judged by.
        const w = sound.window;
        w.peak = Math.max(w.peak, Math.abs(sample));
        if (++w.filled >= w.frames) {
          sound.quietest = Math.min(sound.quietest, w.peak);
          w.peak = 0;
          w.filled = 0;
        }
      }
      if (
        frame >= sound.ignoreUntil &&
        Math.abs(sample) >= soundThreshold(sound.quietest)
      ) {
        const start = Math.max(sound.pressFrame, frame - ring.length);
        if (recording.silence) {
          recording.silence.threshold = soundThreshold(sound.quietest);
          recording.silence.lastLoud = frame;
        }
        recording.sound = null;
        recording.startFrame = start;
        recording.lead = frame - start;
        recording.anchorFrame = start;
        const target = recording.free ?? recording.layer.data;
        if (!recording.free)
          recording.endFrame = start + recording.layer.data.length;
        // Frames before this block come from the ring; the rest of the block is kept as usual.
        for (let f = start; f < Math.min(from, frame); f++)
          target[f - start] = ring[f % ring.length]!;
        this.#emit();
        return true;
      }
      ring[frame % ring.length] = sample;
    }
    return false;
  }

  #capture(recording: Recording, frame: number, samples: Float32Array) {
    if (this.#recording !== recording) return;
    recording.lastHeard = this.#o.env.now();
    const from = frame - recording.delayFrames;
    if (recording.firstHeard === null) this.#firstHeard(recording, from);
    if (recording.sound && !this.#hearStart(recording, from, samples)) {
      let peak = 0;
      for (let i = 0; i < samples.length; i++)
        peak += samples[i]! * samples[i]!;
      recording.level = Math.min(
        1,
        Math.sqrt(peak / Math.max(1, samples.length)) * 4,
      );
      recording.heardUpTo = from + samples.length;
      return;
    }
    let sum = 0;
    const boost = recording.boost ?? 1;
    for (let i = 0; i < samples.length; i++) {
      const heard = from + i;
      const raw = samples[i]!;
      sum += raw * raw;
      let sample = raw * boost;
      if (heard < recording.startFrame) continue;
      if (recording.endFrame !== null && heard >= recording.endFrame) {
        // Just past the end: faded out and added at its place in the loop (the seam).
        const past = heard - recording.endFrame;
        const data = recording.layer.data;
        if (past < recording.seam && data.length) {
          const index = mod(heard - recording.anchorFrame, data.length);
          data[index] =
            data[index]! +
            sample * Math.cos(((past + 1) / recording.seam) * QUARTER);
        }
        continue;
      }
      if (Math.abs(raw) > recording.inputPeak)
        recording.inputPeak = Math.abs(raw);
      if (recording.free) {
        // Kept raw until the loop closes (#closeFree fades what is in by then).
        const index = heard - recording.startFrame;
        if (index < recording.free.length) recording.free[index] = sample;
        const quiet = recording.silence;
        if (quiet) {
          const w = quiet.window;
          w.peak = Math.max(w.peak, Math.abs(raw));
          if (++w.filled >= w.frames) {
            quiet.loudest = Math.max(quiet.loudest, w.peak);
            if (w.peak >= Math.max(quiet.threshold, quiet.loudest * 0.1))
              quiet.lastLoud = heard + 1;
            w.peak = 0;
            w.filled = 0;
          }
        }
      } else {
        const into = heard - recording.startFrame;
        if (recording.fadeIn && into < recording.seam)
          sample *= Math.sin((into / recording.seam) * QUARTER);
        if (recording.first) {
          recording.layer.data[into] = sample;
          continue;
        }
        const index = mod(
          heard - recording.anchorFrame,
          recording.layer.data.length,
        );
        recording.layer.data[index] = recording.layer.data[index]! + sample;
      }
    }
    recording.level = Math.min(
      1,
      Math.sqrt(sum / Math.max(1, samples.length)) * 4,
    );
    recording.heardUpTo = from + samples.length;
    // Stop on silence: quiet long enough after something was played closes the loop just after the
    // last note's ring.
    const quiet = recording.silence;
    if (
      quiet &&
      recording.free &&
      !recording.sound &&
      recording.heardUpTo - quiet.lastLoud >= quiet.frames &&
      quiet.lastLoud - recording.startFrame >= SILENCE_MIN_S * this.#rate()
    ) {
      const rate = this.#rate();
      const played =
        quiet.lastLoud +
        Math.round(SILENCE_TAIL_S * rate) -
        recording.startFrame;
      // Rounded to the beat or bar, leaning short by a quarter of one: a last note left ringing
      // isn't another bar. The loop already came round while the silence was heard, so it joins
      // where it is now (#closeFree), and is kept on the next tick: its samples are all in.
      const mode = recording.quantize ?? (recording.bpm ? "beat" : "none");
      const unit =
        mode === "none" || !recording.bpm
          ? 0
          : (60 / recording.bpm) *
            (mode === "bar" ? (recording.beatsPerBar ?? 4) : 1) *
            rate;
      this.#closeFree(
        recording,
        Math.min(
          recording.free.length,
          Math.max(Math.round(unit * 0.75), played - Math.round(unit / 4)),
        ),
      );
    }
  }

  #rate() {
    return this.#ctx?.sampleRate ?? this.#layersRate() ?? 48_000;
  }

  /** The rate of the layers there are, or that can still come back; undefined with none. They outlive a context. */
  #layersRate(): number | undefined {
    const layer =
      this.#layers[0] ??
      this.#redo[0] ??
      this.#aside?.layers[0] ??
      this.#recording?.layer;
    return layer?.rate;
  }

  /**
   * The input's first block (A4): an iPhone can take a few hundred ms to open the microphone, and
   * whatever was played before it delivers is lost. A first layer with no start given begins there
   * instead (start, anchor and a bar loop's end move together); a take whose place was set keeps it,
   * and its summary says how late the microphone was (more than 20 ms).
   */
  #firstHeard(recording: Recording, from: number) {
    recording.firstHeard = from;
    if (recording.sound || from <= recording.startFrame) return;
    if (recording.movable) {
      const by = from - recording.startFrame;
      recording.startFrame = from;
      recording.anchorFrame = from;
      if (recording.endFrame !== null) recording.endFrame += by;
      this.#emit();
      return;
    }
    const late = (from - recording.startFrame) / this.#rate();
    if (late > LATE_S)
      recording.layer.lateSeconds = Math.round(late * 100) / 100;
  }

  /** Called on every tick while recording: preview the layer before it ends, keep it once every sample is in. */
  #progress(recording: Recording) {
    const ctx = this.#ctx!;
    const rate = ctx.sampleRate;
    if (recording.sound) {
      if (recording.heardUpTo >= recording.sound.deadline)
        this.#abandon(
          recording,
          `Nothing was heard for ${SOUND_WAIT_S} seconds, so recording stopped. Check the input's level, then try again.`,
        );
      return;
    }
    if (recording.free) {
      const recorded = recording.heardUpTo - recording.startFrame;
      if (recorded >= recording.free.length) {
        this.#closeFree(recording, recording.free.length);
        this.#emit({
          stopped: `The loop reached ${LOOPER_LIMITS.maxSeconds} seconds and closed.`,
        });
      }
      return;
    }
    if (recording.endFrame === null) return;
    const end = recording.endFrame / rate;
    if (
      !recording.previewed &&
      !recording.stopAfter &&
      ctx.currentTime >= end - PREVIEW_AHEAD
    ) {
      recording.previewed = true;
      this.#settleBoost(recording);
      if (recording.first) {
        this.#setLength(
          recording.layer.data.length,
          recording.bars,
          recording.bpm,
          recording.beatsPerBar,
        );
        this.#startPlaying(
          Math.max(end, ctx.currentTime + LEAD),
          mod(
            Math.round(
              (Math.max(end, ctx.currentTime + LEAD) -
                recording.startFrame / rate) *
                rate,
            ),
            this.#frames,
          ),
          [recording.layer],
        );
      } else if (this.#play) {
        this.#startSource(
          recording.layer,
          Math.max(end, ctx.currentTime + LEAD),
          true,
        );
      }
    }
    // Kept once the seam's fade-out (the frames just past the end) is in too.
    const timedOut = ctx.currentTime > end + recording.delayFrames / rate + 1.5;
    if (recording.heardUpTo >= recording.endFrame + recording.seam || timedOut)
      this.#keepLayer(recording);
  }

  /** Decide a quiet microphone layer's make-up gain from what's in, and apply it to that. */
  #settleBoost(recording: Recording) {
    if (recording.boost !== null) return;
    const gain = makeupGain(peakOf(recording.layer.data));
    applyGain(recording.layer.data, gain);
    recording.boost = gain;
  }

  /**
   * Clean a take as it is kept (looper-dsp.ts): the loop's bleed out of an overdub, which is then moved
   * into time with where the loop was heard, and silence before the first note and after the last. Each is
   * left out when it isn't sure; neither changes the take's length. In the browser it runs in
   * a worker and the cleaned take replaces the one playing when it's ready (a moment later).
   */
  #clean(recording: Recording) {
    const layer = recording.layer;
    if (this.#source === "midi") return;
    // The part of the loop recorded: all of it, less (the pedal ended it early) or more (sound on sound).
    const heard = {
      start: mod(recording.startFrame - recording.anchorFrame, this.#frames),
      length: (recording.endFrame ?? 0) - recording.startFrame,
      silentBefore: recording.silentBefore,
      seam: recording.seam,
    };
    let reference: Float32Array | null = null;
    if (
      recording.cancelBleed &&
      !recording.first &&
      heard.length > this.#rate() * BLEED_LEAST_S
    ) {
      reference = speakerFeed(
        this.#mixed(),
        recording.volume,
        recording.louder,
      );
      // Kept for checking (save's `check`): the take as recorded, and that.
      this.#check = {
        take: layer.data.slice(),
        reference,
        rate: this.#rate(),
      };
    }
    if (!reference && !recording.trim) return;
    const job: CleanJob = {
      take: layer.data,
      rate: this.#rate(),
      reference,
      heard,
      trim: recording.trim,
    };
    const { env } = this.#o;
    const system = recording.systemCancel;
    if (!env.clean) {
      this.#cleaned(layer, cleanTake(job), system);
      return;
    }
    const sent = layer.data;
    void env
      .clean({ ...job, take: sent.slice() })
      .then((answer) => {
        if (!answer) return;
        const swap = () => {
          // Gone or replaced meanwhile: nothing to swap. Undone or aside, it is cleaned for when it comes back.
          const heard = this.#layers.includes(layer);
          const waiting =
            this.#redo.includes(layer) || this.#aside?.layers.includes(layer);
          if (layer.data !== sent || !(heard || waiting)) return;
          this.#cleaned(layer, answer, system);
          layer.peak = peakOf(layer.data);
          layer.forward = null;
          layer.reversed = null;
          if (heard && this.#play && this.#ctx)
            this.#startSource(layer, this.#ctx.currentTime + LEAD);
          // Not "finished" again: the layer's summary in state.layers carries what was cleaned.
          this.#emit();
        };
        // The next overdub is already recording: its take has this layer as it sounds now, so it keeps
        // sounding so until that take is over, or what is taken out of it wouldn't be what was played.
        const next = this.#recording;
        const now = this.#ctx?.currentTime ?? 0;
        if (next && (now + 2 * LEAD) * this.#rate() > next.startFrame)
          this.#swaps.push(swap);
        else swap();
      })
      .catch(() => {});
  }

  /** A take is over: swap in the layers cleaned while it recorded, and see where the sound goes now. */
  #afterTake() {
    if (this.#outputChanged) this.#lookUpRoute();
    this.#outputChanged = false;
    for (const swap of this.#swaps.splice(0)) swap();
  }

  /** One pass of the layers that are heard, at their volumes. */
  #mixed(): Float32Array {
    const mix = new Float32Array(this.#frames);
    for (const { data, muted, volume } of this.#layers) {
      if (muted || !volume) continue;
      for (let i = 0; i < mix.length && i < data.length; i++)
        mix[i] = mix[i]! + data[i]! * volume;
    }
    return mix;
  }

  #cleaned(layer: Layer, answer: CleanAnswer, systemCancel: boolean) {
    layer.data = answer.data;
    if (answer.trimmed) layer.trimmed = true;
    if (answer.bleedDb !== undefined) layer.bleedDb = answer.bleedDb;
    if (answer.bleed) {
      layer.bleed = {
        ...answer.bleed,
        ...(systemCancel ? { systemCancel: true } : {}),
      };
      // Quietly, for checking on a phone through Web Inspector.
      console.info(`[looper] layer ${layer.number} bleed`, layer.bleed);
      noteLooper("loop taken out", { ...layer.bleed });
    }
  }

  #keepLayer(recording: Recording) {
    const ctx = this.#ctx!;
    recording.mic?.stop();
    this.#recording = null;
    const layer = recording.layer;
    this.#lower();
    this.#cutShort(recording);
    // How loud the input really was, before make-up gain: the pedal says when it was almost silent
    // or reached full level. MIDI is rendered at its level, so it has none.
    if (this.#source === "microphone") layer.inputPeak = recording.inputPeak;
    if (recording.boost === null) this.#settleBoost(recording);
    else if (recording.boost > 1) {
      // The last moment was louder than what came before: bring it down to the target (never
      // below the level it was played at), so the layer can't clip.
      const peak = peakOf(layer.data);
      if (peak > MAKEUP_TARGET * 1.001)
        applyGain(
          layer.data,
          Math.max(1 / recording.boost, MAKEUP_TARGET / peak),
        );
    }
    this.#clean(recording);
    layer.peak = peakOf(layer.data);
    layer.forward = null;
    layer.reversed = null;
    if (recording.first)
      this.#setLength(
        layer.data.length,
        recording.bars,
        recording.bpm,
        recording.beatsPerBar,
      );
    this.#layers.push(layer);
    this.#renumber();
    for (const undone of this.#redo) this.#release(undone);
    this.#redo = [];
    if (recording.first && !this.#play && !recording.stopAfter) {
      this.#startPlaying(
        ctx.currentTime + LEAD,
        mod(
          Math.round((ctx.currentTime + LEAD) * ctx.sampleRate) -
            recording.startFrame,
          this.#frames,
        ),
      );
    } else if (this.#play) {
      // The finished layer takes over from its preview where they are identical, so the swap can't be heard.
      this.#startSource(layer, ctx.currentTime + LEAD);
    }
    this.#emit({ finished: this.#summary(layer) });
    this.#afterTake();
  }

  /** Its last samples never came: the layer ends with those that did, faded out, or the cut ticks. */
  #cutShort(recording: Recording) {
    const { startFrame, heardUpTo, endFrame, seam } = recording;
    const data = recording.layer.data;
    const heard = heardUpTo - startFrame;
    if (endFrame === null || heard <= 0 || heardUpTo >= endFrame) return;
    recording.endFrame = heardUpTo;
    // Sound on sound past its first pass: a fade here would dip the passes before it too.
    if (heard > data.length) return;
    for (let i = 0; i < Math.min(seam, heard); i++) {
      const index = mod(heardUpTo - 1 - i - recording.anchorFrame, data.length);
      data[index] = data[index]! * Math.sin((i / seam) * QUARTER);
    }
  }

  /**
   * The input went (its track ended, it fell silent, the app left the screen). A layer that had ended was
   * only waiting for its last samples: it is kept without them, as Stop and a phone call promise. One still
   * being played is dropped, for `reason`, and so is one whose microphone died long before its set end.
   */
  #inputLost(recording: Recording, reason: string) {
    const { endFrame, heardUpTo, startFrame, delayFrames } = recording;
    const rate = this.#rate();
    const over =
      recording.ended ||
      (endFrame !== null &&
        (this.#ctx?.currentTime ?? 0) * rate >= endFrame &&
        endFrame - heardUpTo <= delayFrames + LAST_SAMPLES_S * rate);
    if (!over || heardUpTo <= startFrame) {
      this.#abandon(recording, reason);
      return;
    }
    // A loop that stands still (after a call, or before its first pass) doesn't start by itself.
    if (!this.#play) recording.stopAfter = true;
    this.#keepLayer(recording);
  }

  #abandon(recording: Recording, reason: string) {
    recording.mic?.stop();
    this.#recording = null;
    this.#loud();
    this.#lower();
    this.#fadeOut(recording.layer);
    this.#release(recording.layer);
    // An overdub from a stopped loop, cancelled before it began: the loop stays stopped, as it was.
    const ctx = this.#ctx;
    const before =
      ctx !== null && ctx.currentTime < recording.startFrame / ctx.sampleRate;
    if (!this.#layers.length || (recording.startedLoop && before))
      this.#stopPlaying();
    this.#lengthBefore(recording);
    this.#emit({ stopped: reason });
    this.#afterTake();
  }

  /** A first layer that came to nothing leaves no length, or the undone loop's (its layers can come back). */
  #lengthBefore({ undone }: Recording) {
    if (this.#layers.length) return;
    this.#reset();
    if (!undone) return;
    this.#setLength(undone.frames, undone.bars, undone.bpm, undone.beatsPerBar);
    this.#speed = undone.speed;
    this.#reverse = undone.reverse;
  }

  // ---------- playing ----------

  /** Play from the loop's start, or `from` seconds into it (after a pause). */
  async play(startAt?: number, from = 0) {
    if (!this.#frames || !this.#layers.length)
      throw new Error("There's no loop to play yet. Record a layer first.");
    const ctx = await this.#context();
    const now = this.#o.env.now();
    const at = Math.min(
      now + LOOPER_LIMITS.maxLeadMs,
      Math.max(now, startAt ?? now),
    );
    // Asked to start with a click that has begun already (a slow message, or sound that had to wake): the
    // loop starts as far in as the click is.
    const asked = this.#o.env.contextTime(ctx, startAt ?? at);
    const time = Math.max(
      ctx.currentTime + LEAD,
      this.#o.env.contextTime(ctx, at),
    );
    const late = startAt === undefined ? 0 : time - asked;
    const missed = late < LATE_MOST_S ? late * this.#speed : 0;
    const offset = mod(
      Math.round((from + missed) * ctx.sampleRate),
      this.#frames,
    );
    this.#startPlaying(time, this.#reverse ? this.#frames - offset : offset);
    this.#tick();
  }

  /**
   * The phone took the sound (a call, Siri, an alarm: ToolFrame). Everything stops as for Stop, and a
   * recording that hasn't begun yet is dropped, also one still opening its microphone or waiting to hear
   * the first note: it never starts by itself afterwards. TestFlight 1.0.2 (42): the interruption came
   * while the first layer's microphone was still opening, the app's state still said "empty", nothing
   * was stopped, and the layer began a few seconds later when Bryan played. True when anything was
   * recording, waiting to or playing.
   */
  interrupt(): boolean {
    const busy =
      this.#recording !== null || this.#starting > 0 || this.#play !== null;
    this.#interrupts += 1;
    const recording = this.#recording;
    const ctx = this.#ctx;
    if (
      recording &&
      (recording.mic === null ||
        recording.sound !== null ||
        ctx === null ||
        ctx.currentTime < recording.startFrame / ctx.sampleRate)
    )
      this.#abandon(recording, INTERRUPTED);
    this.stop();
    return busy;
  }

  /** Stop playing; a recording in progress ends now and is kept. */
  stop() {
    this.#loud();
    if (this.#recording || this.#starting) this.finish(true);
    this.#stopPlaying();
    this.#emit();
  }

  #stopPlaying() {
    const ctx = this.#ctx;
    if (!ctx) return;
    this.#stopSources(ctx.currentTime);
    if (this.#recording) this.#fadeOut(this.#recording.layer);
    this.#play = null;
  }

  #startPlaying(time: number, pos: number, extra: Layer[] = []) {
    this.#stopSources(time);
    this.#play = { time, pos: mod(pos, this.#frames), travel: 0 };
    for (const layer of [...this.#layers, ...extra])
      this.#startSource(layer, time, extra.includes(layer));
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
    // A loop still to begin (an overdub's count-in): not before it does.
    time = Math.max(time, this.#play.time);
    if (preview || !layer.forward) layer.forward = this.#buffer(layer.data);
    if (this.#reverse && (preview || !layer.reversed))
      layer.reversed = this.#buffer(layer.data.slice().reverse());
    const buffer = this.#reverse ? layer.reversed! : layer.forward;
    const position = this.#position(time);
    const offset = this.#reverse
      ? mod(this.#frames - position, this.#frames)
      : position;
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
    for (const layer of [...this.#layers, ...this.#redo])
      this.#fadeOut(layer, time);
  }

  /** Stop a layer's sound at `time` (now, when left out), with a quick fade. Its next start gets a gain of its own. */
  #fadeOut(layer: Layer, time = this.#ctx?.currentTime ?? 0) {
    const { source, gain } = layer;
    if (!source) return;
    layer.source = null;
    layer.gain = null;
    gain?.gain.setTargetAtTime(0, time, STOP_FADE_S / 5);
    source.onended = () => gain?.disconnect();
    source.stop(time + STOP_FADE_S);
  }

  #buffer(data: Float32Array) {
    const ctx = this.#ctx!;
    const buffer = ctx.createBuffer(
      1,
      Math.max(1, data.length),
      ctx.sampleRate,
    );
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
    if (this.#recording && ((options.speed ?? 1) !== 1 || options.reverse))
      throw new Error(
        "Finish recording before changing the speed or direction.",
      );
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
    return (
      play.travel +
      Math.max(0, time - play.time) * this.#ctx!.sampleRate * this.#speed
    );
  }

  // ---------- layers ----------

  setLayer(id: string, change: { muted?: boolean; volume?: number }) {
    const layer = this.#find(id);
    if (change.muted !== undefined) layer.muted = change.muted;
    if (change.volume !== undefined) layer.volume = change.volume;
    const ctx = this.#ctx;
    if (layer.gain && ctx)
      layer.gain.gain.setTargetAtTime(
        layer.muted ? 0 : layer.volume,
        ctx.currentTime,
        0.01,
      );
    this.#emit();
  }

  remove(id: string) {
    if (this.#recording)
      throw new Error("Finish recording before deleting a layer.");
    const layer = this.#find(id);
    this.#setAside([layer], layer.number);
    this.#afterRemoving();
    this.#offerAside();
  }

  undo() {
    if (this.#recording) {
      // Undo while recording throws the recording away, as on a pedal.
      this.#abandon(this.#recording, "The layer being recorded was undone.");
      return;
    }
    const layer = this.#layers.pop();
    if (!layer) return;
    this.#redoPlays = this.#play !== null;
    this.#fadeOut(layer);
    this.#redo.push(layer);
    this.#afterRemoving();
  }

  redo() {
    if (this.#recording)
      throw new Error("Finish recording before redoing a layer.");
    const layer = this.#redo.pop();
    if (!layer) return;
    this.#layers.push(layer);
    this.#renumber();
    const ctx = this.#ctx;
    if (ctx && this.#play) this.#startSource(layer, ctx.currentTime + LEAD);
    else if (ctx && this.#layers.length === 1 && this.#redoPlays)
      this.#startPlaying(ctx.currentTime + LEAD, 0);
    this.#emit();
  }

  /** The tool's own Clear: an empty loop, nothing to redo. Its layers are aside for the Undo message (onAside). */
  clear() {
    this.#loud();
    this.#check = null;
    const recording = this.#recording;
    if (recording) {
      recording.mic?.stop();
      this.#fadeOut(recording.layer);
      this.#release(recording.layer);
      this.#recording = null;
      this.#lower();
    }
    if (this.#layers.length) this.#setAside(this.#layers, null);
    this.#stopPlaying();
    for (const layer of this.#redo) this.#release(layer);
    this.#redo = [];
    this.#reset();
    this.#emit();
    if (recording) this.#afterTake();
    this.#offerAside();
  }

  /** Take `layers` out of the loop, keeping their sound and place where the app offers them back. */
  #setAside(layers: readonly Layer[], number: number | null) {
    this.#dropAside();
    const at = this.#layers.indexOf(layers[0]!);
    this.#layers = this.#layers.filter((layer) => !layers.includes(layer));
    for (const layer of layers) {
      this.#fadeOut(layer);
      this.#release(layer);
    }
    if (!this.#o.onAside) return;
    this.#aside = {
      offer: { layer: number },
      layers: [...layers],
      at,
      frames: this.#frames,
      bars: this.#bars,
      bpm: this.#bpm,
      beatsPerBar: this.#beatsPerBar,
      speed: this.#speed,
      reverse: this.#reverse,
      playing: this.#play !== null,
    };
  }

  #offerAside() {
    if (this.#aside) this.#o.onAside?.(this.#aside.offer);
  }

  /** What is aside can't come back any more: its sound is let go, and the app told. */
  #dropAside() {
    if (!this.#aside) return;
    this.#aside = null;
    this.#o.onAside?.(null);
  }

  /** The Undo message for `offer` went: let its sound go. */
  releaseAside(offer: LooperAside) {
    if (this.#aside?.offer === offer) this.#aside = null;
  }

  /** Put back what the tool cleared or deleted, where it was, playing if it was. False when it can't be. */
  restoreAside(offer: LooperAside): boolean {
    const aside = this.#aside;
    if (
      aside?.offer !== offer ||
      this.#recording ||
      this.#layers.length + aside.layers.length > LOOPER_LIMITS.maxLayers
    )
      return false;
    this.#aside = null;
    const alone = !this.#layers.length;
    if (alone) {
      this.#setLength(aside.frames, aside.bars, aside.bpm, aside.beatsPerBar);
      this.#speed = aside.speed;
      this.#reverse = aside.reverse;
    }
    this.#layers.splice(aside.at, 0, ...aside.layers);
    this.#renumber();
    const ctx = this.#ctx;
    if (ctx && this.#play)
      for (const layer of aside.layers)
        this.#startSource(layer, ctx.currentTime + LEAD);
    else if (ctx && alone && aside.playing)
      this.#startPlaying(ctx.currentTime + LEAD, 0);
    this.#emit();
    return true;
  }

  /**
   * Clear the loop but keep its layers aside, as undone layers, so the Undo message can bring the sound back
   * (the Clear loop button; a tool's own `clear` keeps them aside instead, out of its Redo). A recording in
   * progress is thrown away. Returns how many layers were kept, which `restoreCleared` needs.
   */
  clearKeeping(): number {
    this.#loud();
    this.#check = null;
    if (this.#recording)
      this.#abandon(this.#recording, "The loop was cleared.");
    this.#dropAside();
    // Layers undone earlier stay gone; the ones on screen move to the end of the redo list, first layer last.
    for (const layer of this.#redo) this.#release(layer);
    const kept = [...this.#layers].reverse();
    this.#redoPlays = this.#play !== null;
    for (const layer of kept) this.#fadeOut(layer);
    this.#layers = [];
    this.#redo = kept;
    this.#afterRemoving();
    return kept.length;
  }

  /** Bring back what `clearKeeping` set aside, if nothing has happened to the loop since. */
  restoreCleared(count: number): boolean {
    if (
      this.#recording ||
      this.#layers.length ||
      count === 0 ||
      this.#redo.length !== count
    )
      return false;
    for (let i = 0; i < count; i++) this.redo();
    return true;
  }

  setVolume(volume: number) {
    this.#volume = volume;
    const ctx = this.#ctx;
    if (this.#master && ctx) {
      if (this.#quiet_ && this.#quiet_.until > ctx.currentTime)
        this.#quiet(this.#quiet_.from, this.#quiet_.until);
      else
        this.#master.gain.setTargetAtTime(this.#volume, ctx.currentTime, 0.01);
    }
    this.#emit();
  }

  /** Play the loop with these gains, one for each of its samples, from `at` (a context time). */
  #raise(gains: Float32Array, at: number) {
    const ctx = this.#ctx;
    if (!ctx || !this.#play || !this.#lift) return;
    this.#lower();
    // Added to the output gain's own 1: the gains loop beside the layers, in step with them, and fade in.
    const source = ctx.createBufferSource();
    source.buffer = this.#buffer(gains.map((gain) => gain - 1));
    source.loop = true;
    const amount = ctx.createGain();
    amount.gain.value = 0;
    // A press can count from a moment ago: in step with the loop from now, then.
    const from = Math.max(at, ctx.currentTime);
    amount.gain.setTargetAtTime(1, from, 0.004);
    source.connect(amount);
    amount.connect(this.#lift.gain);
    source.start(from, this.#position(from) / ctx.sampleRate);
    this.#louder = { source, amount };
  }

  /** Back to the loop's own level after a louder overdub. */
  #lower() {
    const louder = this.#louder;
    if (!louder) return;
    this.#louder = null;
    const now = this.#ctx?.currentTime ?? 0;
    louder.amount.gain.cancelScheduledValues?.(now);
    louder.amount.gain.setTargetAtTime(0, now, 0.05);
    louder.source.stop(now + 0.5);
  }

  /** Silence the loop from `from` (a quick fade; now if that has passed) and bring it back at `until` (context times). */
  #quiet(from: number, until: number) {
    const ctx = this.#ctx;
    const gain = this.#master?.gain;
    if (!ctx || !gain) return;
    this.#quiet_ = { from, until };
    const down = Math.min(Math.max(ctx.currentTime, from), until);
    gain.cancelScheduledValues?.(ctx.currentTime);
    gain.setTargetAtTime(this.#volume, ctx.currentTime, 0.01);
    gain.setTargetAtTime(0, down, 0.015);
    gain.setTargetAtTime(this.#volume, Math.max(down, until - 0.004), 0.002);
  }

  /** Back to full loudness now, if the loop was silenced for a count-in that won't happen. */
  #loud() {
    const ctx = this.#ctx;
    const gain = this.#master?.gain;
    if (this.#quiet_ === null) return;
    this.#quiet_ = null;
    if (!ctx || !gain) return;
    gain.cancelScheduledValues?.(ctx.currentTime);
    gain.setTargetAtTime(this.#volume, ctx.currentTime, 0.01);
  }

  /** Number the layers 1, 2, 3… in recording order, after one was deleted, undone or brought back. */
  #renumber() {
    this.#layers.forEach((layer, index) => {
      layer.number = index + 1;
    });
  }

  #afterRemoving() {
    this.#renumber();
    if (!this.#layers.length) {
      this.#stopPlaying();
      if (!this.#redo.length) this.#reset();
    }
    this.#emit();
  }

  /** No loop: the next one has its own length, and plays as it was played. */
  #reset() {
    this.#speed = 1;
    this.#reverse = false;
    this.#frames = 0;
    this.#bars = null;
    this.#bpm = null;
    this.#beatsPerBar = null;
    this.#play = null;
  }

  #setLength(
    frames: number,
    bars: number | null,
    bpm: number | null,
    beatsPerBar: number | null,
  ) {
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

  /**
   * Layers are named by where they are in the loop now (Bryan, 21 December: delete layer 2 and record
   * again, and the new one is "Layer 2", not "Layer 3"): a new one is numbered after the ones there.
   */
  #newLayer(frames: number): Layer {
    return {
      id: newLayerId(),
      number: this.#layers.length + 1,
      data: new Float32Array(frames),
      rate: this.#rate(),
      muted: false,
      volume: 1,
      peak: 0,
      gain: null,
      source: null,
      forward: null,
      reversed: null,
    };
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
    if (!this.#frames || !this.#layers.length)
      throw new Error("There's no loop to save yet.");
    const one = new Float32Array(this.#frames);
    for (const layer of this.#layers) {
      if (layer.muted || layer.volume === 0) continue;
      const gain = layer.volume * this.#volume;
      for (let i = 0; i < one.length; i++)
        one[i] = one[i]! + layer.data[i]! * gain;
    }
    // Layers that add up past full scale: the whole loop comes down together, so the file can't clip.
    const loudest = peakOf(one);
    if (loudest > 0.99) applyGain(one, 0.99 / loudest);
    if (this.#reverse) one.reverse();
    const samples = new Float32Array(one.length * passes);
    for (let pass = 0; pass < passes; pass++)
      samples.set(one, pass * one.length);
    // Half speed is the same samples played at half the rate.
    return {
      samples,
      sampleRate: Math.round(this.#rate() * this.#speed),
    };
  }

  /** The notes in one layer, or in every layer that sounds now, forwards at normal speed. */
  async transcribe(id?: string): Promise<Transcription> {
    if (this.#recording)
      throw new Error("Finish recording before transcribing the loop.");
    if (!this.#frames || !this.#layers.length)
      throw new Error("There's no loop to transcribe yet.");
    let samples: Float32Array;
    if (id) samples = this.#find(id).data;
    else {
      samples = new Float32Array(this.#frames);
      for (const layer of this.#layers) {
        if (layer.muted || layer.volume === 0) continue;
        for (let i = 0; i < samples.length; i++)
          samples[i] = samples[i]! + layer.data[i]! * layer.volume;
      }
    }
    return this.#o.env.transcribe(samples, this.#rate());
  }

  async save(
    name?: string,
    passes = 1,
    pressed = false,
  ): Promise<{ saved: boolean; name: string }> {
    if (this.#recording)
      throw new Error("Finish recording before saving the loop.");
    if (this.#busy) throw new Error("Already saving. Wait for an answer.");
    const perPass = this.#frames * 2;
    const most = Math.max(
      1,
      Math.floor((24_000_000 - 44) / Math.max(1, perPass)),
    );
    const { samples, sampleRate } = this.mix(Math.min(passes, most));
    const prepared = prepareExport({
      name: name ?? "Loop",
      type: "wav",
      data: encodeWav(samples, sampleRate),
    });
    if (!prepared.ok) throw new Error(prepared.error);
    this.#busy = true;
    const sounds = this.#sounds();
    try {
      const saved = await this.#o.saveFile(prepared.file, pressed);
      if (saved) this.#nowSafe(sounds);
      return { saved, name: prepared.file.name };
    } finally {
      this.#busy = false;
    }
  }

  /**
   * The last overdub whose bleed was cancelled, for checking (save's `check`): a stereo WAV of the
   * take as the microphone recorded it (left) and what the speaker played (right), lined up as the
   * app lined them up. With it the clean-up can be measured, offline, on a real phone's sound.
   */
  async saveCheck(
    name?: string,
    pressed = false,
  ): Promise<{ saved: boolean; name: string }> {
    const check = this.#check;
    if (!check)
      throw new Error(
        "There's no overdub to check yet: record one on the speaker with the loop taken out.",
      );
    if (this.#busy) throw new Error("Already saving. Wait for an answer.");
    const prepared = prepareExport({
      name: name ?? "Overdub check",
      type: "wav",
      data: encodePcmWav({
        numberOfChannels: 2,
        sampleRate: check.rate,
        length: check.take.length,
        getChannelData: (channel) =>
          channel === 0 ? check.take : check.reference,
      }),
    });
    if (!prepared.ok) throw new Error(prepared.error);
    this.#busy = true;
    try {
      const saved = await this.#o.saveFile(prepared.file, pressed);
      return { saved, name: prepared.file.name };
    } finally {
      this.#busy = false;
    }
  }

  /** Keep the mixed loop, and with `layers` each layer, as takes on this device. Resolves to the new takes' ids. */
  async keep(name?: string, layers = false): Promise<{ ids: string[] }> {
    if (this.#recording)
      throw new Error("Finish recording before keeping the loop.");
    if (this.#busy) throw new Error("Already keeping the loop. Wait a moment.");
    if (!this.#layers.length) throw new Error("There's no loop to keep yet.");
    this.#busy = true;
    const sounds = this.#sounds();
    const ids: string[] = [];
    try {
      const existing = await this.#o.takes.all();
      const mine = existing.filter((take) => take.owner === this.#o.owner);
      const base = name ?? nextTakeName(mine).replace(/^Take/, "Loop");
      const mix = this.mix(1);
      const items: {
        name: string;
        samples: Float32Array;
        sampleRate: number;
        layer: number | null;
      }[] = [{ name: base, ...mix, layer: null }];
      if (layers)
        for (const layer of this.#layers)
          items.push({
            name: cutName(`${base} · layer ${layer.number}`, 60),
            // As the mix, so that they play together backwards and at half speed too.
            samples: this.#reverse ? layer.data.slice().reverse() : layer.data,
            sampleRate: mix.sampleRate,
            layer: layer.number,
          });
      const kept: StoredTake[] = [...existing];
      for (const item of items) {
        const room = takesRoom(kept);
        if (!room.ok) throw new Error(room.error);
        const blob = new Blob([encodeWav(item.samples, item.sampleRate)], {
          type: "audio/wav",
        });
        const take: StoredTake = {
          id: `take-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
          owner: this.#o.owner,
          tool: this.#o.toolTitle,
          name: cutName(item.name, 60),
          note: "",
          createdAt: Date.now() + ids.length,
          duration: item.samples.length / item.sampleRate,
          startBar: null,
          bpm: this.#bpm ? this.#bpm * this.#speed : null,
          rate: 1,
          refStart: null,
          offset: 0,
          mime: "audio/wav",
          bytes: blob.size,
          blob,
          peaks: layerPeaks(item.samples, 200),
          data: {
            looper: {
              layer: item.layer,
              layers: this.#layers.length,
              bars: this.#bars,
            },
          },
        };
        await this.#o.takes.put(take).catch(() => {
          throw new Error(
            "This browser couldn't keep the loop (storage is full or blocked). Save it to your device instead.",
          );
        });
        kept.push(take);
        ids.push(take.id);
      }
      this.#nowSafe(sounds);
      return { ids };
    } finally {
      // Also when room ran out part way: the takes kept until then are there to see.
      if (ids.length) this.#o.onTakes?.();
      this.#busy = false;
    }
  }

  dispose() {
    this.#dropAside();
    // A last change while the one before it was being written.
    if (!this.#restoring && this.#shape() !== this.#keptShape)
      void this.#keeper?.save(this.#keptLoop()).catch(() => {});
    this.#disposed = true;
    this.#unwatch?.();
    this.#unwatch = null;
    this.#unwatchOutput?.();
    this.#unwatchOutput = null;
    this.#unwatchContext?.();
    this.#unwatchContext = null;
    this.#monitor?.mic?.stop();
    this.#monitor = null;
    this.#recording?.mic?.stop();
    this.#recording = null;
    this.#stopPlaying();
    if (this.#ticker !== null) this.#o.env.clearInterval(this.#ticker);
    this.#ticker = null;
    void this.#ctx?.close?.().catch(() => {});
  }

  // ---------- internals ----------

  /** The looper's one AudioContext; calls made while it's being created share it. */
  #context(): Promise<LooperContext> {
    // Out of "auto" (ambient, which the iPhone's silent switch mutes) before the loop sounds.
    preferPlayback();
    this.#creating ??= (
      this.#ctx ? this.#awake(this.#ctx) : this.#createContext()
    ).finally(() => {
      this.#creating = null;
    });
    return this.#creating;
  }

  /**
   * The context, running. iOS stops it when the app goes to the background or a call comes in, and
   * doesn't always start it again: 1.0 (4) recorded once, then after a trip to another app Record
   * waited forever on a clock that didn't move. Resume it; if it won't run, start a new one (the
   * loop keeps playing from its start).
   */
  async #awake(ctx: LooperContext): Promise<LooperContext> {
    if (ctx.state === undefined || ctx.state === "running") return ctx;
    if (ctx.state !== "closed" && ctx.resume) {
      await this.#within(
        ctx.resume().catch(() => {}),
        RESUME_WAIT_MS,
      );
      if ((ctx.state as string) === "running") return ctx;
    }
    const playing = this.#play !== null;
    this.#stopSources(ctx.currentTime);
    for (const layer of [...this.#layers, ...this.#redo]) this.#release(layer);
    // A layer whose last samples are awaited may have been playing already, through the old context.
    if (this.#recording) this.#release(this.#recording.layer);
    this.#play = null;
    this.#master?.disconnect();
    this.#master = null;
    this.#lift?.disconnect();
    this.#lift = null;
    this.#louder = null;
    this.#quiet_ = null;
    this.#unwatchContext?.();
    this.#unwatchContext = null;
    this.#ctx = null;
    void ctx.close?.()?.catch(() => {});
    const fresh = await this.#createContext();
    if (playing && this.#frames && this.#layers.length)
      this.#startPlaying(fresh.currentTime + LEAD, 0);
    return fresh;
  }

  /** `promise`, or nothing after `ms` (a resume that never answers). */
  #within(promise: Promise<unknown>, ms: number): Promise<void> {
    return new Promise<void>((resolve) => {
      const timer = this.#o.env.setInterval(() => {
        this.#o.env.clearInterval(timer);
        resolve();
      }, ms);
      void promise.then(() => {
        this.#o.env.clearInterval(timer);
        resolve();
      });
    });
  }

  /** The app went to the background (or came back). */
  #pageChanged(visible: boolean) {
    if (!visible) {
      // iOS takes the microphone away in the background: end the layer now, rather than keep one
      // with a gap in it (one already ended is kept). A computer goes on hearing it behind another tab.
      const recording = this.#recording;
      if (
        recording &&
        this.#source === "microphone" &&
        !this.#o.env.recordsHidden
      )
        this.#inputLost(recording, LEFT_APP);
      this.stopMonitor();
      return;
    }
    if (this.#ctx && !this.#disposed) void this.#context().catch(() => {});
  }

  async #createContext(): Promise<LooperContext> {
    // At the layers' rate: they are counted in it, and would play at another speed and pitch.
    const ctx = await this.#o.env.context(this.#layersRate());
    if (this.#disposed) {
      void ctx.close?.()?.catch(() => {});
      throw new Error("The tool was closed.");
    }
    this.#ctx = ctx;
    this.#master = ctx.createGain();
    this.#master.gain.value = this.#volume;
    this.#lift = ctx.createGain();
    this.#master.connect(this.#lift);
    // Through a soft clipper, so layers that add up past full level round off instead of crackling.
    const shaper = ctx.createWaveShaper?.();
    if (shaper) {
      const into = ctx.createGain();
      into.gain.value = 1 / CLIP_RANGE;
      const size = 8192 * CLIP_RANGE + 1;
      const curve = new Float32Array(size);
      for (let i = 0; i < size; i++)
        curve[i] = softClip(((i / (size - 1)) * 2 - 1) * CLIP_RANGE);
      shaper.curve = curve;
      this.#lift.connect(into);
      into.connect(shaper);
      shaper.connect(ctx.destination);
    } else this.#lift.connect(ctx.destination);
    this.#unwatchContext =
      this.#o.env.watchContext?.(ctx, () => this.#resumeSoon()) ?? null;
    return ctx;
  }

  /**
   * The context stopped (iOS interrupts or suspends it when the audio session changes: a microphone
   * opening or closing, a route change): resume it now and twice more as iOS settles, as lab.sound
   * does for the tool's own (packages/sdk/src/sound/audio-session.ts). Without this the loop went silent
   * for an overdub while the tool's count-in clicks carried on.
   */
  #resumeSoon() {
    const ctx = this.#ctx;
    if (!ctx?.resume) return;
    const resume = () => {
      if (this.#disposed || this.#ctx !== ctx) return;
      if (ctx.state === "interrupted" || ctx.state === "suspended")
        void ctx.resume?.().catch(() => {});
    };
    resume();
    for (const ms of RESUME_RETRIES_MS) {
      const timer = this.#o.env.setInterval(() => {
        this.#o.env.clearInterval(timer);
        resume();
      }, ms);
    }
  }

  #summary(layer: Layer): LooperLayer {
    return {
      id: layer.id,
      number: layer.number,
      muted: layer.muted,
      volume: layer.volume,
      peak: Math.min(1, Math.round(layer.peak * 1000) / 1000),
      ...(layer.trimmed ? { trimmed: true } : {}),
      ...(layer.lateSeconds === undefined
        ? {}
        : { lateSeconds: layer.lateSeconds }),
      ...(layer.inputPeak === undefined
        ? {}
        : {
            inputPeak: Math.min(1, Math.round(layer.inputPeak * 1000) / 1000),
          }),
      ...(layer.bleedDb === undefined ? {} : { bleedDb: layer.bleedDb }),
      ...(layer.bleed ? { bleed: layer.bleed } : {}),
    };
  }

  #tick() {
    this.#emit();
    if (this.#ticker !== null) return;
    this.#ticker = this.#o.env.setInterval(() => {
      const recording = this.#recording;
      if (
        recording?.mic &&
        this.#source === "microphone" &&
        this.#o.env.now() - recording.lastHeard > SILENT_INPUT_MS
      )
        this.#inputLost(recording, MIC_STOPPED);
      if (this.#recording && this.#ctx) this.#progress(this.#recording);
      if (
        this.#monitor &&
        this.#o.env.now() - this.#monitor.startedAt >= MONITOR_MS
      )
        this.stopMonitor();
      if (!this.#recording && !this.#play && !this.#monitor) {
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
    const rate = this.#rate();
    const length = this.#frames / rate;
    let status: LooperState["status"];
    if (recording) {
      const waiting = ctx
        ? ctx.currentTime < recording.startFrame / rate
        : true;
      status = waiting
        ? "waiting"
        : recording.first
          ? "recording"
          : "overdubbing";
    } else if (!this.#layers.length) status = "empty";
    else status = this.#play ? "playing" : "stopped";
    let start: number | null = null;
    let position = 0;
    let pass = 0;
    if (ctx && this.#play && this.#frames) {
      const now = Math.max(ctx.currentTime, this.#play.time);
      const pos = this.#position(now);
      const delay = this.#o.env.heardDelay?.(ctx) ?? 0;
      position =
        this.#position(
          Math.max(
            this.#play.time,
            ctx.currentTime - (Number.isFinite(delay) ? delay : 0),
          ),
        ) / rate;
      const intoPass =
        (this.#reverse ? this.#frames - pos : pos) / (rate * this.#speed);
      start = Math.round(
        this.#o.env.wallTime(ctx, now - intoPass) + clockShift(),
      );
      pass = Math.floor(this.#travel(now) / this.#frames);
    }
    const round = (value: number) => Math.round(value * 1000) / 1000;
    const state: LooperState = {
      status,
      length: round(Math.min(LOOPER_LIMITS.maxSeconds, length)),
      bars: this.#bars,
      beatsPerBar: this.#frames
        ? this.#beatsPerBar
        : (recording?.beatsPerBar ?? null),
      bpm: this.#frames ? this.#bpm : (recording?.bpm ?? null),
      start,
      position: round(Math.min(LOOPER_LIMITS.maxSeconds, position)),
      pass: Math.min(1_000_000, pass),
      speed: this.#speed,
      reverse: this.#reverse,
      volume: this.#volume,
      layers: this.#layers.map((layer) => this.#summary(layer)),
      redo: this.#redo.length,
      recording:
        recording && ctx
          ? {
              id: recording.layer.id,
              endsAt:
                recording.endFrame === null
                  ? null
                  : Math.round(
                      this.#o.env.wallTime(ctx, recording.endFrame / rate) +
                        clockShift(),
                    ),
              ...(recording.sound ? { sound: true } : {}),
            }
          : null,
      level: round(recording?.level ?? this.#monitor?.level ?? 0),
      monitoring: this.#monitor !== null,
      input: {
        source: this.#source,
        deviceId: this.#deviceId,
        label: this.#deviceLabel,
        permission: this.#permission,
        channel: this.#channel,
        channels: this.#channels,
      },
      route: this.#route,
      ...(this.#wireless === undefined ? {} : { wireless: this.#wireless }),
      headphones: this.#headphones,
      headphonesTip: t(HEADPHONES_LINE),
      ...(this.#tipShown ? { headphonesShown: true } : {}),
      ...extra,
    };
    this.#state = state;
    this.#o.onState?.(state);
    this.#watchLoop();
  }
}

/** The loudest sample in each of `buckets` slices, 0–1. */
export function layerPeaks(data: Float32Array, buckets: number): number[] {
  return bucketPeaks([data], buckets, { edges: "fractional", round: true });
}

/** 16-bit mono PCM WAV. */
export function encodeWav(
  samples: Float32Array,
  sampleRate: number,
): Uint8Array<ArrayBuffer> {
  return encodePcmWav({
    numberOfChannels: 1,
    sampleRate,
    length: samples.length,
    getChannelData: () => samples,
  });
}

// ---------- the real browser ----------

/** Collects the microphone in blocks of 2048 frames, each with its first frame on the context's clock. */
const WORKLET = `class LabLooperInput extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.block = new Float32Array(2048); this.filled = 0; this.first = 0;
    this.pick = (options && options.processorOptions && options.processorOptions.channel) || 0;
    this.mix = new Float32Array(128);
  }
  process(inputs) {
    const all = inputs[0] || [];
    let channel = null;
    // A single input; one the device doesn't have falls back to the mix (the app warns about it).
    if (this.pick > 0 && all[this.pick - 1]) channel = all[this.pick - 1];
    else if (all.length === 1) channel = all[0];
    else if (all.length > 1) {
      // All inputs mixed: the average, so a guitar on any input of an interface is heard.
      const size = all[0].length;
      if (this.mix.length !== size) this.mix = new Float32Array(size);
      this.mix.fill(0);
      for (const c of all) for (let i = 0; i < size; i++) this.mix[i] += c[i];
      for (let i = 0; i < size; i++) this.mix[i] /= all.length;
      channel = this.mix;
    }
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
/** The take clean-up's worker, started on the first take and kept; null once it failed to start. */
let cleaner: Worker | null | undefined;
let cleanJobs = 0;
const cleaning = new Map<number, (answer: CleanAnswer | null) => void>();
function cleanInWorker(job: CleanJob): Promise<CleanAnswer | null> {
  if (cleaner === undefined) {
    try {
      cleaner = new Worker(
        new URL("./looper-clean-worker.ts", import.meta.url),
        { type: "module" },
      );
      cleaner.onmessage = (
        event: MessageEvent<CleanAnswer & { id: number }>,
      ) => {
        const { id, ...answer } = event.data;
        cleaning.get(id)?.(answer);
        cleaning.delete(id);
      };
      cleaner.onerror = (event) => {
        // The worker failed (its script didn't load): the waiting takes stay as recorded.
        event.preventDefault();
        for (const done of cleaning.values()) done(null);
        cleaning.clear();
        cleaner?.terminate();
        cleaner = null;
      };
    } catch {
      cleaner = null;
    }
  }
  const worker = cleaner;
  if (!worker) return Promise.resolve(null);
  const id = ++cleanJobs;
  return new Promise((resolve) => {
    cleaning.set(id, resolve);
    worker.postMessage({ id, ...job }, [job.take.buffer]);
  });
}

/** `headphoneDelay` after a fresh look at the route, but never more than 0.15 s: then the output as last seen. */
export const headphoneDelayNow = (reported: number, micLatency: number) =>
  Promise.race([
    refreshOutput().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 150)),
  ]).then(() => headphoneDelay(reported, micLatency));

export function browserLooperEnv(
  latencyMs: () => number,
  onMicError?: MicFailureReport,
  /**
   * With headphones, the output delay (s) the microphone's latency and the browser's figure leave out
   * (output-device.ts): a layer is heard that much later, so it moves back by as much.
   */
  outputExtra: (
    reported: number,
    micLatency: number,
  ) => Promise<number> = headphoneDelayNow,
): LooperEnv {
  const loaded = new WeakSet<object>();
  const stampOf = (context: AudioContext) => {
    const stamp = context.getOutputTimestamp?.();
    return stamp?.contextTime !== undefined &&
      stamp.performanceTime !== undefined &&
      stamp.performanceTime > 0
      ? stamp
      : null;
  };
  let delayed: { at: number; seconds: number } | null = null;
  return {
    now: wallClock,
    heardDelay(context) {
      // Looked up at most once a second: it reads the stored measurements.
      const at = wallClock();
      if (delayed && at - delayed.at < 1_000) return delayed.seconds;
      const raw = context as unknown as AudioContext;
      const reported = raw.outputLatency || raw.baseLatency || 0;
      let seconds = reported;
      try {
        seconds += headphoneDelay(reported, 0);
      } catch {
        /* the reported figure */
      }
      seconds = Number.isFinite(seconds)
        ? Math.max(0, Math.min(0.6, seconds))
        : 0;
      delayed = { at, seconds };
      return seconds;
    },
    async context(sampleRate) {
      const options = { latencyHint: "interactive" } as const;
      let context: AudioContext;
      try {
        context = new AudioContext(
          sampleRate ? { ...options, sampleRate } : options,
        );
      } catch {
        context = new AudioContext(options);
      }
      // Outside a press Safari may never answer: give up, so the next press can make another.
      await Promise.race([
        context.resume(),
        new Promise((resolve) => setTimeout(resolve, START_WAIT_MS)),
      ]);
      if (context.state === "suspended") {
        void context.close().catch(() => {});
        throw new Error(t("The sound couldn't start. Press the button again."));
      }
      return context as unknown as LooperContext;
    },
    contextTime(context, ms) {
      const raw = context as unknown as AudioContext;
      const stamp = stampOf(raw);
      if (stamp)
        return (
          stamp.contextTime! +
          (ms - performance.timeOrigin - stamp.performanceTime!) / 1000
        );
      return (
        raw.currentTime + (ms - wallClock()) / 1000 - (raw.outputLatency || 0)
      );
    },
    wallTime(context, time) {
      const raw = context as unknown as AudioContext;
      const stamp = stampOf(raw);
      if (stamp)
        return (
          performance.timeOrigin +
          stamp.performanceTime! +
          (time - stamp.contextTime!) * 1000
        );
      return (
        wallClock() + (time - raw.currentTime + (raw.outputLatency || 0)) * 1000
      );
    },
    async listInputs(ask) {
      const midi = typeof navigator.requestMIDIAccess === "function";
      if (ask) {
        // Ask immediately: an await first would drop the click, and the browser wouldn't prompt.
        stopTracks(
          await countingMicFailures(
            // Asked for as a take would be, so the prompt doesn't leave AirPods on their call profile.
            async () =>
              openDefaultInput(phoneMicEnv(mediaDevicesOrThrow()), (id) =>
                id ? inputConstraints(id, 0) : rawAudio(),
              ),
            onMicError,
          ),
        );
      }
      let permission: LooperSources["permission"] = ask ? "granted" : "unknown";
      try {
        const status = await navigator.permissions?.query({
          name: "microphone" as PermissionName,
        });
        if (
          status?.state === "granted" ||
          status?.state === "prompt" ||
          status?.state === "denied"
        ) {
          permission =
            ask && status.state !== "denied" ? "granted" : status.state;
        }
      } catch {
        /* Safari doesn't answer a microphone permission query. */
      }
      const devices: LooperSources["devices"] = [];
      if (navigator.mediaDevices?.enumerateDevices) {
        const all = await navigator.mediaDevices.enumerateDevices();
        let count = 0;
        for (const device of all) {
          if (device.kind !== "audioinput" || !device.deviceId) continue;
          count += 1;
          devices.push({
            id: device.deviceId.slice(0, 200),
            label: (device.label || `Input ${count}`).slice(0, 120),
          });
          if (devices.length >= 32) break;
        }
      }
      return { permission, devices, midi };
    },
    async openMic(context, onSamples, options) {
      const raw = context as unknown as AudioContext;
      let asked: MediaTrackConstraints | undefined;
      const audioFor = (deviceId?: string) => {
        const audio = (asked = inputConstraints(
          deviceId,
          options?.channel ?? 0,
        ));
        // An overdub on the speaker may ask for the device's own echo cancelling (an iPhone's voice
        // processing); noise suppression and gain control stay off, as they'd pump the instrument.
        if (options?.systemCancel) audio.echoCancellation = true;
        return audio;
      };
      // With headphones in and no input chosen, the phone's own microphone, not the headset's
      // (services/sound/phone-mic.ts); a chosen input opens as chosen.
      const listed = await Promise.resolve(
        navigator.mediaDevices?.enumerateDevices?.(),
      ).catch(() => undefined);
      const stream = await countingMicFailures(
        async () =>
          options?.deviceId
            ? mediaDevicesOrThrow().getUserMedia({
                audio: audioFor(options.deviceId),
              })
            : openDefaultInput(phoneMicEnv(mediaDevicesOrThrow()), audioFor),
        onMicError,
      );
      try {
        if (!loaded.has(raw)) {
          await addWorklet(raw, WORKLET);
          loaded.add(raw);
        }
      } catch (error) {
        stopTracks(stream);
        throw error;
      }
      const outputLatency = raw.outputLatency || raw.baseLatency || 0;
      const micLatency = latencyMs() / 1000;
      // Looked up once the microphone is open, as opening it can move the phone's route, and before it
      // is wired in: the recording places its first samples by this delay.
      let extra = 0;
      try {
        extra = await outputExtra(outputLatency, micLatency);
      } catch {
        /* the speaker's figures, as before */
      }
      let source: MediaStreamAudioSourceNode;
      let node: AudioWorkletNode;
      let channels: number;
      try {
        source = raw.createMediaStreamSource(stream);
        channels = Math.max(
          1,
          stream.getAudioTracks()[0]?.getSettings().channelCount ??
            source.channelCount ??
            1,
        );
        // "max" with an explicit count: the worklet sees every channel of the input, not a stereo down-mix.
        node = new AudioWorkletNode(raw, "lab-looper-input", {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
          channelCount: Math.min(32, channels),
          channelCountMode: "explicit",
          channelInterpretation: "discrete",
          processorOptions: { channel: options?.channel ?? 0 },
        });
      } catch (error) {
        stopTracks(stream);
        throw error;
      }
      // The worklet must reach the output to keep running; its output is silent.
      const sink = raw.createGain();
      sink.gain.value = 0;
      source.connect(node).connect(sink).connect(raw.destination);
      node.port.onmessage = (
        event: MessageEvent<{ frame: number; samples: Float32Array }>,
      ) => onSamples(event.data.frame, event.data.samples);
      const track = stream.getAudioTracks()[0];
      const ended = () => options?.onEnded?.();
      track?.addEventListener("ended", ended);
      const inputLatency =
        (track?.getSettings() as { latency?: number } | undefined)?.latency ??
        0.01;
      extra = Number.isFinite(extra)
        ? Math.max(-outputLatency, Math.min(0.5, extra))
        : 0;
      const delay = outputLatency + inputLatency + micLatency + extra;
      const unfollow = followMic(raw, track, asked, listed ?? [], delay * 1000);
      return {
        delay,
        extra,
        channels,
        stop() {
          unfollow();
          track?.removeEventListener("ended", ended);
          node.port.onmessage = null;
          source.disconnect();
          node.disconnect();
          sink.disconnect();
          stopTracks(stream);
        },
      };
    },
    async openMidi(context, onSamples) {
      if (!navigator.requestMIDIAccess)
        throw new Error(
          `${midiUnsupportedText()} Or use the microphone or an audio file.`,
        );
      let access: MIDIAccess;
      try {
        access = await navigator.requestMIDIAccess();
      } catch {
        throw new Error(
          "MIDI access was blocked. Allow MIDI devices for this site, or use the microphone or an audio file.",
        );
      }
      const raw = context as unknown as AudioContext;
      // Keys are played with the loop as it is heard, later than the context's clock by the output's delay
      // (as for the microphone, less a microphone's own).
      const outputLatency = raw.outputLatency || raw.baseLatency || 0;
      let extra = 0;
      try {
        extra = await outputExtra(outputLatency, 0);
      } catch {
        /* the browser's figure */
      }
      const voices: MidiVoice[] = [];
      const changes: MidiChange[] = [];
      let frame = Math.round(raw.currentTime * raw.sampleRate);
      let stopped = false;
      const attach = (input: MIDIInput) => {
        input.onmidimessage = (event) => {
          if (stopped || !event.data) return;
          const note = parseMidiMessage(event.data);
          if (!note) return;
          // When the key moved, not when the page heard of it or the next block begins.
          const ago = Math.max(0, performance.now() - event.timeStamp) / 1000;
          changes.push({
            frame: Math.round((raw.currentTime - ago) * raw.sampleRate),
            type: note.type,
            midi: note.midi,
            velocity: note.velocity,
          });
        };
      };
      for (const input of access.inputs.values()) attach(input);
      access.onstatechange = (event) => {
        const port = (event as MIDIConnectionEvent).port;
        if (!stopped && port?.type === "input" && port.state === "connected")
          attach(port as MIDIInput);
      };
      const timer = window.setInterval(() => {
        if (stopped) return;
        const now = Math.round(raw.currentTime * raw.sampleRate);
        const count = Math.min(raw.sampleRate, now - frame);
        if (count <= 0) return;
        onSamples(
          frame,
          renderMidiBlock(voices, changes, frame, count, raw.sampleRate),
        );
        frame += count;
      }, 20);
      extra = Number.isFinite(extra)
        ? Math.max(-outputLatency, Math.min(0.5, extra))
        : 0;
      return {
        delay: outputLatency + extra,
        extra,
        stop() {
          stopped = true;
          window.clearInterval(timer);
          access.onstatechange = null;
          for (const input of access.inputs.values())
            input.onmidimessage = null;
        },
      };
    },
    clean: cleanInWorker,
    transcribe(samples, sampleRate) {
      return transcribeSamples(
        resampleMono(
          samples,
          sampleRate,
          TRANSCRIBE_RATE,
          Math.ceil((samples.length * TRANSCRIBE_RATE) / sampleRate),
        ),
      );
    },
    pickFile() {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "audio/*,.wav,.mp3,.m4a,.aac,.ogg,.flac,.aiff,.aif";
      let settled = false;
      const chosen = new Promise<File | null>((resolve) => {
        const finish = (file: File | null) => {
          if (settled) return;
          settled = true;
          resolve(file);
        };
        input.addEventListener("change", () =>
          finish(input.files?.[0] ?? null),
        );
        input.addEventListener("cancel", () => finish(null));
        // A dismissed dialog often fires neither event. The next click on the page means they cancelled.
        setTimeout(
          () =>
            window.addEventListener("pointerdown", () => finish(null), {
              once: true,
            }),
          0,
        );
      });
      input.click();
      return chosen.then(async (file) => {
        if (!file) return null;
        if (file.size > 40_000_000)
          throw new Error("That file is too large. Use one under 40 MB.");
        const context = new AudioContext();
        try {
          const buffer = await context.decodeAudioData(
            await file.arrayBuffer(),
          );
          const mono = new Float32Array(buffer.length);
          const channels = buffer.numberOfChannels;
          for (let channel = 0; channel < channels; channel++) {
            const data = buffer.getChannelData(channel);
            for (let i = 0; i < mono.length; i++)
              mono[i] = (mono[i] ?? 0) + data[i]! / channels;
          }
          return { samples: mono, sampleRate: buffer.sampleRate };
        } catch {
          throw new Error(
            "That file couldn't be read as audio. Try WAV, MP3, M4A or OGG.",
          );
        } finally {
          void context.close();
        }
      });
    },
    setInterval: (fn, ms) => window.setInterval(fn, ms),
    recordsHidden: !IS_NATIVE && !isAppleMobile() && !isAndroid(),
    watchPage(onChange) {
      const changed = () => onChange(document.visibilityState === "visible");
      document.addEventListener("visibilitychange", changed);
      return () => document.removeEventListener("visibilitychange", changed);
    },
    watchOutput: (onChange) =>
      onOutputChange((change) => {
        if (change !== "offset") onChange();
      }),
    watchContext(context, nudge) {
      const raw = context as unknown as AudioContext;
      raw.addEventListener("statechange", nudge);
      const stop = onCaptureChange(() => nudge());
      return () => {
        raw.removeEventListener("statechange", nudge);
        stop();
      };
    },
    clearInterval: (id) => window.clearInterval(id),
  };
}
