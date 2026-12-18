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
 * What a browser allows: the device names come only after the microphone was allowed on the page, so a
 * first open may get the headset's microphone; its track names it, and it is then reopened on the
 * built-in one. Where no name says which input is built in (Android, Firefox before permission), the
 * default stays. The iPhone app also sets the built-in microphone itself whenever the input would be
 * Bluetooth (AudioSessionPlugin.swift, from the build after 1.0.2 (39)).
 */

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
 * The input to open instead of the default: the built-in microphone when the default input is a
 * headphone's microphone and the device names its inputs; null to open the default.
 */
export function phoneMicInstead(devices: readonly DeviceLike[]): string | null {
  const inputs = devices.filter(
    (device) => device.kind === "audioinput" && device.label,
  );
  if (!inputs.length) return null;
  // Chrome lists the system's choice as "default" ("Default - AirPods"); Safari and Firefox list it first.
  const chosen =
    inputs.find((device) => device.deviceId === "default") ?? inputs[0]!;
  return isHeadphoneMic(chosen.label) ? builtInMicId(inputs) : null;
}

export interface PhoneMicEnv {
  /** getUserMedia with these constraints. */
  open(audio: MediaTrackConstraints): Promise<MediaStream>;
  /** enumerateDevices; may be missing or fail. */
  list?(): Promise<readonly DeviceLike[]>;
}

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
 * Open the default input for recording, unless it is a headphone's microphone and the device's own is
 * there: then the device's own. `audio(deviceId)` builds the constraints (undefined: the default).
 * Errors are the default input's own, as before; a failure on the built-in one falls back to the default.
 */
export async function openDefaultInput(
  env: PhoneMicEnv,
  audio: (deviceId?: string) => MediaTrackConstraints,
): Promise<MediaStream> {
  const instead = phoneMicInstead(await listed(env));
  if (instead) {
    try {
      return await env.open(audio(instead));
    } catch {
      /* the list was stale (unplugged): the default, as before */
    }
  }
  const stream = await env.open(audio());
  const label = stream.getAudioTracks()[0]?.label ?? "";
  if (instead || !isHeadphoneMic(label)) return stream;
  // Names come only once the microphone is allowed: this one says it is the headset's.
  const id = builtInMicId(await listed(env));
  if (!id) return stream;
  // One microphone at a time on an iPhone: the headset's goes before the built-in one opens.
  stop(stream);
  try {
    return await env.open(audio(id));
  } catch {
    return await env.open(audio());
  }
}
