import {
  VideoPlayerStateSchema,
  readVideoLink,
  type VideoPlayback,
  type VideoPlayerControl,
  type VideoSource,
} from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { classes } from "../../../app/interaction/classes";
import { SANDBOX_ORIGIN } from "../../../config";
import { RecordingNow } from "./RecordingNow";
import {
  LINK_MAX_SECONDS,
  TAB_CAPTURE_PROBLEMS,
  TabCaptureError,
  startTabRecording,
  type TabRecording,
} from "./tab-audio";
import styles from "../../ToolFrame.module.css";

const c = classes(styles);

/** Under this level for the first seconds of playing, the shared sound is taken as silent. */
const SILENT = 0.002;
const SILENT_AFTER_S = 6;

/** The YouTube video a link names, or a sentence saying why it can't be recorded. */
export function linkVideo(link: string):
  | { ok: true; source: Extract<VideoSource, { provider: "youtube" }> }
  | {
      ok: false;
      error: string;
    } {
  const read = readVideoLink(link);
  if (!read.ok) return { ok: false, error: read.error };
  if (read.source.provider !== "youtube")
    return {
      ok: false,
      error:
        "Only YouTube links can be recorded here. Open the video's sound as a file instead.",
    };
  return { ok: true, source: read.source };
}

function playerUrl(source: VideoSource, theme: "light" | "dark") {
  const url = new URL(`/${source.provider}.html`, SANDBOX_ORIGIN);
  url.hash = new URLSearchParams({
    video: JSON.stringify({ source, start: 0 }),
    theme,
  }).toString();
  return url.href;
}

type Phase =
  | { at: "ready" }
  | { at: "asking" }
  | { at: "recording"; since: number }
  | { at: "finishing" };

/**
 * Record a YouTube video's sound (lab.media.offer open "link", Song Studio 2): YouTube's own player
 * plays it here, the musician shares this tab with its sound, and the sound is recorded until the
 * video ends, they press "That's enough", or 6 minutes. Nothing is downloaded from YouTube and nothing
 * leaves the device; the recording is held in memory only and handed to the player.
 */
export function LinkCapture({
  link,
  theme,
  stopSignal,
  onRecorded,
  onRecording,
  onMicrophone,
  onCancel,
}: {
  link: string;
  theme: "light" | "dark";
  /** Bumped when the tool asks to stop (lab.media.stopRecording). */
  stopSignal: number;
  /** The recorded sound, named after the video. */
  onRecorded: (file: File) => void;
  /** Seconds recorded so far, or null when not recording (for MediaState.recording). */
  onRecording: (seconds: number | null) => void;
  onMicrophone: () => void;
  onCancel: () => void;
}) {
  const video = linkVideo(link);
  const frame = useRef<HTMLIFrameElement>(null);
  const [phase, setPhase] = useState<Phase>({ at: "ready" });
  const [player, setPlayer] = useState<VideoPlayback | null>(null);
  const [problem, setProblem] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [silent, setSilent] = useState(false);
  const recording = useRef<TabRecording | null>(null);
  const loudest = useRef(0);
  const mounted = useRef(true);
  const latestPlayer = useRef<VideoPlayback | null>(null);
  latestPlayer.current = player;
  /** The video's finished passes when this recording began, and whether it has gone back to its start since. */
  const passesBefore = useRef(0);
  const begun = useRef(false);
  const told = useRef(onRecording);
  told.current = onRecording;
  const url = video.ok ? playerUrl(video.source, theme) : null;

  const send = (command: { action: "hello" } | VideoPlayerControl) =>
    frame.current?.contentWindow?.postMessage(
      { type: "lab-video-command", command },
      SANDBOX_ORIGIN,
    );

  // The player page's state: loaded, playing, where, and any problem YouTube reported.
  useEffect(() => {
    function listen(event: MessageEvent) {
      if (
        event.source !== frame.current?.contentWindow ||
        event.origin !== SANDBOX_ORIGIN
      )
        return;
      const parsed = VideoPlayerStateSchema.safeParse(event.data);
      if (parsed.success) setPlayer(parsed.data.state);
    }
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);

  // Closed mid-way (the panel or the page): the recording is thrown away and the sharing ends.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      recording.current?.cancel();
      recording.current = null;
      told.current(null);
    };
  }, []);

  useEffect(() => {
    const changed = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);

  async function finish() {
    const running = recording.current;
    if (!running) return;
    recording.current = null;
    setPhase({ at: "finishing" });
    told.current(null);
    send({ action: "pause" });
    const blob = await running.stop();
    if (!blob || !blob.size) {
      setPhase({ at: "ready" });
      setProblem(
        "Nothing was recorded. Try again, or record with the microphone.",
      );
      return;
    }
    const id = video.ok ? video.source.id : "video";
    const extension = blob.type.includes("mp4") ? "m4a" : "webm";
    onRecorded(
      new File([blob], `YouTube video ${id}.${extension}`, { type: blob.type }),
    );
  }
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // The tool pressed its own Stop (lab.media.stopRecording).
  const firstSignal = useRef(stopSignal);
  useEffect(() => {
    if (stopSignal !== firstSignal.current) void finishRef.current();
  }, [stopSignal]);

  // While recording: the time, the 6-minute limit, a silent capture, the video's end.
  useEffect(() => {
    if (phase.at !== "recording") return;
    const timer = setInterval(() => {
      const elapsed = (Date.now() - phase.since) / 1000;
      setSeconds(elapsed);
      told.current(elapsed);
      const level = recording.current?.level() ?? 0;
      loudest.current = Math.max(loudest.current, level);
      if (elapsed > SILENT_AFTER_S && loudest.current < SILENT) setSilent(true);
      else if (level >= SILENT) setSilent(false);
      if (elapsed >= LINK_MAX_SECONDS) void finishRef.current();
    }, 250);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase.at !== "recording" || !player) return;
    const atEnd = player.duration > 0 && player.time >= player.duration - 0.75;
    // Watched to its end before recording: that state still says so until the player has gone back.
    if (!atEnd) begun.current = true;
    const ended =
      player.passes > passesBefore.current ||
      (begun.current && atEnd && !player.playing);
    if (ended) void finishRef.current();
  }, [player, phase]);

  async function share() {
    setProblem("");
    setSilent(false);
    loudest.current = 0;
    setPhase({ at: "asking" });
    try {
      const started = await startTabRecording();
      // Closed while the browser's own sharing dialog was open: let the tab go again.
      if (!mounted.current) {
        started.cancel();
        return;
      }
      recording.current = started;
      passesBefore.current = latestPlayer.current?.passes ?? 0;
      begun.current = false;
      started.onEnded(() => {
        setProblem(TAB_CAPTURE_PROBLEMS.ended);
        void finishRef.current();
      });
      // From its beginning, to its end (no passage, no repeat).
      send({
        action: "set",
        settings: { start: 0, end: null, loop: false, rate: 1, gap: 0 },
      });
      send({ action: "seek", time: 0 });
      send({ action: "play" });
      setSeconds(0);
      told.current(0);
      setPhase({ at: "recording", since: Date.now() });
    } catch (error) {
      setPhase({ at: "ready" });
      setProblem(
        error instanceof TabCaptureError
          ? error.message
          : TAB_CAPTURE_PROBLEMS.refused,
      );
    }
  }

  if (!video.ok)
    return (
      <div className={c("media-recording")} data-testid="media-link">
        <p className={c("error small")} role="alert">
          {video.error}
        </p>
        <div className={c("media-actions")}>
          <button type="button" className={c("button")} onClick={onMicrophone}>
            Record with the microphone
          </button>
          <button
            type="button"
            className={c("button ghost")}
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>
    );

  const playerError = player?.error ?? "";
  return (
    <div className={c("media-recording")} data-testid="media-link">
      {url && (
        <iframe
          ref={frame}
          className={c("media-link-frame")}
          src={url}
          title="YouTube video to record"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          onLoad={() => send({ action: "hello" })}
        />
      )}
      {playerError && (
        <p className={c("error small")} role="alert">
          {playerError} You can record it with the microphone while it plays on
          another device.
        </p>
      )}
      {problem && (
        <p className={c("error small")} role="alert">
          {problem}
        </p>
      )}
      {phase.at === "recording" ? (
        <RecordingNow
          title="Recording the video's sound"
          seconds={seconds}
          limit={LINK_MAX_SECONDS}
          level={() => recording.current?.level() ?? 0}
          stopLabel="That's enough"
          onStop={() => void finish()}
        >
          {silent && (
            <p className={c("small")} role="status">
              {TAB_CAPTURE_PROBLEMS.silent}
            </p>
          )}
          {hidden && (
            <p className={c("small")} role="status">
              Still recording. Come back to this tab to stop it.
            </p>
          )}
          {player && !player.playing && seconds > 3 && (
            <p className={c("small")} role="status">
              Press Play inside the YouTube player if the video hasn&apos;t
              started.
            </p>
          )}
        </RecordingNow>
      ) : phase.at === "finishing" ? (
        <p className={c("small")} role="status">
          Opening the recording…
        </p>
      ) : (
        <>
          <p className={c("small")}>
            Choose this tab and keep &ldquo;Also share tab audio&rdquo; on. The
            video plays from the start and its sound is recorded on this device
            only, up to 6 minutes; nothing is downloaded or kept.
          </p>
          <div className={c("media-actions")}>
            <button
              type="button"
              className={c("button primary")}
              data-testid="media-link-share"
              // Until the player has loaded it drops what it's told, and only silence would be recorded.
              disabled={
                phase.at === "asking" || Boolean(playerError) || !player?.loaded
              }
              onClick={() => void share()}
            >
              {phase.at === "asking"
                ? "Waiting for you to share…"
                : player?.loaded || playerError
                  ? "Share this tab and record"
                  : "Loading the video…"}
            </button>
            <button
              type="button"
              className={c("button")}
              onClick={onMicrophone}
            >
              Record with the microphone instead
            </button>
            <button
              type="button"
              className={c("button ghost")}
              onClick={onCancel}
            >
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}
