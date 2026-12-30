/**
 * Recording with headphones in: the phone's (or computer's) own microphone, not the headphones'.
 *
 * Bryan, 18 December (TestFlight 1.0.2): "If you are recording with headphones in. It should not use the
 * headphones as the input device too. The headphones should just handle playback and the sound should
 * be recorded by the phone's microphone." A headset's microphone is made for a voice on a call: AirPods
 * and other Bluetooth headphones record through the hands-free profile, which is narrow and thin and
 * also drops the playback in the ears to call quality while it is open; a wired headset's microphone
 * hangs on the cable, far from the instrument.
 *
 * So when the musician hasn't chosen an input and the default one is a headphone's microphone, the
 * device's built-in microphone is opened instead (getUserMedia with its deviceId; on an iPhone WebKit
 * then makes it the session's preferred input, and Bluetooth headphones stay on full-quality A2DP for
 * playback). A chosen input (an audio interface, or the headset on purpose) is always opened as chosen.
 *
 * By its id, every time a headset is there. WebKit on iOS takes a getUserMedia that names no device as "let
 * iOS choose": it clears the session's preferred input, and with AirPods in iOS may take theirs. It also
 * lists the input in use first, so "the first one isn't a headset's, the default will do" worked for one take
 * (AirPods first: the phone's was asked for by id) and failed on the next (the phone's first, from that
 * take: opened as the default, and the AirPods' microphone recorded; Bryan, TestFlight 1.0.2 (43)). The
 * track's name can't be trusted straight after such an open either: it follows the route a moment later.
 * (WebKit: RealtimeMediaSourceCenter::getUserMediaDevices, CoreAudioCaptureUnit::captureDeviceChanged.)
 *
 * What a browser allows: the device names come only after the microphone was allowed on the page, so a
 * first open may get the headset's microphone; its track names it, and it is then reopened on the
 * built-in one. Where no name says which input is built in (Android, Firefox before permission), the
 * default stays. The iPhone app's own code (AudioSessionPlugin.swift) can't help here: WebKit records in its
 * own process, with an audio session of its own that the app's settings don't reach.
 */
import { currentOutput } from "./output-device";

type DeviceLike = Pick<MediaDeviceInfo, "kind" | "label" | "deviceId">;

/** A headphone's or headset's microphone, from its name (the browser's or the system's). */
export function isHeadphoneMic(label: string): boolean {
  return /airpods|headset|headphone|hands-?free|bluetooth|earpods|earbuds|buds\d*\b|beats|^(default\s*[-–:]\s*)?external microphone/i.test(
    label.trim(),
  );
}

/** The device's own microphone, from its name ("iPhone Microphone", "MacBook Pro Microphone (Built-in)"). */
export function isBuiltInMic(label: string): boolean {
  return (
    !isHeadphoneMic(label) &&
    /iphone|ipad|built-?in|internal|macbook|imac|mac mini|mac studio|studio display|microphone array/i.test(
      label,
    )
  );
}

/** What a microphone is, without its name (often a person's), for the Looper sound report. */
export const micKind = (label: string) =>
  !label
    ? "unnamed"
    : isHeadphoneMic(label)
      ? "headphones"
      : isBuiltInMic(label)
        ? "built-in"
        : "other";

/** Chrome's two stand-ins for the system's choices, listed beside the devices themselves. */
const isAlias = (device: DeviceLike) =>
  device.deviceId === "default" || device.deviceId === "communications";

/** The built-in microphone's deviceId, or null. */
export function builtInMicId(devices: readonly DeviceLike[]): string | null {
  const found = devices.find(
    (device) =>
      device.kind === "audioinput" &&
      device.deviceId &&
      !isAlias(device) &&
      isBuiltInMic(device.label),
  );
  return found ? found.deviceId : null;
}

/**
 * The input to ask for by id, or null to open the default. Only where the device names its inputs and one
 * of them is a headphone's microphone: the built-in microphone when the headphone's is the default, else
 * the default one itself (the phone's, or an audio interface). `headphones`: the name of the headphones the
 * sound goes to, for a pair the musician renamed.
 */
export function phoneMicInstead(
  devices: readonly DeviceLike[],
  headphones?: string,
): string | null {
  const inputs = devices.filter(
    (device) => device.kind === "audioinput" && device.label,
  );
  if (!inputs.length) return null;
  // Chrome lists the system's choice as "default" ("Default - AirPods"); Safari and Firefox list it first.
  const chosen =
    inputs.find((device) => device.deviceId === "default") ?? inputs[0]!;
  const headset = (device: DeviceLike) =>
    isHeadphoneMic(device.label) ||
    (Boolean(headphones) && device.label.trim() === headphones);
  if (headset(chosen)) return builtInMicId(inputs);
  // Chrome's "default" is the system's choice and stays it.
  if (isAlias(chosen) || !chosen.deviceId) return null;
  return inputs.some(headset) ? chosen.deviceId : null;
}

export interface PhoneMicEnv {
  /** getUserMedia with these constraints. */
  open(audio: MediaTrackConstraints): Promise<MediaStream>;
  /** enumerateDevices; may be missing or fail. */
  list?(): Promise<readonly DeviceLike[]>;
  /** The name of the headphones the sound goes to, where the app knows it. */
  headphones?(): string | undefined;
}

/** The page's own microphones (`devices`: navigator.mediaDevices). */
export const phoneMicEnv = (
  devices: Pick<MediaDevices, "getUserMedia" | "enumerateDevices">,
): PhoneMicEnv => ({
  open: (audio) => devices.getUserMedia({ audio }),
  ...(devices.enumerateDevices
    ? { list: () => devices.enumerateDevices() }
    : {}),
  headphones() {
    const output = currentOutput();
    return output.kind === "bluetooth" || output.kind === "wired"
      ? output.label
      : undefined;
  },
});

async function listed(env: PhoneMicEnv): Promise<readonly DeviceLike[]> {
  try {
    return (await env.list?.()) ?? [];
  } catch {
    return [];
  }
}

const stop = (stream: MediaStream) => {
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      /* already stopped */
    }
  }
};

/**
 * Open the input for recording when none was chosen: the default, but never a headphone's microphone when
 * the device's own is there, and by id whenever a headset is there (phoneMicInstead). `audio(deviceId)` builds the constraints (undefined: the default).
 * Errors are the default input's own, as before; a failure on the built-in one falls back to the default.
 */
export async function openDefaultInput(
  env: PhoneMicEnv,
  audio: (deviceId?: string) => MediaTrackConstraints,
): Promise<MediaStream> {
  // With no list to read, ask for the microphone at once.
  const before = env.list ? await listed(env) : [];
  const instead = phoneMicInstead(before, env.headphones?.());
  if (instead) {
    try {
      return await env.open(audio(instead));
    } catch {
      /* the list was stale (unplugged): the default, as before */
    }
  }
  const stream = await env.open(audio());
  const label = stream.getAudioTracks()[0]?.label ?? "";
  if (instead) return stream;
  const named = before.some((d) => d.kind === "audioinput" && d.label);
  if (named && !isHeadphoneMic(label)) return stream;
  // Names come only once the microphone is allowed: look again, whatever the track calls itself.
  const after = await listed(env);
  const id =
    phoneMicInstead(after, env.headphones?.()) ??
    (isHeadphoneMic(label) ? builtInMicId(after) : null);
  if (!id) return stream;
  // One microphone at a time on an iPhone: the headset's goes before the built-in one opens.
  stop(stream);
  try {
    return await env.open(audio(id));
  } catch {
    return await env.open(audio());
  }
}
