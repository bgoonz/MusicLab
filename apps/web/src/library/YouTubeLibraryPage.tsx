import { youtubeVideoId } from "@practice-lab/protocol";
import { useEffect, useId, useState } from "react";
import { Link } from "react-router";
import { classes } from "../app/classes";
import { useConfirm } from "../app/ConfirmDialog";
import { usePageMeta } from "../app/page-meta";
import { useServices } from "../app/services";
import { appendVideo, RESOURCE_VIDEO_MAX, savedVideoId, VIDEO_CATEGORY_MAX, VIDEO_TITLE_MAX, type SavedVideo, type VideoResources } from "../services/youtube-library";
import { PlaylistLibrary } from "../videos/PlaylistLibrary";
import { VideoThumbnail } from "../videos/VideoThumbnail";
import { YouTubePlayer, type VideoQueue } from "../videos/YouTubePlayer";
import styles from "./YouTubeLibraryPage.module.css";

const c = classes(styles);
const byTitle = (a: SavedVideo, b: SavedVideo) => a.title.localeCompare(b.title);

export function YouTubeLibraryPage() {
  usePageMeta("YouTube library | Practice Lab", "Save YouTube videos and organize them for your lessons.", { index: false });
  const { user } = useServices();
  return <YouTubeLibrary key={user.id} />;
}

function YouTubeLibrary() {
  const { videos, user } = useServices();
  const { confirm, dialog } = useConfirm();
  const [items, setItems] = useState<SavedVideo[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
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
      (list) => { if (active) setItems(list.sort(byTitle)); },
      () => { if (active) setLoadError("Couldn't load your video library."); },
    );
    return () => { active = false; };
  }, [videos, attempt]);

  const categories = [...new Map((items ?? []).filter((v) => v.category).map((v) => [v.category.toLowerCase(), v.category])).values()]
    .sort((a, b) => a.localeCompare(b));
  const search = query.trim().toLowerCase();
  const shown = (items ?? []).filter((video) => (!categoryFilter || video.category.toLowerCase() === categoryFilter)
    && `${video.title} ${video.category}`.toLowerCase().includes(search));

  async function save(videoId: string, title: string, category: string, existing?: SavedVideo) {
    const id = savedVideoId(videoId);
    if (!existing && (items?.some((video) => video.id === id) || await videos.get(id))) {
      throw new Error("This video is already in your library.");
    }
    const label = categories.find((name) => name.toLowerCase() === category.toLowerCase()) ?? category;
    const next = await videos.save({ id, videoId, title, category: label, ownerId: user.id, updatedAt: 0 });
    setItems((list) => [...(list ?? []).filter((video) => video.id !== id), next].sort(byTitle));
    if (!existing || (categoryFilter && label.toLowerCase() !== categoryFilter)) setCategoryFilter("");
    if (!existing || (search && !`${title} ${label}`.toLowerCase().includes(search))) setQuery("");
    if (existing) setEditing((current) => current === id ? null : current);
  }

  async function remove(video: SavedVideo) {
    if (!await confirm({
      title: "Remove saved video?",
      body: <p>Remove <strong>{video.title}</strong> from your library. Playlists, lessons and routines keep their copies of the link.</p>,
      action: "Remove video",
    })) return;
    setDeleting(video.id);
    setRemoveError("");
    try {
      await videos.remove(video.id);
      setItems((list) => list?.filter((item) => item.id !== video.id) ?? []);
      if (!items?.some((item) => item.id !== video.id && item.category.toLowerCase() === categoryFilter)) setCategoryFilter("");
    } catch {
      setRemoveError("Couldn't remove the video. Try again.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <main className={c("page video-library")}>
      {dialog}
      {queue && <YouTubePlayer queue={queue} onClose={() => setQueue(null)} />}
      <div>
        <p className={c("crumbs")}><Link to="/">Library</Link></p>
        <h1>YouTube library</h1>
        <p className={c("muted")}>
          Organize videos into playlists for your <Link to="/lessons">lessons</Link> and <Link to="/calendar">routines</Link>.
          {user.isGuest && " Your library is saved on this device."}
        </p>
      </div>

      <PlaylistLibrary savedVideos={items ?? []} onPlay={setQueue} />

      {loadError ? <p role="alert" className={c("error")}>{loadError} <button onClick={() => setAttempt((value) => value + 1)}>Try again</button></p>
        : items === null ? <p role="status" className={c("muted")}>Loading your videos…</p>
        : (
          <>
            <section className={c("video-card")} aria-labelledby="save-video-heading">
              <h2 id="save-video-heading">Save a video</h2>
              <VideoForm categoriesId={categoriesId} onSave={save} />
            </section>
            <datalist id={categoriesId} data-help-private>
              {categories.map((name) => <option key={name} value={name} />)}
            </datalist>

            <section className={c("saved-videos")} aria-labelledby="saved-videos-heading">
              <div className={c("row wrap spread")}>
                <h2 id="saved-videos-heading">Saved videos</h2>
                {categories.length > 0 && (
                  <label className={c("category-filter")}>
                    <span>Filter by category</span>
                    <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} data-help-private>
                      <option value="">All categories</option>
                      {categories.map((name) => <option key={name} value={name.toLowerCase()}>{name}</option>)}
                    </select>
                  </label>
                )}
              </div>
              {items.length > 0 && <label className={c("category-filter")}>
                <span>Find a saved video</span>
                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} data-help-private />
              </label>}
              {removeError && <p role="alert" className={c("error")}>{removeError}</p>}
              {items.length === 0 ? <p className={c("muted")}>No saved videos yet.</p>
                : shown.length === 0 ? <p className={c("muted")}>No saved videos match.</p> : (
                <ul className={c("video-list")}>
                  {shown.map((video) => (
                    <li key={video.id} className={c("video-card")}>
                      {editing === video.id ? (
                        <VideoForm video={video} categoriesId={categoriesId} onSave={save} onCancel={() => setEditing(null)} />
                      ) : (
                        <div className={c("saved-row")}>
                          <button type="button" className={c("video-open")} aria-label={video.title} onClick={() => setQueue({ videos: [video], index: 0 })}>
                            <VideoThumbnail videoId={video.videoId} />
                            <span className={c("video-copy")} data-help-private>
                              <span className={c("video-name")}>{video.title}</span>
                              <span className={c("muted small")}>{video.category || "Uncategorized"}</span>
                            </span>
                          </button>
                          <div className={c("row wrap")}>
                            <button type="button" disabled={deleting !== null} onClick={() => setEditing(video.id)}>Edit</button>
                            <button type="button" aria-expanded={attaching === video.id} onClick={() => setAttaching(attaching === video.id ? null : video.id)}>Add to lesson or routine</button>
                            <button type="button" className={c("danger")} disabled={deleting !== null} onClick={() => void remove(video)}>Remove</button>
                          </div>
                        </div>
                      )}
                      {attaching === video.id && <VideoDestination video={video} />}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
    </main>
  );
}

function VideoDestination({ video }: { video: SavedVideo }) {
  const { lessons, routines } = useServices();
  const [kind, setKind] = useState<"lesson" | "routine">("lesson");
  const [choices, setChoices] = useState<{ id: string; title: string }[] | null>(null);
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let active = true;
    void (kind === "lesson" ? lessons.list() : routines.list()).then(
      (records) => { if (active) setChoices(records.map(({ id, title }) => ({ id, title }))); },
      () => { if (active) setError(`Couldn't load your ${kind}s.`); },
    );
    return () => { active = false; };
  }, [kind, lessons, routines]);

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
        if (!lesson) throw new Error("This lesson is no longer available.");
        await lessons.save({ ...lesson, videos: attach(lesson) });
      } else {
        await routines.update(id, (routine) => ({ ...routine, videos: attach(routine) }));
      }
      setAdded(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn't attach the video.");
    } finally {
      setBusy(false);
    }
  }

  return <form className={c("row wrap")} onSubmit={(event) => { event.preventDefault(); void add(); }}>
    <label>Destination <select value={kind} disabled={busy} onChange={(event) => {
      setKind(event.target.value === "routine" ? "routine" : "lesson");
      setChoices(null);
      setId("");
      setError("");
      setAdded(false);
    }}>
      <option value="lesson">Lesson</option><option value="routine">Practice routine</option>
    </select></label>
    <label>Choose a {kind === "lesson" ? "lesson" : "practice routine"} <select aria-label={kind === "lesson" ? "Lesson" : "Practice routine"} value={id} disabled={busy || !choices?.length} onChange={(event) => {
      setId(event.target.value);
      setAdded(false);
      setError("");
    }} data-help-private>
      <option value="">{!choices ? "Loading…" : choices.length ? "Choose…" : `No saved ${kind}s`}</option>
      {choices?.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
    </select></label>
    <button type="submit" disabled={busy || !id || added}>Add video</button>
    {error && <p role="alert">{error}</p>}
    {added && <p role="status">Video added to the {kind}.</p>}
  </form>;
}

function VideoForm({ video, categoriesId, onSave, onCancel }: {
  video?: SavedVideo;
  categoriesId: string;
  onSave: (videoId: string, title: string, category: string, existing?: SavedVideo) => Promise<void>;
  onCancel?: () => void;
}) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState(video?.title ?? "");
  const [category, setCategory] = useState(video?.category ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const previewId = video?.videoId ?? youtubeVideoId(url);

  async function submit() {
    setError("");
    const videoId = video?.videoId ?? youtubeVideoId(url);
    if (!videoId) { setError("Paste a valid YouTube video link."); return; }
    if (!title.trim()) { setError("Enter a title for the video."); return; }
    setSaving(true);
    try {
      await onSave(videoId, title.trim(), category.trim(), video);
      setUrl("");
      setTitle("");
      setCategory("");
    } catch (cause) {
      setError((cause as Error).message || "Couldn't save the video. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={c("video-form")} onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      {!video && <label><span>YouTube link</span><input value={url} onChange={(event) => setUrl(event.target.value)} required maxLength={2048} inputMode="url" disabled={saving} data-help-private /></label>}
      {previewId && <VideoThumbnail videoId={previewId} />}
      <div className={c("video-fields")}>
        <label><span>Title</span><input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={VIDEO_TITLE_MAX} disabled={saving} data-help-private /></label>
        <label><span>Category (optional)</span><input value={category} onChange={(event) => setCategory(event.target.value)} list={categoriesId} maxLength={VIDEO_CATEGORY_MAX} disabled={saving} data-help-private /></label>
      </div>
      <div className={c("row wrap")}>
        <button type="submit" className={c("primary")} disabled={saving}>{saving ? "Saving…" : video ? "Save changes" : "Save video"}</button>
        {onCancel && <button type="button" disabled={saving} onClick={onCancel}>Cancel</button>}
      </div>
      {error && <p role="alert" className={c("error")}>{error}</p>}
    </form>
  );
}
