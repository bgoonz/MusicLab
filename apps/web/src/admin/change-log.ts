import { practiceSlug } from "../library/practice-routes";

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
  /** The one page this change is about, when there is one (see `linkFor`). */
  link?: string;
}

const FIELD = "\u001f";
const RECORD = "\u001e";
/**
 * `git log --format=` for `parseGitLog`. Run with `--name-only`: the changed files follow each
 * record's last field, so the record mark comes first.
 */
export const GIT_LOG_FORMAT = `${RECORD}%h${FIELD}%cI${FIELD}%s${FIELD}%b${FIELD}`;

/** A commit can name its page itself with a body line such as `Link: /community`. */
const LINK_LINE = /^Link:\s*(\/\S*)\s*$/im;

/** Files that say nothing about where a change shows: notes, tests and the lockfile. */
const NEUTRAL = [
  /^docs\//,
  /\.md$/,
  /^tests\//,
  /\.test\.tsx?$/,
  /(^|\/)package-lock\.json$/,
  /^test-results\//,
];

/** Web app files that belong to exactly one page; anything else (shared code, the Worker) has none. */
const PAGES: [RegExp, string][] = [
  [/^apps\/web\/src\/admin\//, "/admin"],
  [/^apps\/web\/src\/community\/(CommunityPage|PublishPanel)\b/, "/community"],
  [/^apps\/web\/src\/app\/SettingsPage\b/, "/settings"],
  [/^apps\/web\/src\/app\/AboutPage\b/, "/about"],
  [/^apps\/web\/src\/app\/FeedbackPage\b/, "/feedback"],
  [/^apps\/web\/src\/app\/StartPage\b/, "/guides"],
  [/^apps\/web\/src\/guides\//, "/guides"],
  [/^apps\/web\/src\/calendar\//, "/calendar"],
  [/^apps\/web\/src\/lessons\//, "/lessons"],
  [/^apps\/web\/src\/live\//, "/live"],
  [/^apps\/web\/src\/videos\//, "/videos"],
  [/^apps\/web\/src\/library\/YouTubeLibraryPage\b/, "/videos"],
  [/^apps\/web\/src\/library\/LibraryPage\b/, "/"],
  [/^apps\/web\/src\/library\/TemplatesPage\b/, "/templates"],
  [/^apps\/web\/src\/library\/YourToolsPage\b/, "/tools"],
  [/^apps\/web\/src\/workshop\//, "/new"],
];

/** The page one changed file belongs to: "" for a file that doesn't count, null for none. */
export function pageOf(file: string): string | null {
  if (NEUTRAL.some((pattern) => pattern.test(file))) return "";
  // A practice template: its public page, or its catalog page when it has none.
  const template = /^templates\/([a-z0-9-]+)\.html$/.exec(file);
  if (template) {
    const slug = practiceSlug(template[1]!);
    return slug ? `/practice/${slug}` : `/templates/${template[1]}`;
  }
  return PAGES.find(([pattern]) => pattern.test(file))?.[1] ?? null;
}

/**
 * Where to see a change: the body's `Link: /path` line if it has one, otherwise the page every
 * changed file belongs to. A change spread over several pages, or touching shared code, has none.
 */
export function linkFor(
  body: string,
  files: readonly string[],
): string | undefined {
  const named = LINK_LINE.exec(body)?.[1];
  if (named) return named;
  const pages = new Set(files.map(pageOf).filter((page) => page !== ""));
  if (pages.size !== 1) return undefined;
  const [page] = pages;
  return page ?? undefined;
}

const TRAILER =
  /^(?:Co-Authored-By|Signed-off-by|Reviewed-by|Generated-by):.*$/gim;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function parseGitLog(output: string): ChangeEntry[] {
  return output
    .split(RECORD)
    .map((record) => record.replace(/^\n+/, ""))
    .filter((record) => record.includes(FIELD))
    .map((record) => {
      const [hash = "", date = "", subject = "", body = "", fileList = ""] =
        record.split(FIELD);
      const files = fileList
        .split("\n")
        .map((file) => file.trim())
        .filter(Boolean);
      const link = linkFor(body, files);
      return {
        hash: hash.trim(),
        date: date.trim(),
        subject: subject.trim().replace(EMAIL, "[email]"),
        body: body
          .replace(TRAILER, "")
          .replace(LINK_LINE, "")
          .replace(EMAIL, "[email]")
          .replace(/🤖 Generated with.*$/gm, "")
          .trim()
          .slice(0, 600),
        ...(link ? { link } : {}),
      };
    });
}

/**
 * Notes between sessions, not changes to the site: "Handoff: …", "session handoff", the
 * "Record the … deploy." commits that only update the notes, and "Rollback row: …" commits that
 * only add a row to docs/rollback.md before a deploy (Bryan asked to keep those out, 7 December).
 */
export const isHandoffNote = (entry: ChangeEntry) =>
  /^(handoff\b|session handoff\b|record the\b|rollback rows?\b)/i.test(
    entry.subject,
  );

/**
 * The newest commit the admin change log shows by default: handoff notes stay hidden there,
 * so the reload banner uses the same line.
 */
export function latestSiteChange(
  entries: readonly ChangeEntry[],
): ChangeEntry | null {
  return (
    entries.find((entry) => entry.subject && !isHandoffNote(entry)) ?? null
  );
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
export function groupChanges(
  entries: readonly ChangeEntry[],
  options: { now: number; lastSeen: number | null; recentDays?: number },
): ChangeDay[] {
  const recentSince = options.now - (options.recentDays ?? 7) * 86_400_000;
  const days = new Map<string, ChangeDay>();
  const sorted = [...entries].sort(
    (a, b) => Date.parse(b.date) - Date.parse(a.date),
  );
  for (const entry of sorted) {
    const time = Date.parse(entry.date);
    if (Number.isNaN(time)) continue;
    const isNew = options.lastSeen !== null && time > options.lastSeen;
    const recent = time >= recentSince;
    const key = localDay(time);
    let day = days.get(key);
    if (!day)
      days.set(
        key,
        (day = { day: key, entries: [], newCount: 0, recent: false }),
      );
    day.entries.push({ ...entry, isNew, recent });
    if (isNew) day.newCount++;
    if (recent) day.recent = true;
  }
  return [...days.values()];
}
