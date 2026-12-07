import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { classes } from "../app/classes";
import { Card } from "../ui";
import { groupChanges, isHandoffNote, type ChangeEntry } from "./change-log";
import styles from "./Changelog.module.css";
import admin from "./AdminPage.module.css";

const c = classes(styles, admin);

const SEEN_KEY = "practice-lab:changelog-seen";
const DAYS_SHOWN = 14;

function readSeen(): number | null {
  const value = Number(localStorage.getItem(SEEN_KEY));
  return Number.isFinite(value) && value > 0 ? value : null;
}

const dayLabel = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const timeLabel = (date: string) => new Date(date).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/**
 * Change log: the commits this build was made from, by day, newest first. Changes since you last
 * opened the admin page (in this browser) are marked New, and the last 7 days are highlighted.
 */
export function Changelog() {
  const [entries, setEntries] = useState<ChangeEntry[] | null>(null);
  // When you last looked, read once: the highlights stay while you're on the page.
  const [lastSeen] = useState(readSeen);
  const [showNotes, setShowNotes] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let live = true;
    // Its own chunk, loaded only on the admin page.
    import("virtual:practice-lab-changelog").then((module) => live && setEntries(module.default)).catch(() => live && setEntries([]));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const newest = entries?.reduce((max, e) => Math.max(max, Date.parse(e.date) || 0), 0);
    if (newest) localStorage.setItem(SEEN_KEY, String(Math.max(newest, readSeen() ?? 0)));
  }, [entries]);

  const days = useMemo(
    () => groupChanges((entries ?? []).filter((e) => showNotes || !isHandoffNote(e)), { now: Date.now(), lastSeen }),
    [entries, showNotes, lastSeen],
  );
  const newCount = days.reduce((n, d) => n + d.newCount, 0);
  const shown = showAll ? days : days.slice(0, DAYS_SHOWN);

  return (
    <Card as="section" pad="lg" id="changes" className={c("admin-card")} aria-labelledby="changes-title" data-testid="changelog">
      {/* Closed to start with: it's long, and the admin page's own sections come first. The count
          of new changes is in the summary, so you can see there's something new without opening it. */}
      <details className={c("changelog")}>
        <summary>
          <h2 id="changes-title">Change log</h2>
          {newCount > 0 && <span className={c("badge tone-accent")} data-testid="changelog-new-count">{newCount} new since your last visit</span>}
        </summary>
        <p className={c("muted small")}>
          The commits this build was made from, newest first, read from git when the app was built. New marks changes since you
          last opened this page in this browser; the last 7 days are highlighted. A change about one page links to it.
        </p>
        {entries === null ? <p className={c("muted")}>…</p>
          : entries.length === 0 ? <p className={c("muted small")}>Not recorded (this build had no git history).</p>
          : (
            <>
              <label className={c("inline small")}>
                <input type="checkbox" checked={showNotes} onChange={(event) => setShowNotes(event.target.checked)} /> Show handoff and rollback notes
              </label>
              <div className={c("days")}>
                {shown.map((day, i) => (
                  <details key={day.day} className={c(day.recent ? "day recent" : "day")} open={i === 0 || day.newCount > 0} data-testid="changelog-day">
                    <summary>
                      <strong>{dayLabel(day.day)}</strong>
                      <span className={c("muted small")}>{day.entries.length} {day.entries.length === 1 ? "change" : "changes"}</span>
                      {day.newCount > 0 && <span className={c("badge tone-accent")}>{day.newCount} new</span>}
                    </summary>
                    <ul className={c("entries")}>
                      {day.entries.map((entry) => (
                        <li key={entry.hash} className={c(entry.isNew ? "entry new" : "entry")}>
                          <div className={c("entry-line")}>
                            {entry.isNew && <span className={c("badge tone-accent")}>New</span>}
                            {entry.link
                              ? <Link to={entry.link} className={c("subject")} data-testid="changelog-link">{entry.subject}</Link>
                              : <span className={c("subject")}>{entry.subject}</span>}
                            <span className={c("muted small")}><code>{entry.hash}</code> · {timeLabel(entry.date)}</span>
                          </div>
                          {entry.body && (
                            <details className={c("body")}>
                              <summary className={c("small")}>Details</summary>
                              <p>{entry.body}</p>
                            </details>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
              {days.length > DAYS_SHOWN && (
                <button type="button" className={c("link")} onClick={() => setShowAll(!showAll)}>
                  {showAll ? "Show fewer days" : `Show all ${days.length} days`}
                </button>
              )}
            </>
          )}
      </details>
    </Card>
  );
}
