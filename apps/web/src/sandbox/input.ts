import { chordPitches } from "./chord-chart/chord-spectrum";
import {
  OnsetDetector,
  detectPitch,
  createMidiNoteStream,
  rms,
} from "@practice-lab/sdk/analysis";
import { clockShift } from "@practice-lab/sdk/output-time";
import type { InputEvent, InputSource } from "@practice-lab/protocol";
import {
  addWorklet,
  mediaDevicesOrThrow,
  rawAudio,
  stopTracks,
} from "../services/sound/raw-mic";
import { isMicBlocked, micProblem } from "../services/sound/mic-access";
import { openDefaultInput, phoneMicEnv } from "../services/sound/phone-mic";
import { midiUnsupportedText } from "./sound-check/midi-support";
import { median } from "./sound-check/probe";
import { IS_NATIVE } from "../platform";

/**
 * Listens to the microphone and MIDI keyboards on behalf of one running tool. Sandboxed tools
 * can't open these themselves (browsers refuse capture in opaque-origin frames), and that's a
 * feature: the tool only ever receives musical events — pitch, attacks, level, notes — never
 * raw audio. Everything stops when the tool is closed.
 */

/** Wall-clock milliseconds by this page's own clock; clockShift() makes it a time the sandbox can convert to its own. */
const wallClock = () => performance.timeOrigin + performance.now();

/** About half a second of frames, and how far apart two readings can be before a sleep or a stop lies between them. */
const READINGS = 25;
const STOPPED_MS = 1_000;

/**
 * What to add to a time on an audio context (ms) for the wall clock. When the audio thread is held up, its
 * clock stands still and then catches up, and a note dated from one reading taken then came out late by all
 * of it (50 to 60 ms in Chromium). So it's the middle of the last half second of readings, one per message.
 */
function clockOffset(
  context: Pick<AudioContext, "currentTime" | "addEventListener">,
) {
  const readings: number[] = [];
  // Stopped for a moment (a call, the app in the background): the audio clock stood still, for good.
  context.addEventListener("statechange", () => (readings.length = 0));
  return () => {
    const reading = wallClock() - context.currentTime * 1000;
    if (readings.length && Math.abs(reading - median(readings)) > STOPPED_MS)
      readings.length = 0;
    readings.push(reading);
    if (readings.length > READINGS) readings.shift();
    return median(readings);
  };
}

/**
 * Runs on the audio thread: finds attacks with sample-level timing and hands 8192-sample frames
 * to the page for pitch detection. That window is about 170 ms at 48 kHz, long enough for a
 * 5-string bass low B to show several periods, which is what makes a tenth-of-a-cent reading
 * meaningful. Pitch is still reported about 40 times a second. Embeds the tested OnsetDetector.
 */
function workletSource() {
  return `
const OnsetDetector = ${OnsetDetector.toString()};
class LabInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.detector = new OnsetDetector({ sampleRate });
    this.frame = new Float32Array(8192);
    this.since = 0;
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    for (const onset of this.detector.process(channel, currentTime)) {
      this.port.postMessage({ type: "onset", time: onset.time, level: onset.level, bright: onset.bright });
    }
    this.frame.copyWithin(0, channel.length);
    this.frame.set(channel, this.frame.length - channel.length);
    this.since += channel.length;
    if (this.since >= 1024) {
      this.since = 0;
      this.port.postMessage({ type: "frame", samples: this.frame.slice(), time: currentTime });
    }
    return true;
  }
}
registerProcessor("lab-input", LabInput);`;
}

/**
 * The error a tool sees when the microphone can't be opened: what happened and what to do. A refused
 * microphone carries `code: "mic-blocked"`, which reaches the tool: the app already shows how to turn
 * it back on (MicBlocked.tsx), so the tool needn't say it again.
 */
export function explain(
  error: unknown,
  native = IS_NATIVE,
): Error & { code?: "mic-blocked" } {
  // No getUserMedia at all (an in-app browser, an old phone): its message is a bare "Not supported".
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia)
    return new Error(micProblem({ name: "NotSupportedError" }, native).text);
  const problem = micProblem(error, native);
  const explained = new Error(problem.text);
  return problem.kind === "blocked"
    ? Object.assign(explained, { code: "mic-blocked" as const })
    : explained;
}

/**
 * Brings a microphone's audio back after iOS interrupted it: a phone call, Siri, an alarm, or the app
 * going to the background. WebKit suspends (or marks "interrupted") the AudioContext and mutes the
 * track, and doesn't always resume it, so a tuner would sit silent after the call. Resumes when the
 * track is unmuted, the page is visible again, or the context changes state while the page is visible.
 * Returns the cleanup.
 */
export function keepRunning(
  context: Pick<
    AudioContext,
    "state" | "resume" | "addEventListener" | "removeEventListener"
  >,
  track: Pick<
    MediaStreamTrack,
    "addEventListener" | "removeEventListener"
  > | null,
  doc: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  > = document,
): () => void {
  const recover = () => {
    if (doc.visibilityState !== "visible") return;
    // "interrupted" is Safari's own state, outside the TypeScript type.
    const state = context.state as string;
    if (state === "suspended" || state === "interrupted")
      void context.resume().catch(() => {});
  };
  context.addEventListener("statechange", recover);
  track?.addEventListener("unmute", recover);
  doc.addEventListener("visibilitychange", recover);
  return () => {
    context.removeEventListener("statechange", recover);
    track?.removeEventListener("unmute", recover);
    doc.removeEventListener("visibilitychange", recover);
  };
}

/** Whether this site already has the microphone (so the browser won't ask). Unknown counts as no. */
async function microphoneAllowed(): Promise<boolean> {
  try {
    const status = await navigator.permissions?.query({
      name: "microphone" as PermissionName,
    });
    return status?.state === "granted";
  } catch {
    return false;
  }
}

/** A stretch of what the microphone heard, for the app's own sound check. Tools never get samples. */
export interface InputFrame {
  samples: Float32Array;
  /** When the last sample was captured, on the microphone's audio context. */
  endsAt: number;
  /** The same moment in wall-clock ms, as the attacks and pitches sent to tools are dated. */
  wallClockAt: number;
}

export class InputBroker {
  #send: (event: InputEvent) => void;
  #onChange: (source: InputSource, active: boolean) => void;
  #onAsking: (source: InputSource, asking: boolean) => void;
  #onBlocked: (source: InputSource) => void;
  #onFailed: (source: InputSource) => void;
  #mic: {
    stream: MediaStream;
    context: AudioContext;
    chordTimer?: number;
    release: () => void;
  } | null = null;
  #midi: MIDIAccess | null = null;
  /** A start in progress per source, shared by repeated requests so only one device is opened. */
  #starting: Partial<Record<InputSource, Promise<void>>> = {};
  /** Bumped by stop and dispose: a start that finishes after that releases what it opened. */
  #generation: Record<InputSource, number> = { microphone: 0, midi: 0 };

  /**
   * `onAsking` is told while the browser is asking the musician for the microphone (and wasn't
   * already allowed), so the app can say why underneath its prompt. `onBlocked` is told when the
   * musician (or the phone) refused the microphone, so the app can say where to turn it back on.
   * `onFailed` is told when it couldn't be opened for any other reason (none, busy, broken), not when
   * the musician stopped it first.
   */
  constructor(
    send: (event: InputEvent) => void,
    onChange: (source: InputSource, active: boolean) => void,
    onAsking: (source: InputSource, asking: boolean) => void = () => {},
    onBlocked: (source: InputSource) => void = () => {},
    onFailed: (source: InputSource) => void = () => {},
  ) {
    this.#send = (event) => {
      send(event);
      for (const tap of [...this.#taps]) tap(event);
    };
    this.#onChange = onChange;
    this.#onAsking = onAsking;
    this.#onBlocked = onBlocked;
    this.#onFailed = onFailed;
  }

  get listening() {
    return { microphone: this.#mic !== null, midi: this.#midi !== null };
  }

  #taps = new Set<(event: InputEvent) => void>();

  /**
   * Every event this broker sends, before the tool's own filtering (some are held back during a sound check). Returns an unsubscribe function.
   */
  listen(listener: (event: InputEvent) => void) {
    this.#taps.add(listener);
    return () => {
      this.#taps.delete(listener);
    };
  }

  #frameTaps = new Set<(frame: InputFrame) => void>();

  /** The microphone's samples, about 47 times a second, each frame overlapping the last (sound-check.ts). */
  listenFrames(listener: (frame: InputFrame) => void) {
    this.#frameTaps.add(listener);
    return () => {
      this.#frameTaps.delete(listener);
    };
  }

  /** Whether the microphone is open and finding attacks (not in chord mode). */
  get hearsOnsets() {
    return this.#mic !== null && this.#mic.chordTimer === undefined;
  }

  /**
   * The open microphone's audio context and track. The context is already running (iOS lets a page
   * that is capturing play without a new tap), so the sound check plays its chirps on it rather than a
   * context of its own, on the same clock as the attacks.
   */
  get microphone(): {
    context: AudioContext;
    track: MediaStreamTrack | null;
  } | null {
    return this.#mic
      ? {
          context: this.#mic.context,
          track: this.#mic.stream.getAudioTracks()[0] ?? null,
        }
      : null;
  }

  async start(source: InputSource, chords = false) {
    const pending = this.#starting[source];
    if (pending) return pending;
    const run = (
      source === "microphone"
        ? this.#startMicrophone(chords)
        : this.#startMidi()
    ).finally(() => {
      if (this.#starting[source] === run) delete this.#starting[source];
    });
    this.#starting[source] = run;
    return run;
  }

  stop(source: InputSource, reason?: string) {
    this.#generation[source] += 1;
    delete this.#starting[source];
    if (source === "microphone" && this.#mic) {
      window.clearInterval(this.#mic.chordTimer);
      this.#mic.release();
      stopTracks(this.#mic.stream);
      void this.#mic.context.close();
      this.#mic = null;
    } else if (source === "midi" && this.#midi) {
      for (const input of this.#midi.inputs.values())
        input.onmidimessage = null;
      this.#midi.onstatechange = null;
      this.#midi = null;
    } else {
      return;
    }
    this.#send({ kind: "stopped", source, reason });
    this.#onChange(source, false);
  }

  dispose() {
    this.stop("microphone");
    this.stop("midi");
  }

  async #startMicrophone(chords: boolean) {
    if (this.#mic) return;
    const generation = this.#generation.microphone;
    const cancelled = () => this.#generation.microphone !== generation;
    let devices: MediaDevices;
    try {
      devices = mediaDevicesOrThrow();
    } catch (error) {
      this.#onFailed("microphone");
      throw error;
    }
    let stream: MediaStream;
    // Ask at once (no await first); the reason shows only if the browser is really asking.
    let asking = true;
    void microphoneAllowed().then((allowed) => {
      if (asking && !allowed) this.#onAsking("microphone", true);
    });
    try {
      // With headphones in, the phone's own microphone, as the Looper records with (services/sound/phone-mic.ts):
      // the headphones' own would also move AirPods to their call profile, in quality and in delay, and the
      // sound check would time that instead of what the tool plays in.
      stream = await openDefaultInput(phoneMicEnv(devices), (id) => ({
        ...rawAudio(),
        ...(id ? { deviceId: { exact: id } } : {}),
      }));
    } catch (error) {
      if (isMicBlocked(error)) this.#onBlocked("microphone");
      else if (!cancelled()) this.#onFailed("microphone");
      throw explain(error);
    } finally {
      asking = false;
      this.#onAsking("microphone", false);
    }
    // Stopped (or the tool closed) while the browser was asking: let go of the microphone at once.
    if (cancelled()) {
      stopTracks(stream);
      throw new Error("Listening was stopped.");
    }
    const context = new AudioContext({ latencyHint: "interactive" });
    try {
      if (!chords) await addWorklet(context, workletSource());
      await context.resume();
    } catch (error) {
      stopTracks(stream);
      void context.close();
      if (!cancelled()) this.#onFailed("microphone");
      throw error;
    }
    if (cancelled()) {
      stopTracks(stream);
      void context.close();
      throw new Error("Listening was stopped.");
    }

    const release = keepRunning(context, stream.getAudioTracks()[0] ?? null);
    try {
      this.#hear(stream, context, release, chords);
    } catch (error) {
      release();
      stopTracks(stream);
      void context.close();
      this.#onFailed("microphone");
      throw error;
    }
  }

  /** Wire the open microphone in, and pass on what it hears. */
  #hear(
    stream: MediaStream,
    context: AudioContext,
    release: () => void,
    chords: boolean,
  ) {
    const source = context.createMediaStreamSource(stream);
    const track = stream.getAudioTracks()[0];
    track?.addEventListener("ended", () => {
      if (this.#mic?.stream === stream)
        this.stop("microphone", "The microphone was disconnected.");
    });
    if (chords) {
      const spectrum = context.createAnalyser();
      spectrum.fftSize = context.sampleRate > 60000 ? 16384 : 8192;
      spectrum.smoothingTimeConstant = 0;
      source.connect(spectrum);
      const db = new Float32Array(spectrum.frequencyBinCount);
      const chordTimer = window.setInterval(() => {
        spectrum.getFloatFrequencyData(db);
        this.#send({
          kind: "chord-pitches",
          midi: chordPitches(db, context.sampleRate / spectrum.fftSize),
        });
      }, 80);
      this.#mic = { stream, context, chordTimer, release };
      this.#onChange("microphone", true);
      return;
    }
    const node = new AudioWorkletNode(context, "lab-input", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    // The worklet must reach the output to keep running; its output is silent.
    const sink = context.createGain();
    sink.gain.value = 0;
    source.connect(node).connect(sink).connect(context.destination);

    const inputLatency =
      (track?.getSettings() as { latency?: number } | undefined)?.latency ??
      0.01;
    /** Wall-clock time of the moment the sound reached the microphone. */
    const toWallClock = (audioTime: number) =>
      offset + (audioTime - inputLatency) * 1000;
    const readOffset = clockOffset(context);
    let offset = 0;
    let silent = true;

    node.port.onmessage = (
      event: MessageEvent<{
        type: "onset" | "frame";
        time: number;
        level?: number;
        bright?: number;
        samples?: Float32Array;
      }>,
    ) => {
      const message = event.data;
      offset = readOffset();
      if (message.type === "onset") {
        this.#send({
          kind: "onset",
          level: Math.min(1, message.level ?? 0),
          ...(typeof message.bright === "number"
            ? { bright: Math.min(1, Math.max(0, message.bright)) }
            : {}),
          at: toWallClock(message.time) + clockShift(),
        });
        return;
      }
      const samples = message.samples!;
      if (this.#frameTaps.size) {
        // currentTime is the start of the 128-sample block that filled the frame.
        const endsAt = message.time + 128 / context.sampleRate;
        const wallClockAt = toWallClock(endsAt);
        for (const tap of [...this.#frameTaps])
          tap({ samples, endsAt, wallClockAt });
      }
      this.#send({ kind: "level", value: Math.min(1, rms(samples) * 4) });
      const pitch = detectPitch(samples, context.sampleRate);
      if (pitch && pitch.clarity >= 0.85) {
        silent = false;
        // A frame's pitch describes its middle; date it from there.
        this.#send({
          kind: "pitch",
          hz: pitch.hz,
          clarity: pitch.clarity,
          at:
            toWallClock(
              message.time - samples.length / 2 / context.sampleRate,
            ) + clockShift(),
        });
      } else if (!silent) {
        silent = true;
        this.#send({
          kind: "silence",
          at: toWallClock(message.time) + clockShift(),
        });
      }
    };

    this.#mic = { stream, context, release };
    this.#onChange("microphone", true);
  }

  async #startMidi() {
    if (this.#midi) return;
    const generation = this.#generation.midi;
    if (!navigator.requestMIDIAccess) throw new Error(midiUnsupportedText());
    let access: MIDIAccess;
    try {
      access = await navigator.requestMIDIAccess();
    } catch {
      throw new Error(
        "MIDI access was blocked. Allow MIDI devices for this site in the browser.",
      );
    }
    if (this.#generation.midi !== generation)
      throw new Error("Listening was stopped.");
    // One per input: the sustain pedal holds released notes, and "all notes off" ends them.
    const streams = new Map<string, ReturnType<typeof createMidiNoteStream>>();
    const read = (input: MIDIInput, data: ArrayLike<number>, at: number) => {
      for (const note of streams.get(input.id)?.read(data) ?? [])
        this.#send({
          kind: "midi",
          type: note.type,
          midi: note.midi,
          velocity: note.velocity,
          channel: note.channel,
          input: (input.name ?? "MIDI input").slice(0, 200),
          at: performance.timeOrigin + at + clockShift(),
        });
    };
    const attach = (input: MIDIInput) => {
      if (!streams.has(input.id)) streams.set(input.id, createMidiNoteStream());
      input.onmidimessage = (event: MIDIMessageEvent) => {
        if (event.data) read(input, event.data, event.timeStamp);
      };
    };
    // Unplugged with keys down, it never says they were let go: "all notes off" on every channel.
    const detach = (input: MIDIInput) => {
      for (let channel = 0; channel < 16; channel++)
        read(input, [0xb0 | channel, 123, 0], performance.now());
      streams.delete(input.id);
    };
    const announce = () =>
      this.#send({
        kind: "midi-inputs",
        inputs: [...access.inputs.values()]
          .filter((i) => i.state === "connected")
          .map((i) => (i.name ?? "MIDI input").slice(0, 200))
          .slice(0, 64),
      });
    for (const input of access.inputs.values()) attach(input);
    access.onstatechange = (event) => {
      const port = (event as MIDIConnectionEvent).port;
      if (port?.type === "input") {
        if (port.state === "connected") attach(port as MIDIInput);
        else detach(port as MIDIInput);
      }
      announce();
    };
    this.#midi = access;
    announce();
    this.#onChange("midi", true);
  }
}
