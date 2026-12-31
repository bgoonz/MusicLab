import { useState } from "react";
import { classes } from "../app/interaction/classes";
import { Modal } from "../app/interaction/Modal";
import { addDays, weekId, type CalendarWeek } from "../services/practice/calendar";
import {
  DEFAULT_START_TIME,
  ICS_FILE_NAME,
  buildPracticeIcs,
  practiceEvents,
} from "../services/practice/calendar-ics";
import { downloadBlob } from "../services/files/download";
import type { RoutineRecord } from "../services/practice/routines";
import styles from "../app/interaction/ConfirmDialog.module.css";
import page from "./CalendarPage.module.css";

const c = classes(page, styles);

/** How many weeks the file covers: the one on screen and the next three. */
const WEEKS = 4;

/**
 * "Add to my calendar": downloads practice-lab.ics with the planned days of the week on screen and
 * the next three weeks, at a start time picked here. No service, no permission: the phone's calendar
 * imports the file, and importing it again updates the same events.
 */
export function AddToCalendar({
  start,
  visibleWeek,
  loadWeek,
  routineById,
}: {
  /** Monday of the week on screen. */
  start: string;
  /** The week on screen as it is now, including changes still saving. */
  visibleWeek: CalendarWeek | null;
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
      const starts = Array.from({ length: WEEKS }, (_, i) =>
        addDays(start, 7 * i),
      );
      const weeks = await Promise.all(
        starts.map(async (monday, i) => ({
          start: monday,
          week:
            i === 0 && visibleWeek?.id === weekId(monday)
              ? visibleWeek
              : await loadWeek(weekId(monday)),
        })),
      );
      const events = practiceEvents(weeks, routineById);
      if (events.length === 0) {
        setMessage(
          "Nothing is planned in these four weeks yet. Add a routine to a day first.",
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
    } catch (e) {
      setMessage(`Couldn't make the file: ${(e as Error).message}`);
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
                Downloads {ICS_FILE_NAME} with each planned day of this week and
                the next three. Open it on your phone or computer to add the
                days to your calendar. Rest days and empty days are left out.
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
