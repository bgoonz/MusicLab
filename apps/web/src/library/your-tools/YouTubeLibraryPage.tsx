import { matchesQuery } from "../search";
import { RetryNotice } from "../../app/interaction/undo-and-retry/RetryNotice";
import { LoadingStatus } from "../../ui/LoadingStatus";
import { useLeaveWarning } from "../../app/frame/leave-warning";
import { useEffect, useId, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { useConfirm } from "../../app/interaction/dialogs/ConfirmDialog";
import { usePageMeta } from "../../app/page-meta";
import { MoveBanner } from "../../app/account/move-to-account";
import { useServices } from "../../app/services";
import { changeLesson } from "../../services/lessons/lessons";
import {
  appendVideo,
  RESOURCE_VIDEO_MAX,
  savedVideoId,
  VIDEO_CATEGORY_MAX,
  VIDEO_TITLE_MAX,
  type SavedVideo,
  type VideoResources,
} from "../../services/tools/youtube-library";
import {
  sentOrQueued,
  stillThere,
} from "../../services/firestore/queued-write";
import { changeRoutine } from "../../services/practice/routines/routines";
import { PlaylistLibrary } from "../../videos/PlaylistLibrary";
import {
  explainVideoError,
  pastedVideoId,
  sharedCategory,
} from "../../videos/video-rules";
import { VideoThumbnail } from "../../videos/VideoThumbnail";
import { YouTubePlayer, type VideoQueue } from "../../videos/YouTubePlayer";
import { Button, Card, EmptyState, Field, PageHeader } from "../../ui";
import { Art } from "../../art/Art";
import { videosScene } from "../../art/scenes";
import styles from "./YouTubeLibraryPage.module.css";
import { t, tn } from "../../i18n";
import { Sentence } from "../../app/text/RichText";

const c = classes(styles);
const byTitle = (a: SavedVideo, b: SavedVideo) =>
  a.title.localeCompare(b.title);

/** Offline, a video this device never held can't be asked for: the list on screen has already been looked through. */
export const notHere = (error: unknown): null => {
  if ((error as { code?: unknown } | null)?.code === "unavailable") return null;
  throw error;
};

export function YouTubeLibraryPage() {
  usePageMeta(
    t("YouTube library | Practice Lab"),
    t("Save YouTube videos and organize them for your lessons."),
    { index: false },
  );
  const { user } = useServices();
  return <YouTubeLibrary key={user.id} />;
}

function YouTubeLibrary() {
  const { videos, user } = useServices();
  const { confirm, dialog } = useConfirm();
  const [items, setItems] = useState<SavedVideo[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  // Bumped when what was on this device moved into the account: the videos and playlists are read again.
  const [moved, setMoved] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState("");
  const [queue, setQueue] = useState<VideoQueue | null>(null);
  const [attaching, setAttaching] = useState<string | null>(null);
  const categoriesId = useId();

  useEffect(() => {
    let active = true;
    setLoadError("");
    void videos.list().then(
      (list) => {
        if (active) setItems(list.sort(byTitle));
      },
      () => {
        if (active) setLoadError(t("Couldn't load your video library."));
      },
    );
    return () => {
      active = false;
    };
  }, [videos, attempt, moved]);

  const categories = [
    ...new Map(
      (items ?? [])
        .filter((v) => v.category)
        .map((v) => [v.category.toLowerCase(), v.category]),
    ).values(),
  ].sort((a, b) => a.localeCompare(b));
  const shown = (items ?? []).filter(
    (video) =>
      // The one being edited stays, or what was typed in it would go with it.
      video.id === editing ||
      ((!categoryFilter || video.category.toLowerCase() === categoryFilter) &&
        matchesQuery(query, video.title, video.category)),
  );

  async function save(
    videoId: string,
    title: string,
    category: string,
    existing?: SavedVideo,
  ) {
    const id = savedVideoId(videoId);
    if (
      !existing &&
      (items?.some((video) => video.id === id) ||
        (await videos.get(id).catch(notHere)))
    ) {
      throw new Error(t("This video is already in your library."));
    }
    const stored = existing && (await stillThere(videos, existing));
    if (existing && !stored)
      throw new Error(t("This video was removed from your library."));
    const label = sharedCategory(items ?? [], id, category);
    const next: SavedVideo = {
      ...stored,
      id,
      videoId,
      title,
      category: label,
      ownerId: user.id,
      updatedAt: Date.now(),
    };
    await sentOrQueued(videos.save(next));
    setItems((list) =>
      [...(list ?? []).filter((video) => video.id !== id), next].sort(byTitle),
    );
    if (!existing || (categoryFilter && label.toLowerCase() !== categoryFilter))
      setCategoryFilter("");
    if (!existing || !matchesQuery(query, title, label)) setQuery("");
    if (existing) setEditing((current) => (current === id ? null : current));
  }

  async function remove(video: SavedVideo) {
    if (
      !(await confirm({
        title: t("Remove saved video?"),
        body: (
          <p>
            <Sentence
              text={t(
                "Remove {title} from your library. Playlists, lessons and routines keep their copies of the link.",
              )}
              title={<strong>{video.title}</strong>}
            />
          </p>
        ),
        action: t("Remove video"),
      }))
    )
      return;
    setDeleting(video.id);
    setRemoveError("");
    try {
      await sentOrQueued(videos.remove(video.id));
      setItems((list) => list?.filter((item) => item.id !== video.id) ?? []);
      if (
        !items?.some(
          (item) =>
            item.id !== video.id &&
            item.category.toLowerCase() === categoryFilter,
        )
      )
        setCategoryFilter("");
    } catch {
      setRemoveError(t("Couldn't remove the video. Try again."));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <main className={c("page video-library")}>
      {dialog}
      {queue && <YouTubePlayer queue={queue} onClose={() => setQueue(null)} />}
      <PageHeader
        glow="peach"
        crumbs={[{ label: t("Library"), to: "/" }]}
        title={t("YouTube library")}
      />

      <MoveBanner onMoved={() => setMoved((n) => n + 1)} />

      {loadError ? (
        <RetryNotice
          message={loadError}
          onRetry={() => setAttempt((value) => value + 1)}
        />
      ) : items === null ? (
        <LoadingStatus>{t("Loading your videos…")}</LoadingStatus>
      ) : (
        <>
          <Card
            as="section"
            className={c("save-card")}
            aria-labelledby="save-video-heading"
          >
            {items.length === 0 && (
              <div className={c("save-banner")}>
                <Art drawing={videosScene} />
                <h2 id="save-video-heading">
                  {t("Save a video to get started")}
                </h2>
              </div>
            )}
            {items.length > 0 && (
              <h2 id="save-video-heading">{t("Save a video")}</h2>
            )}
            <VideoForm categoriesId={categoriesId} onSave={save} />
          </Card>
          <datalist id={categoriesId} data-help-private>
            {categories.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>

          {items.length > 0 && (
            <section
              className={c("saved-videos")}
              aria-labelledby="saved-videos-heading"
            >
              <h2 id="saved-videos-heading">{t("Saved videos")}</h2>
              <div className={c("video-search")}>
                <Field
                  label={t("Find a saved video")}
                  className={c("find-video")}
                >
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    data-help-private
                  />
                </Field>
                {categories.length > 0 && (
                  <Field
                    label={t("Filter by category")}
                    className={c("category-filter")}
                  >
                    <select
                      value={categoryFilter}
                      onChange={(event) =>
                        setCategoryFilter(event.target.value)
                      }
                      data-help-private
                    >
                      <option value="">{t("All categories")}</option>
                      {categories.map((name) => (
                        <option key={name} value={name.toLowerCase()}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
              {removeError && (
                <p role="alert" className={c("error")}>
                  {removeError}
                </p>
              )}
              {/* Always here, so a screen reader says what a search finds. */}
              <div
                aria-live="polite"
                className={shown.length ? "sr-only" : undefined}
              >
                {shown.length === 0 ? (
                  <EmptyState>{t("No saved videos match.")}</EmptyState>
                ) : (
                  (query.trim() || categoryFilter) &&
                  tn(shown.length, "{count} video", "{count} videos")
                )}
              </div>
              {shown.length > 0 && (
                <ul className={c("video-list")}>
                  {shown.map((video) => (
                    <Card as="li" pad="sm" key={video.id}>
                      {editing === video.id ? (
                        <VideoForm
                          video={video}
                          categoriesId={categoriesId}
                          onSave={save}
                          onCancel={() => setEditing(null)}
                        />
                      ) : (
                        <div className={c("saved-row")}>
                          <button
                            type="button"
                            className={c("video-open")}
                            aria-label={video.title}
                            data-help-name={t("Play")}
                            onClick={() =>
                              setQueue({ videos: [video], index: 0 })
                            }
                          >
                            <VideoThumbnail videoId={video.videoId} />
                            <span className={c("video-copy")} data-help-private>
                              <span className={c("video-name")}>
                                {video.title}
                              </span>
                              <span className={c("muted small")}>
                                {video.category || t("Uncategorized")}
                              </span>
                            </span>
                          </button>
                          <div className={c("row wrap")}>
                            <Button
                              // One at a time: another would throw away what was typed.
                              disabled={deleting !== null || editing !== null}
                              onClick={() => setEditing(video.id)}
                            >
                              {t("Edit")}
                            </Button>
                            <Button
                              aria-expanded={attaching === video.id}
                              onClick={() =>
                                setAttaching(
                                  attaching === video.id ? null : video.id,
                                )
                              }
                            >
                              {t("Add to lesson or routine")}
                            </Button>
                            <Button
                              variant="danger"
                              disabled={deleting !== null}
                              onClick={() => void remove(video)}
                            >
                              {t("Remove")}
                            </Button>
                          </div>
                        </div>
                      )}
                      {attaching === video.id && (
                        <VideoDestination video={video} />
                      )}
                    </Card>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      <PlaylistLibrary
        savedVideos={items ?? []}
        onPlay={setQueue}
        moved={moved}
      />
    </main>
  );
}

function VideoDestination({ video }: { video: SavedVideo }) {
  const { lessons, routines } = useServices();
  const [kind, setKind] = useState<"lesson" | "routine">("lesson");
  const [choices, setChoices] = useState<
    { id: string; title: string }[] | null
  >(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadError("");
    void (kind === "lesson" ? lessons.list() : routines.list()).then(
      (records) => {
        if (active) setChoices(records.map(({ id, title }) => ({ id, title })));
      },
      () => {
        if (active)
          setLoadError(
            kind === "lesson"
              ? t("Couldn't load your lessons.")
              : t("Couldn't load your routines."),
          );
      },
    );
    return () => {
      active = false;
    };
  }, [kind, lessons, routines, attempt]);

  async function add() {
    if (!id || busy) return;
    setBusy(true);
    setError("");
    setAdded(false);
    const attach = (current: VideoResources) =>
      appendVideo(current.videos ?? [], video, RESOURCE_VIDEO_MAX);
    try {
      if (kind === "lesson") {
        const lesson = await lessons.get(id);
        if (!lesson) throw new Error(t("This lesson is no longer available."));
        await changeLesson(lessons, lesson, (current) => ({
          ...current,
          videos: attach(current),
        }));
      } else {
        const routine = await routines.get(id);
        if (!routine) throw new Error(t("Routine no longer available"));
        await changeRoutine(routines, routine, (current) => ({
          ...current,
          videos: attach(current),
        }));
      }
      setAdded(true);
    } catch (reason) {
      setError(explainVideoError(t("Couldn't attach the video."), reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="field-row"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <Field label={t("Destination")}>
        <select
          value={kind}
          disabled={busy}
          onChange={(event) => {
            setKind(event.target.value === "routine" ? "routine" : "lesson");
            setChoices(null);
            setId("");
            setError("");
            setAdded(false);
          }}
        >
          <option value="lesson">{t("Lesson")}</option>
          <option value="routine">{t("Practice routine")}</option>
        </select>
      </Field>
      <Field
        label={
          kind === "lesson"
            ? t("Choose a lesson")
            : t("Choose a practice routine")
        }
      >
        <select
          aria-label={kind === "lesson" ? t("Lesson") : t("Practice routine")}
          value={id}
          disabled={busy || !choices?.length}
          onChange={(event) => {
            setId(event.target.value);
            setAdded(false);
            setError("");
          }}
          data-help-private
        >
          <option value="">
            {!choices && !loadError
              ? t("Loading…")
              : !choices || choices.length
                ? t("Choose…")
                : kind === "lesson"
                  ? t("No saved lessons")
                  : t("No saved routines")}
          </option>
          {choices?.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </Field>
      <Button type="submit" disabled={busy || !id || added}>
        {t("Add video")}
      </Button>
      {loadError && (
        <RetryNotice
          message={loadError}
          onRetry={() => setAttempt((value) => value + 1)}
        />
      )}
      {error && <p role="alert">{error}</p>}
      {added && (
        <p role="status">
          {kind === "lesson"
            ? t("Video added to the lesson.")
            : t("Video added to the routine.")}
        </p>
      )}
    </form>
  );
}

function VideoForm({
  video,
  categoriesId,
  onSave,
  onCancel,
}: {
  video?: SavedVideo;
  categoriesId: string;
  onSave: (
    videoId: string,
    title: string,
    category: string,
    existing?: SavedVideo,
  ) => Promise<void>;
  onCancel?: () => void;
}) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState(video?.title ?? "");
  const [category, setCategory] = useState(video?.category ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const previewId = video?.videoId ?? pastedVideoId(url);
  // Typed but not saved yet: leaving the page asks first.
  const { dialog: leaveDialog } = useLeaveWarning(
    !saving &&
      (video
        ? title !== video.title || category !== (video.category ?? "")
        : url.trim() !== "" || title.trim() !== "" || category.trim() !== ""),
  );

  async function submit() {
    setError("");
    const videoId = video?.videoId ?? pastedVideoId(url);
    if (!videoId) {
      setError(t("Paste a valid YouTube video link."));
      return;
    }
    if (!title.trim()) {
      setError(t("Enter a title for the video."));
      return;
    }
    setSaving(true);
    try {
      await onSave(videoId, title.trim(), category.trim(), video);
      setUrl("");
      setTitle("");
      setCategory("");
    } catch (cause) {
      setError(explainVideoError(t("Couldn't save the video."), cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {leaveDialog}
      <form
        className={c("video-form")}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {!video && (
          <Field label={t("YouTube link")}>
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              required
              maxLength={2048}
              inputMode="url"
              disabled={saving}
              data-help-private
            />
          </Field>
        )}
        {previewId && <VideoThumbnail videoId={previewId} />}
        <div className={c("video-fields")}>
          <Field label={t("Title")}>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={VIDEO_TITLE_MAX}
              disabled={saving}
              data-help-private
            />
          </Field>
          <Field label={t("Category (optional)")}>
            <input
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              list={categoriesId}
              maxLength={VIDEO_CATEGORY_MAX}
              disabled={saving}
              data-help-private
            />
          </Field>
        </div>
        <div className={c("row wrap")}>
          <Button
            type="submit"
            variant="primary"
            className={c("save-button")}
            disabled={saving}
          >
            {saving
              ? t("Saving…")
              : video
                ? t("Save changes")
                : t("Save video")}
          </Button>
          {onCancel && (
            <Button disabled={saving} onClick={onCancel}>
              {t("Cancel")}
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className={c("error")}>
            {error}
          </p>
        )}
      </form>
    </>
  );
}
