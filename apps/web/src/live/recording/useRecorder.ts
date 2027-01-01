import { useCallback, useEffect, useRef, useState } from "react";
import {
  addChunk,
  extensionFor,
  finishRecording,
  recordingBlob,
  startRecording,
} from "../../services/lessons/recordings";
import { downloadBlob } from "../../services/files/download";
import { LESSONS } from "../../files/layout";
import { liveAudio, outputDelay, resumeLiveAudio } from "../mic-and-camera/audio";
import { plainMessage } from "../../app/load-state";
import { pieceWriter, recordingFolder, recordingName } from "./recording";

/**
 * Records the lesson as it happens: both people's video side by side in one frame (the other
 * person large, you in the corner) and both microphones mixed in stereo. Every few seconds the
 * newest piece is saved:
 *
 * - "folder": into a folder the musician picks on their computer (Chrome and Edge), one file per
 *   piece, joined into a single video when recording stops. If the browser closes first, the
 *   pieces are already on disk and play back joined in order (or concatenate them).
 * - "browser": into this browser's storage (everywhere else), downloaded as one file when
 *   recording stops, or recovered from the room page later.
 */

const PIECE_MS = 4000;
const FRAME_MS = 1000 / 30;
const WIDTH = 1280;
const HEIGHT = 720;

const MIME_TYPES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4",
];

export type RecordingTarget = "folder" | "browser";

export interface DirectoryHandle {
  name: string;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<DirectoryHandle>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<{
    getFile(): Promise<File>;
    createWritable(): Promise<{
      write(data: Blob): Promise<void>;
      close(): Promise<void>;
    }>;
  }>;
  removeEntry(name: string): Promise<void>;
}

type DirectoryPicker = (options?: {
  mode?: "readwrite";
  id?: string;
}) => Promise<DirectoryHandle>;

const directoryPicker = () =>
  (window as unknown as { showDirectoryPicker?: DirectoryPicker })
    .showDirectoryPicker;

export const canRecord = () =>
  typeof MediaRecorder !== "undefined" &&
  MIME_TYPES.some((type) => MediaRecorder.isTypeSupported(type));
export const canSaveToFolder = () => Boolean(directoryPicker());

interface Session {
  recorder: MediaRecorder;
  audio: AudioContext;
  /** The metronome's bus the click is taken from (kept: the shared context may be gone at stop). */
  clickBus: GainNode;
  click: DelayNode;
  destination: MediaStreamAudioDestinationNode;
  sources: {
    local: MediaStreamAudioSourceNode | null;
    remote: MediaStreamAudioSourceNode | null;
  };
  videos: { local: HTMLVideoElement; remote: HTMLVideoElement };
  timer: { stop(): void };
  writer: ReturnType<typeof pieceWriter>;
  pieces: number;
  mimeType: string;
  target: RecordingTarget;
  folder: DirectoryHandle | null;
  recordingId: string;
  baseName: string;
}

const pieceName = (index: number, mimeType: string) =>
  `part-${String(index).padStart(5, "0")}.${extensionFor(mimeType)}`;

const NOT_YET = "The last seconds couldn't be saved yet";
/** Takes that message away, and leaves any other. */
const saidNotYet = (error: string) => (error.startsWith(NOT_YET) ? "" : error);

const diskFull = (error: unknown) =>
  (error as { name?: unknown } | null)?.name === "QuotaExceededError";

/** Why it went wrong and what to do, never in the browser's own words. */
const why = (error: unknown) =>
  diskFull(error)
    ? "There's no room left on this device."
    : typeof DOMException !== "undefined" && error instanceof DOMException
      ? "Try again; if it keeps happening, reload the page."
      : plainMessage(error);

/** "Saved …", or how much of it is gone. */
const savedText = (where: string, missing: number) =>
  missing
    ? `${where}, but about ${(missing * PIECE_MS) / 1000} seconds of it couldn't be saved.`
    : `${where}.`;

/**
 * A steady frame clock. A Worker's timer keeps its pace while the tab is in the background, where
 * the page's own timers are slowed to once a second (or less) and the recording would stutter.
 */
function frameClock(ms: number, tick: () => void): { stop(): void } {
  try {
    const url = URL.createObjectURL(
      new Blob([`setInterval(() => postMessage(0), ${ms});`], {
        type: "text/javascript",
      }),
    );
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = tick;
    return { stop: () => worker.terminate() };
  } catch {
    const timer = setInterval(tick, ms);
    return { stop: () => clearInterval(timer) };
  }
}

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
};

/**
 * Whether either video has shown a new frame since the last draw. Redrawing an unchanged picture
 * still costs a full 1280×720 copy and a video frame for the encoder; when the other person's
 * camera runs at 15 fps (or is off), most of that is wasted. Browsers without frame callbacks, and
 * hidden tabs (where they don't fire), always redraw.
 */
function newFrames(videos: FrameVideo[]) {
  const supported = videos.every(
    (v) => typeof v.requestVideoFrameCallback === "function",
  );
  let fresh = true;
  if (supported) {
    for (const video of videos) {
      const watch = () =>
        video.requestVideoFrameCallback!(() => {
          fresh = true;
          watch();
        });
      watch();
    }
  }
  return () => {
    if (!supported || document.visibilityState === "hidden") return true;
    const was = fresh;
    fresh = false;
    return was;
  };
}

function offscreenVideo() {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  return video;
}

function setSource(video: HTMLVideoElement, stream: MediaStream | null) {
  if (video.srcObject === stream) return;
  video.srcObject = stream;
  if (stream) void video.play().catch(() => {});
}

/** Draw `video` scaled to fit inside the box, centered. */
function drawFitted(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  if (!video.videoWidth || !video.videoHeight) return false;
  const scale = Math.min(w / video.videoWidth, h / video.videoHeight);
  const dw = video.videoWidth * scale;
  const dh = video.videoHeight * scale;
  ctx.drawImage(video, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}

export function useRecorder({
  local,
  remote,
  title,
  roomId,
}: {
  local: MediaStream | null;
  remote: MediaStream | null;
  title: string;
  roomId: string;
}) {
  const [recording, setRecording] = useState(false);
  const [bytes, setBytes] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const session = useRef<Session | null>(null);
  /** A recording is being set up (the folder picker is open, say), or the page has gone meanwhile. */
  const starting = useRef(false);
  const gone = useRef(false);
  /** The call as it is now: the other person can join, or a device change, while the folder picker is open. */
  const streams = useRef({ local, remote });
  streams.current = { local, remote };

  // Follow the call: a reconnect brings a new stream from the other person.
  const connectAudio = useCallback(
    (s: Session, which: "local" | "remote", stream: MediaStream | null) => {
      s.sources[which]?.disconnect();
      s.sources[which] = null;
      if (stream && stream.getAudioTracks().length) {
        try {
          const source = s.audio.createMediaStreamSource(stream);
          source.connect(s.destination);
          s.sources[which] = source;
        } catch {
          // Firefox may refuse a microphone at another sample rate: the lesson and the recording go on.
          setError(
            which === "local"
              ? "This browser can't record this microphone. The recording goes on without your sound."
              : "This browser can't record the other person's sound. The recording goes on without it.",
          );
        }
      }
    },
    [],
  );

  useEffect(() => {
    const s = session.current;
    if (!s) return;
    setSource(s.videos.local, local);
    connectAudio(s, "local", local);
  }, [local, connectAudio]);

  useEffect(() => {
    const s = session.current;
    if (!s) return;
    setSource(s.videos.remote, remote);
    connectAudio(s, "remote", remote);
  }, [remote, connectAudio]);

  const begin = useCallback(
    async (target: RecordingTarget): Promise<boolean> => {
      setError("");
      setSaved("");
      const mimeType = MIME_TYPES.find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) {
        setError("This browser can't record video.");
        return false;
      }
      const baseName = recordingName(title);

      let folder: DirectoryHandle | null = null;
      if (target === "folder") {
        try {
          const parent = await directoryPicker()!({
            mode: "readwrite",
            id: "practice-lab-recordings",
          });
          folder = await recordingFolder(parent, title);
        } catch (e) {
          if ((e as Error).name !== "AbortError")
            setError(
              `Couldn't open that folder. ${diskFull(e) ? why(e) : "Try again, or choose another one."}`,
            );
          return false;
        }
        if (gone.current) return false;
      }

      const canvas = document.createElement("canvas");
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      // No transparency to blend, so the browser can skip that work on every frame.
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) {
        setError("This browser can't draw the recording.");
        return false;
      }
      const videos = { local: offscreenVideo(), remote: offscreenVideo() };
      const changed = newFrames([videos.local, videos.remote]);
      const draw = () => {
        if (!changed()) return;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        const hasRemote = drawFitted(ctx, videos.remote, 0, 0, WIDTH, HEIGHT);
        if (hasRemote) {
          // You, in the corner.
          const w = WIDTH / 4;
          const h = HEIGHT / 4;
          ctx.fillStyle = "#000";
          ctx.fillRect(WIDTH - w - 16, HEIGHT - h - 16, w, h);
          drawFitted(ctx, videos.local, WIDTH - w - 16, HEIGHT - h - 16, w, h);
        } else drawFitted(ctx, videos.local, 0, 0, WIDTH, HEIGHT);
      };
      // A timer rather than animation frames, so recording carries on while the tab is in the background.
      const timer = frameClock(FRAME_MS, draw);

      // The lesson's one audio context, shared with the metronome, whose click goes into the mix too.
      const { context: audio, clickBus } = liveAudio();
      resumeLiveAudio();
      const destination = audio.createMediaStreamDestination();
      destination.channelCount = 2;
      // The click is sent early by the headphones' delay, to be heard on time. The recording puts that back, or
      // what was played along to it would sound late.
      const click = audio.createDelay(1);
      click.delayTime.value = outputDelay(audio);
      clickBus.connect(click).connect(destination);
      const giveUp = () => {
        timer.stop();
        clickBus.disconnect(click);
        click.disconnect();
        destination.disconnect();
      };

      const recordingId = `rec-${crypto.randomUUID().slice(0, 12)}`;
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(
          new MediaStream([
            ...canvas.captureStream(30).getVideoTracks(),
            ...destination.stream.getAudioTracks(),
          ]),
          {
            mimeType,
            videoBitsPerSecond: 2_500_000,
            audioBitsPerSecond: 192_000,
          },
        );
        if (target === "browser")
          await startRecording({
            id: recordingId,
            roomId,
            title,
            mimeType,
            startedAt: Date.now(),
          });
      } catch (e) {
        giveUp();
        setError(`Couldn't start the recording. ${why(e)}`);
        return false;
      }
      if (gone.current) {
        giveUp();
        return false;
      }

      const s: Session = {
        recorder,
        audio,
        clickBus,
        click,
        destination,
        sources: { local: null, remote: null },
        videos,
        timer,
        // One write at a time, in order.
        writer: pieceWriter(
          async (index, blob) => {
            if (!folder) return addChunk(recordingId, index, blob);
            const file = await folder.getFileHandle(
              pieceName(index, mimeType),
              { create: true },
            );
            const writable = await file.createWritable();
            await writable.write(blob);
            await writable.close();
          },
          {
            saved: setBytes,
            trouble: (e) =>
              setError(
                e
                  ? `${NOT_YET}. ${diskFull(e) ? `${why(e)} ` : ""}They are kept here and tried again.`
                  : saidNotYet,
              ),
          },
        ),
        pieces: 0,
        mimeType,
        target,
        folder,
        recordingId,
        baseName,
      };
      recorder.ondataavailable = (event) => {
        if (!event.data.size) return;
        s.writer.add(s.pieces++, event.data);
      };
      try {
        const now = streams.current;
        setSource(videos.local, now.local);
        setSource(videos.remote, now.remote);
        connectAudio(s, "local", now.local);
        connectAudio(s, "remote", now.remote);
        recorder.start(PIECE_MS);
      } catch (e) {
        s.sources.local?.disconnect();
        s.sources.remote?.disconnect();
        giveUp();
        setError(`Couldn't start the recording. ${why(e)}`);
        return false;
      }
      session.current = s;
      setBytes(0);
      setStartedAt(Date.now());
      setRecording(true);
      return true;
    },
    [connectAudio, roomId, title],
  );

  /** Gives whether a recording started: not when the folder picker was closed or something failed. */
  const start = useCallback(
    async (target: RecordingTarget): Promise<boolean> => {
      if (session.current || starting.current) return false;
      starting.current = true;
      try {
        return await begin(target);
      } finally {
        starting.current = false;
      }
    },
    [begin],
  );

  const stop = useCallback(async () => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    setRecording(false);
    setBusy(true);
    try {
      if (s.recorder.state !== "inactive") {
        await new Promise<void>((resolve) => {
          s.recorder.onstop = () => resolve();
          s.recorder.stop();
        });
      }
      s.timer.stop();
      s.sources.local?.disconnect();
      s.sources.remote?.disconnect();
      // Not liveAudio(): if the page closed the shared context, that would open a new one.
      try {
        s.clickBus.disconnect(s.click);
      } catch {
        /* already apart */
      }
      s.click.disconnect();
      s.destination.disconnect();
      s.videos.local.srcObject = null;
      s.videos.remote.srcObject = null;
      const { held, lost } = await s.writer.finish();

      const fileName = `${s.baseName}.${extensionFor(s.mimeType)}`;
      if (s.folder) {
        // Join the pieces into one video, then tidy them away.
        const joined: string[] = [];
        let missing = 0;
        const whole = await (
          await s.folder.getFileHandle(fileName, { create: true })
        ).createWritable();
        for (let i = 0; i < s.pieces; i++) {
          const part = pieceName(i, s.mimeType);
          const file =
            held.get(i) ??
            (await s.folder
              .getFileHandle(part)
              .then((handle) => handle.getFile())
              .catch(() => null));
          // One that is gone leaves its gap, not a lesson in pieces.
          if (!file) {
            missing++;
            continue;
          }
          await whole.write(file);
          joined.push(part);
        }
        await whole.close();
        for (const part of joined)
          await s.folder.removeEntry(part).catch(() => {});
        setSaved(savedText(`Saved to ${s.folder.name}/${fileName}`, missing));
      } else {
        // With no room for even this, the recording still downloads.
        await finishRecording(s.recordingId).catch(() => {});
        const blob = await recordingBlob(s.recordingId, held);
        if (blob)
          downloadBlob(fileName, blob, {
            hint: { folder: "recordings", sub: LESSONS },
          });
        setSaved(
          held.size || lost
            ? `${savedText(`Saved ${fileName}`, lost)} The copy in this browser isn't complete, so keep the file.`
            : `Saved ${fileName}. A copy stays in this browser until you delete it.`,
        );
      }
      setError(saidNotYet);
    } catch (e) {
      setError(
        `Couldn't finish the recording. ${why(e)} The pieces saved so far are still there.`,
      );
    } finally {
      setBusy(false);
      setStartedAt(null);
    }
  }, []);

  // Leaving the page stops cleanly where possible; whatever was saved so far stays saved.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      void stop();
    };
  }, [stop]);

  return { recording, bytes, startedAt, error, saved, busy, start, stop };
}
