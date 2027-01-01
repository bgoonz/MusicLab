import { intlLocale, t } from "../../i18n";
import { LoadingStatus } from "../../ui/LoadingStatus";
import { useCallback, useEffect, useState } from "react";
import { classes } from "../../app/interaction/classes";
import {
  extensionFor,
  recordingBlob,
  recordingsForRoom,
  type RecordingInfo,
} from "../../services/lessons/recordings";
import { downloadBlob } from "../../services/files/download";
import { LESSONS } from "../../files/layout";
import { canRecord, canSaveToFolder, useRecorder } from "./useRecorder";
import { Button, Card } from "../../ui";
import styles from "../Live.module.css";
import { isLeaving, removeRecording } from "./remove-recording";
import { useNow } from "../useNow";
import { formatElapsed, recordingName } from "./recording";

const c = classes(styles);

const formatBytes = (bytes: number) =>
  bytes > 1e9
    ? `${(bytes / 1e9).toFixed(2)} GB`
    : `${Math.round(bytes / 1e6)} MB`;

export function RecordingPanel({
  recorder,
  roomId,
  active,
  start: startRecording,
  error: recordError,
}: {
  recorder: ReturnType<typeof useRecorder>;
  roomId: string;
  active: boolean;
  start: (mode: "folder" | "browser") => Promise<void>;
  error: string;
}) {
  const now = useNow(recorder.recording);
  const [stored, setStored] = useState<RecordingInfo[]>([]);
  const [unread, setUnread] = useState("");
  const refresh = useCallback(
    () =>
      void recordingsForRoom(roomId)
        .then((list) => setStored(list.filter((r) => !isLeaving(r.id))))
        .catch(() => {}),
    [roomId],
  );
  useEffect(refresh, [refresh, recorder.recording, recorder.saved]);

  if (!canRecord()) return null;

  async function download(info: RecordingInfo) {
    setUnread("");
    const blob = await recordingBlob(info.id).catch(() => null);
    if (!blob) setUnread(info.id);
    else
      downloadBlob(
        `${recordingName(info.title, info.startedAt)}.${extensionFor(info.mimeType)}`,
        blob,
        { hint: { folder: "recordings", sub: LESSONS } },
      );
  }

  return (
    <Card
      as="section"
      pad="sm"
      className={c("recording")}
      aria-labelledby="recording-heading"
    >
      <h2 id="recording-heading">Recording</h2>
      {recorder.recording ? (
        <div className={c("row")}>
          <span className={c("rec-dot")} aria-hidden="true" />
          <span data-testid="recording-status">
            Recording{" "}
            {recorder.startedAt ? formatElapsed(now - recorder.startedAt) : ""}{" "}
            · {formatBytes(recorder.bytes)} saved
          </span>
          <button type="button" onClick={() => void recorder.stop()}>
            Stop recording
          </button>
        </div>
      ) : active ? (
        <>
          <div className={c("row")}>
            {canSaveToFolder() && (
              <button
                type="button"
                disabled={recorder.busy}
                data-testid="record-folder"
                onClick={() => void startRecording("folder")}
              >
                Record to a folder…
              </button>
            )}
            <button
              type="button"
              disabled={recorder.busy}
              data-testid="record-browser"
              onClick={() => void startRecording("browser")}
            >
              {canSaveToFolder() ? "Record in the browser" : "Record"}
            </button>
          </div>
          <p className={c("muted small")}>
            {canSaveToFolder()
              ? "Records both of you into one video. With a folder, every few seconds of video is written to your computer as you go, so nothing is lost if the browser closes."
              : "Records both of you into one video, saved in this browser every few seconds and downloaded when you stop."}{" "}
            The other person sees that you're recording, but can't stop it: ask
            them before you start.
          </p>
        </>
      ) : (
        <p className={c("muted small")}>
          Recording is available during the call.
        </p>
      )}
      {recorder.busy && (
        <LoadingStatus>Finishing the video file…</LoadingStatus>
      )}
      {recorder.saved && (
        <p className={c("small")} role="status">
          {recorder.saved}
        </p>
      )}
      {recordError && (
        <p className={c("error small")} role="alert">
          {recordError}
        </p>
      )}
      {recorder.error && (
        <p className={c("error small")} role="alert">
          {recorder.error}
        </p>
      )}
      {!recorder.recording && stored.length > 0 && (
        <ul className={c("live-list")}>
          {stored.map((info) => (
            <li key={info.id}>
              <span className={c("small")}>
                {new Date(info.startedAt).toLocaleTimeString(intlLocale(), {
                  timeStyle: "short",
                })}{" "}
                · {formatBytes(info.bytes)}
                {info.finishedAt ? "" : " · didn't finish (recovered)"}
              </span>
              <span className={c("row")}>
                <Button size="sm" onClick={() => void download(info)}>
                  Download
                </Button>
                <Button
                  size="sm"
                  onClick={() => removeRecording(info.id, refresh)}
                >
                  Delete from browser
                </Button>
              </span>
              {unread === info.id && (
                <span className="error" role="alert">
                  {t("That recording couldn't be read.")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
