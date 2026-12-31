import { INPUT_CHANNELS_MAX } from "@practice-lab/protocol";
import {
  countingMicFailures,
  type MicFailureReport,
} from "../analytics/failures";
import { openDefaultInput, phoneMicEnv } from "./phone-mic";
import { mediaDevicesOrThrow, rawAudio, stopTracks } from "./raw-mic";

/**
 * The input takes are recorded from: a microphone or an audio interface, and which of its inputs.
 * The musician's choice, kept on this device for every tool (lab.takes). The looper has its own,
 * set by the tool (lab.looper.setInput).
 */
export interface RecordInput {
  /** "" for the browser's default. */
  deviceId: string;
  label: string;
  /** 0: all the device's inputs mixed to one; 1–8: that input alone. */
  channel: number;
}

export const DEFAULT_RECORD_INPUT: RecordInput = {
  deviceId: "",
  label: "Default microphone",
  channel: 0,
};
const KEY = "practice-lab:record-input";

export function loadRecordInput(
  storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage,
): RecordInput {
  try {
    const raw = JSON.parse(
      storage?.getItem(KEY) ?? "null",
    ) as Partial<RecordInput> | null;
    if (!raw || typeof raw !== "object") return DEFAULT_RECORD_INPUT;
    const channel =
      Number.isInteger(raw.channel) &&
      raw.channel! >= 0 &&
      raw.channel! <= INPUT_CHANNELS_MAX
        ? raw.channel!
        : 0;
    const deviceId =
      typeof raw.deviceId === "string" ? raw.deviceId.slice(0, 200) : "";
    const label =
      typeof raw.label === "string" && raw.label.trim()
        ? raw.label.slice(0, 120)
        : DEFAULT_RECORD_INPUT.label;
    return {
      deviceId,
      label: deviceId ? label : DEFAULT_RECORD_INPUT.label,
      channel,
    };
  } catch {
    return DEFAULT_RECORD_INPUT;
  }
}

export function saveRecordInput(
  input: RecordInput,
  storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage,
) {
  try {
    storage?.setItem(KEY, JSON.stringify(input));
  } catch {
    /* Private browsing: the choice lasts until the page closes. */
  }
}

/**
 * The input without voice processing (it would thin a guitar and pump its level). For one input of
 * an interface, ask for enough channels to include it; mixed, ask for stereo (most interfaces open
 * as two channels in the browser).
 */
export function inputConstraints(
  deviceId: string | undefined,
  channel: number,
): MediaTrackConstraints {
  const audio = rawAudio({ channelCount: { ideal: Math.max(2, channel) } });
  if (deviceId) audio.deviceId = { exact: deviceId };
  return audio;
}

export interface OpenInput {
  /** Mono: the chosen input, or all of them mixed. */
  stream: MediaStream;
  /** Channels the device delivered. */
  channels: number;
  /** The level, 0–1, of the last moment (only when opened with `meter`). */
  level(): number;
  stop(): void;
}

/**
 * The device's own stream for `input`: as chosen, or with none chosen the default one, but never the
 * headphones' own microphone when the phone or computer has one (phone-mic.ts).
 */
async function openStream(input: Pick<RecordInput, "deviceId" | "channel">) {
  const devices = mediaDevicesOrThrow();
  const audio = (deviceId?: string) =>
    inputConstraints(deviceId, input.channel);
  return input.deviceId
    ? devices.getUserMedia({ audio: audio(input.deviceId) })
    : openDefaultInput(phoneMicEnv(devices), audio);
}

/**
 * Open `input` as a mono stream. A one-channel microphone is used as it is; a device with more
 * channels goes through the app's own audio graph, which picks the chosen input or mixes them all
 * (a chosen input the device doesn't have is mixed too).
 */
export async function openRecordInput(
  input: RecordInput,
  options: { meter?: boolean; onMicError?: MicFailureReport } = {},
): Promise<OpenInput> {
  const raw = await countingMicFailures(
    () => openStream(input),
    options.onMicError,
  );
  const track = raw.getAudioTracks()[0];
  const channels = Math.max(1, track?.getSettings().channelCount ?? 1);
  const stopRaw = () => stopTracks(raw);
  if (channels <= 1 && !options.meter)
    return { stream: raw, channels, level: () => 0, stop: stopRaw };

  let context: AudioContext;
  try {
    context = new AudioContext();
    await context.resume().catch(() => {});
  } catch (error) {
    if (channels <= 1)
      return { stream: raw, channels, level: () => 0, stop: stopRaw };
    stopRaw();
    throw error;
  }
  let source: MediaStreamAudioSourceNode;
  try {
    source = context.createMediaStreamSource(raw);
  } catch (error) {
    stopRaw();
    void context.close().catch(() => {});
    throw error;
  }
  const mono = context.createGain();
  mono.channelCount = 1;
  mono.channelCountMode = "explicit";
  mono.channelInterpretation = "discrete";
  if (channels > 1) {
    const splitter = context.createChannelSplitter(channels);
    source.connect(splitter);
    if (input.channel > 0 && input.channel <= channels) {
      splitter.connect(mono, input.channel - 1);
    } else {
      // All inputs mixed: the average, so a guitar on any input is heard.
      const share = context.createGain();
      share.gain.value = 1 / channels;
      share.channelCount = 1;
      share.channelCountMode = "explicit";
      share.channelInterpretation = "discrete";
      for (let i = 0; i < channels; i++) splitter.connect(share, i);
      share.connect(mono);
    }
  } else {
    source.connect(mono);
  }
  const destination = context.createMediaStreamDestination();
  destination.channelCount = 1;
  mono.connect(destination);
  // A device pulled out ends its own track, not the graph's: a take would go on recording silence.
  track?.addEventListener("ended", () => stopTracks(destination.stream));
  let analyser: AnalyserNode | null = null;
  let buffer: Float32Array<ArrayBuffer> | null = null;
  if (options.meter) {
    analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    buffer = new Float32Array(analyser.fftSize);
    mono.connect(analyser);
  }
  return {
    stream: channels > 1 ? destination.stream : raw,
    channels,
    level() {
      if (!analyser || !buffer) return 0;
      analyser.getFloatTimeDomainData(buffer);
      let sum = 0;
      for (let i = 0; i < buffer.length; i++) sum += buffer[i]! * buffer[i]!;
      return Math.min(1, Math.sqrt(sum / buffer.length) * 4);
    },
    stop() {
      stopTracks(destination.stream);
      stopRaw();
      void context.close().catch(() => {});
    },
  };
}

/** Audio inputs on this device. `ask` opens the browser's microphone prompt first, so they have names. */
export async function listRecordInputs(
  ask: boolean,
  onMicError?: MicFailureReport,
): Promise<{ id: string; label: string }[]> {
  if (ask) {
    stopTracks(
      await countingMicFailures(
        () => openStream(DEFAULT_RECORD_INPUT),
        onMicError,
      ),
    );
  }
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices: { id: string; label: string }[] = [];
  let count = 0;
  for (const device of await navigator.mediaDevices.enumerateDevices()) {
    if (
      device.kind !== "audioinput" ||
      !device.deviceId ||
      device.deviceId === "default"
    )
      continue;
    count += 1;
    devices.push({
      id: device.deviceId.slice(0, 200),
      label: (device.label || `Input ${count}`).slice(0, 120),
    });
    if (devices.length >= 32) break;
  }
  return devices;
}
