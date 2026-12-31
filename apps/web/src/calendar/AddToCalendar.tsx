import { useState } from "react";
import { classes } from "../app/interaction/classes";
import { Modal } from "../app/interaction/dialogs/Modal";
import { explainActionError } from "../app/load-state";
import { showNotice } from "../app/interaction/undo-and-retry/undo";
import { t } from "../i18n";
import { addDays, weekId, type CalendarWeek } from "../services/practice/calendar/calendar";
import {
  DEFAULT_START_TIME,
  ICS_FILE_NAME,
  buildPracticeIcs,
  practiceEvents,
  type IcsWeek,
} from "../services/practice/calendar/calendar-ics";
import { downloadBlob } from "../services/files/download";
import type { RoutineRecord } from "../services/practice/routines/routines";
import styles from "../app/interaction/dialogs/ConfirmDialog.module.css";
import page from "./CalendarPage.module.css";
import { label } from "./shared";

const c = classes(page, styles);
const DAY = { month: "long", day: "numeric" } as const;

/** The weeks of the file. One that can't be read offline is left out, and `unread` says why. */
export async function readWeeks(
  mondays: readonly string[],
  visibleWeek: CalendarWeek | null,
  loadWeek: (id: string) => Promise<CalendarWeek | null>,
): Promise<{ weeks: IcsWeek[]; unread?: unknown }> {
  let unread: unknown;
  const weeks = await Promise.all(
    mondays.map(async (start) => {
      const id = weekId(start);
      if (visibleWeek?.id === id) return { start, week: visibleWeek };
      try {
        return { start, week: await loadWeek(id) };
      } catch (error) {
        if ((error as { code?: unknown } | null)?.code !== "unavailable")
          throw error;
        unread = error;
        return { start, week: null };
      }
    }),
  );
  return { weeks, unread };
}

/**
 * "Add to my calendar": downloads practice-lab.ics with the planned days of the week on screen and
 * the next three weeks (or of the month on screen), at a start time picked here. No service, no permission: the phone's calendar
 * imports the file, and importing it again updates the same events.
 */
export function AddToCalendar({
  mondays,
  visibleWeek,
  loadWeek,
  routineById,
}: {
  /** The Monday of each week the file covers. */
  mondays: string[];
  /** The week on screen as it is now, including changes still saving. */
  visibleWeek: CalendarWeek | null;
  /** Offline, refuses a week this device has no copy of. */
  loadWeek: (id: string) => Promise<CalendarWeek | null>;
  routineById: Map<string, RoutineRecord>;
}) {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState(DEFAULT_START_TIME);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function download() {
    setBusy(true);
    setMessage("");
    try {
      const { weeks, unread } = await readWeeks(mondays, visibleWeek, loadWeek);
      const events = practiceEvents(weeks, routineById);
      if (events.length === 0) {
        if (unread) throw unread;
        setMessage(
          t(
            "Nothing is planned in these weeks yet. Add a routine to a day first.",
          ),
        );
        return;
      }
      downloadBlob(
        ICS_FILE_NAME,
        new Blob([buildPracticeIcs(events, { startTime: time })], {
          type: "text/calendar;charset=utf-8",
        }),
      );
      setOpen(false);
      if (unread)
        showNotice(
          t(
            "Some of these weeks couldn't be read, so days may be missing from the file. Download it again once you're connected.",
          ),
        );
    } catch (e) {
      setMessage(explainActionError(t("Couldn't make the file."), e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        data-testid="add-to-calendar"
        onClick={() => {
          setMessage("");
          setOpen(true);
        }}
      >
        Add to my calendar
      </button>
      {open && (
        <Modal
          className={c("confirm-dialog")}
          aria-labelledby="ics-title"
          data-testid="ics-dialog"
          onClose={() => setOpen(false)}
        >
          <form
            method="dialog"
            onSubmit={(event) => {
              event.preventDefault();
              void download();
            }}
          >
            <h2 id="ics-title">Add to my calendar</h2>
            <div className={c("confirm-body")}>
              <p>
                {t(
                  "Downloads {file} with each planned day from {from} to {to}. Open it on your phone or computer to add the days to your calendar. Rest days and empty days are left out.",
                  {
                    file: ICS_FILE_NAME,
                    from: label(mondays[0]!, DAY),
                    to: label(addDays(mondays.at(-1)!, 6), DAY),
                  },
                )}
              </p>
              <p>
                Opening a newer file later updates the same days instead of
                adding copies. A day you have cleared since stays in your
                calendar until you delete it there.
              </p>
            </div>
            <label className={c("confirm-type")}>
              <span>Start practice at</span>
              <input
                type="time"
                value={time}
                required
                data-testid="ics-time"
                onChange={(event) => setTime(event.target.value)}
              />
            </label>
            {message && (
              <p
                className={c("small warn")}
                role="status"
                data-testid="ics-message"
              >
                {message}
              </p>
            )}
            <div className={c("row confirm-actions")}>
              <button type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button
                type="submit"
                className={c("primary")}
                disabled={busy}
                data-testid="ics-download"
              >
                Download
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
