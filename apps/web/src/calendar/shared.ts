import { intlLocale } from "../i18n";
import { addDays, fromDateKey } from "../services/practice/calendar";

export const label = (key: string, options: Intl.DateTimeFormatOptions) =>
  fromDateKey(key).toLocaleDateString(intlLocale(), options);

/** Touch screens can't drag and drop, so the calendar talks about + Add there instead. */
export const TOUCH =
  typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** The month a week belongs to: the one holding its Thursday, so Nov 30 – Dec 6 is December. Moving by
 * month goes to the week holding the 4th, whose Thursday is always in that month. */
export function monthFocus(weekStartKey: string): Date {
  return fromDateKey(addDays(weekStartKey, 3));
}
