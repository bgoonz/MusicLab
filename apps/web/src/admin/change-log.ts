/**
 * The admin page's change log: the commits in this build, read from git when the app is built
 * (apps/web/changelog-plugin.ts, shown by Changelog.tsx), grouped by day, with the newest ones highlighted.
 */

export interface ChangeEntry {
  hash: string;
  /** Commit time, ISO 8601. */
  date: string;
  subject: string;
  /** The commit message's body, without trailers such as Co-Authored-By. */
  body: string;
}

const FIELD = "\u001f";
const RECORD = "\u001e";
/** `git log --format=` for `parseGitLog`. */
export const GIT_LOG_FORMAT = `%h${FIELD}%cI${FIELD}%s${FIELD}%b${RECORD}`;

const TRAILER = /^(?:Co-Authored-By|Signed-off-by|Reviewed-by|Generated-by):.*$/gim;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function parseGitLog(output: string): ChangeEntry[] {
  return output
    .split(RECORD)
    .map((record) => record.replace(/^\n+/, ""))
    .filter((record) => record.includes(FIELD))
    .map((record) => {
      const [hash = "", date = "", subject = "", body = ""] = record.split(FIELD);
      return {
        hash: hash.trim(),
        date: date.trim(),
        subject: subject.trim().replace(EMAIL, "[email]"),
        body: body.replace(TRAILER, "").replace(EMAIL, "[email]").replace(/🤖 Generated with.*$/gm, "").trim().slice(0, 600),
      };
    });
}

/**
 * Notes between sessions (docs/session-handoff.md), not changes to the site: "Handoff: …",
 * "session handoff", and the "Record the … deploy." commits that only update the notes.
 */
export const isHandoffNote = (entry: ChangeEntry) => /^(handoff\b|session handoff\b|record the\b)/i.test(entry.subject);

/**
 * The newest commit the admin change log shows by default: handoff notes stay hidden there,
 * so the reload banner uses the same line.
 */
export function latestSiteChange(entries: readonly ChangeEntry[]): ChangeEntry | null {
  return entries.find((entry) => entry.subject && !isHandoffNote(entry)) ?? null;
}

export interface ChangeDay {
  /** YYYY-MM-DD, local time. */
  day: string;
  entries: (ChangeEntry & { isNew: boolean; recent: boolean })[];
  newCount: number;
  recent: boolean;
}

const localDay = (time: number) => {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Group entries by day, newest first. An entry is "new" if it's newer than `lastSeen` (when you
 * last opened the change log; null the first time, when nothing is new), and "recent" within
 * `recentDays` of `now`.
 */
export function groupChanges(entries: readonly ChangeEntry[], options: { now: number; lastSeen: number | null; recentDays?: number }): ChangeDay[] {
  const recentSince = options.now - (options.recentDays ?? 7) * 86_400_000;
  const days = new Map<string, ChangeDay>();
  const sorted = [...entries].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  for (const entry of sorted) {
    const time = Date.parse(entry.date);
    if (Number.isNaN(time)) continue;
    const isNew = options.lastSeen !== null && time > options.lastSeen;
    const recent = time >= recentSince;
    const key = localDay(time);
    let day = days.get(key);
    if (!day) days.set(key, (day = { day: key, entries: [], newCount: 0, recent: false }));
    day.entries.push({ ...entry, isNew, recent });
    if (isNew) day.newCount++;
    if (recent) day.recent = true;
  }
  return [...days.values()];
}
