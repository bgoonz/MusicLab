import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import { useAiOff } from "../app/settings";
import { usePageMeta } from "../app/page-meta";
import { RoutinesSection } from "../practice/RoutinesSection";
import {
  LONG_DAY_MINUTES,
  WEEKDAYS,
  addDays,
  addSlot,
  emptyWeek,
  fromDateKey,
  practicedDays,
  removeSlot,
  replaceSlot,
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
import type { RoutineRecord, SessionRecord } from "../services/routines";
import { ROUTINE_TYPE, SLOT_TYPE } from "./drag";
import { Menu, MenuHeading, MenuItem } from "./Menu";
import { PlannerChat } from "./PlannerChat";
import { classes } from "../app/classes";
import styles from "./CalendarPage.module.css";

const c = classes(styles);

type View = "week" | "month" | "agenda";

/** Narrow screens open on the agenda: one column in date order reads better than seven cards. */
const NARROW = typeof matchMedia === "function" && matchMedia("(max-width: 640px)").matches;

const label = (key: string, options: Intl.DateTimeFormatOptions) => fromDateKey(key).toLocaleDateString(undefined, options);

/** Touch screens can't drag and drop, so the calendar talks about + Add there instead. */
const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

const PAST_NOTICE = "Past days can't be planned. Drop on today or a later day, or use → for next week.";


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
  const [monthWeeks, setMonthWeeks] = useState<CalendarWeek[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  // The latest week, so quick changes (several drops in a row) build on each other, and a queue
  // so their saves land in order.
  const weekRef = useRef<CalendarWeek | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => { weekRef.current = week; }, [week]);
  usePageMeta("Calendar | Practice Lab", "Plan and track your practice week.", { index: false });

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
        setRoutineList(allRoutines.sort((a, b) => a.title.localeCompare(b.title)));
        setSessionList(allSessions);
      })
      .catch((e: unknown) => live && setError((e as Error).message));
    return () => { live = false; };
  }, [calendar, routines, sessions, id, user.id, refresh]);

  // The month view needs every week that overlaps the month.
  useEffect(() => {
    if (view !== "month") return;
    let live = true;
    const first = new Date(fromDateKey(start).getFullYear(), fromDateKey(start).getMonth(), 1);
    const ids = new Set<string>();
    for (let d = weekStart(toDateKey(first)); d <= toDateKey(new Date(first.getFullYear(), first.getMonth() + 1, 0)); d = addDays(d, 7)) ids.add(weekId(d));
    void Promise.all([...ids].map((wid) => calendar.get(wid))).then((weeks) => live && setMonthWeeks(weeks.filter((w): w is CalendarWeek => w !== null)));
    return () => { live = false; };
  }, [view, start, calendar, refresh]);

  const byDate = useMemo(() => sessionsByDate(sessionList), [sessionList]);
  const routineById = useMemo(() => new Map(routineList.map((r) => [r.id, r])), [routineList]);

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
        if (weekRef.current === next) { weekRef.current = saved; setWeek(saved); setSaveState("saved"); }
      } catch (e) {
        setError(`Couldn't save: ${(e as Error).message}`);
        setSaveState("idle");
        reload();
      }
    });
  }

  const saveDay = (date: string, change: (day: CalendarDay) => CalendarDay) => updateWeek((w) => withDay(w, date, change));
  const move = (routineId: string, from: string, to: string) => {
    if (from !== to) updateWeek((w) => withDay(withDay(w, from, (day) => removeSlot(day, routineId)), to, (day) => addSlot(day, routineId)));
  };

  const dates = weekDates(start);
  const last7 = practicedDays(sessionList, today, 7);
  const last30 = practicedDays(sessionList, today, 30);

  return (
    <main className={c("page calendar-page")}>
      <div className={c("calendar-head")}>
        <div>
          <h1>Calendar</h1>
          <p className={c("muted small")} data-testid="streak">Practiced {last7} of the last 7 days · {last30} of the last 30</p>
        </div>
        <div className={c("row")}>
          <button type="button" aria-label={view !== "month" ? "Previous week" : "Previous month"} onClick={() => setStart(view !== "month" ? addDays(start, -7) : weekStart(toDateKey(new Date(fromDateKey(start).getFullYear(), fromDateKey(start).getMonth() - 1, 1))))}>←</button>
          <button type="button" onClick={() => setStart(weekStart(today))}>{view !== "month" ? "This week" : "This month"}</button>
          <button type="button" aria-label={view !== "month" ? "Next week" : "Next month"} onClick={() => setStart(view !== "month" ? addDays(start, 7) : weekStart(toDateKey(new Date(fromDateKey(start).getFullYear(), fromDateKey(start).getMonth() + 1, 1))))}>→</button>
          <div className={c("segmented")} role="group" aria-label="View">
            <button type="button" aria-pressed={view === "week"} onClick={() => setView("week")}>Week</button>
            <button type="button" aria-pressed={view === "month"} data-testid="month-view" onClick={() => setView("month")}>Month</button>
            <button type="button" aria-pressed={view === "agenda"} data-testid="agenda-view" onClick={() => setView("agenda")}>Agenda</button>
          </div>
        </div>
      </div>
      {error && <p className={c("error")} role="alert">{error}</p>}
      {/* The planner first: ask for a plan, then see it land in the week below. */}
      {!aiOff && <PlannerChat today={today} week={week} onWeekChange={(next) => { weekRef.current = next; setWeek(next); }} onDataChange={reload} routines={routineList} />}

      <div className={c("calendar-layout")} onDragStartCapture={() => { setDragging(true); setNotice(""); }} onDragEndCapture={() => setDragging(false)}>
        <div className={c("calendar-main")}>
          {view === "week" ? (
            <>
              <div className={c("week-bar")}>
                <p className={c("muted small week-label")}>
                  {label(dates[0]!, { month: "long", day: "numeric" })} – {label(dates[6]!, { month: "long", day: "numeric", year: "numeric" })}
                </p>
                <span className={c(notice ? "small warn" : "muted small")} role="status" data-testid="calendar-save">
                  {notice || (saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : "")}
                </span>
              </div>
              {dates[6]! < today && (
                <div className={c("banner past-week")} data-testid="past-week">
                  These days are in the past, so they can't be planned.{" "}
                  <button type="button" className={c("link")} onClick={() => setStart(weekStart(today))}>Go to this week</button>
                </div>
              )}
              <RoutineTray routines={routineList} daysLeft={dates.filter((d) => d >= today).length} onNextWeek={() => setStart(addDays(start, 7))} />
              <div className={c(`week-grid${dragging ? " dragging" : ""}`)} data-testid="week">
                {dates.map((date) => (
                  <DayCard
                    key={date}
                    date={date}
                    today={today}
                    day={week?.days[weekdayOf(date)] ?? { slots: [], rest: false, note: "" }}
                    weekDates={dates}
                    routines={routineList}
                    routineById={routineById}
                    sessions={byDate.get(date) ?? []}
                    onChange={(change) => saveDay(date, change)}
                    onMove={(routineId, to) => move(routineId, date, to)}
                    onMoveHere={(routineId, from) => move(routineId, from, date)}
                    onAddHere={(routineId) => saveDay(date, (day) => addSlot(day, routineId))}
                    onRefused={() => setNotice(PAST_NOTICE)}
                  />
                ))}
              </div>
            </>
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
                setTimeout(() => document.getElementById(`agenda-${today}`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 50);
              }}
            />
          ) : (
            <MonthView start={start} today={today} weeks={[...monthWeeks, ...(week ? [week] : [])]} byDate={byDate}
              onPick={(date) => { setStart(weekStart(date)); setView("week"); }} />
          )}
        </div>
        {/* Your routines right under the week, to drag onto it. */}
        <RoutinesSection refreshKey={refresh} draggable={view === "week"} />
      </div>
      {/* A refused drop is explained where you'll see it, wherever the page is scrolled. */}
      {notice && <div className={c("toast")} role="alert" data-testid="calendar-toast">{notice}</div>}
    </main>
  );
}

interface DayCardProps {
  date: string;
  today: string;
  day: CalendarDay;
  weekDates: string[];
  routines: RoutineRecord[];
  routineById: Map<string, RoutineRecord>;
  sessions: SessionRecord[];
  onChange: (change: (day: CalendarDay) => CalendarDay) => void;
  onMove: (routineId: string, to: string) => void;
  /** A routine dragged here from another day. */
  onMoveHere: (routineId: string, from: string) => void;
  /** A routine dragged here from the tray. */
  onAddHere: (routineId: string) => void;
  /** Something was dragged over a day that can't take it (a past day). */
  onRefused: () => void;
}

/** Your routines as chips to drag onto a day. */
function RoutineTray({ routines, daysLeft, onNextWeek }: { routines: RoutineRecord[]; daysLeft: number; onNextWeek: () => void }) {
  if (!routines.length) return <p className={c("muted small routine-tray")}>Make a routine below, then drag it onto a day to plan it.</p>;
  return (
    <div className={c("routine-tray")} data-testid="routine-tray">
      <span className={c("muted small")}>
        {TOUCH ? "Your routines. Use + Add on a day to plan one" : "Your routines. Drag one onto a day, or use + Add"}{daysLeft <= 2 ? <>, or <button type="button" className={c("link small")} onClick={onNextWeek}>plan next week</button></> : null}:
      </span>
      {routines.map((r) => (
        <span key={r.id} className={c("tray-routine")} draggable data-testid="tray-routine" title={`Drag "${r.title}" onto a day to plan it`}
          onDragStart={(event) => { event.dataTransfer.setData(ROUTINE_TYPE, r.id); event.dataTransfer.effectAllowed = "copy"; }}>
          {r.title} <span className={c("muted")}>{routineMinutes(r)} min</span>
        </span>
      ))}
    </div>
  );
}

function DayCard({ date, today, day, weekDates: dates, routines, routineById, sessions, onChange, onMove, onMoveHere, onAddHere, onRefused }: DayCardProps) {
  const [over, setOver] = useState(false);
  const [note, setNote] = useState(day.note);
  const [editingNote, setEditingNote] = useState(false);
  useEffect(() => setNote(day.note), [day.note]);
  const past = date < today;
  const weekday = label(date, { weekday: "long" });
  const minutes = day.slots.reduce((sum, slot) => sum + routineMinutes(routineById.get(slot.routineId)), 0);
  const doneRoutines = new Set(sessions.map((s) => s.routineId));
  const unplanned = sessions.filter((s) => !day.slots.some((slot) => slot.routineId === s.routineId));
  const ours = (event: DragEvent) => event.dataTransfer.types.includes(ROUTINE_TYPE) || event.dataTransfer.types.includes(SLOT_TYPE);
  // Past days can't be planned.
  const accepts = (event: DragEvent) => !past && ours(event);
  // Routines move only to today or later, like dragging.
  const moveTargets = dates.filter((d) => d !== date && d >= today);
  const empty = !day.slots.length && !unplanned.length;
  const saveNote = () => {
    setEditingNote(false);
    if (note !== day.note) onChange((d) => ({ ...d, note }));
  };

  return (
    <section
      className={c(`day-card${date === today ? " today" : ""}${past ? " past" : ""}${day.rest ? " rest" : ""}${over ? " drop" : ""}`)}
      aria-label={label(date, { weekday: "long", month: "long", day: "numeric" })}
      data-testid={`day-${date}`}
      onDragEnter={(event) => {
        if (accepts(event)) { event.preventDefault(); setOver(true); }
        else if (past && ours(event)) onRefused();
      }}
      onDragOver={(event) => {
        if (!accepts(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = event.dataTransfer.types.includes(ROUTINE_TYPE) ? "copy" : "move";
        setOver(true);
      }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(event) => {
        setOver(false);
        if (!accepts(event)) return;
        event.preventDefault();
        const routineId = event.dataTransfer.getData(ROUTINE_TYPE);
        if (routineId) { onAddHere(routineId); return; }
        const slot = event.dataTransfer.getData(SLOT_TYPE);
        if (!slot) return;
        const { routineId: moved, from } = JSON.parse(slot) as { routineId: string; from: string };
        if (from !== date) onMoveHere(moved, from);
      }}
    >
      <header className={c("day-head")}>
        <div className={c("day-meta")}>
          <span className={c("day-date")}>
            <span className={c("day-weekday")}>{label(date, { weekday: "short" })}</span>
            <span className={c("day-number")}>{label(date, { day: "numeric" })}</span>
          </span>
          {date === today && <span className={c("tag")}>Today</span>}
          {minutes > 0 && <span className={c(`day-minutes${minutes > LONG_DAY_MINUTES ? " warn" : ""}`)} title={minutes > LONG_DAY_MINUTES ? "That's a long session" : undefined}>{minutes} min</span>}
        </div>
        <Menu label="⋯" ariaLabel={`Options for ${weekday}`} className={c("day-menu")}>
          {!past && <MenuItem onSelect={() => onChange((d) => ({ ...d, rest: !d.rest }))}>{day.rest ? "Not a rest day" : "Mark as rest day"}</MenuItem>}
          <MenuItem onSelect={() => setEditingNote(true)}>{day.note ? "Edit note" : "Add a note"}</MenuItem>
        </Menu>
      </header>

      {(day.slots.length > 0 || unplanned.length > 0) && (
        <ul className={c("slots")}>
          {day.slots.map((slot, index) => {
            const routine = routineById.get(slot.routineId);
            if (!routine && !doneRoutines.has(slot.routineId)) {
              // The routine was deleted after it was planned: say so, and offer a replacement.
              const replacements = routines.filter((r) => !day.slots.some((s) => s.routineId === r.id));
              return (
                <li key={`${slot.routineId}-${index}`} className={c("slot missing")} data-testid="slot-missing">
                  <div className={c("slot-title")}><strong>Routine no longer available</strong></div>
                  <div className={c("slot-foot")}>
                    <span className={c("muted small")}>It was deleted after it was planned.</span>
                    {!past && (
                      <span className={c("slot-actions")}>
                        <Menu label="Replace" ariaLabel="Replace with another routine" className={c("small-button")}>
                          {replacements.length > 0 ? <MenuHeading>Replace with</MenuHeading> : <MenuHeading>No other routines</MenuHeading>}
                          {replacements.map((r) => <MenuItem key={r.id} onSelect={() => onChange((d) => replaceSlot(d, slot.routineId, r.id))}>{r.title}</MenuItem>)}
                        </Menu>
                        <button type="button" className={c("small-button")} data-testid="slot-remove" onClick={() => onChange((d) => removeSlot(d, slot.routineId))}>Remove</button>
                      </span>
                    )}
                  </div>
                </li>
              );
            }
            const title = routine?.title ?? "Deleted routine";
            const done = doneRoutines.has(slot.routineId);
            const session = sessions.find((s) => s.routineId === slot.routineId);
            return (
              <li key={`${slot.routineId}-${index}`} className={c(`slot${done ? " done" : ""}`)} data-testid="slot" draggable={!done}
                title={done ? undefined : "Drag to another day"}
                onDragStart={(event) => { event.dataTransfer.setData(SLOT_TYPE, JSON.stringify({ routineId: slot.routineId, from: date })); event.dataTransfer.effectAllowed = "move"; }}>
                <div className={c("slot-title")}>
                  {done && <span className={c("check")} aria-label="Done">✓</span>}
                  <strong>{title}</strong>
                </div>
                <div className={c("slot-foot")}>
                  <span className={c("muted small")}>{done ? (session?.drills.map((d) => d.result?.summary).filter(Boolean).join(" · ") || "Practiced") : `${routineMinutes(routine)} min`}</span>
                  {!done && (
                    <span className={c("slot-actions")}>
                      {routine && date >= today && <Link to={`/routines/${routine.id}/play`} className={c("button small-button primary")}>Start</Link>}
                      <Menu label="⋯" ariaLabel={`More for ${title}`}>
                        {moveTargets.length > 0 && <MenuHeading>Move to</MenuHeading>}
                        {moveTargets.map((d) => <MenuItem key={d} onSelect={() => onMove(slot.routineId, d)}>{label(d, { weekday: "long" })}</MenuItem>)}
                        <MenuItem danger onSelect={() => onChange((d) => removeSlot(d, slot.routineId))}>Remove</MenuItem>
                      </Menu>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
          {unplanned.map((session) => (
            <li key={session.id} className={c("slot done")} data-testid="slot">
              <div className={c("slot-title")}><span className={c("check")} aria-label="Done">✓</span><strong>{session.routineTitle}</strong></div>
              <span className={c("muted small")}>Practiced{day.rest ? " on a rest day" : ""}</span>
            </li>
          ))}
        </ul>
      )}

      {empty && <p className={c("day-empty")}>{day.rest ? "Rest day" : past ? "No practice" : TOUCH ? "Nothing planned yet" : "Drop a routine here"}</p>}
      {!empty && day.rest && <p className={c("day-empty")}>Rest day</p>}

      {(day.note || editingNote) && (
        <textarea className={c("day-note")} data-testid="day-note" rows={2} maxLength={500} placeholder="Note for this day" aria-label={`Note for ${weekday}`} value={note} autoFocus={editingNote}
          onChange={(event) => setNote(event.target.value)} onBlur={saveNote} />
      )}

      {!past && !day.rest && routines.length > 0 && (
        <Menu label="+ Add" ariaLabel={`Add a routine on ${weekday}`} className={c("day-add")} variant="add" align="left" testId={`add-${date}`}>
          <RoutinePicker routines={routines} weekday={weekday} onPick={(id) => onChange((d) => addSlot(d, id))} />
        </Menu>
      )}
    </section>
  );
}

/** The "+ Add" list: type part of a routine's name to narrow it, Enter adds the first match. */
function RoutinePicker({ routines, weekday, onPick }: { routines: RoutineRecord[]; weekday: string; onPick: (routineId: string) => void }) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = routines.filter((r) => words.every((w) => r.title.toLowerCase().includes(w)));
  return (
    <>
      {routines.length > 3 && (
        <input type="search" className={c("picker-search")} placeholder="Find a routine…" aria-label={`Find a routine to add on ${weekday}`} autoFocus value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && matches.length) {
              event.preventDefault();
              // Choose the first match the way a click does: it adds the routine and closes the menu.
              (event.currentTarget.closest("[role=menu]")?.querySelector("[role=menuitem]") as HTMLElement | null)?.click();
            }
          }} />
      )}
      {matches.map((r) => <MenuItem key={r.id} onSelect={() => onPick(r.id)}>{r.title} · {routineMinutes(r)} min</MenuItem>)}
      {!matches.length && <p className={c("picker-empty")}>No routine called “{query}”.</p>}
    </>
  );
}

function MonthView({ start, today, weeks, byDate, onPick }: { start: string; today: string; weeks: CalendarWeek[]; byDate: Map<string, SessionRecord[]>; onPick: (date: string) => void }) {
  const anchor = fromDateKey(start);
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const lastDay = toDateKey(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0));
  const gridStart = weekStart(toDateKey(first));
  const cells: string[] = [];
  for (let d = gridStart; d <= lastDay || cells.length % 7 !== 0; d = addDays(d, 1)) cells.push(d);
  const planned = (date: string) => {
    const week = weeks.find((w) => w.id === weekId(date));
    const day = week?.days[weekdayOf(date)];
    return { count: day?.slots.length ?? 0, rest: day?.rest ?? false };
  };
  const month = first.getMonth();

  return (
    <div className={c("month")}>
      <p className={c("muted small week-label")}>{first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>
      <div className={c("month-grid")} data-testid="month">
        {WEEKDAYS.map((d) => <span key={d} className={c("month-weekday")}>{d}</span>)}
        {cells.map((date) => {
          const done = byDate.get(date)?.length ?? 0;
          const { count, rest } = planned(date);
          return (
            <button key={date} type="button" className={c(`month-cell${fromDateKey(date).getMonth() !== month ? " outside" : ""}${date === today ? " today" : ""}${done ? " practiced" : ""}`)}
              onClick={() => onPick(date)} aria-label={`${label(date, { weekday: "long", month: "long", day: "numeric" })}: ${done} practiced, ${count} planned${rest ? ", rest day" : ""}`}>
              <span className={c("month-day")}>{fromDateKey(date).getDate()}</span>
              <span className={c("month-marks")}>
                {Array.from({ length: Math.min(done, 4) }, (_, i) => <span key={`d${i}`} className={c("dot done")} />)}
                {Array.from({ length: Math.min(Math.max(count - done, 0), 4) }, (_, i) => <span key={`p${i}`} className={c("dot planned")} />)}
                {rest && <span className={c("rest-mark")}>rest</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className={c("muted small")}><span className={c("dot done")} /> practiced · <span className={c("dot planned")} /> planned · pick a day to open its week</p>
    </div>
  );
}

/**
 * The week as one chronological list, for narrow screens: each day's plan with a Start link and
 * what was practiced. Planning changes happen in the week view (or the planner).
 */
function AgendaView({ dates, today, week, routineById, byDate, onToday }: {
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
        <span className={c("muted small")}>Plan changes in the week view or with the planner.</span>
        <button type="button" className={c("small-button")} data-testid="agenda-today" onClick={onToday}>Today</button>
      </div>
      <ol className={c("agenda-list")}>
        {dates.map((date) => {
          const day = week?.days[weekdayOf(date)] ?? { slots: [], rest: false, note: "" };
          const practiced = byDate.get(date) ?? [];
          const done = new Set(practiced.map((s) => s.routineId));
          const past = date < today;
          return (
            <li key={date} id={`agenda-${date}`} className={c(`agenda-day${date === today ? " today" : ""}${past ? " past" : ""}`)}>
              <h3>
                {label(date, { weekday: "long", month: "short", day: "numeric" })}
                {date === today && <span className={c("tag")}>Today</span>}
              </h3>
              {day.rest && <p className={c("muted small")}>Rest day</p>}
              {day.slots.length === 0 && practiced.length === 0 && !day.rest && <p className={c("muted small")}>{past ? "No practice" : "Nothing planned"}</p>}
              <ul>
                {day.slots.map((slot, index) => {
                  const routine = routineById.get(slot.routineId);
                  return (
                    <li key={`${slot.routineId}-${index}`}>
                      {done.has(slot.routineId) && <span aria-label="Done">✓ </span>}
                      <strong>{routine?.title ?? "Routine no longer available"}</strong>
                      {routine && <span className={c("muted small")}> · {routineMinutes(routine)} min</span>}
                      {routine && !done.has(slot.routineId) && date >= today && (
                        <> <Link to={`/routines/${routine.id}/play`} className={c("button small-button primary")}>Start</Link></>
                      )}
                    </li>
                  );
                })}
                {practiced.filter((s) => !day.slots.some((slot) => slot.routineId === s.routineId)).map((session) => (
                  <li key={session.id}><span aria-label="Done">✓ </span>{session.routineTitle} <span className={c("muted small")}>· practiced</span></li>
                ))}
              </ul>
              {day.note && <p className={c("small")}>{day.note}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
