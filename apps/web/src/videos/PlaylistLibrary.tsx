import { LoadingStatus } from "../ui/LoadingStatus";
import { useEffect, useId, useState } from "react";
import { useConfirm } from "../app/ConfirmDialog";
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
} from "../services/youtube-library";
import { SavedVideoPicker, VideoLinkForm } from "./VideoForms";
import { VideoThumbnail } from "./VideoThumbnail";
import { PlaylistTracks } from "./VideoResources";
import type { VideoQueue } from "./YouTubePlayer";
import { Button, Card, EmptyState, Field, Notice, Section } from "../ui";
import styles from "./VideoResources.module.css";

const byTitle = (a: VideoPlaylist, b: VideoPlaylist) =>
  a.title.localeCompare(b.title);

export function PlaylistLibrary({
  savedVideos,
  onPlay,
}: {
  savedVideos: SavedVideo[];
  onPlay: (queue: VideoQueue) => void;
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
  }, [playlists, attempt]);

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
      setError(
        (cause as Error).message || "Couldn't update the playlist. Try again.",
      );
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

  async function remove(playlist: VideoPlaylist) {
    if (
      !(await confirm({
        title: "Delete this playlist?",
        body: (
          <p>
            Lessons and routines that link to <strong>{playlist.title}</strong>{" "}
            will show it as unavailable. Videos you saved on their own stay in
            your YouTube library.
          </p>
        ),
        action: "Delete playlist",
      }))
    )
      return;
    await run(async () => {
      await playlists.remove(playlist.id);
      setItems((list) => list?.filter(({ id }) => id !== playlist.id) ?? []);
      setEditing((id) => (id === playlist.id ? null : id));
    });
  }

  return (
    <Section
      className={styles.section}
      title="Playlists"
      headingId={heading}
      action={
        items !== null && (
          <Button
            aria-expanded={showCreate}
            disabled={busy}
            onClick={() => setShowCreate(!showCreate)}
          >
            New playlist
          </Button>
        )
      }
    >
      {dialog}
      {loadError ? (
        <Notice tone="bad" role="alert">
          Couldn't load your playlists.{" "}
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </Notice>
      ) : items === null ? (
        <LoadingStatus>Loading playlists…</LoadingStatus>
      ) : (
        <>
          {showCreate && (
            <PlaylistNameForm
              label="Playlist name"
              action="Create playlist"
              busy={busy}
              onSave={(title) =>
                run(async () => {
                  const saved = await playlists.save(
                    newVideoPlaylist(user.id, title),
                  );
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
            <EmptyState>No playlists yet.</EmptyState>
          )}
          {items.length > 0 && (
            <ul className={styles["video-list"]}>
              {items.map((playlist) => (
                <Card as="li" pad="sm" key={playlist.id}>
                  <div className={`row wrap spread ${styles["playlist-head"]}`}>
                    <div>
                      <h3 data-help-private>{playlist.title}</h3>
                      <span className="muted small">
                        {playlist.videos.length}{" "}
                        {playlist.videos.length === 1 ? "video" : "videos"}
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
                          ? "Done editing"
                          : "Edit playlist"}
                      </button>
                      <Button
                        variant="danger"
                        disabled={busy}
                        onClick={() => void remove(playlist)}
                      >
                        Delete playlist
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
        label="Rename playlist"
        action="Save name"
        title={playlist.title}
        busy={busy}
        onSave={(title) => onChange((current) => ({ ...current, title }))}
      />
      {playlist.videos.length < PLAYLIST_VIDEO_MAX ? (
        <>
          <SavedVideoPicker
            videos={savedVideos.filter(({ videoId }) => !ids.has(videoId))}
            busy={busy}
            action="Add to playlist"
            onAdd={add}
          />
          <details>
            <summary>Paste a YouTube link</summary>
            <VideoLinkForm busy={busy} onSave={add} />
          </details>
        </>
      ) : (
        <p className="muted">
          This playlist holds the maximum of {PLAYLIST_VIDEO_MAX} videos.
        </p>
      )}
      {playlist.videos.length > 0 && (
        <>
          <div>
            <button type="button" onClick={() => play(0)}>
              Play playlist
            </button>
          </div>
          <ol className={styles["video-list"]} aria-label="Playlist videos">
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
                      aria-label={`Move ${entry.title} up`}
                      disabled={busy || index === 0}
                      onClick={() => void move(entry.videoId, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${entry.title} down`}
                      disabled={busy || index === playlist.videos.length - 1}
                      onClick={() => void move(entry.videoId, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${entry.title} from playlist`}
                      disabled={busy}
                      onClick={() =>
                        void onChange((current) => ({
                          ...current,
                          videos: current.videos.filter(
                            ({ videoId }) => videoId !== entry.videoId,
                          ),
                        }))
                      }
                    >
                      Remove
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
