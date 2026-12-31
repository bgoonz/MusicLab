import { RetryNotice } from "../app/interaction/undo-and-retry/RetryNotice";
import { LoadingStatus } from "../ui/LoadingStatus";
import { useEffect, useId, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import { useTheme } from "../app/settings/theme";
import { leaveRow } from "../app/interaction/keep-place";
import { VideoPanel } from "../sandbox/media/video/VideoPanel";
import {
  appendVideo,
  isPlaylistId,
  isVideoPlaylist,
  isVideoReference,
  LINKED_PLAYLIST_MAX,
  PLAYLIST_VIDEO_MAX,
  RESOURCE_VIDEO_MAX,
  type SavedVideo,
  type VideoPlaylist,
  type VideoReference,
  type VideoResources as Resources,
} from "../services/tools/youtube-library";
import { SavedVideoPicker, VideoLinkForm } from "./VideoForms";
import { explainVideoError } from "./video-rules";
import { VideoThumbnail } from "./VideoThumbnail";
import { YouTubePlayer, type VideoQueue } from "./YouTubePlayer";
import { Button, Card, EmptyState, Field, Section } from "../ui";
import styles from "./VideoResources.module.css";
import { t } from "../i18n";

type Change = (current: Resources) => Resources;
type AddMode = "saved" | "link" | "playlist";
const NO_VIDEO_COMMANDS = [] as const;

/** Video links and personal playlists used by a lesson or routine. */
export function VideoResources({
  resources,
  kind,
  onChange,
}: {
  resources: Resources;
  kind: "lesson" | "routine";
  onChange?: (change: Change) => Promise<boolean>;
}) {
  const heading = useId();
  const { videos, playlists } = useServices();
  const { theme } = useTheme();
  const [mode, setMode] = useState<AddMode | null>(null);
  const [catalog, setCatalog] = useState<SavedVideo[] | null>(null);
  const [choices, setChoices] = useState<VideoPlaylist[] | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [playlistError, setPlaylistError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [playlistId, setPlaylistId] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    error: boolean;
    message: string;
  } | null>(null);
  const [queue, setQueue] = useState<VideoQueue | null>(null);
  const attached = (resources.videos ?? []).filter(isVideoReference);
  const linked = (resources.playlistIds ?? []).filter(isPlaylistId);
  const needPlaylists =
    linked.length > 0 || mode === "link" || mode === "playlist";
  const needSaved = mode === "saved";

  useEffect(() => {
    if (!needPlaylists) return;
    let active = true;
    setPlaylistError(false);
    void playlists.list().then(
      (list) => {
        if (active)
          setChoices(
            list
              .filter(isVideoPlaylist)
              .sort((a, b) => a.title.localeCompare(b.title)),
          );
      },
      () => {
        if (active) setPlaylistError(true);
      },
    );
    return () => {
      active = false;
    };
  }, [needPlaylists, playlists, attempt]);

  useEffect(() => {
    if (!needSaved) return;
    let active = true;
    setCatalogError(false);
    void videos.list().then(
      (list) => {
        if (active)
          setCatalog(list.sort((a, b) => a.title.localeCompare(b.title)));
      },
      () => {
        if (active) setCatalogError(true);
      },
    );
    return () => {
      active = false;
    };
  }, [needSaved, videos, attempt]);

  function toggle(next: AddMode) {
    setFeedback(null);
    setMode((current) => (current === next ? null : next));
  }

  const notSaved =
    kind === "lesson"
      ? t("Couldn't update the lesson.")
      : t("Couldn't update the routine.");

  async function run(
    action: () => Promise<void>,
    success: string,
    failure = notSaved,
  ) {
    setFeedback(null);
    setBusy(true);
    try {
      await action();
      setFeedback({ error: false, message: success });
      return true;
    } catch (error) {
      setFeedback({
        error: true,
        message: explainVideoError(failure, error),
      });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(change: Change) {
    if (!onChange || !(await onChange(change)))
      throw new Error(
        kind === "lesson"
          ? t("Couldn't update the lesson. Try again.")
          : t("Couldn't update the routine. Try again."),
      );
  }

  function saveVideo(video: VideoReference, destination: string) {
    if (destination) {
      return run(
        async () => {
          const saved = await playlists.update(destination, (current) => ({
            ...current,
            videos: appendVideo(current.videos, video, PLAYLIST_VIDEO_MAX),
          }));
          setChoices(
            (list) =>
              list?.map((item) => (item.id === saved.id ? saved : item)) ?? [
                saved,
              ],
          );
        },
        t("Video saved to the playlist."),
        t("Couldn't update the playlist."),
      );
    }
    return run(
      async () => {
        if (attached.length >= RESOURCE_VIDEO_MAX)
          throw new Error(
            kind === "lesson"
              ? t("This lesson can hold up to {count} videos.", {
                  count: RESOURCE_VIDEO_MAX,
                })
              : t("This routine can hold up to {count} videos.", {
                  count: RESOURCE_VIDEO_MAX,
                }),
          );
        if (attached.some((item) => item.videoId === video.videoId))
          throw new Error(
            kind === "lesson"
              ? t("This video is already on the lesson.")
              : t("This video is already on the routine."),
          );
        await save((current) => ({
          ...current,
          videos: appendVideo(current.videos ?? [], video, RESOURCE_VIDEO_MAX),
        }));
        if (mode === "saved") setMode(null);
      },
      kind === "lesson"
        ? t("Video added to the lesson.")
        : t("Video added to the routine."),
    );
  }

  const available = (choices ?? []).filter(({ id }) => !linked.includes(id));
  const selectedPlaylist = available.find(({ id }) => id === playlistId);
  const attachedIds = new Set(attached.map(({ videoId }) => videoId));
  const waitingForPlaylists =
    needPlaylists && choices === null && !playlistError;
  const retry = () => setAttempt((n) => n + 1);

  return (
    <Section
      className={styles.section}
      title={t("YouTube videos")}
      headingId={heading}
      action={onChange && <Link to="/videos">{t("YouTube library")}</Link>}
    >
      {onChange && (
        <div className="row wrap">
          <button
            type="button"
            aria-expanded={mode === "link"}
            disabled={busy}
            onClick={() => toggle("link")}
          >
            {t("Paste a YouTube link")}
          </button>
          <button
            type="button"
            aria-expanded={mode === "saved"}
            disabled={busy || attached.length >= RESOURCE_VIDEO_MAX}
            onClick={() => toggle("saved")}
          >
            {t("Add a saved video")}
          </button>
          <button
            type="button"
            aria-expanded={mode === "playlist"}
            disabled={busy || linked.length >= LINKED_PLAYLIST_MAX}
            onClick={() => toggle("playlist")}
          >
            {t("Link a playlist")}
          </button>
        </div>
      )}
      {feedback && (
        <p
          className={feedback.error ? "error" : "muted"}
          role={feedback.error ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}
      {playlistError && (
        <RetryNotice
          message={t("Couldn't load your playlists.")}
          onRetry={retry}
        />
      )}
      {waitingForPlaylists && (
        <LoadingStatus>{t("Loading playlists…")}</LoadingStatus>
      )}
      {mode === "link" && (
        <VideoLinkForm
          busy={busy}
          onSave={saveVideo}
          destinations={[
            {
              id: "",
              label: kind === "lesson" ? t("This lesson") : t("This routine"),
            },
            ...(choices ?? []).map(({ id, title }) => ({ id, label: title })),
          ]}
        />
      )}
      {mode === "saved" &&
        (catalogError ? (
          <RetryNotice
            message={t("Couldn't load your saved videos.")}
            onRetry={retry}
          />
        ) : catalog === null ? (
          <LoadingStatus>{t("Loading your videos…")}</LoadingStatus>
        ) : (
          <SavedVideoPicker
            videos={catalog.filter(({ videoId }) => !attachedIds.has(videoId))}
            busy={busy}
            action={
              kind === "lesson" ? t("Add to lesson") : t("Add to routine")
            }
            onAdd={(video) => saveVideo(video, "")}
          />
        ))}
      {mode === "playlist" &&
        choices !== null &&
        !playlistError &&
        (available.length === 0 ? (
          <p className="muted">
            {choices.length
              ? t("All your playlists are linked here.")
              : t("Create a playlist in the YouTube library first.")}
          </p>
        ) : (
          <form
            className={`row wrap ${styles.picker}`}
            onSubmit={(event) => {
              event.preventDefault();
              if (selectedPlaylist && !busy)
                void run(
                  async () => {
                    await save((current) => {
                      const ids = current.playlistIds ?? [];
                      if (ids.includes(selectedPlaylist.id)) return current;
                      if (ids.length >= LINKED_PLAYLIST_MAX)
                        throw new Error(
                          t("The playlist limit has been reached."),
                        );
                      return {
                        ...current,
                        playlistIds: [...ids, selectedPlaylist.id],
                      };
                    });
                    setPlaylistId("");
                    setMode(null);
                  },
                  kind === "lesson"
                    ? t("Playlist linked to the lesson.")
                    : t("Playlist linked to the routine."),
                );
            }}
          >
            <Field label={t("Playlist")}>
              <select
                value={selectedPlaylist?.id ?? ""}
                onChange={(event) => setPlaylistId(event.target.value)}
                disabled={busy}
                data-help-private
              >
                <option value="">{t("Choose a playlist")}</option>
                {available.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </select>
            </Field>
            <Button
              type="submit"
              variant="primary"
              disabled={!selectedPlaylist || busy}
            >
              {kind === "lesson" ? t("Link to lesson") : t("Link to routine")}
            </Button>
          </form>
        ))}

      {attached.length === 0 && linked.length === 0 && !mode && (
        <EmptyState>{t("No videos attached.")}</EmptyState>
      )}
      {attached.length > 0 && (
        <ul
          className={styles["video-list"]}
          aria-label={t("Individual videos")}
        >
          {attached.map((entry, index) => (
            <Card as="li" pad="sm" key={entry.videoId}>
              <div className="row wrap spread">
                {kind === "lesson" ? (
                  <h3 data-help-private>{entry.title}</h3>
                ) : (
                  <Button
                    variant="link"
                    className={`${styles["video-link"]} ${styles["with-thumb"]}`}
                    onClick={() => setQueue({ videos: attached, index })}
                    data-help-private
                  >
                    <VideoThumbnail videoId={entry.videoId} compact />
                    <span>{entry.title}</span>
                  </Button>
                )}
                {onChange && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={(event) => {
                      const leave = leaveRow(event.currentTarget);
                      void run(
                        () =>
                          save((current) => ({
                            ...current,
                            videos: (current.videos ?? []).filter(
                              (video) => video.videoId !== entry.videoId,
                            ),
                          })),
                        kind === "lesson"
                          ? t("Video removed from the lesson.")
                          : t("Video removed from the routine."),
                      ).then(leave);
                    }}
                  >
                    {kind === "lesson"
                      ? t("Remove from lesson")
                      : t("Remove from routine")}
                  </button>
                )}
              </div>
              {kind === "lesson" && (
                <VideoPanel
                  video={{ source: { provider: "youtube", id: entry.videoId } }}
                  theme={theme}
                  commands={NO_VIDEO_COMMANDS}
                  embed
                />
              )}
            </Card>
          ))}
        </ul>
      )}
      {linked.length > 0 && choices !== null && (
        <ul className={styles["video-list"]} aria-label={t("Linked playlists")}>
          {linked.map((id) => {
            const playlist = choices.find((item) => item.id === id);
            return (
              <Card as="li" pad="sm" key={id}>
                <div className={`row wrap spread ${styles["playlist-head"]}`}>
                  <h3 data-help-private>
                    {playlist?.title ?? t("Playlist unavailable")}
                  </h3>
                  {onChange && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(event) => {
                        const leave = leaveRow(event.currentTarget);
                        void run(
                          () =>
                            save((current) => ({
                              ...current,
                              playlistIds: (current.playlistIds ?? []).filter(
                                (item) => item !== id,
                              ),
                            })),
                          kind === "lesson"
                            ? t("Playlist unlinked from the lesson.")
                            : t("Playlist unlinked from the routine."),
                        ).then(leave);
                      }}
                    >
                      {t("Unlink playlist")}
                    </button>
                  )}
                </div>
                {playlist && (
                  <PlaylistTracks playlist={playlist} onPlay={setQueue} />
                )}
              </Card>
            );
          })}
        </ul>
      )}
      {queue && <YouTubePlayer queue={queue} onClose={() => setQueue(null)} />}
    </Section>
  );
}

export function PlaylistTracks({
  playlist,
  onPlay,
}: {
  playlist: VideoPlaylist;
  onPlay: (queue: VideoQueue) => void;
}) {
  const play = (index: number) =>
    onPlay({ videos: playlist.videos, index, title: playlist.title });
  if (playlist.videos.length === 0)
    return <p className="muted">{t("This playlist is empty.")}</p>;
  return (
    <div className={styles["playlist-body"]}>
      <div>
        <button type="button" onClick={() => play(0)}>
          {t("Play playlist")}
        </button>
      </div>
      <ol aria-label={t("Playlist videos")}>
        {playlist.videos.map((entry, index) => (
          <li key={entry.videoId}>
            <Button
              variant="link"
              className={`${styles["video-link"]} ${styles["with-thumb"]}`}
              onClick={() => play(index)}
              data-help-private
            >
              <VideoThumbnail videoId={entry.videoId} compact />
              <span>{entry.title}</span>
            </Button>
          </li>
        ))}
      </ol>
    </div>
  );
}
