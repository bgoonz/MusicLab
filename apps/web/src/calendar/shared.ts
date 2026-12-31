import { intlLocale } from "../i18n";
import {
  addDays,
  fromDateKey,
  toDateKey,
  weekStart,
} from "../services/practice/calendar/calendar";

export const label = (key: string, options: Intl.DateTimeFormatOptions) =>
  fromDateKey(key).toLocaleDateString(intlLocale(), options);

/** Touch screens can't drag and drop, so the calendar talks about + Add there instead. */
export const TOUCH =
  typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** The month a week belongs to: the one holding its Thursday, so Nov 30 – Dec 6 is December. This week belongs to
 * today's, or "This month" would show January on 30 December. */
export function monthFocus(weekStartKey: string, today: string): Date {
  return fromDateKey(
    weekStart(today) === weekStartKey ? today : addDays(weekStartKey, 3),
  );
}

/** The week that opens the month `by` months from this one: the one holding the 11th, which is in no other month. */
export function monthWeek(focus: Date, by: number): string {
  return weekStart(
    toDateKey(new Date(focus.getFullYear(), focus.getMonth() + by, 11)),
  );
}

/** The Monday of every week the month view shows: each one with a day in `focus`'s month. */
export function mondaysOfMonth(focus: Date): string[] {
  const [year, month] = [focus.getFullYear(), focus.getMonth()];
  const last = toDateKey(new Date(year, month + 1, 0));
  const mondays: string[] = [];
  for (
    let monday = weekStart(toDateKey(new Date(year, month, 1)));
    monday <= last;
    monday = addDays(monday, 7)
  )
    mondays.push(monday);
  return mondays;
}
