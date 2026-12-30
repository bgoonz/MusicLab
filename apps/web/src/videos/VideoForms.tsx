import { youtubeVideoId } from "@practice-lab/protocol";
import { useState, type FormEvent } from "react";
import {
  VIDEO_TITLE_MAX,
  type SavedVideo,
  type VideoReference,
} from "../services/tools/youtube-library";
import { Button, Field, Notice } from "../ui";
import styles from "./VideoResources.module.css";
import { t } from "../i18n";

export function VideoLinkForm({
  onSave,
  busy,
  destinations,
}: {
  onSave: (video: VideoReference, destination: string) => Promise<boolean>;
  busy: boolean;
  destinations?: { id: string; label: string }[];
}) {
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState("");
  const selectedDestination = destinations?.some(({ id }) => id === destination)
    ? destination
    : "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const videoId = youtubeVideoId(link);
    if (!videoId) {
      setError(t("Paste a valid YouTube video link."));
      return;
    }
    setError("");
    if (
      await onSave(
        { videoId, title: title.trim() || `YouTube video ${videoId}` },
        selectedDestination,
      )
    ) {
      setLink("");
      setTitle("");
    }
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <Field label={t("YouTube link")}>
        <input
          value={link}
          required
          maxLength={2048}
          inputMode="url"
          disabled={busy}
          onChange={(event) => setLink(event.target.value)}
          data-help-private
        />
      </Field>
      <div className={styles.fields}>
        <Field label={t("Video title (optional)")}>
          <input
            value={title}
            maxLength={VIDEO_TITLE_MAX}
            disabled={busy}
            onChange={(event) => setTitle(event.target.value)}
            data-help-private
          />
        </Field>
        {destinations && destinations.length > 1 && (
          <Field label={t("Save to")}>
            <select
              value={selectedDestination}
              disabled={busy}
              onChange={(event) => setDestination(event.target.value)}
              data-help-private
            >
              {destinations.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <div>
        <Button type="submit" variant="primary" disabled={busy}>
          {t("Save video link")}
        </Button>
      </div>
      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}
    </form>
  );
}

export function SavedVideoPicker({
  videos,
  busy,
  action,
  onAdd,
}: {
  videos: SavedVideo[];
  busy: boolean;
  action: string;
  onAdd: (video: SavedVideo) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState("");
  const video = videos.find((entry) => entry.id === selected);
  if (!videos.length)
    return <p className="muted">{t("No other saved videos to add.")}</p>;

  return (
    <form
      className={`row wrap ${styles.picker}`}
      onSubmit={async (event) => {
        event.preventDefault();
        if (video && !busy && (await onAdd(video))) setSelected("");
      }}
    >
      <Field label={t("Saved video")}>
        <select
          value={video?.id ?? ""}
          onChange={(event) => setSelected(event.target.value)}
          disabled={busy}
          data-help-private
        >
          <option value="">{t("Choose a video")}</option>
          {videos.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.title}
              {entry.category ? ` (${entry.category})` : ""}
            </option>
          ))}
        </select>
      </Field>
      <Button type="submit" variant="primary" disabled={!video || busy}>
        {action}
      </Button>
    </form>
  );
}
