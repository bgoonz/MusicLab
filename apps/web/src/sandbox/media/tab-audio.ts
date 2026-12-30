import { streamLevel } from "./media-recorder";

/**
 * Recording the sound of this tab (lab.media.offer open "link", Song Studio 2): the musician shares
 * this tab with its sound, the app keeps only the audio track and records it with MediaRecorder while
 * YouTube's own player plays the video in the media panel. Only a computer's Chrome or Edge share a
 * tab's sound; Safari, Firefox and every phone don't, and get the microphone instead.
 *
 * The recording stays in memory (YouTube's developer policies forbid keeping copies of its audio):
 * it is never saved, separated or exported, and is let go when the player closes.
 */

/** The longest a link is recorded for, seconds (as long as lab.media.analyze covers). */
export const LINK_MAX_SECONDS = 360;

/** What tabAudioSupport looks at; the real browser by default. */
export interface TabAudioEnvironment {
  getDisplayMedia?: unknown;
  /** navigator.userAgentData, where the browser has it (Chromium only). */
  userAgentData?: {
    mobile?: boolean;
    brands?: readonly { brand: string }[];
  } | null;
  userAgent?: string;
  native?: boolean;
}

/**
 * Whether this browser can share a tab's sound: getDisplayMedia, a desktop Chromium (Chrome, Edge,
 * Opera, Brave), not the phone app. Safari has getDisplayMedia but shares no tab sound; Firefox the same.
 */
export function tabAudioSupport(
  env: TabAudioEnvironment = browserEnv(),
): boolean {
  if (env.native || typeof env.getDisplayMedia !== "function") return false;
  const data = env.userAgentData;
  if (data) {
    if (data.mobile) return false;
    return (data.brands ?? []).some((b) =>
      /chromium|chrome|edge/i.test(b.brand),
    );
  }
  // No client hints: an old Chromium, or another browser. Only a desktop Chrome or Edge string counts.
  const ua = env.userAgent ?? "";
  return /\b(Chrome|Edg)\//.test(ua) && !/Mobile|Android|iPhone|iPad/.test(ua);
}

function browserEnv(): TabAudioEnvironment {
  const nav = globalThis.navigator as
    | (Navigator & { userAgentData?: TabAudioEnvironment["userAgentData"] })
    | undefined;
  return {
    getDisplayMedia: nav?.mediaDevices?.getDisplayMedia?.bind(nav.mediaDevices),
    userAgentData: nav?.userAgentData ?? null,
    userAgent: nav?.userAgent ?? "",
  };
}

/** The options asked of getDisplayMedia: this tab, its sound untouched, the picture as small as can be. */
export const TAB_CAPTURE_OPTIONS = {
  video: {
    displaySurface: "browser",
    width: { max: 320 },
    height: { max: 240 },
    frameRate: { max: 1 },
  },
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    suppressLocalAudioPlayback: false,
    restrictOwnAudio: false,
  },
  preferCurrentTab: true,
  selfBrowserSurface: "include",
  surfaceSwitching: "exclude",
  systemAudio: "exclude",
  monitorTypeSurfaces: "exclude",
} as const;

/** Why a tab recording didn't start or stopped, as a sentence for the musician. */
export type TabCaptureProblem =
  | "refused"
  | "no-audio"
  | "unsupported"
  | "silent"
  | "ended";

export const TAB_CAPTURE_PROBLEMS: Record<TabCaptureProblem, string> = {
  refused:
    "Sharing was cancelled, so nothing was recorded. Try again and choose this tab.",
  "no-audio":
    "The tab was shared without its sound. Try again, choose this tab and keep “Also share tab audio” on.",
  unsupported:
    "This browser can't record a video's sound. Record it with the microphone instead.",
  silent:
    "No sound came through. Check the video plays out loud here, or record with the microphone instead.",
  ended: "Sharing stopped, so the recording ended.",
};

export interface TabRecording {
  /** Stop and get the sound (null when nothing was recorded). */
  stop(): Promise<Blob | null>;
  /** Stop and throw it away. */
  cancel(): void;
  /** The loudest level since the last call, 0–1, for the level indicator. */
  level(): number;
  /** Called once if the musician stops sharing from the browser's own bar. */
  onEnded(listener: () => void): void;
}

function recordingType() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const type of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"])
    if (MediaRecorder.isTypeSupported?.(type)) return type;
  return "";
}

/** An error whose `problem` says which sentence to show. */
export class TabCaptureError extends Error {
  constructor(readonly problem: TabCaptureProblem) {
    super(TAB_CAPTURE_PROBLEMS[problem]);
  }
}

/**
 * Ask to share this tab and start recording its sound. Call from a press (the prompt needs one).
 * The picture track is switched off as soon as the sound is recording (kept at its smallest, so the
 * capture stays alive) and stopped with the sound.
 */
export async function startTabRecording(
  devices: Pick<MediaDevices, "getDisplayMedia"> = navigator.mediaDevices,
): Promise<TabRecording> {
  const type = recordingType();
  if (type === null || typeof devices?.getDisplayMedia !== "function")
    throw new TabCaptureError("unsupported");
  let stream: MediaStream;
  try {
    stream = await devices.getDisplayMedia(
      TAB_CAPTURE_OPTIONS as unknown as DisplayMediaStreamOptions,
    );
  } catch (error) {
    const name = (error as { name?: string } | null)?.name ?? "";
    if (name === "NotSupportedError" || name === "TypeError")
      throw new TabCaptureError("unsupported");
    throw new TabCaptureError("refused");
  }
  const audio = stream.getAudioTracks();
  const video = stream.getVideoTracks();
  const releaseAll = () => stream.getTracks().forEach((track) => track.stop());
  if (!audio.length) {
    releaseAll();
    throw new TabCaptureError("no-audio");
  }
  const sound = new MediaStream(audio);
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(sound, type ? { mimeType: type } : {});
  } catch {
    releaseAll();
    throw new TabCaptureError("unsupported");
  }
  // The level, from the shared sound itself (not played back: the tab already plays it).
  const meter = streamLevel(sound);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  recorder.start(1000);
  // The picture isn't used: switched off and kept at its smallest. Stopping it outright ends the whole
  // capture (the sound too) in some Chrome versions, so it is let go only with the sound, at the end.
  for (const track of video) {
    track.enabled = false;
    void track
      .applyConstraints?.({ width: 1, height: 1, frameRate: 1 })
      ?.catch(() => {});
  }
  const ended = new Set<() => void>();
  let finished = false;
  const audioTrack = audio[0]!;
  audioTrack.addEventListener("ended", () => {
    if (finished) return;
    for (const listener of ended) listener();
  });
  const close = () => {
    finished = true;
    releaseAll();
    meter.close();
  };
  return {
    level: () => meter.level(),
    onEnded(listener) {
      ended.add(listener);
    },
    stop: () =>
      new Promise<Blob | null>((resolve) => {
        const done = () => {
          close();
          const mime = (recorder.mimeType || type || "audio/webm").split(
            ";",
          )[0]!;
          resolve(chunks.length ? new Blob(chunks, { type: mime }) : null);
        };
        if (recorder.state === "inactive") done();
        else {
          recorder.onstop = done;
          recorder.stop();
        }
      }),
    cancel() {
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
      close();
    },
  };
}
