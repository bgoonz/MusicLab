import { isSafari } from "../../../app/banners/get-app";
import { t } from "../../../i18n";
import { isAndroid, isAppleMobile } from "../../sound-check/midi-support";
import { openDefaultInput, phoneMicEnv } from "../../../services/sound/phone-mic";

/**
 * "Record yourself" in the app's media player (MediaPanel, offer `record`): the microphone recorded
 * with MediaRecorder, raw (no echo cancelling or noise suppression, which smear chords), handed back
 * as a file the player opens like any other. The tool never gets the sound.
 */

/** The longest recording, seconds: as long as lab.media.analyze covers. */
export const RECORD_MAX_SECONDS = 360;

export interface Recording {
  /** Stop and get the file (named "My recording 14.05.32"). */
  stop(): Promise<File>;
  /** Stop and throw it away. */
  cancel(): void;
  /** The loudest level since the last call, 0–1, for the recording's level indicator. */
  level(): number;
  /** Set to hear that it ended by itself: the microphone was unplugged, or the phone took it back. */
  onEnded?: () => void;
}

/** A level meter on a stream that plays nothing; `level()` is 0 where Web Audio can't. */
export function streamLevel(stream: MediaStream): {
  level(): number;
  close(): void;
} {
  try {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    return {
      level() {
        analyser.getFloatTimeDomainData(buffer);
        let peak = 0;
        for (const v of buffer) peak = Math.max(peak, Math.abs(v));
        return Math.min(1, peak);
      },
      close: () => void context.close().catch(() => {}),
    };
  } catch {
    return { level: () => 0, close() {} };
  }
}

/** A sentence for a microphone that wouldn't open. */
export function recordError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return t(
      "The microphone is blocked here. Allow it in the browser's (or phone's) settings, or open a recording instead.",
    );
  if (name === "NotFoundError")
    return t("No microphone found. Plug one in, or open a recording instead.");
  return t(
    "Couldn't start recording on this device. Open a recording instead.",
  );
}

/**
 * What to record as, best first. Safari (and every browser on an iPhone) has recorded WebM too since 18.4, which
 * GarageBand and Files don't open, so it is asked for M4A first.
 */
export function recordingTypes(
  apple = isAppleMobile() || (isSafari(navigator.userAgent) && !isAndroid()),
): string[] {
  const types = ["audio/ogg;codecs=opus", "audio/webm"];
  return apple
    ? ["audio/mp4", "audio/webm;codecs=opus", ...types]
    : ["audio/webm;codecs=opus", "audio/mp4", ...types];
}

/** The first type this browser records (Safari: mp4; Chrome and Firefox: webm or ogg). */
function recordingType() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const type of recordingTypes())
    if (MediaRecorder.isTypeSupported?.(type)) return type;
  return "";
}

/**
 * One recording starting at a time. `stop()` while the browser still asks for the microphone throws the
 * recording away once it opens; `begin()` then gives null, as it does while another is starting.
 */
export function recordingStarter(
  start: () => Promise<Recording> = () => startRecording(),
) {
  let starting = false;
  let stopped = false;
  return {
    stop() {
      stopped = true;
    },
    async begin(): Promise<Recording | null> {
      // Record pressed again at the same prompt: it is wanted after all.
      stopped = false;
      if (starting) return null;
      starting = true;
      try {
        const recording = await start();
        if (!stopped) return recording;
        recording.cancel();
        return null;
      } finally {
        starting = false;
      }
    },
  };
}

export async function startRecording(now = new Date()): Promise<Recording> {
  const type = recordingType();
  if (type === null) throw new Error("MediaRecorder isn't available");
  // With headphones in, the phone's (or computer's) own microphone, not theirs (services/sound/phone-mic.ts).
  const stream = await openDefaultInput(
    phoneMicEnv(navigator.mediaDevices),
    (id) => ({
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: true,
      ...(id ? { deviceId: { exact: id } } : {}),
    }),
  );
  const meter = streamLevel(stream);
  const release = () => {
    meter.close();
    stream.getTracks().forEach((track) => track.stop());
  };
  const chunks: Blob[] = [];
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, type ? { mimeType: type } : {});
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.start(1000);
  } catch (error) {
    release();
    throw error;
  }
  const two = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getHours()}.${two(now.getMinutes())}.${two(now.getSeconds())}`;
  const recording: Recording = {
    level: () => meter.level(),
    stop: () =>
      new Promise<File>((resolve) => {
        recorder.onstop = () => {
          release();
          const mime = (recorder.mimeType || type || "audio/webm").split(
            ";",
          )[0]!;
          const extension = mime.includes("mp4")
            ? "m4a"
            : mime.includes("ogg")
              ? "ogg"
              : "webm";
          resolve(
            new File(chunks, `My recording ${stamp}.${extension}`, {
              type: mime,
            }),
          );
        };
        if (recorder.state === "inactive") recorder.onstop(new Event("stop"));
        else recorder.stop();
      }),
    cancel: () => {
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
      release();
    },
  };
  // A track that ends stops the recorder, which hands over its last piece before this.
  recorder.onstop = () => recording.onEnded?.();
  return recording;
}
