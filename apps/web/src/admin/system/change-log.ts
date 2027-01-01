import { practiceSlug } from "../../library/practice-pages/practice-routes";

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
  /** Every changed file is a note between sessions (see `isNoteFile`), so the site didn't change. */
  notesOnly?: boolean;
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
  /^pnpm-lock\.yaml$/,
  /^test-results\//,
];

/** Web app files that belong to exactly one page; anything else (shared code, the Worker) has none. */
const PAGES: [RegExp, string][] = [
  [/^apps\/web\/src\/admin\//, "/admin"],
  [/^apps\/web\/src\/community\/(CommunityPage|PublishPanel)\b/, "/community"],
  [/^apps\/web\/src\/app\/(settings\/)?SettingsPage\b/, "/settings"],
  [/^apps\/web\/src\/app\/(public\/)?AboutPage\b/, "/about"],
  [/^apps\/web\/src\/app\/(feedback\/)?FeedbackPage\b/, "/feedback"],
  [/^apps\/web\/src\/app\/(public\/)?StartPage\b/, "/guides"],
  [/^apps\/web\/src\/guides\//, "/guides"],
  [/^apps\/web\/src\/calendar\//, "/calendar"],
  [/^apps\/web\/src\/lessons\//, "/lessons"],
  [/^apps\/web\/src\/live\//, "/live"],
  [/^apps\/web\/src\/videos\//, "/videos"],
  [/^apps\/web\/src\/library\/(your-tools\/)?YouTubeLibraryPage\b/, "/videos"],
  [/^apps\/web\/src\/library\/LibraryPage\b/, "/"],
  [/^apps\/web\/src\/library\/(templates\/)?TemplatesPage\b/, "/templates"],
  [/^apps\/web\/src\/library\/(your-tools\/)?YourToolsPage\b/, "/tools"],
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

/**
 * Files that are notes between sessions, never part of the site: everything under docs/ (status, log,
 * gotchas, plans, the rollback table), the root Markdown files (README, CLAUDE.md, AGENTS.md) and the
 * sessions' own settings and git hooks.
 */
const NOTE_FILES = [/^docs\//, /^[^/]+\.md$/, /^\.claude\//, /^\.githooks\//];
export const isNoteFile = (file: string) =>
  NOTE_FILES.some((pattern) => pattern.test(file));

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
      const notesOnly = files.length > 0 && files.every(isNoteFile);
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
        ...(notesOnly ? { notesOnly } : {}),
      };
    });
}

/**
 * Notes between sessions, not changes to the site: a commit that changed only note files (`isNoteFile`),
 * such as a status or log update or a rollback row (Bryan asked to keep those out, 7 December). Decided
 * from the changed files since 16 December, so no subject prefix is needed.
 */
export const isHandoffNote = (entry: ChangeEntry) => entry.notesOnly === true;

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
 * What this browser has shown of the change log: the commits themselves, since work can land days after
 * its commits were made. Before 30 December it was the newest commit's time. Null the first time.
 */
export type SeenChanges = ReadonlySet<string> | number | null;

/** git makes the short hashes longer as the project grows. */
const seenKey = (hash: string) => hash.slice(0, 7);

export function readSeenChanges(stored: string | null): SeenChanges {
  if (!stored) return null;
  const time = Number(stored);
  if (Number.isFinite(time)) return time > 0 ? time : null;
  return new Set(stored.split(" "));
}

/** What to keep once `entries` have been shown. An older build in another tab doesn't undo a newer one. */
export function addSeenChanges(
  stored: string | null,
  entries: readonly ChangeEntry[],
): string {
  const before = readSeenChanges(stored);
  return [
    ...new Set([
      ...entries.map((entry) => seenKey(entry.hash)),
      ...(before instanceof Set ? before : []),
    ]),
  ]
    .slice(0, 1000)
    .join(" ");
}

/**
 * Group entries by day, newest first. An entry is "new" if `lastSeen` doesn't have it (null the first
 * time, when nothing is new), and "recent" within `recentDays` of `now`.
 */
export function groupChanges(
  entries: readonly ChangeEntry[],
  options: { now: number; lastSeen: SeenChanges; recentDays?: number },
): ChangeDay[] {
  const recentSince = options.now - (options.recentDays ?? 7) * 86_400_000;
  const days = new Map<string, ChangeDay>();
  const sorted = [...entries].sort(
    (a, b) => Date.parse(b.date) - Date.parse(a.date),
  );
  for (const entry of sorted) {
    const time = Date.parse(entry.date);
    if (Number.isNaN(time)) continue;
    const seen = options.lastSeen;
    const isNew =
      seen !== null &&
      (typeof seen === "number" ? time > seen : !seen.has(seenKey(entry.hash)));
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
