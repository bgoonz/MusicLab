import { youtubeVideoId } from "@practice-lab/protocol";
import { useState, type FormEvent } from "react";
import { VIDEO_TITLE_MAX, type SavedVideo, type VideoReference } from "../services/youtube-library";
import styles from "./VideoResources.module.css";

export function VideoLinkForm({ onSave, busy, destinations }: {
  onSave: (video: VideoReference, destination: string) => Promise<boolean>;
  busy: boolean;
  destinations?: { id: string; label: string }[];
}) {
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState("");
  const selectedDestination = destinations?.some(({ id }) => id === destination) ? destination : "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const videoId = youtubeVideoId(link);
    if (!videoId) { setError("Paste a valid YouTube video link."); return; }
    setError("");
    if (await onSave({ videoId, title: title.trim() || `YouTube video ${videoId}` }, selectedDestination)) {
      setLink("");
      setTitle("");
    }
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <label><span>YouTube link</span><input value={link} required maxLength={2048} inputMode="url" disabled={busy}
        onChange={(event) => setLink(event.target.value)} data-help-private /></label>
      <div className={styles.fields}>
        <label><span>Video title (optional)</span><input value={title} maxLength={VIDEO_TITLE_MAX} disabled={busy}
          onChange={(event) => setTitle(event.target.value)} data-help-private /></label>
        {destinations && destinations.length > 1 && (
          <label><span>Save to</span><select value={selectedDestination}
            disabled={busy} onChange={(event) => setDestination(event.target.value)} data-help-private>
            {destinations.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select></label>
        )}
      </div>
      <div><button type="submit" className="primary" disabled={busy}>Save video link</button></div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

export function SavedVideoPicker({ videos, busy, action, onAdd }: {
  videos: SavedVideo[];
  busy: boolean;
  action: string;
  onAdd: (video: SavedVideo) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState("");
  const video = videos.find((entry) => entry.id === selected);
  if (!videos.length) return <p className="muted">No other saved videos to add.</p>;

  return (
    <form className={`row wrap ${styles.picker}`} onSubmit={async (event) => {
      event.preventDefault();
      if (video && !busy && await onAdd(video)) setSelected("");
    }}>
      <label><span>Saved video</span><select value={video?.id ?? ""} onChange={(event) => setSelected(event.target.value)} disabled={busy} data-help-private>
        <option value="">Choose a video</option>
        {videos.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}{entry.category ? ` (${entry.category})` : ""}</option>)}
      </select></label>
      <button type="submit" className="primary" disabled={!video || busy}>{action}</button>
    </form>
  );
}
