import { WEEKDAYS, addDays, type CalendarWeek } from "./calendar";
import { totalMinutes, type RoutineRecord } from "./routines";

/**
 * The practice calendar as an iCalendar file (RFC 5545), for "Add to my calendar". Each planned day
 * is one event at the time the person picked, in floating local time (no Z, no time zone), lasting
 * the sum of that day's routine minutes. Rest days and days with no routine are left out. The uid
 * depends only on the date and the routines, so importing the file again updates the same events.
 */

export const ICS_FILE_NAME = "practice-lab.ics";
export const DEFAULT_START_TIME = "09:00";

export interface IcsWeek {
  /** The Monday of the week (YYYY-MM-DD). */
  start: string;
  week: CalendarWeek | null;
}

export interface PracticeEvent {
  date: string;
  routines: RoutineRecord[];
  minutes: number;
  note: string;
}

/** The days that become events, in date order. Planned routines that were since deleted are skipped. */
export function practiceEvents(
  weeks: IcsWeek[],
  routineById: Map<string, RoutineRecord>,
): PracticeEvent[] {
  const events: PracticeEvent[] = [];
  for (const { start, week } of weeks) {
    if (!week) continue;
    WEEKDAYS.forEach((weekday, i) => {
      const day = week.days[weekday];
      if (!day || day.rest) return;
      const routines = day.slots
        .map((slot) => routineById.get(slot.routineId))
        .filter((r): r is RoutineRecord => r !== undefined);
      if (routines.length === 0) return;
      events.push({
        date: addDays(start, i),
        routines,
        minutes: routines.reduce((sum, r) => sum + totalMinutes(r), 0),
        note: day.note.trim(),
      });
    });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date));
}

/** Escape a TEXT value: backslash, semicolon, comma and line breaks (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** Fold a content line at 75 octets, continuing with CRLF and one space, never inside a character (§3.1). */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    // The first line holds 75 octets; continuation lines hold 74 after their leading space.
    if (octets + size > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      octets = 0;
    }
    current += char;
    octets += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compactDate = (date: string) => date.replace(/-/g, "");

/** "9:00" or "09:00" → "090000"; anything else falls back to the default. */
function compactTime(time: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  const hours = match ? Number(match[1]) : NaN;
  const minutes = match ? Number(match[2]) : NaN;
  if (!(hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59))
    return compactTime(DEFAULT_START_TIME);
  return `${String(hours).padStart(2, "0")}${String(minutes).padStart(2, "0")}00`;
}

function utcStamp(now: Date): string {
  return now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

export function eventUid(
  event: Pick<PracticeEvent, "date" | "routines">,
): string {
  return `practice-lab-${event.date}-${event.routines.map((r) => r.id).join("-")}@practicelabmusic.com`;
}

/** The whole .ics file, with CRLF line endings. `now` is the DTSTAMP (UTC), passed in to keep this pure. */
export function buildPracticeIcs(
  events: PracticeEvent[],
  {
    startTime = DEFAULT_START_TIME,
    now = new Date(),
  }: { startTime?: string; now?: Date } = {},
): string {
  const stamp = utcStamp(now);
  const time = compactTime(startTime);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Practice Lab//Practice calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Practice Lab",
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${eventUid(event)}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${compactDate(event.date)}T${time}`,
    );
    if (event.minutes > 0) lines.push(`DURATION:PT${event.minutes}M`);
    lines.push(
      `SUMMARY:${escapeText(event.routines.map((r) => r.title).join(", "))}`,
    );
    if (event.note) lines.push(`DESCRIPTION:${escapeText(event.note)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
