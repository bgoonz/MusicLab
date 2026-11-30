import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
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
import { PlannerChat } from "./PlannerChat";

type View = "week" | "month";

const label = (key: string, options: Intl.DateTimeFormatOptions) => fromDateKey(key).toLocaleDateString(undefined, options);

const PAST_NOTICE = "Past days can't be planned. Drop on today or a later day, or use → for next week.";

/** Drag data: a routine from the tray (added to a day), or a planned slot (moved between days). */
const ROUTINE_TYPE = "application/x-practice-routine";
const SLOT_TYPE = "application/x-practice-slot";

/**
 * The practice calendar: a week of planned routines and finished sessions (or a month at a glance),
 * your routines, and the AI planner. It replaces the old Today page.
 */
export function CalendarPage() {
  const { calendar, routines, sessions, user } = useServices();
  const today = toDateKey(new Date());
  const [view, setView] = useState<View>("week");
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
    <main className="page calendar-page">
      <div className="calendar-head">
        <div>
          <h1>Calendar</h1>
          <p className="muted small" data-testid="streak">Practiced {last7} of the last 7 days · {last30} of the last 30</p>
        </div>
        <div className="row">
          <button type="button" aria-label={view === "week" ? "Previous week" : "Previous month"} onClick={() => setStart(view === "week" ? addDays(start, -7) : weekStart(toDateKey(new Date(fromDateKey(start).getFullYear(), fromDateKey(start).getMonth() - 1, 1))))}>←</button>
          <button type="button" onClick={() => setStart(weekStart(today))}>{view === "week" ? "This week" : "This month"}</button>
          <button type="button" aria-label={view === "week" ? "Next week" : "Next month"} onClick={() => setStart(view === "week" ? addDays(start, 7) : weekStart(toDateKey(new Date(fromDateKey(start).getFullYear(), fromDateKey(start).getMonth() + 1, 1))))}>→</button>
          <div className="segmented" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "week"} onClick={() => setView("week")}>Week</button>
            <button type="button" aria-pressed={view === "month"} data-testid="month-view" onClick={() => setView("month")}>Month</button>
          </div>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="calendar-layout">
        <div className="calendar-main">
          {view === "week" ? (
            <>
              <div className="week-bar">
                <p className="muted small week-label">
                  {label(dates[0]!, { month: "long", day: "numeric" })} – {label(dates[6]!, { month: "long", day: "numeric", year: "numeric" })}
                </p>
                <span className={notice ? "small warn" : "muted small"} role="status" data-testid="calendar-save">
                  {notice || (saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : "")}
                </span>
              </div>
              <div onDragStartCapture={() => { setDragging(true); setNotice(""); }} onDragEndCapture={() => setDragging(false)}>
              <RoutineTray routines={routineList} daysLeft={dates.filter((d) => d >= today).length} onNextWeek={() => setStart(addDays(start, 7))} />
              <div className={`week-grid${dragging ? " dragging" : ""}`} data-testid="week">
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
              </div>
            </>
          ) : (
            <MonthView start={start} today={today} weeks={[...monthWeeks, ...(week ? [week] : [])]} byDate={byDate}
              onPick={(date) => { setStart(weekStart(date)); setView("week"); }} />
          )}
        </div>
        <PlannerChat today={today} week={week} onWeekChange={(next) => { weekRef.current = next; setWeek(next); }} onDataChange={reload} routines={routineList} />
      </div>

      <RoutinesSection refreshKey={refresh} />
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
  if (!routines.length) return <p className="muted small routine-tray">Make a routine below, then drag it onto a day to plan it.</p>;
  return (
    <div className="routine-tray" data-testid="routine-tray">
      <span className="muted small">
        Drag onto today or a later day{daysLeft <= 2 ? <>, or <button type="button" className="link small" onClick={onNextWeek}>plan the following week</button></> : null}:
      </span>
      {routines.map((r) => (
        <span key={r.id} className="tray-routine" draggable data-testid="tray-routine" title={`Drag "${r.title}" onto a day to plan it`}
          onDragStart={(event) => { event.dataTransfer.setData(ROUTINE_TYPE, r.id); event.dataTransfer.effectAllowed = "copy"; }}>
          {r.title} <span className="muted">{routineMinutes(r)} min</span>
        </span>
      ))}
    </div>
  );
}

function DayCard({ date, today, day, weekDates: dates, routines, routineById, sessions, onChange, onMove, onMoveHere, onAddHere, onRefused }: DayCardProps) {
  const [over, setOver] = useState(false);
  const [note, setNote] = useState(day.note);
  useEffect(() => setNote(day.note), [day.note]);
  const past = date < today;
  const minutes = day.slots.reduce((sum, slot) => sum + routineMinutes(routineById.get(slot.routineId)), 0);
  const doneRoutines = new Set(sessions.map((s) => s.routineId));
  const unplanned = sessions.filter((s) => !day.slots.some((slot) => slot.routineId === s.routineId));
  const ours = (event: DragEvent) => event.dataTransfer.types.includes(ROUTINE_TYPE) || event.dataTransfer.types.includes(SLOT_TYPE);
  // Past days can't be planned.
  const accepts = (event: DragEvent) => !past && ours(event);

  return (
    <section
      className={`day-card${date === today ? " today" : ""}${past ? " past" : ""}${day.rest ? " rest" : ""}${over ? " drop" : ""}`}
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
      <div className="day-head">
        <strong>{label(date, { weekday: "short" })} {label(date, { day: "numeric" })}</strong>
        {date === today && <span className="tag">Today</span>}
        <label className="rest-toggle" title="Mark as a rest day">
          <input type="checkbox" checked={day.rest} onChange={(event) => onChange((d) => ({ ...d, rest: event.target.checked }))} /> Rest
        </label>
      </div>

      <ul className="slots">
        {day.slots.map((slot, index) => {
          const routine = routineById.get(slot.routineId);
          const done = doneRoutines.has(slot.routineId);
          const session = sessions.find((s) => s.routineId === slot.routineId);
          return (
            <li key={`${slot.routineId}-${index}`} className={`slot${done ? " done" : ""}`} draggable={!done}
              onDragStart={(event) => { event.dataTransfer.setData(SLOT_TYPE, JSON.stringify({ routineId: slot.routineId, from: date })); event.dataTransfer.effectAllowed = "move"; }}>
              <div className="slot-title">
                {done && <span className="check" aria-label="Done">✓</span>}
                <strong>{routine?.title ?? "Deleted routine"}</strong>
                <span className="muted small">{routineMinutes(routine)} min</span>
              </div>
              {done && session && <span className="muted small">{session.drills.map((d) => d.result?.summary).filter(Boolean).join(" · ") || "Practiced"}</span>}
              <div className="slot-actions">
                {routine && !done && date >= today && <Link to={`/routines/${routine.id}/play`} className="button small-button primary">Start</Link>}
                {!done && (
                  <select aria-label={`Move ${routine?.title ?? "routine"} to another day`} value="" className="small-select"
                    onChange={(event) => event.target.value && onMove(slot.routineId, event.target.value)}>
                    <option value="">Move to…</option>
                    {dates.filter((d) => d !== date).map((d) => <option key={d} value={d}>{label(d, { weekday: "long" })}</option>)}
                  </select>
                )}
                <button type="button" className="link small" aria-label={`Remove ${routine?.title ?? "routine"}`} onClick={() => onChange((d) => removeSlot(d, slot.routineId))}>Remove</button>
              </div>
            </li>
          );
        })}
        {unplanned.map((session) => (
          <li key={session.id} className="slot done">
            <div className="slot-title"><span className="check" aria-label="Done">✓</span><strong>{session.routineTitle}</strong></div>
            <span className="muted small">Practiced{day.rest ? " on a rest day" : ""}</span>
          </li>
        ))}
      </ul>

      {minutes > LONG_DAY_MINUTES && <p className="warn small">{minutes} minutes: that's a long session.</p>}
      {!day.slots.length && !unplanned.length && <p className="muted small">{day.rest ? "Rest day" : past ? "No practice" : "Plan this day"}</p>}

      {!past && !day.rest && routines.length > 0 && (
        <select aria-label={`Add a routine on ${label(date, { weekday: "long" })}`} value="" className="small-select" data-testid={`add-${date}`}
          onChange={(event) => event.target.value && onChange((d) => addSlot(d, event.target.value))}>
          <option value="">+ Add routine</option>
          {routines.map((r) => <option key={r.id} value={r.id}>{r.title} ({routineMinutes(r)} min)</option>)}
        </select>
      )}
      <textarea className="day-note" rows={1} maxLength={500} placeholder="Note" aria-label="Note for this day" value={note}
        onChange={(event) => setNote(event.target.value)} onBlur={() => note !== day.note && onChange((d) => ({ ...d, note }))} />
    </section>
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
    <div className="month">
      <p className="muted small week-label">{first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>
      <div className="month-grid" data-testid="month">
        {WEEKDAYS.map((d) => <span key={d} className="month-weekday">{d}</span>)}
        {cells.map((date) => {
          const done = byDate.get(date)?.length ?? 0;
          const { count, rest } = planned(date);
          return (
            <button key={date} type="button" className={`month-cell${fromDateKey(date).getMonth() !== month ? " outside" : ""}${date === today ? " today" : ""}${done ? " practiced" : ""}`}
              onClick={() => onPick(date)} aria-label={`${label(date, { weekday: "long", month: "long", day: "numeric" })}: ${done} practiced, ${count} planned${rest ? ", rest day" : ""}`}>
              <span className="month-day">{fromDateKey(date).getDate()}</span>
              <span className="month-marks">
                {Array.from({ length: Math.min(done, 4) }, (_, i) => <span key={`d${i}`} className="dot done" />)}
                {Array.from({ length: Math.min(Math.max(count - done, 0), 4) }, (_, i) => <span key={`p${i}`} className="dot planned" />)}
                {rest && <span className="rest-mark">rest</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="muted small"><span className="dot done" /> practiced · <span className="dot planned" /> planned · pick a day to open its week</p>
    </div>
  );
}
