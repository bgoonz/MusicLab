import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../library/PracticePage";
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
  usePageMeta("Calendar | Practice Lab", "Plan and track your practice week.");

  const id = weekId(start);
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

  async function saveDay(date: string, change: (day: CalendarDay) => CalendarDay) {
    if (!week) return;
    const next = withDay(week, date, change);
    setWeek(next);
    try {
      setWeek(await calendar.save(next));
    } catch (e) {
      setError(`Couldn't save: ${(e as Error).message}`);
      setWeek(week);
    }
  }

  async function move(routineId: string, from: string, to: string) {
    if (from === to || !week) return;
    const next = withDay(withDay(week, from, (day) => removeSlot(day, routineId)), to, (day) => addSlot(day, routineId));
    setWeek(next);
    setWeek(await calendar.save(next).catch(() => week));
  }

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
              <p className="muted small week-label">
                {label(dates[0]!, { month: "long", day: "numeric" })} – {label(dates[6]!, { month: "long", day: "numeric", year: "numeric" })}
              </p>
              <div className="week-grid" data-testid="week">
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
                    onChange={(change) => void saveDay(date, change)}
                    onMove={(routineId, to) => void move(routineId, date, to)}
                    onMoveHere={(routineId, from) => void move(routineId, from, date)}
                  />
                ))}
              </div>
            </>
          ) : (
            <MonthView start={start} today={today} weeks={[...monthWeeks, ...(week ? [week] : [])]} byDate={byDate}
              onPick={(date) => { setStart(weekStart(date)); setView("week"); }} />
          )}
        </div>
        <PlannerChat today={today} week={week} onWeekChange={setWeek} onDataChange={reload} routines={routineList} />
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
}

function DayCard({ date, today, day, weekDates: dates, routines, routineById, sessions, onChange, onMove, onMoveHere }: DayCardProps) {
  const [over, setOver] = useState(false);
  const [note, setNote] = useState(day.note);
  useEffect(() => setNote(day.note), [day.note]);
  const past = date < today;
  const minutes = day.slots.reduce((sum, slot) => sum + routineMinutes(routineById.get(slot.routineId)), 0);
  const doneRoutines = new Set(sessions.map((s) => s.routineId));
  const unplanned = sessions.filter((s) => !day.slots.some((slot) => slot.routineId === s.routineId));

  return (
    <section
      className={`day-card${date === today ? " today" : ""}${past ? " past" : ""}${day.rest ? " rest" : ""}${over ? " drop" : ""}`}
      aria-label={label(date, { weekday: "long", month: "long", day: "numeric" })}
      data-testid={`day-${date}`}
      onDragOver={(event) => { if (event.dataTransfer.types.includes("application/x-practice-slot")) { event.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        setOver(false);
        const data = event.dataTransfer.getData("application/x-practice-slot");
        if (!data) return;
        event.preventDefault();
        const { routineId, from } = JSON.parse(data) as { routineId: string; from: string };
        if (from !== date && date >= today) onMoveHere(routineId, from);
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
              onDragStart={(event) => event.dataTransfer.setData("application/x-practice-slot", JSON.stringify({ routineId: slot.routineId, from: date }))}>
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
