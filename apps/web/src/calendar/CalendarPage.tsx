import { scrollBehavior } from "../app/interaction/motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServices } from "../app/services";
import { useAiOff } from "../app/settings/settings";
import { usePageMeta } from "../app/page-meta";
import { MoveBanner } from "../app/account/move-to-account";
import { RoutinesSection } from "../practice/RoutinesSection";
import {
  addDays,
  addSlot,
  atMidnight,
  changeWeek,
  emptyWeek,
  plannedLeft,
  practicedDays,
  putSlotBack,
  removeSlot,
  sessionsByDate,
  wasPracticed,
  toDateKey,
  weekDates,
  weekId,
  readWeek,
  weekStart,
  weekdayOf,
  withDay,
  type CalendarDay,
  type CalendarWeek,
} from "../services/practice/calendar/calendar";
import {
  routineSessions,
  type RoutineRecord,
  type SessionRecord,
} from "../services/practice/routines/routines";
import type { EditableRecords } from "../services/records";
import { AddToCalendar } from "./AddToCalendar";
import { PlannerChat } from "./PlannerChat";
import { classes } from "../app/interaction/classes";
import { Button, Card, IconButton, Notice, PageHeader, TryAgain } from "../ui";
import styles from "./CalendarPage.module.css";
import { label, mondaysOfMonth, monthFocus, monthWeek } from "./shared";
import { TodayStart } from "./TodayStart";
import { RoutineTray } from "./RoutineTray";
import { DayCard } from "./DayCard";
import { explainActionError } from "../app/load-state";
import { dismissUndo, showUndo } from "../app/interaction/undo-and-retry/undo";
import { msg, t, intlLocale } from "../i18n";
import { MonthView } from "./MonthView";
import { AgendaView } from "./AgendaView";
import { calendarScene } from "../art/pages";

const c = classes(styles);

type View = "week" | "month" | "agenda";

/** Narrow screens open on the agenda: one column in date order reads better than seven cards. */
const NARROW =
  typeof matchMedia === "function" && matchMedia("(max-width: 640px)").matches;

const PAST_NOTICE =
  "Past days can't be planned. Drop on today or a later day, or use → for next week.";
const REST_NOTICE =
  "That's a rest day. Pick another day, or open its week to change it.";
const REST_IN_WEEK = msg(
  "That's a rest day. Pick another day, or press ⋯ on it and choose “Not a rest day”.",
);
/** How many weeks "Add to my calendar" covers from the week on screen; in the month view, the whole month. */
const FILE_WEEKS = 4;

/**
 * The practice calendar: a week of planned routines and finished sessions (or a month at a glance),
 * your routines, and the AI planner. It replaces the old Today page.
 */
export function CalendarPage() {
  const { calendar, routines, sessions, user } = useServices();
  const aiOff = useAiOff();
  const today = toDateKey(new Date());
  const [view, setView] = useState<View>(NARROW ? "agenda" : "week");
  const [start, setStart] = useState(() => weekStart(today));
  const [loadedWeek, setWeek] = useState<CalendarWeek | null>(null);
  const [routineList, setRoutineList] = useState<RoutineRecord[]>([]);
  const [sessionList, setSessionList] = useState<SessionRecord[]>([]);
  // Until routines and sessions are known, don't decide whether this is a first visit.
  const [loaded, setLoaded] = useState(false);
  const [monthWeeks, setMonthWeeks] = useState<CalendarWeek[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  // Apart from a failed read: a failed save reads the week again, which must not wipe its message.
  const [saveError, setSaveError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  // The latest week, so quick changes (several drops in a row) build on each other, and a queue
  // so their saves land in order.
  const weekRef = useRef<CalendarWeek | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const lastSave = useRef(0);
  useEffect(() => {
    weekRef.current = loadedWeek;
  }, [loadedWeek]);
  // The week on screen now, for answers that arrive after moving to another week.
  const shownId = useRef("");
  usePageMeta("Calendar | Practice Lab", "Plan and track your practice week.", {
    index: false,
  });

  const id = weekId(start);
  // Until the week moved to has loaded, its days are empty: never the last week's plan under new dates.
  const week = loadedWeek?.id === id ? loadedWeek : null;
  useEffect(() => {
    shownId.current = id;
  }, [id]);
  // A notice about the last drag is about the week it happened in.
  useEffect(() => {
    setNotice("");
    setSaveError("");
  }, [id]);
  // ...and fades after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const reload = useCallback(() => setRefresh((n) => n + 1), []);
  // Left open overnight, or practiced on another device meanwhile: coming back reads it again, at most once a
  // minute, and a page showing this week moves on to the new one.
  const readAt = useRef({ at: Date.now(), today });
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible") return;
      const { at, today: before } = readAt.current;
      const now = toDateKey(new Date());
      if (now === before && Date.now() - at < 60_000) return;
      readAt.current = { at: Date.now(), today: now };
      setStart((shown) =>
        shown === weekStart(before) ? weekStart(now) : shown,
      );
      void saveQueue.current.then(reload);
    };
    // A week that couldn't be read offline shows as empty until the connection is back.
    const online = () => void saveQueue.current.then(reload);
    document.addEventListener("visibilitychange", back);
    // Left on screen over midnight (a tablet on a music stand).
    const stopWaiting = atMidnight(back);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", back);
      stopWaiting();
      window.removeEventListener("online", online);
    };
  }, [reload]);

  useEffect(() => {
    let live = true;
    setError("");
    Promise.all([readWeek(calendar, id), routines.list(), sessions.list()])
      .then(([found, allRoutines, allSessions]) => {
        if (!live) return;
        setWeek(found ?? emptyWeek(id, user.id));
        setRoutineList(
          allRoutines.sort((a, b) => a.title.localeCompare(b.title)),
        );
        // Free play (practice outside a routine) belongs to the log (task 3.3), not to a routine's day.
        setSessionList(routineSessions(allSessions).filter(wasPracticed));
        setLoaded(true);
      })
      .catch(
        (e: unknown) =>
          live &&
          setError(explainActionError(t("Your calendar didn't load."), e)),
      );
    return () => {
      live = false;
    };
  }, [calendar, routines, sessions, id, user.id, refresh]);

  // The month view (and the small month beside the week) needs every week that overlaps the month.
  useEffect(() => {
    let live = true;
    const mondays = mondaysOfMonth(monthFocus(start, today));
    void Promise.all(
      mondays.map((monday) => readWeek(calendar, weekId(monday))),
    )
      .then(
        (weeks) =>
          live &&
          setMonthWeeks(weeks.filter((w): w is CalendarWeek => w !== null)),
      )
      // The week on screen is read beside this one, and says when reading fails.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [start, today, calendar, refresh]);

  const byDate = useMemo(() => sessionsByDate(sessionList), [sessionList]);

  // This week's plan, for the "left this week" count while another week is shown.
  const [currentWeek, setCurrentWeek] = useState<CalendarWeek | null>(null);
  useEffect(() => {
    if (id === weekId(today)) return;
    let live = true;
    void calendar
      .get(weekId(today))
      .then((found) => live && setCurrentWeek(found))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id, today, calendar, refresh]);
  const thisWeek = id === weekId(today) ? (week ?? currentWeek) : currentWeek;
  const routineById = useMemo(
    () => new Map(routineList.map((r) => [r.id, r])),
    [routineList],
  );

  /** Whether the change was saved (or is kept to be sent). */
  function updateWeek(
    change: (week: CalendarWeek) => CalendarWeek,
  ): Promise<boolean> {
    const current = weekRef.current;
    // The week on screen is still loading, after moving to another week.
    // It goes on top of what is stored, and the week is read again.
    if (!current || current.id !== id) return changeOther(id, change);
    const next = change(current);
    weekRef.current = next;
    setWeek(next);
    setSaveState("saving");
    setSaveError("");
    setNotice("");
    const turn = ++lastSave.current;
    const done = saveQueue.current.then(async () => {
      try {
        const saved = await saveWeekChange(calendar, next, change);
        if (turn !== lastSave.current) return true;
        setSaveState("saved");
        // Another week may be on screen by now.
        if (weekRef.current?.id === saved.id) {
          weekRef.current = saved;
          setWeek(saved);
        }
        return true;
      } catch (e) {
        setSaveError(explainActionError(t("Couldn't save the week."), e));
        setSaveState("idle");
        reload();
        return false;
      }
    });
    saveQueue.current = done.then(() => {});
    return done;
  }

  /** Change a week that isn't loaded here, then read again. */
  function changeOther(
    wid: string,
    change: (week: CalendarWeek) => CalendarWeek,
  ): Promise<boolean> {
    setSaveState("saving");
    setSaveError("");
    const done = saveQueue.current.then(async () => {
      try {
        await changeWeek(calendar, wid, user.id, change);
        setSaveState("saved");
        reload();
        return true;
      } catch (e) {
        setSaveError(explainActionError(t("Couldn't save the week."), e));
        setSaveState("idle");
        return false;
      }
    });
    saveQueue.current = done.then(() => {});
    return done;
  }

  const saveDay = (date: string, change: (day: CalendarDay) => CalendarDay) =>
    updateWeek((w) => withDay(w, date, change));
  /** Plan a routine on any day: the week on screen, or (from the month view) any other week. */
  const planOn = (date: string, routineId: string) => {
    const wid = weekId(date);
    const add = (day: CalendarDay) => addSlot(day, routineId);
    if (wid === id) void saveDay(date, add);
    else void changeOther(wid, (w) => withDay(w, date, add));
  };
  const move = (routineId: string, from: string, to: string) => {
    if (from !== to)
      void updateWeek((w) =>
        withDay(
          withDay(w, from, (day) => removeSlot(day, routineId)),
          to,
          (day) => addSlot(day, routineId),
        ),
      );
  };

  /**
   * Take a routine off a day at once; the Undo message puts it back in the same place. The undo writes the
   * stored week for that date, so it works whichever week is on screen by then.
   */
  const removeFromDay = (
    date: string,
    routineId: string,
    index: number,
    title: string,
  ) => {
    const removed = saveDay(date, (day) => removeSlot(day, routineId));
    const wid = weekId(date);
    const undo = showUndo({
      message: t('Removed "{title}" from {day}.', {
        title,
        day: label(date, { weekday: "long" }),
      }),
      onUndo: async () => {
        // After the removal itself, which may still be saving. One that failed left the routine where it was.
        if (!(await removed)) return;
        await saveQueue.current;
        await changeWeek(calendar, wid, user.id, (w) =>
          withDay(w, date, (day) => putSlotBack(day, routineId, index)),
        );
        reload();
      },
    });
    void removed.then((saved) => {
      if (!saved) dismissUndo(undo);
    });
  };

  const dates = weekDates(start);
  const last7 = practicedDays(sessionList, today, 7);
  const firstVisit = sessionList.length === 0;
  // Each of the last 7 days, oldest first: practiced or not.
  const lastWeek = Array.from({ length: 7 }, (_, i) =>
    addDays(today, i - 6),
  ).map((date) => ({ date, practiced: (byDate.get(date)?.length ?? 0) > 0 }));
  // Planned routines still to do this week (today or later, not yet practiced).
  const left = plannedLeft(thisWeek, today, byDate, routineById);
  const anchor = monthFocus(start, today);
  const monthName = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    1,
  ).toLocaleDateString(intlLocale(), { month: "long", year: "numeric" });
  const range = `${label(dates[0]!, { month: "short", day: "numeric" })} – ${label(dates[6]!, { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <main className={c("page calendar-page")}>
      <PageHeader
        glow="peach"
        art={calendarScene}
        eyebrow="Plan and track"
        title="Calendar"
        lede={view === "month" ? monthName : `Week of ${range}`}
        actions={
          <div className={c("calendar-controls")}>
            <IconButton
              size="lg"
              label={view !== "month" ? "Previous week" : "Previous month"}
              onClick={() =>
                setStart(
                  view !== "month" ? addDays(start, -7) : monthWeek(anchor, -1),
                )
              }
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </IconButton>
            <Button onClick={() => setStart(weekStart(today))}>
              {view !== "month" ? "This week" : "This month"}
            </Button>
            <IconButton
              size="lg"
              label={view !== "month" ? "Next week" : "Next month"}
              onClick={() =>
                setStart(
                  view !== "month" ? addDays(start, 7) : monthWeek(anchor, 1),
                )
              }
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 6l6 6-6 6" />
              </svg>
            </IconButton>
            {/* The shared .segmented look, written out so Month and Agenda keep their test ids. */}
            <div
              className={c("segmented view-switch")}
              role="group"
              aria-label="View"
            >
              <button
                type="button"
                aria-pressed={view === "week"}
                onClick={() => setView("week")}
              >
                Week
              </button>
              <button
                type="button"
                aria-pressed={view === "month"}
                data-testid="month-view"
                onClick={() => setView("month")}
              >
                Month
              </button>
              <button
                type="button"
                aria-pressed={view === "agenda"}
                data-testid="agenda-view"
                onClick={() => setView("agenda")}
              >
                Agenda
              </button>
            </div>
            <AddToCalendar
              mondays={
                view === "month"
                  ? mondaysOfMonth(anchor)
                  : Array.from({ length: FILE_WEEKS }, (_, i) =>
                      addDays(start, 7 * i),
                    )
              }
              visibleWeek={week}
              loadWeek={(wid) => calendar.get(wid)}
              routineById={routineById}
            />
          </div>
        }
      />

      {/* Before the first session: one big next step, not three zeros. After it: one line of progress. */}
      {loaded && firstVisit ? (
        <TodayStart
          routines={routineList}
          planDates={
            start === weekStart(today) && view === "week"
              ? dates.filter((d) => d >= today)
              : []
          }
          today={today}
          onPlan={(routineId, date) =>
            void saveDay(date, (day) => addSlot(day, routineId))
          }
        />
      ) : loaded ? (
        <p className={c("streak-line")} data-testid="streak">
          <span className={c("streak-bars")} aria-hidden="true">
            {lastWeek.map((d) => (
              <span
                key={d.date}
                className={c(d.practiced ? "on" : "")}
                title={label(d.date, { weekday: "long" })}
              />
            ))}
          </span>
          Practiced {last7} of the last 7 days
          {left
            ? ` · ${left} planned ${left === 1 ? "routine" : "routines"} left this week`
            : ""}
        </p>
      ) : null}

      {/* Practiced before signing in: this account's calendar doesn't have it yet. */}
      <MoveBanner onMoved={() => void saveQueue.current.then(reload)} />

      {(saveError || error) && (
        <Notice
          tone="bad"
          role="alert"
          data-testid="calendar-error"
          // Back online, the page reads again by itself.
          action={error && <TryAgain reads={false} onRetry={reload} />}
        >
          {saveError || error}
        </Notice>
      )}

      <div
        className={c("calendar-layout")}
        onDragStartCapture={() => {
          setDragging(true);
          setNotice("");
        }}
        onDragEndCapture={() => setDragging(false)}
        // A routine that moved to another day is gone from the page before its own dragend.
        onDropCapture={() => setDragging(false)}
      >
        <div className={c("calendar-main")}>
          {view === "week" ? (
            <Card
              as="section"
              pad="lg"
              className={c("panel week-panel")}
              aria-labelledby="week-title"
            >
              <div className={c("panel-head")}>
                <div>
                  <h2 id="week-title">
                    {start === weekStart(today) ? "This week" : range}
                  </h2>
                  <span
                    className={c(
                      notice
                        ? "small warn save-status"
                        : "muted small save-status",
                    )}
                    role="status"
                    data-testid="calendar-save"
                  >
                    {notice ||
                      (saveState === "saving"
                        ? "Saving…"
                        : saveState === "saved"
                          ? "Saved"
                          : "")}
                  </span>
                </div>
                <div className={c("legend")} aria-hidden="true">
                  <span>
                    <i className={c("key done")} />
                    Completed
                  </span>
                  <span>
                    <i className={c("key planned")} />
                    Planned
                  </span>
                  <span>
                    <i className={c("key rest")} />
                    Rest
                  </span>
                </div>
              </div>
              {dates[6]! < today && (
                <Notice
                  className={c("past-week")}
                  data-testid="past-week"
                  action={
                    <Button
                      variant="link"
                      onClick={() => setStart(weekStart(today))}
                    >
                      Go to this week
                    </Button>
                  }
                >
                  These days are in the past, so they can't be planned.
                </Notice>
              )}
              <RoutineTray
                routines={routineList}
                daysLeft={dates.filter((d) => d >= today).length}
                onNextWeek={() => setStart(addDays(start, 7))}
              />
              <div
                className={c(`week-grid${dragging ? " dragging" : ""}`)}
                data-testid="week"
              >
                {dates.map((date) => (
                  <DayCard
                    key={date}
                    date={date}
                    today={today}
                    day={
                      week?.days[weekdayOf(date)] ?? {
                        slots: [],
                        rest: false,
                        note: "",
                      }
                    }
                    openDates={dates.filter(
                      (d) => !week?.days[weekdayOf(d)]?.rest,
                    )}
                    routines={routineList}
                    routineById={routineById}
                    sessions={byDate.get(date) ?? []}
                    onChange={(change) => void saveDay(date, change)}
                    onRemoveSlot={(routineId, index, title) =>
                      removeFromDay(date, routineId, index, title)
                    }
                    onMove={(routineId, to) => move(routineId, date, to)}
                    onMoveHere={(routineId, from) =>
                      move(routineId, from, date)
                    }
                    onAddHere={(routineId) =>
                      void saveDay(date, (day) => addSlot(day, routineId))
                    }
                    onRefused={(why) =>
                      setNotice(why === "rest" ? t(REST_IN_WEEK) : PAST_NOTICE)
                    }
                  />
                ))}
              </div>
            </Card>
          ) : view === "agenda" ? (
            <AgendaView
              dates={dates}
              today={today}
              week={week}
              routineById={routineById}
              byDate={byDate}
              planner={!aiOff}
              onToday={() => {
                if (start !== weekStart(today)) setStart(weekStart(today));
                // After the week renders, bring today into view.
                setTimeout(
                  () =>
                    document.getElementById(`agenda-${today}`)?.scrollIntoView({
                      block: "start",
                      behavior: scrollBehavior(),
                    }),
                  50,
                );
              }}
            />
          ) : (
            <MonthView
              start={start}
              today={today}
              weeks={withShownWeek(monthWeeks, week)}
              byDate={byDate}
              routineById={routineById}
              onPick={(date) => {
                setStart(weekStart(date));
                setView("week");
              }}
              routines={routineList}
              saveState={
                notice ||
                (saveState === "saving"
                  ? "Saving…"
                  : saveState === "saved"
                    ? "Saved"
                    : "")
              }
              onDropRoutine={planOn}
              onRefused={(why) =>
                setNotice(why === "rest" ? REST_NOTICE : PAST_NOTICE)
              }
              dragging={dragging}
            />
          )}
        </div>
        <div className={c("calendar-side")}>
          {/* Ask for a plan beside the week, and see it land there. */}
          {!aiOff && (
            <PlannerChat
              today={today}
              week={week}
              onWeekChange={(next) => {
                // A planner answer for a week no longer on screen is saved; it shows when you go back.
                if (next.id !== shownId.current) return;
                // Only the conversation: a change to a day may still be saving, and must stay on screen.
                const shown = weekRef.current;
                const merged =
                  shown?.id === next.id ? { ...shown, chat: next.chat } : next;
                weekRef.current = merged;
                setWeek(merged);
              }}
              onDataChange={reload}
              routines={routineList}
            />
          )}
          {view !== "month" && (
            <MonthView
              compact
              start={start}
              today={today}
              weeks={withShownWeek(monthWeeks, week)}
              byDate={byDate}
              routineById={routineById}
              onPick={(date) => {
                setStart(weekStart(date));
                setView("week");
              }}
              onOpenMonth={() => setView("month")}
            />
          )}
        </div>
      </div>
      {/* Your routines under the week, to drag onto it. */}
      <RoutinesSection
        refreshKey={refresh}
        draggable={view !== "agenda"}
        starter={!(loaded && firstVisit)}
      />
      {/* A refused drop is explained where you'll see it, wherever the page is scrolled. */}
      {notice && (
        <div className={c("toast")} role="alert" data-testid="calendar-toast">
          {notice}
        </div>
      )}
    </main>
  );
}

/**
 * Save a change to a week on top of the stored copy, which another tab or device may have changed since
 * this one loaded it. `next` is the change applied to the copy on screen, saved when none is stored yet.
 */
export async function saveWeekChange(
  calendar: EditableRecords<CalendarWeek>,
  next: CalendarWeek,
  change: (week: CalendarWeek) => CalendarWeek,
): Promise<CalendarWeek> {
  return changeWeek(calendar, next.id, next.ownerId, change, next);
}

/** The month's weeks with the week on screen in place of its older copy (MonthView reads the first match). */
export function withShownWeek(
  monthWeeks: CalendarWeek[],
  week: CalendarWeek | null,
): CalendarWeek[] {
  return [
    ...monthWeeks.filter((w) => w.id !== week?.id),
    ...(week ? [week] : []),
  ];
}
