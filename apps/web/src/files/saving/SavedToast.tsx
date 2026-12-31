import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { classes } from "../../app/interaction/classes";
import { currentCover, subscribeCover } from "../../app/interaction/dialogs/cover";
import { Icon } from "../../app/frame/icons";
import { IS_NATIVE } from "../../platform";
import { Button } from "../../ui";
import { t, tn } from "../../i18n";
import { showNotice } from "../../app/interaction/undo-and-retry/undo";
import { toolBusy } from "../../services/tools/tool-busy";
import { ConnectDrive } from "../connect/ConnectDrive";
import { filesHref, onAnnouncement, type Announcement } from "./announce";
import { isKnownFolder } from "../layout";
import styles from "./SavedToast.module.css";

const c = classes(styles);

/** How long each kind stays, unless the pointer or focus is on it. */
const SHOW_MS = {
  saved: 7_000,
  failed: 12_000,
  tip: 12_000,
  drive: 30_000,
  offer: 20_000,
  left: 60_000,
} as const;

/** A folder path as the page shows it: known folders translated, joined with "›". */
export function placeText(path: readonly string[]): string {
  return path.map((part) => (isKnownFolder(part) ? t(part) : part)).join(" › ");
}

/**
 * The note after a save (docs/plans/product/my-files.md#the-page-files): where the file went, with Open and, in the
 * app, Share; that the folder couldn't take it and what happened instead; or, once, that a folder can keep
 * the website's downloads organized. Rendered once, in App.tsx;
 * drawn inside a tool, a video or a dialog while that covers the window, as the Undo message is (cover.ts).
 */
export function SavedToast() {
  const [shown, setShown] = useState<{ note: Announcement; id: number } | null>(
    null,
  );
  const [held, setHeld] = useState(false);
  const cover = useSyncExternalStore(subscribeCover, currentCover, () => null);
  const count = useRef(0);
  const navigate = useNavigate();

  useEffect(
    () =>
      onAnnouncement((note) => {
        setShown({ note, id: ++count.current });
        // The last note may have closed under the pointer, which then never leaves it.
        setHeld(false);
      }),
    [],
  );
  // Moved into or out of what covers the window: drawn anew, so the pointer and focus on it are gone.
  useEffect(() => setHeld(false), [cover]);
  useEffect(() => {
    if (!shown || held) return;
    const timer = window.setTimeout(
      () => setShown(null),
      SHOW_MS[shown.note.type],
    );
    return () => window.clearTimeout(timer);
  }, [shown, held]);
  useEffect(() => {
    if (shown?.note.type !== "left") return;
    return shown.note.untilSignedIn(() => setShown(null));
  }, [shown]);

  useEffect(() => {
    if (shown?.note.type !== "offer") return;
    const { closed } = shown.note;
    // They play or record again: out of the way.
    const timer = window.setInterval(() => {
      if (toolBusy()) setShown(null);
    }, 500);
    return () => {
      window.clearInterval(timer);
      closed();
    };
  }, [shown]);

  if (!shown) return null;
  const { note } = shown;
  const close = () => setShown(null);
  const go = (href: string) => {
    close();
    void navigate(href);
  };

  let title: string;
  let detail: string;
  let actions: ReactNode;
  if (note.type === "saved") {
    title =
      note.backing === "app"
        ? t("Saved to My files")
        : t("Saved to {folder}", { folder: note.label });
    detail = placeText([...note.file.path, note.file.name]);
    actions = (
      <>
        {note.backing === "app" && (
          <Button
            size="sm"
            icon={<Icon name="share" size={16} />}
            onClick={() => {
              void import("../storage/location").then(
                async ({ filesState }) => {
                  const state = filesState();
                  if (state.status === "app")
                    await state.store.share?.(note.file);
                },
              );
            }}
          >
            {t("Share")}
          </Button>
        )}
        <Button
          size="sm"
          variant="primary"
          onClick={() => go(filesHref(note.file.path, note.file.name))}
        >
          {t("Show")}
        </Button>
      </>
    );
  } else if (note.type === "failed") {
    title = t("{name} couldn't be saved in My files", { name: note.name });
    detail = [
      note.reason,
      IS_NATIVE
        ? t("The share sheet opened instead.")
        : t("It was downloaded instead."),
    ]
      .filter(Boolean)
      .join(" ");
    actions = (
      <Button size="sm" onClick={() => go("/files")}>
        {t("Open My files")}
      </Button>
    );
  } else if (note.type === "drive") {
    title = t("Keep what you save in your Google Drive?");
    detail = t(
      "Your files are then on every device you sign in on. Google asks you once; Practice Lab sees only the files it saves there.",
    );
    actions = (
      <>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            note.notNow();
            close();
          }}
        >
          {t("Not now")}
        </Button>
        <ConnectDrive connect={note.connect} size="sm" />
      </>
    );
  } else if (note.type === "offer") {
    title = t("Downloaded {name}", { name: note.name });
    detail = t(
      "It's in your Downloads folder. Connect your own cloud storage, and it goes there too, with what you save from now on.",
    );
    actions = (
      <>
        <Button
          size="sm"
          variant="ghost"
          data-testid="offer-not-now"
          onClick={() => {
            note.notNow();
            close();
          }}
        >
          {t("Not now")}
        </Button>
        {note.places.map(({ service, start }) => (
          <ConnectDrive
            key={service}
            connect={{ service, start: (from) => start(from).then(close) }}
            size="sm"
          />
        ))}
      </>
    );
  } else if (note.type === "left") {
    title = note.title;
    detail = note.detail;
    actions = (
      <>
        <Button
          size="sm"
          variant="ghost"
          data-testid="remove-left"
          onClick={() => {
            close();
            note.remove().then(
              (count) =>
                showNotice(
                  count
                    ? tn(
                        count,
                        "{count} file was removed from this browser.",
                        "{count} files were removed from this browser.",
                      )
                    : t("Nothing was removed."),
                ),
              () => showNotice(t("The files couldn't all be removed.")),
            );
          }}
        >
          {t("Remove from this browser")}
        </Button>
        <Button
          size="sm"
          variant="primary"
          data-testid="keep-left"
          onClick={close}
        >
          {t("Keep")}
        </Button>
      </>
    );
  } else {
    title = t("Downloaded {name}", { name: note.name });
    detail = t(
      "Keep everything you save in one organized folder on this computer.",
    );
    actions = (
      <>
        <Button size="sm" variant="ghost" onClick={close}>
          {t("Not now")}
        </Button>
        <Button size="sm" variant="primary" onClick={() => go("/files")}>
          {t("Choose a folder")}
        </Button>
      </>
    );
  }

  const toast = (
    <div
      key={shown.id}
      className={c(`saved-toast ${note.type}`, cover && "over-cover")}
      role={note.type === "failed" ? "alert" : "status"}
      data-testid="saved-toast"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span className={c("mark")} aria-hidden="true">
        <Icon name={note.type === "failed" ? "warning" : "folder"} size={20} />
      </span>
      <div className={c("text")} data-help-private>
        <strong>{title}</strong>
        <span className={c("detail")}>{detail}</span>
      </div>
      <div className={c("actions")}>{actions}</div>
      <button
        type="button"
        className={c("close")}
        aria-label={t("Close")}
        onClick={close}
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
  return cover ? createPortal(toast, cover) : toast;
}
