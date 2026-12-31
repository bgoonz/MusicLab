import { rawAudio } from "../../services/sound/raw-mic";

/**
 * Music mode turns off the browser's speech processing (echo cancellation, noise suppression and
 * automatic gain), which otherwise mutes sustained notes, pumps the volume and dulls the tone.
 * Without echo cancellation both people need headphones.
 */
export function audioConstraints(
  music: boolean,
  deviceId?: string | null,
): MediaTrackConstraints {
  const device = deviceId ? { deviceId: { exact: deviceId } } : {};
  return music
    ? rawAudio({
        channelCount: { ideal: 2 },
        sampleRate: { ideal: 48_000 },
        ...device,
      })
    : {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...device,
      };
}

export function videoConstraints(
  deviceId?: string | null,
): MediaTrackConstraints {
  return {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30 },
    ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
  };
}

/**
 * Whether a device coming or going means opening the microphone again: it had stopped and there is one now, or
 * the chosen one is back (`before` and `now` are the microphones' ids) while another is in use. Only at the
 * moment it comes back: one that is there but can't be opened isn't tried again and again.
 */
export function micNeedsReopening({
  ended,
  inUse,
  chosen,
  before,
  now,
}: {
  ended: boolean;
  inUse: string | undefined;
  chosen: string | null;
  before: readonly string[];
  now: readonly string[];
}): boolean {
  if (ended) return now.length > 0;
  return Boolean(
    chosen &&
    chosen !== inUse &&
    now.includes(chosen) &&
    !before.includes(chosen),
  );
}

/**
 * Opens the microphone and camera chosen in the pickers (null: the browser's default). What can't be opened
 * is given up one thing at a time, the camera before the chosen microphone: an audio interface with no
 * camera beside it is still the microphone the lesson hears. Things that would ask for the same twice are
 * left out, since each try can be another permission prompt.
 */
export function openMedia(
  devices: Pick<MediaDevices, "getUserMedia">,
  music: boolean,
  audioInput: string | null,
  videoInput: string | null,
): Promise<MediaStream> {
  const open = (audio: string | null, video: MediaTrackConstraints | false) =>
    devices.getUserMedia({ audio: audioConstraints(music, audio), video });
  let stream = open(audioInput, videoConstraints(videoInput));
  if (videoInput)
    stream = stream.catch(() => open(audioInput, videoConstraints()));
  stream = stream.catch(() => open(audioInput, false));
  // The chosen microphone is gone too: the default one.
  if (audioInput)
    stream = stream
      .catch(() => open(null, videoConstraints()))
      .catch(() => open(null, false));
  return stream;
}

/**
 * One new microphone or camera, for a choice that may be made again before it opens: only the newest answer
 * counts (`asks` numbers them), and null is one that came too late, closed again. When the chosen device can't
 * be opened the `spare` one is, and `another` is true.
 */
export async function openNewest(
  devices: Pick<MediaDevices, "getUserMedia">,
  asks: { current: number },
  chosen: MediaStreamConstraints,
  spare: MediaStreamConstraints,
): Promise<{ stream: MediaStream; another: boolean } | null> {
  const asked = ++asks.current;
  const newest = () => asks.current === asked;
  let another = false;
  let stream: MediaStream;
  try {
    stream = await devices.getUserMedia(chosen).catch((error: unknown) => {
      if (!newest()) throw error;
      another = true;
      return devices.getUserMedia(spare);
    });
  } catch (error) {
    if (!newest()) return null;
    throw error;
  }
  if (newest()) return { stream, another };
  for (const track of stream.getTracks()) track.stop();
  return null;
}
