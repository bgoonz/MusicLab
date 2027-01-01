import { useCallback, useEffect, useRef, useState } from "react";
import { sizeText } from "../../files/size-text";
import { intlLocale, t, tn } from "../../i18n";
import {
  deleteStored,
  storedSongs,
  takesALot,
  totalBytes,
  type StoredSong,
} from "../../sandbox/media/stems/stored-songs";
import { Button } from "../../ui";
import { classes } from "../interaction/classes";
import { showNotice, showUndoFirst } from "../interaction/undo-and-retry/undo";
import { explainActionError, explainError } from "../load-state";
import styles from "./SettingsPage.module.css";

const c = classes(styles);

/** Deleted here while Undo still shows: out of the list, also when Settings is opened again meanwhile. */
const leaving = new Set<string>();

const dateOf = (at: number) =>
  at
    ? new Date(at).toLocaleDateString(intlLocale(), { dateStyle: "medium" })
    : "";

/**
 * Settings → Your data: the songs separated into instruments that this device keeps, each with a Delete (Bryan, 31
 * December 2026). One press deletes, with Undo; nothing is ever deleted by itself.
 */
export function StoredSongs() {
  const [all, setAll] = useState<StoredSong[] | null>(null);
  const [aLot, setALot] = useState(false);
  const [error, setError] = useState("");

  // The list is read again after each press, and a reading from before the delete can end last: only the newest counts.
  const newest = useRef(0);
  const load = useCallback(async () => {
    const mine = ++newest.current;
    try {
      const songs = await storedSongs();
      const shown = songs.filter((song) => !leaving.has(song.folder));
      const much = await takesALot(shown);
      if (mine !== newest.current) return;
      setALot(much);
      setAll(shown);
      setError("");
    } catch (failure) {
      if (mine === newest.current) setError(explainError(failure));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  function remove(song: StoredSong) {
    leaving.add(song.folder);
    void load();
    const back = () => {
      leaving.delete(song.folder);
      return load();
    };
    showUndoFirst({
      message: t('Deleted "{title}" from this device.', { title: song.name }),
      onUndo: back,
      forGood: () =>
        void deleteStored(song.folder)
          .then((gone) => {
            if (!gone)
              showNotice(
                t('"{title}" was kept: its result is waiting for you.', {
                  title: song.name,
                }),
              );
          })
          .catch((failure: unknown) =>
            showNotice(
              explainActionError(
                t('Couldn\'t delete "{title}".', { title: song.name }),
                failure,
              ),
            ),
          )
          .then(back),
    });
  }

  return (
    <div id="songs" className={c("settings-section")} data-testid="songs">
      <strong>{t("Separated songs")}</strong>
      <p className={c("muted small")}>
        {t(
          "Songs you separated into instruments in Song Studio, kept on this device so they open at once. Deleted, a song has to be separated again to hear its parts.",
        )}
      </p>
      {all && all.length === 0 && (
        <p className={c("muted small")} data-testid="songs-empty">
          {t("Nothing yet.")}
        </p>
      )}
      {all && all.length > 0 && (
        <>
          <p data-testid="songs-total">
            {tn(all.length, "{count} song, {size}", "{count} songs, {size}", {
              size: sizeText(totalBytes(all)),
            })}
          </p>
          {aLot && (
            <p role="status" data-testid="songs-a-lot">
              {t(
                "These songs take a lot of room on this device. Delete the ones you are done with.",
              )}
            </p>
          )}
          <ul className={c("tool-memory-list")}>
            {all.map((song) => (
              <li key={song.folder} data-testid="songs-row">
                <span>
                  <strong>{song.name}</strong>{" "}
                  <span className={c("muted small")}>
                    {[dateOf(song.at), sizeText(song.bytes)]
                      .filter(Boolean)
                      .join(" · ")}
                    {song.waits &&
                      ` · ${t("Its result is waiting for you: open or save it first.")}`}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={song.waits}
                  onClick={() => remove(song)}
                  aria-label={t('Delete "{title}"', { title: song.name })}
                >
                  {t("Delete")}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      {error && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
