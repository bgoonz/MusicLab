import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServices } from "../app/services";
import { useAiOff } from "../app/settings";
import { usePageMeta } from "../app/page-meta";
import { RoutinesSection } from "../practice/RoutinesSection";
import {
  WEEKDAYS,
  addDays,
  addSlot,
  emptyWeek,
  fromDateKey,
  practicedDays,
  removeSlot,
  routineMinutes,
  sessionsByDate,
  toDateKey,
  weekDates,
  weekId,
  weekStart,
  weekdayOf,
  withDay,
  type CalendarDay,
  type CalendarWeek,
} from "../services/calendar";
import { type RoutineRecord, type SessionRecord } from "../services/routines";
import { AddToCalendar } from "./AddToCalendar";
import { ROUTINE_TYPE } from "./drag";
import { PlannerChat } from "./PlannerChat";
import { classes } from "../app/classes";
import { Icon } from "../app/icons";
import {
  Button,
  ButtonLink,
  Card,
  IconButton,
  Notice,
  PageHeader,
} from "../ui";
import styles from "./CalendarPage.module.css";
import { label, monthFocus } from "./shared";
import { TodayStart } from "./TodayStart";
import { RoutineTray } from "./RoutineTray";
import { DayCard } from "./DayCard";

const c = classes(styles);

type View = "week" | "month" | "agenda";

/** Narrow screens open on the agenda: one column in date order reads better than seven cards. */
const NARROW =
  typeof matchMedia === "function" && matchMedia("(max-width: 640px)").matches;

const PAST_NOTICE =
  "Past days can't be planned. Drop on today or a later day, or use → for next week.";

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
  const [week, setWeek] = useState<CalendarWeek | null>(null);
  const [routineList, setRoutineList] = useState<RoutineRecord[]>([]);
  const [sessionList, setSessionList] = useState<SessionRecord[]>([]);
  // Until routines and sessions are known, don't decide whether this is a first visit.
  const [loaded, setLoaded] = useState(false);
  const [monthWeeks, setMonthWeeks] = useState<CalendarWeek[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  // The latest week, so quick changes (several drops in a row) build on each other, and a queue
  // so their saves land in order.
  const weekRef = useRef<CalendarWeek | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    weekRef.current = week;
  }, [week]);
  usePageMeta("Calendar | Practice Lab", "Plan and track your practice week.", {
    index: false,
  });

  const id = weekId(start);
  // A notice about the last drag is about the week it happened in.
  useEffect(() => setNotice(""), [id]);
  // ...and fades after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const reload = useCallback(() => setRefresh((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    setError("");
    Promise.all([calendar.get(id), routines.list(), sessions.list()])
      .then(([found, allRoutines, allSessions]) => {
        if (!live) return;
        setWeek(found ?? emptyWeek(id, user.id));
        setRoutineList(
          allRoutines.sort((a, b) => a.title.localeCompare(b.title)),
        );
        setSessionList(allSessions);
        setLoaded(true);
      })
      .catch((e: unknown) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [calendar, routines, sessions, id, user.id, refresh]);

  // The month view (and the small month beside the week) needs every week that overlaps the month.
  useEffect(() => {
    let live = true;
    const focus = monthFocus(start);
    const first = new Date(focus.getFullYear(), focus.getMonth(), 1);
    const ids = new Set<string>();
    for (
      let d = weekStart(toDateKey(first));
      d <= toDateKey(new Date(first.getFullYear(), first.getMonth() + 1, 0));
      d = addDays(d, 7)
    )
      ids.add(weekId(d));
    void Promise.all([...ids].map((wid) => calendar.get(wid))).then(
      (weeks) =>
        live &&
        setMonthWeeks(weeks.filter((w): w is CalendarWeek => w !== null)),
    );
    return () => {
      live = false;
    };
  }, [start, calendar, refresh]);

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
  const thisWeek = id === weekId(today) ? week : currentWeek;
  const routineById = useMemo(
    () => new Map(routineList.map((r) => [r.id, r])),
    [routineList],
  );

  function updateWeek(change: (week: CalendarWeek) => CalendarWeek) {
    const current = weekRef.current;
    // Not while the week on screen is still loading after moving to another week.
    if (!current || current.id !== id) return;
    const next = change(current);
    weekRef.current = next;
    setWeek(next);
    setSaveState("saving");
    setError("");
    setNotice("");
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        const saved = await calendar.save(next);
        if (weekRef.current === next) {
          weekRef.current = saved;
          setWeek(saved);
          setSaveState("saved");
        }
      } catch (e) {
        setError(`Couldn't save: ${(e as Error).message}`);
        setSaveState("idle");
        reload();
      }
    });
  }

  const saveDay = (date: string, change: (day: CalendarDay) => CalendarDay) =>
    updateWeek((w) => withDay(w, date, change));
  /** Plan a routine on any day: the week on screen, or (from the month view) any other week. */
  const planOn = (date: string, routineId: string) => {
    const wid = weekId(date);
    if (wid === id) return saveDay(date, (day) => addSlot(day, routineId));
    setSaveState("saving");
    setError("");
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        const other = (await calendar.get(wid)) ?? emptyWeek(wid, user.id);
        await calendar.save(
          withDay(other, date, (day) => addSlot(day, routineId)),
        );
        setSaveState("saved");
        reload();
      } catch (e) {
        setError(`Couldn't save: ${(e as Error).message}`);
        setSaveState("idle");
      }
    });
  };
  const move = (routineId: string, from: string, to: string) => {
    if (from !== to)
      updateWeek((w) =>
        withDay(
          withDay(w, from, (day) => removeSlot(day, routineId)),
          to,
          (day) => addSlot(day, routineId),
        ),
      );
  };

  const dates = weekDates(start);
  const last7 = practicedDays(sessionList, today, 7);
  const firstVisit = sessionList.length === 0;
  // Each of the last 7 days, oldest first: practiced or not.
  const lastWeek = Array.from({ length: 7 }, (_, i) =>
    addDays(today, i - 6),
  ).map((date) => ({ date, practiced: (byDate.get(date)?.length ?? 0) > 0 }));
  // Planned routines still to do this week (today or later, not yet practiced).
  const thisWeekDates = weekDates(weekStart(today));
  const plannedLeft =
    thisWeek === null
      ? 0
      : thisWeekDates
          .filter((d) => d >= today)
          .reduce((sum, d) => {
            const done = new Set((byDate.get(d) ?? []).map((s) => s.routineId));
            return (
              sum +
              (thisWeek.days[weekdayOf(d)]?.slots.filter(
                (slot) => !done.has(slot.routineId),
              ).length ?? 0)
            );
          }, 0);
  const anchor = monthFocus(start);
  const monthName = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    1,
  ).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const range = `${label(dates[0]!, { month: "short", day: "numeric" })} – ${label(dates[6]!, { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <main className={c("page calendar-page")}>
      <PageHeader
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
                  view !== "month"
                    ? addDays(start, -7)
                    : weekStart(
                        toDateKey(
                          new Date(
                            anchor.getFullYear(),
                            anchor.getMonth() - 1,
                            4,
                          ),
                        ),
                      ),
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
                  view !== "month"
                    ? addDays(start, 7)
                    : weekStart(
                        toDateKey(
                          new Date(
                            anchor.getFullYear(),
                            anchor.getMonth() + 1,
                            4,
                          ),
                        ),
                      ),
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
              start={start}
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
            saveDay(date, (day) => addSlot(day, routineId))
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
          {plannedLeft
            ? ` · ${plannedLeft} planned ${plannedLeft === 1 ? "routine" : "routines"} left this week`
            : ""}
        </p>
      ) : null}

      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}

      <div
        className={c("calendar-layout")}
        onDragStartCapture={() => {
          setDragging(true);
          setNotice("");
        }}
        onDragEndCapture={() => setDragging(false)}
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
                    weekDates={dates}
                    routines={routineList}
                    routineById={routineById}
                    sessions={byDate.get(date) ?? []}
                    onChange={(change) => saveDay(date, change)}
                    onMove={(routineId, to) => move(routineId, date, to)}
                    onMoveHere={(routineId, from) =>
                      move(routineId, from, date)
                    }
                    onAddHere={(routineId) =>
                      saveDay(date, (day) => addSlot(day, routineId))
                    }
                    onRefused={() => setNotice(PAST_NOTICE)}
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
              onToday={() => {
                if (start !== weekStart(today)) setStart(weekStart(today));
                // After the week renders, bring today into view.
                setTimeout(
                  () =>
                    document
                      .getElementById(`agenda-${today}`)
                      ?.scrollIntoView({ block: "start", behavior: "smooth" }),
                  50,
                );
              }}
            />
          ) : (
            <MonthView
              start={start}
              today={today}
              weeks={[
                ...monthWeeks.filter((w) => w.id !== week?.id),
                ...(week ? [week] : []),
              ]}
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
              onRefused={() => setNotice(PAST_NOTICE)}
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
                weekRef.current = next;
                setWeek(next);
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
              weeks={[...monthWeeks, ...(week ? [week] : [])]}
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

function MonthView({
  start,
  today,
  weeks,
  byDate,
  routineById,
  onPick,
  compact = false,
  onOpenMonth,
  routines = [],
  saveState = "",
  onDropRoutine,
  onRefused,
  dragging = false,
}: {
  start: string;
  today: string;
  weeks: CalendarWeek[];
  byDate: Map<string, SessionRecord[]>;
  routineById: Map<string, RoutineRecord>;
  onPick: (date: string) => void;
  /** The small month beside the week: days only, coloured by what happened. */
  compact?: boolean;
  onOpenMonth?: () => void;
  /** The full month takes routines dragged from the tray or the cards below, like the week. */
  routines?: RoutineRecord[];
  saveState?: string;
  onDropRoutine?: (date: string, routineId: string) => void;
  onRefused?: () => void;
  dragging?: boolean;
}) {
  const [over, setOver] = useState<string | null>(null);
  const anchor = monthFocus(start);
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const lastDay = toDateKey(
    new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0),
  );
  const gridStart = weekStart(toDateKey(first));
  const cells: string[] = [];
  for (
    let d = gridStart;
    d <= lastDay || cells.length % 7 !== 0;
    d = addDays(d, 1)
  )
    cells.push(d);
  const dayOf = (date: string) =>
    weeks.find((w) => w.id === weekId(date))?.days[weekdayOf(date)];
  const month = first.getMonth();
  const monthName = first.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const describe = (date: string) => {
    const sessionsThen = byDate.get(date) ?? [];
    const day = dayOf(date);
    const doneIds = new Set(sessionsThen.map((s) => s.routineId));
    const planned = (day?.slots ?? [])
      .filter((slot) => !doneIds.has(slot.routineId))
      .map((slot) => routineById.get(slot.routineId));
    return {
      sessionsThen,
      planned,
      rest: day?.rest ?? false,
      note: Boolean(day?.note),
    };
  };
  const aria = (date: string, d: ReturnType<typeof describe>) =>
    `${label(date, { weekday: "long", month: "long", day: "numeric" })}${date === today ? " (today)" : ""}: ${d.sessionsThen.length} practiced, ${d.planned.length} planned${d.rest ? ", rest day" : ""}`;

  if (compact) {
    return (
      <Card
        as="section"
        pad="lg"
        className={c("panel mini-month")}
        aria-labelledby="mini-month-title"
        data-testid="mini-month"
      >
        <div className={c("mini-head")}>
          <h2 id="mini-month-title">{monthName}</h2>
          {onOpenMonth && (
            <Button
              variant="link"
              className={c("open-month")}
              onClick={onOpenMonth}
            >
              Open month view
            </Button>
          )}
        </div>
        <div className={c("mini-grid")}>
          {WEEKDAYS.map((d, i) => (
            <span
              key={`${d}${i}`}
              className={c("mini-weekday")}
              aria-hidden="true"
            >
              {d.slice(0, 1)}
            </span>
          ))}
          {cells.map((date) => {
            const d = describe(date);
            const kind = d.sessionsThen.length
              ? "done"
              : d.rest
                ? "rest"
                : d.planned.length
                  ? "planned"
                  : "";
            return (
              <button
                key={date}
                type="button"
                onClick={() => onPick(date)}
                aria-label={aria(date, d)}
                className={c(
                  `mini-day ${kind}${date === today ? " today" : ""}${fromDateKey(date).getMonth() !== month ? " outside" : ""}`,
                )}
              >
                {fromDateKey(date).getDate()}
              </button>
            );
          })}
        </div>
        <div className={c("legend")} aria-hidden="true">
          <span>
            <i className={c("key practiced")} />
            Practiced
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
      </Card>
    );
  }

  return (
    <Card
      as="section"
      pad="lg"
      className={c("panel month")}
      aria-labelledby="month-title"
    >
      <div className={c("panel-head")}>
        <div>
          <h2 id="month-title">{monthName}</h2>
          {onDropRoutine && (
            <span
              className={c("muted small save-status")}
              role="status"
              data-testid="month-save"
            >
              {saveState}
            </span>
          )}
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
          <span>
            <Icon name="note" size={12} />
            Note
          </span>
        </div>
      </div>
      {onDropRoutine && routines.length > 0 && (
        <RoutineTray
          routines={routines}
          daysLeft={7}
          onNextWeek={() => {}}
          hint="Your routines. Drag one onto a day"
        />
      )}
      <div className={c("month-scroll")}>
        <div
          className={c(`month-grid${dragging ? " dragging" : ""}`)}
          data-testid="month"
        >
          {WEEKDAYS.map((d) => (
            <span key={d} className={c("month-weekday")}>
              {d}
            </span>
          ))}
          {cells.map((date) => {
            const d = describe(date);
            const items: {
              key: string;
              kind: "done" | "planned";
              name: string;
              minutes?: number;
            }[] = [
              ...d.sessionsThen.map((s) => ({
                key: s.id,
                kind: "done" as const,
                name: s.routineTitle,
              })),
              ...d.planned.map((r, i) => ({
                key: `p${i}`,
                kind: "planned" as const,
                name: r?.title ?? "Routine",
                minutes: routineMinutes(r),
              })),
            ];
            return (
              <button
                key={date}
                type="button"
                onClick={() => onPick(date)}
                aria-label={aria(date, d)}
                data-testid={`month-day-${date}`}
                className={c(
                  `month-cell${fromDateKey(date).getMonth() !== month ? " outside" : ""}${date === today ? " today" : ""}${date < today ? " past" : ""}${over === date ? " drop" : ""}`,
                )}
                onDragEnter={(event) => {
                  if (
                    !onDropRoutine ||
                    !event.dataTransfer.types.includes(ROUTINE_TYPE)
                  )
                    return;
                  if (date < today || d.rest) {
                    onRefused?.();
                    return;
                  }
                  event.preventDefault();
                  setOver(date);
                }}
                onDragOver={(event) => {
                  if (
                    !onDropRoutine ||
                    date < today ||
                    d.rest ||
                    !event.dataTransfer.types.includes(ROUTINE_TYPE)
                  )
                    return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "copy";
                  setOver(date);
                }}
                onDragLeave={(event) => {
                  if (
                    !event.currentTarget.contains(
                      event.relatedTarget as Node | null,
                    )
                  )
                    setOver(null);
                }}
                onDrop={(event) => {
                  setOver(null);
                  const routineId = event.dataTransfer.getData(ROUTINE_TYPE);
                  if (!onDropRoutine || !routineId || date < today || d.rest)
                    return;
                  event.preventDefault();
                  onDropRoutine(date, routineId);
                }}
              >
                <span className={c("month-day-row")}>
                  <span className={c("month-day")}>
                    {fromDateKey(date).getDate()}
                  </span>
                  {d.note && <Icon name="note" size={13} />}
                </span>
                {items.slice(0, 2).map((item) => (
                  <span key={item.key} className={c(`month-item ${item.kind}`)}>
                    <span className={c("month-item-name")}>
                      {item.kind === "done" && "✓ "}
                      {item.name}
                    </span>
                    {item.minutes ? (
                      <span className={c("month-item-min")}>
                        {item.minutes} min
                      </span>
                    ) : null}
                  </span>
                ))}
                {items.length > 2 && (
                  <span className={c("month-more")}>
                    +{items.length - 2} more
                  </span>
                )}
                {d.rest && (
                  <span className={c("month-item rest")}>
                    <Icon name="rest" size={12} /> Rest
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <p className={c("muted small")}>
        Pick a day to open its week
        {onDropRoutine ? ", or drag a routine onto a day to plan it" : ""}.
      </p>
    </Card>
  );
}

/**
 * The week as one chronological list, for narrow screens: each day's plan with a Start link and
 * what was practiced. Planning changes happen in the week view (or the planner).
 */
function AgendaView({
  dates,
  today,
  week,
  routineById,
  byDate,
  onToday,
}: {
  dates: string[];
  today: string;
  week: CalendarWeek | null;
  routineById: Map<string, RoutineRecord>;
  byDate: Map<string, SessionRecord[]>;
  onToday: () => void;
}) {
  return (
    <div className={c("agenda")} data-testid="agenda">
      <div className={c("row spread")}>
        <span className={c("muted small")}>
          Plan changes in the week view or with the planner.
        </span>
        <Button size="sm" data-testid="agenda-today" onClick={onToday}>
          Today
        </Button>
      </div>
      <ol className={c("agenda-list")}>
        {dates.map((date) => {
          const day = week?.days[weekdayOf(date)] ?? {
            slots: [],
            rest: false,
            note: "",
          };
          const practiced = byDate.get(date) ?? [];
          const done = new Set(practiced.map((s) => s.routineId));
          const past = date < today;
          return (
            <Card
              as="li"
              key={date}
              id={`agenda-${date}`}
              className={c(
                `agenda-day${date === today ? " today" : ""}${past ? " past" : ""}`,
              )}
            >
              <h3>
                {label(date, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
                {date === today && <span className={c("tag")}>Today</span>}
              </h3>
              {day.rest && <p className={c("muted small")}>Rest day</p>}
              {day.slots.length === 0 &&
                practiced.length === 0 &&
                !day.rest && (
                  <p className={c("muted small")}>
                    {past ? "No practice" : "Nothing planned"}
                  </p>
                )}
              <ul>
                {day.slots.map((slot, index) => {
                  const routine = routineById.get(slot.routineId);
                  return (
                    <li key={`${slot.routineId}-${index}`}>
                      {done.has(slot.routineId) && (
                        <span aria-label="Done">✓ </span>
                      )}
                      <strong>
                        {routine?.title ?? "Routine no longer available"}
                      </strong>
                      {routine && (
                        <span className={c("muted small")}>
                          {" "}
                          · {routineMinutes(routine)} min
                        </span>
                      )}
                      {routine &&
                        !done.has(slot.routineId) &&
                        date >= today && (
                          <>
                            {" "}
                            <ButtonLink
                              size="sm"
                              variant="primary"
                              to={`/routines/${routine.id}/play`}
                            >
                              Start
                            </ButtonLink>
                          </>
                        )}
                    </li>
                  );
                })}
                {practiced
                  .filter(
                    (s) =>
                      !day.slots.some((slot) => slot.routineId === s.routineId),
                  )
                  .map((session) => (
                    <li key={session.id}>
                      <span aria-label="Done">✓ </span>
                      {session.routineTitle}{" "}
                      <span className={c("muted small")}>· practiced</span>
                    </li>
                  ))}
              </ul>
              {day.note && <p className={c("small")}>{day.note}</p>}
            </Card>
          );
        })}
      </ol>
    </div>
  );
}
