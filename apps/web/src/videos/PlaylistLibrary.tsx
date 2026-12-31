import { RetryNotice } from "../app/interaction/undo-and-retry/RetryNotice";
import { LoadingStatus } from "../ui/LoadingStatus";
import { useEffect, useId, useState } from "react";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { leaveRow } from "../app/interaction/keep-place";
import { useServices } from "../app/services";
import {
  appendVideo,
  isVideoPlaylist,
  newVideoPlaylist,
  PLAYLIST_VIDEO_MAX,
  VIDEO_TITLE_MAX,
  type SavedVideo,
  type VideoPlaylist,
  type VideoReference,
} from "../services/tools/youtube-library";
import { sentOrQueued } from "../services/firestore/queued-write";
import { SavedVideoPicker, VideoLinkForm } from "./VideoForms";
import { explainVideoError } from "./video-rules";
import { VideoThumbnail } from "./VideoThumbnail";
import { PlaylistTracks } from "./VideoResources";
import type { VideoQueue } from "./YouTubePlayer";
import { Button, Card, EmptyState, Field, Notice, Section } from "../ui";
import styles from "./VideoResources.module.css";
import { t, tn } from "../i18n";
import { Sentence } from "../app/text/RichText";

const byTitle = (a: VideoPlaylist, b: VideoPlaylist) =>
  a.title.localeCompare(b.title);

export function PlaylistLibrary({
  savedVideos,
  onPlay,
  moved = 0,
}: {
  savedVideos: SavedVideo[];
  onPlay: (queue: VideoQueue) => void;
  /** Goes up when playlists moved into the account: they are read again. */
  moved?: number;
}) {
  const { user, playlists } = useServices();
  const { confirm, dialog } = useConfirm();
  const heading = useId();
  const [items, setItems] = useState<VideoPlaylist[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoadError(false);
    void playlists.list().then(
      (list) => {
        if (active) setItems(list.filter(isVideoPlaylist).sort(byTitle));
      },
      () => {
        if (active) setLoadError(true);
      },
    );
    return () => {
      active = false;
    };
  }, [playlists, attempt, moved]);

  function show(saved: VideoPlaylist) {
    setItems((list) =>
      [...(list ?? []).filter(({ id }) => id !== saved.id), saved].sort(
        byTitle,
      ),
    );
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      return true;
    } catch (cause) {
      setError(explainVideoError(t("Couldn't update the playlist."), cause));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function update(
    playlist: VideoPlaylist,
    change: (current: VideoPlaylist) => VideoPlaylist,
  ) {
    return run(async () => show(await playlists.update(playlist.id, change)));
  }

  async function remove(playlist: VideoPlaylist, leave: () => void) {
    if (
      !(await confirm({
        title: t("Delete this playlist?"),
        body: (
          <p>
            <Sentence
              text={t(
                "Delete {title} everywhere it’s linked. Videos saved individually will stay available.",
              )}
              title={<strong>{playlist.title}</strong>}
            />
          </p>
        ),
        action: t("Delete playlist"),
      }))
    )
      return;
    await run(async () => {
      await sentOrQueued(playlists.remove(playlist.id));
      setItems((list) => list?.filter(({ id }) => id !== playlist.id) ?? []);
      setEditing((id) => (id === playlist.id ? null : id));
    });
    leave();
  }

  return (
    <Section
      className={styles.section}
      title={t("Playlists")}
      headingId={heading}
      action={
        items !== null && (
          <Button
            aria-expanded={showCreate}
            disabled={busy}
            onClick={() => setShowCreate(!showCreate)}
          >
            {t("New playlist")}
          </Button>
        )
      }
    >
      {dialog}
      {loadError ? (
        <RetryNotice
          message={t("Couldn't load your playlists.")}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : items === null ? (
        <LoadingStatus>{t("Loading playlists…")}</LoadingStatus>
      ) : (
        <>
          {showCreate && (
            <PlaylistNameForm
              label={t("Playlist name")}
              action={t("Create playlist")}
              busy={busy}
              onSave={(title) =>
                run(async () => {
                  const saved = newVideoPlaylist(user.id, title);
                  await sentOrQueued(playlists.save(saved));
                  show(saved);
                  setShowCreate(false);
                  setEditing(saved.id);
                })
              }
            />
          )}
          {error && (
            <Notice tone="bad" role="alert">
              {error}
            </Notice>
          )}
          {items.length === 0 && !showCreate && (
            <EmptyState>{t("No playlists yet.")}</EmptyState>
          )}
          {items.length > 0 && (
            <ul className={styles["video-list"]}>
              {items.map((playlist) => (
                <Card as="li" pad="sm" key={playlist.id}>
                  <div className={`row wrap spread ${styles["playlist-head"]}`}>
                    <div>
                      <h3 data-help-private>{playlist.title}</h3>
                      <span className="muted small">
                        {tn(
                          playlist.videos.length,
                          "{count} video",
                          "{count} videos",
                        )}
                      </span>
                    </div>
                    <div className="row wrap">
                      <button
                        type="button"
                        aria-expanded={editing === playlist.id}
                        disabled={busy}
                        onClick={() => {
                          setError("");
                          setEditing(
                            editing === playlist.id ? null : playlist.id,
                          );
                        }}
                      >
                        {editing === playlist.id
                          ? t("Done editing")
                          : t("Edit playlist")}
                      </button>
                      <Button
                        variant="danger"
                        disabled={busy}
                        onClick={(event) =>
                          void remove(playlist, leaveRow(event.currentTarget))
                        }
                      >
                        {t("Delete playlist")}
                      </Button>
                    </div>
                  </div>
                  {editing === playlist.id ? (
                    <PlaylistEditor
                      playlist={playlist}
                      savedVideos={savedVideos}
                      busy={busy}
                      onChange={(change) => update(playlist, change)}
                      onPlay={onPlay}
                    />
                  ) : (
                    <PlaylistTracks playlist={playlist} onPlay={onPlay} />
                  )}
                </Card>
              ))}
            </ul>
          )}
        </>
      )}
    </Section>
  );
}

function PlaylistNameForm({
  label,
  action,
  title = "",
  busy,
  onSave,
}: {
  label: string;
  action: string;
  title?: string;
  busy: boolean;
  onSave: (title: string) => Promise<boolean>;
}) {
  const [name, setName] = useState(title);
  return (
    <form
      className={`row wrap ${styles.picker} ${styles.form}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && name.trim() && name.trim() !== title)
          void onSave(name.trim());
      }}
    >
      <Field label={label}>
        <input
          value={name}
          maxLength={VIDEO_TITLE_MAX}
          required
          disabled={busy}
          onChange={(event) => setName(event.target.value)}
          data-help-private
        />
      </Field>
      <button
        type="submit"
        disabled={busy || !name.trim() || name.trim() === title}
      >
        {action}
      </button>
    </form>
  );
}

function PlaylistEditor({
  playlist,
  savedVideos,
  busy,
  onChange,
  onPlay,
}: {
  playlist: VideoPlaylist;
  savedVideos: SavedVideo[];
  busy: boolean;
  onChange: (
    change: (current: VideoPlaylist) => VideoPlaylist,
  ) => Promise<boolean>;
  onPlay: (queue: VideoQueue) => void;
}) {
  const ids = new Set(playlist.videos.map(({ videoId }) => videoId));
  const add = (video: VideoReference) =>
    onChange((current) => ({
      ...current,
      videos: appendVideo(current.videos, video, PLAYLIST_VIDEO_MAX),
    }));
  const move = (videoId: string, direction: -1 | 1) =>
    onChange((current) => {
      const videos = [...current.videos];
      const index = videos.findIndex((entry) => entry.videoId === videoId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= videos.length) return current;
      [videos[index], videos[target]] = [videos[target]!, videos[index]!];
      return { ...current, videos };
    });
  const play = (index: number) =>
    onPlay({ title: playlist.title, videos: playlist.videos, index });

  return (
    <div className={styles["playlist-body"]}>
      <PlaylistNameForm
        label={t("Rename playlist")}
        action={t("Save name")}
        title={playlist.title}
        busy={busy}
        onSave={(title) => onChange((current) => ({ ...current, title }))}
      />
      {playlist.videos.length < PLAYLIST_VIDEO_MAX ? (
        <>
          <SavedVideoPicker
            videos={savedVideos.filter(({ videoId }) => !ids.has(videoId))}
            busy={busy}
            action={t("Add to playlist")}
            onAdd={add}
          />
          <details>
            <summary>{t("Paste a YouTube link")}</summary>
            <VideoLinkForm busy={busy} onSave={add} />
          </details>
        </>
      ) : (
        <p className="muted">
          {t("This playlist holds the maximum of {count} videos.", {
            count: PLAYLIST_VIDEO_MAX,
          })}
        </p>
      )}
      {playlist.videos.length > 0 && (
        <>
          <div>
            <button type="button" onClick={() => play(0)}>
              {t("Play playlist")}
            </button>
          </div>
          <ol
            className={styles["video-list"]}
            aria-label={t("Playlist videos")}
          >
            {playlist.videos.map((entry, index) => (
              <li key={entry.videoId}>
                <div className="row wrap spread">
                  <Button
                    variant="link"
                    className={`${styles["video-link"]} ${styles["with-thumb"]}`}
                    onClick={() => play(index)}
                    data-help-private
                  >
                    <VideoThumbnail videoId={entry.videoId} compact />
                    <span>{entry.title}</span>
                  </Button>
                  <div className="row wrap">
                    <button
                      type="button"
                      aria-label={t("Move {title} up", { title: entry.title })}
                      data-help-name="Move up"
                      // Not disabled: the keyboard would lose its place at each move.
                      aria-disabled={busy || index === 0 || undefined}
                      onClick={() => {
                        if (!busy && index > 0) void move(entry.videoId, -1);
                      }}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={t("Move {title} down", {
                        title: entry.title,
                      })}
                      data-help-name="Move down"
                      aria-disabled={
                        busy ||
                        index === playlist.videos.length - 1 ||
                        undefined
                      }
                      onClick={() => {
                        if (!busy && index < playlist.videos.length - 1)
                          void move(entry.videoId, 1);
                      }}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      aria-label={t("Remove {title} from playlist", {
                        title: entry.title,
                      })}
                      data-help-name={t("Remove")}
                      disabled={busy}
                      onClick={(event) => {
                        const leave = leaveRow(event.currentTarget);
                        void onChange((current) => ({
                          ...current,
                          videos: current.videos.filter(
                            ({ videoId }) => videoId !== entry.videoId,
                          ),
                        })).then(leave);
                      }}
                    >
                      {t("Remove")}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
