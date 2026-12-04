import { useEffect, useState } from "react";
import { Link } from "react-router";
import { classes } from "../app/classes";
import { useServices } from "../app/services";
import { isLessonVideo, LESSON_VIDEO_MAX, youtubeWatchUrl, type LessonVideo, type SavedVideo } from "../services/youtube-library";
import styles from "./LessonPage.module.css";

const c = classes(styles);

export function LessonVideos({ attached, onChange }: {
  attached: LessonVideo[];
  onChange: (change: (current: LessonVideo[]) => LessonVideo[]) => Promise<boolean>;
}) {
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const videoList = attached.filter(isLessonVideo);
  const full = attached.length >= LESSON_VIDEO_MAX;

  async function change(update: (current: LessonVideo[]) => LessonVideo[]) {
    setSaving(true);
    try {
      return await onChange(update);
    } finally {
      setSaving(false);
    }
  }

  async function attach({ videoId, title }: SavedVideo) {
    const saved = await change((current) => current.length < LESSON_VIDEO_MAX && !current.some((video) => video?.videoId === videoId)
      ? [...current, { videoId, title }]
      : current);
    if (saved) setChoosing(false);
  }

  return (
    <section className={c("lesson-section")} aria-labelledby="lesson-videos-title">
      <div className={c("shelf-head row wrap")}>
        <h2 id="lesson-videos-title">YouTube videos</h2>
        <Link to="/videos">YouTube library</Link>
        {!full && <button type="button" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>Add a saved video</button>}
      </div>
      {choosing && !full && <VideoPicker attached={videoList} busy={saving} onAdd={attach} />}
      {videoList.length === 0 && !choosing && <p className={c("muted")}>No videos attached.</p>}
      {videoList.length > 0 && (
        <ul className={c("lesson-video-list")}>
          {videoList.map((video) => (
            <li key={video.videoId} className={c("row wrap spread")}>
              <a href={youtubeWatchUrl(video.videoId)} target="_blank" rel="noreferrer" data-help-private>{video.title}</a>
              <button type="button" disabled={saving} onClick={() => void change((current) => current.filter((item) => item?.videoId !== video.videoId))}>
                Remove from lesson
              </button>
            </li>
          ))}
        </ul>
      )}
      {full && <p className={c("muted")}>This lesson has reached its limit of {LESSON_VIDEO_MAX} videos.</p>}
    </section>
  );
}

function VideoPicker({ attached, busy, onAdd }: {
  attached: LessonVideo[];
  busy: boolean;
  onAdd: (video: SavedVideo) => Promise<void>;
}) {
  const { videos } = useServices();
  const [items, setItems] = useState<SavedVideo[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState("");

  useEffect(() => {
    let active = true;
    setError(false);
    void videos.list().then(
      (list) => { if (active) setItems(list.sort((a, b) => a.title.localeCompare(b.title))); },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, [videos, attempt]);

  if (error) return <p role="alert" className={c("error")}>Couldn't load your videos. <button onClick={() => setAttempt((n) => n + 1)}>Try again</button></p>;
  if (!items) return <p role="status" className={c("muted")}>Loading your videos…</p>;
  if (items.length === 0) return <p>Save a video in your YouTube library first.</p>;

  const attachedIds = new Set(attached.map((video) => video.videoId));
  const available = items.filter((video) => !attachedIds.has(video.videoId));
  const video = available.find((item) => item.id === selected);
  if (available.length === 0) return <p className={c("muted")}>All your saved videos are already attached.</p>;

  return (
    <form className={c("row wrap lesson-video-picker")} onSubmit={(event) => { event.preventDefault(); if (video && !busy) void onAdd(video); }}>
      <label>
        <span>Saved video</span>
        <select value={video?.id ?? ""} onChange={(event) => setSelected(event.target.value)} disabled={busy} data-help-private>
          <option value="">Choose a video</option>
          {available.map((item) => <option key={item.id} value={item.id}>{item.title}{item.category ? ` (${item.category})` : ""}</option>)}
        </select>
      </label>
      <button type="submit" className={c("primary")} disabled={!video || busy}>Add to lesson</button>
    </form>
  );
}
