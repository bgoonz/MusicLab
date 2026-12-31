import type { ICellRendererParams } from "ag-grid-community";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { classes } from "../../app/interaction/classes";
import { Card } from "../../ui";
import { DataGrid, type GridColumn } from "../../ui/DataGrid";
import {
  addSeenChanges,
  groupChanges,
  isHandoffNote,
  readSeenChanges,
  type ChangeEntry,
} from "./change-log";
import styles from "./Changelog.module.css";
import admin from "../AdminPage.module.css";

const c = classes(styles, admin);

const SEEN_KEY = "practice-lab:changelog-seen";
/** Rows on one page of the table. */
const PAGE_SIZE = 25;

const whenLabel = (date: string) =>
  new Date(date).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** One commit, one row: `isNew` since your last visit, `recent` within the last 7 days. */
type ChangeRow = ChangeEntry & { isNew: boolean; recent: boolean };
type Cell = ICellRendererParams<ChangeRow>;

/**
 * Change log: the commits this build was made from, as a table, newest first, a page at a time.
 * Changes since you last opened the admin page (in this browser) are marked New, and the last
 * 7 days are highlighted.
 */
export function Changelog({ open: startOpen = false }: { open?: boolean }) {
  const [entries, setEntries] = useState<ChangeEntry[] | null>(null);
  const [unread, setUnread] = useState(false);
  // What you had seen, read once: the highlights stay while you're on the page.
  const [lastSeen] = useState(() =>
    readSeenChanges(localStorage.getItem(SEEN_KEY)),
  );
  const [showNotes, setShowNotes] = useState(false);
  // The commit whose message is open under the table.
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    // Its own chunk, loaded only on the admin page.
    import("virtual:practice-lab-changelog")
      .then((module) => live && setEntries(module.default))
      .catch(() => live && setUnread(true));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (entries?.length)
      localStorage.setItem(
        SEEN_KEY,
        addSeenChanges(localStorage.getItem(SEEN_KEY), entries),
      );
  }, [entries]);

  const rows = useMemo<ChangeRow[]>(
    () =>
      groupChanges(
        (entries ?? []).filter((e) => showNotes || !isHandoffNote(e)),
        { now: Date.now(), lastSeen },
      ).flatMap((day) => day.entries),
    [entries, showNotes, lastSeen],
  );
  const newCount = rows.filter((r) => r.isNew).length;
  const opened = rows.find((r) => r.hash === open);
  const bodyRef = useRef<HTMLDivElement>(null);
  // The message opens under the table: bring it into view.
  useEffect(() => {
    if (open)
      bodyRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);
  const toggle = useCallback(
    (hash: string) => setOpen((current) => (current === hash ? null : hash)),
    [],
  );

  const columns = useMemo<GridColumn<ChangeRow>[]>(
    () => [
      {
        field: "date",
        headerName: "When",
        minWidth: 185,
        flex: 0,
        phoneWidth: 120,
        wrapText: true,
        autoHeight: true,
        initialSort: "desc",
        comparator: (a: string, b: string) => Date.parse(a) - Date.parse(b),
        valueFormatter: (p) =>
          typeof p.value === "string" ? whenLabel(p.value) : "",
      },
      {
        field: "subject",
        headerName: "Change",
        minWidth: 260,
        flex: 3,
        wrapText: true,
        autoHeight: true,
        cellRenderer: (p: Cell) =>
          p.data && (
            <span className={c("change")}>
              {p.data.isNew && (
                <span className={c("badge tone-accent")}>New</span>
              )}
              {p.data.link ? (
                <Link
                  to={p.data.link}
                  className={c("subject")}
                  data-testid="changelog-link"
                >
                  {p.data.subject}
                </Link>
              ) : (
                <span className={c("subject")}>{p.data.subject}</span>
              )}
            </span>
          ),
      },
      {
        field: "hash",
        headerName: "Commit",
        minWidth: 100,
        flex: 0,
        width: 100,
        hideBelow: 640,
        cellRenderer: (p: Cell) => <code>{p.value}</code>,
      },
      {
        colId: "details",
        headerName: "",
        sortable: false,
        resizable: false,
        flex: 0,
        minWidth: 100,
        autoHeight: true,
        cellRenderer: (p: Cell) =>
          p.data?.body && (
            <div className="grid-actions">
              <button
                type="button"
                aria-expanded={p.data.hash === open}
                onClick={() => toggle(p.data!.hash)}
              >
                {p.data.hash === open ? "Close" : "Details"}
              </button>
            </div>
          ),
      },
    ],
    [open, toggle],
  );

  return (
    <Card
      as="section"
      pad="lg"
      id="changes"
      className={c("admin-card")}
      aria-labelledby="changes-title"
      data-testid="changelog"
    >
      {/* On Home it starts open; the summary still folds it away, and its count of new changes shows
          there's something new while it's folded. */}
      <details className={c("changelog")} open={startOpen}>
        <summary>
          <h2 id="changes-title">Change log</h2>
          {newCount > 0 && (
            <span
              className={c("badge tone-accent")}
              data-testid="changelog-new-count"
            >
              {newCount} new since your last visit
            </span>
          )}
        </summary>
        <p className={c("muted small")}>
          The commits this build was made from, newest first, read from git when
          the app was built. New marks changes since you last opened this page
          in this browser; the last 7 days are highlighted. A change about one
          page links to it.
        </p>
        {unread ? (
          <p className={c("error small")} role="alert">
            Couldn't load the change log. Reload the page to try again.
          </p>
        ) : entries === null ? (
          <p className={c("muted")}>…</p>
        ) : entries.length === 0 ? (
          <p className={c("muted small")}>
            Not recorded (this build had no git history).
          </p>
        ) : (
          <>
            <label className={c("inline small")}>
              <input
                type="checkbox"
                checked={showNotes}
                onChange={(event) => setShowNotes(event.target.checked)}
              />{" "}
              Show handoff and rollback notes
            </label>
            <DataGrid
              rows={rows}
              columns={columns}
              rowId={(r) => r.hash}
              label="Change log"
              testId="changelog-table"
              search="Search changes"
              pageSize={PAGE_SIZE}
              rowClass={(r) =>
                r.hash === open
                  ? "grid-row-open"
                  : r.isNew
                    ? c("row-new")
                    : r.recent
                      ? c("row-recent")
                      : undefined
              }
            />
            {opened && (
              <div
                className={c("body")}
                ref={bodyRef}
                data-testid="changelog-body"
              >
                <strong>{opened.subject}</strong>
                <span className={c("muted small")}>
                  {" "}
                  <code>{opened.hash}</code> · {whenLabel(opened.date)}
                </span>
                <p>{opened.body}</p>
              </div>
            )}
          </>
        )}
      </details>
    </Card>
  );
}
