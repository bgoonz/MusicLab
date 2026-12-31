import { dayKey } from "../services/analytics/analytics";

const DAY = 86_400_000;
export const since = (days: number) => Date.now() - days * DAY;
/** The first of the last `days` UTC days, today included, for counters kept per day (analytics/{day}). */
export const firstDay = (days: number, now = Date.now()) =>
  dayKey(new Date(now - (days - 1) * DAY));
