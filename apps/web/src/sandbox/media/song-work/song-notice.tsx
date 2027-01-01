import { Link } from "react-router";
import { currentCover } from "../../../app/interaction/dialogs/cover";
import { raiseRetry } from "../../../app/interaction/undo-and-retry/retry-notice";
import { showNotice } from "../../../app/interaction/undo-and-retry/undo";
import { t } from "../../../i18n";
import { templatePath } from "../../../library/practice-pages/practice-routes";
import { toolBusy } from "../../../services/tools/tool-busy";
import { saveSong, toMyFiles } from "./song-files";
import {
  onSongs,
  openSong,
  resumeSongs,
  songToTell,
  toldOf,
  type Work,
} from "./song-work";

/**
 * "Your song is ready", on whatever page the musician is on (Bryan, 31 December 2026): the app's one floating notice
 * (app/interaction/undo-and-retry/RetryNotice.tsx), with Save to My files and Open in Song Studio. It stays until it is answered.
 * Never over somebody who plays or records, or over a tool in full page: it comes once they have stopped.
 */

/** Quiet for this long before it comes, so it doesn't slip in between two goes. */
export const QUIET_MS = 3000;
const LOOK_MS = 500;

let shown: { work: Work; lower: () => void } | null = null;
let busyAt = -Infinity;
let timer: ReturnType<typeof setInterval> | null = null;

function lower() {
  shown?.lower();
  shown = null;
}

function raise(work: Work) {
  const { kept } = work;
  const ready = kept.status === "ready";
  const open = () => {
    lower();
    return openSong(work);
  };
  const link = (
    <Link
      to={templatePath("song-studio")}
      onClick={(event) => {
        // Song Studio is on the page already: it opens the song itself.
        if (open()) event.preventDefault();
      }}
    >
      {t("Open in {tool}", { tool: "Song Studio" })}
    </Link>
  );
  const save = async () => {
    lower();
    toldOf(work);
    try {
      await saveSong(work);
    } catch {
      showNotice(t("{name} couldn't be saved.", { name: kept.name }));
      kept.told = false;
      look();
    }
  };
  shown = {
    work,
    lower: raiseRetry({
      message: ready
        ? t("Your song is ready")
        : t("Your song couldn't be finished"),
      detail: [kept.name, kept.why].filter(Boolean).join(": "),
      reads: false,
      testId: "song-notice",
      ...(ready
        ? {
            label: toMyFiles() ? t("Save to My files") : t("Download"),
            retry: () => void save(),
          }
        : { label: "", retry: () => {} }),
      extra: link,
      close: () => {
        lower();
        toldOf(work);
      },
    }),
  };
}

/** Shows, changes or takes away the notice, and goes on looking while there is something to say. */
function look() {
  const next = songToTell();
  if (toolBusy() || currentCover()) busyAt = performance.now();
  const quiet = performance.now() - busyAt >= QUIET_MS;
  if (shown && (shown.work !== next || !quiet)) lower();
  if (next && !shown && quiet) raise(next);
  if (next) timer ??= setInterval(look, LOOK_MS);
  else if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

let started = false;
/** From now on, songs finished after their page was left are told of. */
export function showSongs(): void {
  if (started) return;
  started = true;
  onSongs(look);
  void resumeSongs();
}
