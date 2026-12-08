/**
 * One raw microphone for the host: tools (pitch, onsets, the looper, takes), the /audio page and
 * live lessons in music mode all ask for the same unprocessed input.
 *
 * Voice processing is off: echo cancellation and noise suppression remove the very notes the tools
 * are trying to hear, and automatic gain pumps the level of a sustained note.
 */
export const RAW_AUDIO = Object.freeze({
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
});

/** Audio constraints without voice processing, plus any extra (a device, a channel count, a sample rate). */
export function rawAudio(
  extra: MediaTrackConstraints = {},
): MediaTrackConstraints {
  return { ...RAW_AUDIO, ...extra };
}

/** Shown as it is: callers that prefix "Couldn't open the microphone" leave this sentence alone. */
export const NO_MICROPHONE = "This browser can't use the microphone here.";

/** The browser's `mediaDevices`, or the sentence above when this page can't ask for a microphone. */
export function mediaDevicesOrThrow(): MediaDevices {
  const devices = globalThis.navigator?.mediaDevices;
  if (!devices?.getUserMedia) throw new Error(NO_MICROPHONE);
  return devices;
}

/** Whether `error` is the missing-microphone sentence (so a caller shows it without a prefix). */
export function isNoMicrophone(error: unknown): boolean {
  return error instanceof Error && error.message === NO_MICROPHONE;
}

export function stopTracks(stream: MediaStream | null | undefined) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

/** Load an AudioWorklet module from its source text. The processors stay with their callers. */
export async function addWorklet(context: BaseAudioContext, source: string) {
  const url = URL.createObjectURL(
    new Blob([source], { type: "application/javascript" }),
  );
  try {
    await context.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
