import { type Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useServices } from "../../app/services";
import {
  ANNOUNCEMENT_LINK,
  announcementLive,
  type Announcement,
} from "../../services/community/announcement";
import {
  MODERATION_LIMITS,
  setAnnouncement,
  watchAnnouncement,
} from "../../services/community/moderation";
import { classes } from "../../app/interaction/classes";
import { Card } from "../../ui";
import { logAdminAction } from "../audit-log";
import styles from "../AdminPage.module.css";

const c = classes(styles);

const ANNOUNCEMENT_DEFAULT_BUTTON = {
  linkText: "Give feedback",
  link: "/feedback?reward",
};

// ---------- announcement ----------

function toLocalInput(ms: number | null) {
  if (!ms) return "";
  return new Date(ms - new Date(ms).getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export function Announcements({ db }: { db: Firestore }) {
  const { user } = useServices();
  const [current, setCurrent] = useState<Announcement | null>(null);
  const [text, setText] = useState("");
  const [tone, setTone] = useState<Announcement["tone"]>("info");
  const [until, setUntil] = useState("");
  // The button defaults to the feedback form, the usual reason for an announcement right now.
  const [linkText, setLinkText] = useState(
    ANNOUNCEMENT_DEFAULT_BUTTON.linkText,
  );
  const [link, setLink] = useState(ANNOUNCEMENT_DEFAULT_BUTTON.link);
  const [message, setMessage] = useState("");
  /** Until it is read, a banner everyone sees must not look absent. */
  const [read, setRead] = useState<"reading" | "read" | "failed">("reading");

  useEffect(
    () =>
      watchAnnouncement(
        db,
        (next) => {
          setRead("read");
          setCurrent(next);
          setText(next?.text ?? "");
          setTone(next?.tone ?? "info");
          setUntil(toLocalInput(next?.until ?? null));
          // One without a button shows as such: left at the default, the next save would add it.
          if (next) {
            setLinkText(next.linkText ?? "");
            setLink(next.link ?? "");
          }
        },
        () => setRead("failed"),
      ),
    [db],
  );

  const linkOk = !link.trim() || ANNOUNCEMENT_LINK.test(link.trim());

  async function save(clear: boolean) {
    const ends = until ? new Date(until).getTime() : null;
    if (!clear && ends !== null && ends <= Date.now())
      return setMessage(
        "Not saved: the Hide after time has passed, so nobody would see it.",
      );
    try {
      await setAnnouncement(
        db,
        clear
          ? null
          : {
              text,
              tone,
              until: ends,
              updatedAt: Date.now(),
              linkText,
              link,
            },
      );
      void logAdminAction(
        db,
        user.email,
        clear
          ? { action: "Removed the announcement", target: "Announcement" }
          : {
              action: "Published the announcement",
              target: "Announcement",
              detail: text,
            },
      );
      setMessage(
        clear
          ? "Removed the announcement."
          : "Saved. Everyone sees it on their next page load.",
      );
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  return (
    <Card
      as="section"
      pad="lg"
      id="announcements"
      className={c("admin-card")}
      aria-labelledby="announcements-title"
    >
      <h2 id="announcements-title">Announcement</h2>
      <p className={c("muted small")}>
        One banner at the top of every page, for maintenance or news.{" "}
        {read === "failed"
          ? "Couldn't read whether one is showing. Reload the page to try again."
          : read === "reading"
            ? "Checking whether one is showing…"
            : announcementLive(current)
              ? "Showing now."
              : "Nothing showing."}
      </p>
      <label className={c("field")}>
        <span className={c("field-label")}>Text</span>
        <textarea
          rows={2}
          maxLength={MODERATION_LIMITS.announcement}
          value={text}
          data-testid="announcement-text"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className={c("row")}>
        <label className={c("field")}>
          <span className={c("field-label")}>Style</span>
          <select
            value={tone}
            onChange={(event) =>
              setTone(event.target.value as Announcement["tone"])
            }
          >
            <option value="info">Information</option>
            <option value="warning">Warning</option>
          </select>
        </label>
        <label className={c("field")}>
          <span className={c("field-label")}>Hide after (optional)</span>
          <input
            type="datetime-local"
            value={until}
            onChange={(event) => setUntil(event.target.value)}
          />
        </label>
      </div>
      <div className={c("row")}>
        <label className={c("field")}>
          <span className={c("field-label")}>Button text (optional)</span>
          <input
            type="text"
            maxLength={40}
            value={linkText}
            placeholder="Give feedback"
            data-testid="announcement-link-text"
            onChange={(event) => setLinkText(event.target.value)}
          />
        </label>
        <label className={c("field")}>
          <span className={c("field-label")}>
            Button opens (a page on this site)
          </span>
          <input
            type="text"
            maxLength={200}
            value={link}
            placeholder="/feedback?reward"
            data-testid="announcement-link"
            onChange={(event) => setLink(event.target.value)}
          />
        </label>
      </div>
      <p className={c("muted small")}>
        <code>/feedback?reward</code> is the feedback form that can earn
        credits; <code>/feedback</code> is plain feedback. Clear both boxes for
        no button.
        {!linkOk && (
          <span className={c("error")}>
            {" "}
            The button has to open a page on this site, starting with /.
          </span>
        )}
      </p>
      <div className={c("row")}>
        <button
          type="button"
          className={c("primary")}
          disabled={!text.trim() || !linkOk}
          onClick={() => void save(false)}
        >
          Publish announcement
        </button>
        {(current || read === "failed") && (
          <button
            type="button"
            className={c("danger")}
            onClick={() => void save(true)}
          >
            Remove
          </button>
        )}
      </div>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
    </Card>
  );
}
