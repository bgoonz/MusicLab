import {
  LIMITS,
  MEMORY_LIMITS,
  MemoryIdSchema,
  MemoryNameSchema,
  MemoryShelfSchema,
  newMemoryId,
  parseUserSettings,
  type MemoryRecord,
  type UserSettings,
} from "@practice-lab/protocol";
import { toDateKey, type CalendarWeek } from "./practice/calendar/calendar";
import { unpublishTool, type CommunityRepository } from "./community/community";
import { downloadBlob } from "./files/download";
import type { ExcerptRecord } from "./lessons/excerpts";
import type { LessonRecord, LessonRepository } from "./lessons/lessons";
import type { MemoryFileStore, MemoryRepository } from "./tools/memory";
import type { ProgressRepository } from "./tools/progress";
import { needConnection } from "./firestore/queued-write";
import type { RecordRepository } from "./records";
import type {
  RoutineRecord,
  SessionRecord,
} from "./practice/routines/routines";
import type { ScoreRecord } from "./lessons/scores";
import {
  cleanSetupName,
  isSetupId,
  newSetupId,
  setupKey,
  type SetupRecord,
} from "./tools/setups";
import { SCORE_FILE_LIMITS } from "../excerpts/musicxml";
import {
  newToolId,
  type ToolRecord,
  type ToolRepository,
  type ToolVersionRecord,
} from "./tools/tools";
import { copiedBefore } from "./account/move";
import type { UnfinishedImport } from "./account/unfinished-import";
import type { SettingsRepository } from "./account/user-settings";
import {
  isPlaylistId,
  isSavedVideo,
  isVideoList,
  isVideoPlaylist,
  LINKED_PLAYLIST_MAX,
  RESOURCE_VIDEO_MAX,
  toVideoReference,
  type SavedVideo,
  type VideoPlaylist,
  type VideoResources,
} from "./tools/youtube-library";

/**
 * Your data in one file, and bulk changes: export everything, import an export (tools are added as
 * copies when the id is taken; lessons, routines and sessions already present are skipped), delete
 * one area, or delete an account's data entirely.
 */

export interface DataStores {
  tools: ToolRepository;
  progress: ProgressRepository;
  lessons: LessonRepository;
  routines: RecordRepository<RoutineRecord>;
  sessions: RecordRepository<SessionRecord>;
  settings: SettingsRepository;
  calendar?: RecordRepository<CalendarWeek>;
  excerpts?: RecordRepository<ExcerptRecord>;
  videos?: RecordRepository<SavedVideo>;
  playlists?: RecordRepository<VideoPlaylist>;
  /** Score files attached to lessons (kept on this device; exported with the lessons). */
  scores?: RecordRepository<ScoreRecord>;
  /** What tools keep with lab.memory (names and data are exported; files aren't). */
  memory?: MemoryRepository;
  /** Files tools keep with lab.memory, on this device. */
  memoryFiles?: MemoryFileStore;
  /** Named setups of tools (their state is in progress, under setup:<id>). */
  setups?: RecordRepository<SetupRecord>;
  /**
   * An account's repositories that read only from the server and fail without it, where the ones above answer with
   * what this browser has. Progress has its own way (`list({ whole: true })`).
   */
  fromServer?: () => Partial<Omit<DataStores, "progress" | "fromServer">>;
}

export const EXPORT_FORMAT = "practice-lab-export";

export interface DataExport {
  format: typeof EXPORT_FORMAT;
  version: 1;
  exportedAt: string;
  tools: { record: ToolRecord; versions: ToolVersionRecord[] }[];
  progress: { toolId: string; data: unknown }[];
  lessons: LessonRecord[];
  routines: RoutineRecord[];
  sessions: SessionRecord[];
  /** Planned weeks (older exports don't have them). */
  calendar?: CalendarWeek[];
  /** Imported passages of music (older exports don't have them). */
  excerpts?: ExcerptRecord[];
  /** Saved YouTube videos (older exports don't have them). */
  videos?: SavedVideo[];
  playlists?: VideoPlaylist[];
  /** What tools kept with lab.memory, without files (older exports don't have them). */
  memory?: MemoryRecord[];
  /** Score files attached to lessons, without their owner (older exports don't have them). */
  scores?: Omit<ScoreRecord, "ownerId">[];
  /** Named setups, without their owner (older exports don't have them). */
  setups?: Omit<SetupRecord, "ownerId">[];
  settings: UserSettings | null;
}

function withoutThumbnail({ thumbnail: _, ...record }: ToolRecord): ToolRecord {
  return record;
}

/**
 * Tools in Recently deleted are left out, with what they saved: the export is your library as it is. An account's is
 * read from the account itself: with no connection it fails, never a file with things missing.
 */
export async function exportAll(given: DataStores): Promise<DataExport> {
  const stores = { ...given, ...given.fromServer?.() };
  const records = await stores.tools.list();
  const [
    tools,
    progress,
    lessons,
    routines,
    sessions,
    calendar,
    excerpts,
    videos,
    playlists,
    settings,
  ] = await Promise.all([
    Promise.all(
      records.map(async (record) => ({
        // An import doesn't bring the card's picture back (the tool gets a new one), and it is most of the file.
        record: withoutThumbnail(record),
        versions: await stores.tools.versions(record.id),
      })),
    ),
    stores.progress.list({ whole: true }),
    stores.lessons.list(),
    stores.routines.list(),
    stores.sessions.list(),
    stores.calendar?.list() ?? Promise.resolve([]),
    stores.excerpts?.list() ?? Promise.resolve([]),
    stores.videos?.list() ?? Promise.resolve([]),
    stores.playlists?.list() ?? Promise.resolve([]),
    stores.settings.load(),
  ]);
  const deleted = new Set((await stores.tools.listDeleted()).map((t) => t.id));
  const memory = ((await stores.memory?.list()) ?? [])
    .filter((item) => !deleted.has(item.tool))
    .map(({ ownerId: _owner, ...record }) => record);
  const scores = ((await stores.scores?.list()) ?? []).map(
    ({ ownerId: _owner, ...record }) => record,
  );
  // A setup of a tool in Recently deleted goes with it, as its progress does.
  const setups = ((await stores.setups?.list()) ?? [])
    .filter((s) => s.tool.kind !== "saved" || !deleted.has(s.tool.id))
    .map(({ ownerId: _owner, ...record }) => record);
  const kept = new Set(setups.map((s) => setupKey(s.id)));
  return {
    format: EXPORT_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    tools,
    progress: progress.filter(
      (p) =>
        !deleted.has(p.toolId) &&
        (!p.toolId.startsWith("setup:") || kept.has(p.toolId)),
    ),
    lessons,
    routines,
    sessions,
    calendar,
    excerpts,
    videos,
    playlists,
    memory,
    scores,
    setups,
    settings,
  };
}

/** The export's file name, dated by this device's calendar (an evening's isn't tomorrow's). */
export const exportFileName = (exportedAt: string) =>
  `practice-lab-${toDateKey(new Date(exportedAt))}.json`;

/** Why Import wouldn't take this export (a very big one), or null when it would. */
export function whyNotRestorable(data: DataExport, text: string) {
  try {
    checkSize(text);
    validateExport(data);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

/** Download it, and say so when Import wouldn't take it back: people delete things because they have it. */
export function downloadExport(data: DataExport): string | null {
  const text = JSON.stringify(data, null, 2);
  downloadBlob(
    exportFileName(data.exportedAt),
    new Blob([text], { type: "application/json" }),
  );
  return whyNotRestorable(data, text);
}

export interface ImportCounts {
  tools: number;
  lessons: number;
  routines: number;
  sessions: number;
  weeks: number;
  videos: number;
  playlists: number;
  setups: number;
  skipped: number;
}

/** The most an account restore accepts, so a damaged or hostile file can't stall the browser. */
export const RESTORE_LIMITS = {
  /** Two of the largest scores a lesson may hold (SCORE_FILE_LIMITS) pass 100 MB, and an export holds every one. */
  textChars: 256 * 1024 * 1024,
  tools: 1_000,
  versionsPerTool: 300,
  lessons: 3_000,
  routines: 2_000,
  sessions: 50_000,
  weeks: 1_000,
  excerpts: 1_000,
  videos: 10_000,
  playlists: 1_000,
  progress: 2_000,
  memory: 20_000,
  scores: 5_000,
  setups: 2_000,
};

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown) =>
  typeof v === "string" && v.length > 0 && v.length <= 200;

/**
 * Check every record before anything is written, so a bad file is refused whole instead of being
 * half imported. Says what's wrong, in plain words.
 */
function validateExport(data: DataExport) {
  const fail = (what: string): never => {
    throw new Error(`That export file is damaged or too large: ${what}.`);
  };
  const list = (value: unknown, name: string, max: number) => {
    if (!Array.isArray(value)) fail(`${name} isn't a list`);
    if ((value as unknown[]).length > max)
      fail(`it has more ${name} than a restore accepts (${max})`);
    return value as unknown[];
  };
  function checkResources(item: Record<string, unknown>, kind: string) {
    if (
      item.videos !== undefined &&
      !isVideoList(item.videos, RESOURCE_VIDEO_MAX)
    )
      fail(`a ${kind} has invalid video links`);
    if (item.playlistIds === undefined) return;
    const ids = list(item.playlistIds, "linked playlists", LINKED_PLAYLIST_MAX);
    if (!ids.every(isPlaylistId) || new Set(ids).size !== ids.length)
      fail(`a ${kind} has invalid playlists`);
  }
  for (const [i, entry] of list(
    data.tools,
    "tools",
    RESTORE_LIMITS.tools,
  ).entries()) {
    if (!isObject(entry) || !isObject(entry.record) || !isId(entry.record.id))
      fail(`tool ${i + 1} has no id`);
    const versions = list(
      (entry as { versions?: unknown }).versions ?? [],
      "versions of a tool",
      RESTORE_LIMITS.versionsPerTool,
    );
    for (const version of versions) {
      const tool = isObject(version) ? version.tool : null;
      if (
        !isObject(tool) ||
        typeof tool.html !== "string" ||
        !isObject(tool.manifest)
      )
        fail(`a version of tool ${i + 1} isn't a tool`);
      if ((tool as { html: string }).html.length > LIMITS.toolHtmlBytes)
        fail(`a version of tool ${i + 1} is larger than a tool may be`);
    }
  }
  for (const entry of list(
    data.progress,
    "saved progress entries",
    RESTORE_LIMITS.progress,
  )) {
    if (!isObject(entry) || !isId(entry.toolId))
      fail("a saved progress entry has no tool");
    if (
      JSON.stringify((entry as { data?: unknown }).data ?? null).length >
      LIMITS.stateBytes
    )
      fail("a tool's saved progress is too large");
  }
  for (const lesson of list(data.lessons, "lessons", RESTORE_LIMITS.lessons)) {
    if (!isObject(lesson) || !isId(lesson.id) || !Array.isArray(lesson.plan))
      return fail("a lesson is incomplete");
    checkResources(lesson, "lesson");
  }
  for (const routine of list(
    data.routines,
    "routines",
    RESTORE_LIMITS.routines,
  )) {
    if (
      !isObject(routine) ||
      !isId(routine.id) ||
      !Array.isArray(routine.drills) ||
      !routine.drills.every((d) => isObject(d) && isObject(d.source))
    )
      return fail("a routine is incomplete");
    checkResources(routine, "routine");
  }
  for (const session of list(
    data.sessions,
    "practice sessions",
    RESTORE_LIMITS.sessions,
  )) {
    if (
      !isObject(session) ||
      !isId(session.id) ||
      !Array.isArray(session.drills)
    )
      fail("a practice session is incomplete");
  }
  for (const week of list(
    data.calendar ?? [],
    "calendar weeks",
    RESTORE_LIMITS.weeks,
  )) {
    if (!isObject(week) || !isId(week.id)) fail("a calendar week has no id");
  }
  for (const excerpt of list(
    data.excerpts ?? [],
    "score excerpts",
    RESTORE_LIMITS.excerpts,
  )) {
    if (!isObject(excerpt) || !isId(excerpt.id))
      fail("a score excerpt has no id");
  }
  if (
    !list(data.videos ?? [], "saved videos", RESTORE_LIMITS.videos).every(
      isSavedVideo,
    )
  )
    fail("a saved video is incomplete");
  if (
    !list(
      data.playlists ?? [],
      "video playlists",
      RESTORE_LIMITS.playlists,
    ).every(isVideoPlaylist)
  )
    fail("a video playlist is incomplete");
  if (
    !list(
      data.memory ?? [],
      "items kept by tools",
      RESTORE_LIMITS.memory,
    ).every(isMemoryRecord)
  )
    fail("an item kept by a tool is incomplete");
  if (
    !list(data.scores ?? [], "lesson scores", RESTORE_LIMITS.scores).every(
      isScoreRecord,
    )
  )
    fail("a lesson score is incomplete");
  if (
    !list(data.setups ?? [], "setups", RESTORE_LIMITS.setups).every(
      isExportedSetup,
    )
  )
    fail("a setup is incomplete");
}

/** A setup as exported: its own id, a name and the tool it belongs to. */
function isExportedSetup(
  value: unknown,
): value is Omit<SetupRecord, "ownerId"> {
  if (!isObject(value)) return false;
  const { id, name, tool, toolTitle, settings, createdAt } = value;
  return (
    typeof id === "string" &&
    isSetupId(id) &&
    typeof name === "string" &&
    cleanSetupName(name).length > 0 &&
    typeof toolTitle === "string" &&
    typeof createdAt === "number" &&
    (settings === null || isObject(settings)) &&
    isObject(tool) &&
    ((tool.kind === "template" && isId(tool.file)) ||
      (tool.kind === "saved" && isId(tool.id)))
  );
}

/** A lesson score as exported: MusicXML text within the size an upload may have. */
function isScoreRecord(value: unknown): value is Omit<ScoreRecord, "ownerId"> {
  if (!isObject(value)) return false;
  const { id, lessonId, title, fileName, xml, createdAt } = value;
  return (
    isId(id) &&
    isId(lessonId) &&
    typeof title === "string" &&
    title.length <= 500 &&
    typeof fileName === "string" &&
    fileName.length <= 500 &&
    typeof xml === "string" &&
    xml.length <= SCORE_FILE_LIMITS.textChars &&
    typeof createdAt === "number"
  );
}

/** A lab.memory item as exported: the shape the app stores, within the limits a tool's request has. */
function isMemoryRecord(value: unknown): value is MemoryRecord {
  if (!isObject(value)) return false;
  const { id, tool, shelf, name, json, size, file, createdAt, updatedAt } =
    value;
  return (
    MemoryIdSchema.safeParse(id).success &&
    isId(tool) &&
    MemoryShelfSchema.safeParse(shelf).success &&
    MemoryNameSchema.safeParse(name).success &&
    typeof json === "string" &&
    json.length <= MEMORY_LIMITS.dataBytes &&
    typeof size === "number" &&
    typeof createdAt === "number" &&
    typeof updatedAt === "number" &&
    (file === null ||
      (isObject(file) &&
        typeof file.name === "string" &&
        file.name.length <= MEMORY_LIMITS.nameChars &&
        typeof file.type === "string" &&
        file.type.length <= 100 &&
        typeof file.size === "number" &&
        file.size <= MEMORY_LIMITS.fileBytes))
  );
}

function checkSize(text: string) {
  if (text.length > RESTORE_LIMITS.textChars)
    throw new Error("That export file is too large to restore.");
}

export function parseExport(text: string): DataExport {
  checkSize(text);
  let data: Partial<DataExport>;
  try {
    data = JSON.parse(text) as Partial<DataExport>;
  } catch {
    throw new Error("That file isn't a Practice Lab export (it isn't JSON).");
  }
  if (data.format !== EXPORT_FORMAT || data.version !== 1)
    throw new Error("That file isn't a Practice Lab export.");
  const parsed: DataExport = {
    format: EXPORT_FORMAT,
    version: 1,
    exportedAt: data.exportedAt ?? "",
    tools: data.tools ?? [],
    progress: data.progress ?? [],
    lessons: data.lessons ?? [],
    routines: data.routines ?? [],
    sessions: data.sessions ?? [],
    calendar: Array.isArray(data.calendar) ? data.calendar : [],
    excerpts: Array.isArray(data.excerpts) ? data.excerpts : [],
    videos: data.videos ?? [],
    playlists: data.playlists ?? [],
    memory: Array.isArray(data.memory) ? data.memory : [],
    scores: Array.isArray(data.scores) ? data.scores : [],
    setups: Array.isArray(data.setups) ? data.setups : [],
    settings: data.settings ? parseUserSettings(data.settings) : null,
  };
  validateExport(parsed);
  return parsed;
}

export async function importAll(
  stores: DataStores,
  data: DataExport,
  onProgress?: (message: string) => void,
  /** What an earlier import of this same file had begun when it stopped (unfinished-import.ts). */
  unfinished?: UnfinishedImport,
): Promise<ImportCounts> {
  const counts: ImportCounts = {
    tools: 0,
    lessons: 0,
    routines: 0,
    sessions: 0,
    weeks: 0,
    videos: 0,
    playlists: 0,
    setups: 0,
    skipped: 0,
  };
  const renamed = new Map<string, string>();

  const tools = stores.tools.untilSaved?.() ?? stores.tools;
  // The export lists the newest first: the oldest goes in first, so the library keeps its order.
  for (const [index, { record, versions }] of [...data.tools]
    .reverse()
    .entries()) {
    onProgress?.(`Importing tool ${index + 1} of ${data.tools.length}…`);
    if (!versions?.length) {
      counts.skipped += 1;
      continue;
    }
    const ordered = [...versions].sort((a, b) => a.number - b.number);
    // Begun by an import of this file that stopped: that one is finished, not copied again.
    const begun = unfinished?.ids.get(record.id);
    const there = begun ? await stores.tools.get(begun) : null;
    const have = there ? await stores.tools.versions(there.id) : [];
    const resumed = there && copiedBefore(ordered, have) ? there.id : null;
    // A deleted tool waiting in Recently deleted keeps its id, so the import becomes a copy.
    const taken = resumed
      ? resumed !== record.id
      : (await stores.tools.get(record.id, { includeDeleted: true })) !== null;
    const id = resumed ?? (taken ? newToolId(record.title) : record.id);
    if (taken) renamed.set(record.id, id);
    unfinished?.begin(record.id, id);
    // Saved versions get new ids: the newest is shown, unless the tool showed another one.
    const kept = resumed ? have : [];
    let newest = resumed ? there?.currentVersionId : undefined;
    let shown =
      kept[ordered.findIndex((v) => v.id === record.currentVersionId)]?.id;
    for (const version of ordered.slice(kept.length)) {
      const { version: saved } = await tools.addVersion({
        tool: { ...version.tool, manifest: { ...version.tool.manifest, id } },
        label: version.label,
        kind: version.kind,
        usage: version.usage,
        ...(version.madeWith ? { madeWith: version.madeWith } : {}),
        basedOn: record.basedOn ?? (taken ? record.id : undefined),
        ...(record.basedOnVersion !== undefined
          ? { basedOnVersion: record.basedOnVersion }
          : {}),
        ...(record.fromCommunity ? { fromCommunity: true as const } : {}),
      });
      newest = saved.id;
      if (version.id === record.currentVersionId) shown = saved.id;
    }
    if (shown && shown !== newest) await tools.setCurrent(id, shown);
    counts.tools += 1;
  }

  // A tool that came in as a copy gets its own setups and kept items: the ids it had are the other one's.
  for (const { id, tool } of data.setups ?? []) {
    if (tool.kind !== "saved" || !renamed.has(tool.id)) continue;
    const key = setupKey(id);
    const own =
      unfinished?.ids.get(key) ??
      ((await stores.setups?.get(id)) ? setupKey(newSetupId()) : key);
    unfinished?.begin(key, own);
    if (own !== key) renamed.set(key, own);
  }

  for (const { toolId, data: saved } of data.progress) {
    const id = renamed.get(toolId) ?? toolId;
    if ((await stores.progress.load(id)) === null)
      await stores.progress.save(id, saved);
  }

  const follow = (toolId: string | null) =>
    toolId && renamed.has(toolId) ? renamed.get(toolId)! : toolId;
  // Setups after progress (which brought their state, under setup:<id>); one already here is kept.
  if (stores.setups) {
    for (const setup of data.setups ?? []) {
      const copy = renamed.get(setupKey(setup.id));
      const id = copy ? copy.slice(setupKey("").length) : setup.id;
      if (await stores.setups.get(id)) {
        counts.skipped += 1;
        continue;
      }
      await stores.setups.save({
        id,
        ownerId: "",
        updatedAt: Date.now(),
        createdAt: setup.createdAt,
        name: cleanSetupName(setup.name),
        tool:
          setup.tool.kind === "saved"
            ? { kind: "saved", id: follow(setup.tool.id)! }
            : { kind: "template", file: setup.tool.file },
        toolTitle: setup.toolTitle.slice(0, 120),
        settings: setup.settings ?? null,
      });
      counts.setups += 1;
    }
  }
  const cleanVideos = ({ videos }: VideoResources) =>
    videos ? { videos: videos.map(toVideoReference) } : {};
  if (stores.playlists) {
    for (const { id, ownerId, updatedAt, title, videos } of data.playlists ??
      []) {
      if (await stores.playlists.get(id)) {
        counts.skipped += 1;
        continue;
      }
      await stores.playlists.save({
        id,
        ownerId,
        updatedAt,
        title,
        videos: videos.map(toVideoReference),
      });
      counts.playlists += 1;
    }
  }
  for (const lesson of data.lessons) {
    if (await stores.lessons.get(lesson.id)) {
      counts.skipped += 1;
      continue;
    }
    await stores.lessons.save({
      ...lesson,
      ...cleanVideos(lesson),
      plan: lesson.plan.map((item) => ({
        ...item,
        toolId: follow(item.toolId),
      })),
    });
    counts.lessons += 1;
  }
  for (const routine of data.routines) {
    if (await stores.routines.get(routine.id)) {
      counts.skipped += 1;
      continue;
    }
    await stores.routines.save({
      ...routine,
      ...cleanVideos(routine),
      drills: routine.drills.map((d) =>
        d.source.kind === "tool"
          ? { ...d, source: { kind: "tool", id: follow(d.source.id)! } }
          : d,
      ),
    });
    counts.routines += 1;
  }
  for (const session of data.sessions) {
    if (await stores.sessions.get(session.id)) {
      counts.skipped += 1;
      continue;
    }
    await stores.sessions.save(session);
    counts.sessions += 1;
  }
  // A week already planned here is kept as it is.
  for (const week of data.calendar ?? []) {
    if (!stores.calendar || !/^\d{4}-W\d{2}$/.test(week.id)) continue;
    if (await stores.calendar.get(week.id)) {
      counts.skipped += 1;
      continue;
    }
    await stores.calendar.save(week);
    counts.weeks += 1;
  }
  for (const excerpt of data.excerpts ?? []) {
    if (
      !stores.excerpts ||
      typeof excerpt?.id !== "string" ||
      !excerpt.source?.measures?.length
    )
      continue;
    if (await stores.excerpts.get(excerpt.id)) {
      counts.skipped += 1;
      continue;
    }
    await stores.excerpts.save(excerpt);
  }
  if (stores.videos) {
    for (const {
      id,
      ownerId,
      videoId,
      title,
      category,
      updatedAt,
    } of data.videos ?? []) {
      if (await stores.videos.get(id)) {
        counts.skipped += 1;
        continue;
      }
      await stores.videos.save({
        id,
        ownerId,
        videoId,
        title,
        category,
        updatedAt,
      });
      counts.videos += 1;
    }
  }
  // Lesson scores, under the lesson they belong to (lessons keep their ids); one already here is kept,
  // and one whose lesson isn't here is left out.
  if (stores.scores) {
    for (const score of data.scores ?? []) {
      if (await stores.scores.get(score.id)) {
        counts.skipped += 1;
        continue;
      }
      // A score without its lesson would have nowhere to show.
      if (!(await stores.lessons.get(score.lessonId))) continue;
      const { id, lessonId, title, fileName, xml, createdAt } = score;
      await stores.scores.save({
        id,
        ownerId: "",
        updatedAt: createdAt,
        lessonId,
        title,
        fileName,
        xml,
        createdAt,
      });
    }
  }
  // Items tools kept come back without their files (an export doesn't carry files); one already here is kept.
  if (stores.memory) {
    for (const item of data.memory ?? []) {
      const taken = (await stores.memory.get(item.id)) !== null;
      if (taken && !renamed.has(item.tool)) {
        counts.skipped += 1;
        continue;
      }
      const { tool, shelf, name, json, size, createdAt, updatedAt } = item;
      const id = taken ? newMemoryId() : item.id;
      await stores.memory.save({
        id,
        tool: renamed.get(tool) ?? tool,
        shelf,
        name,
        json,
        size,
        file: item.file
          ? { name: item.file.name, type: item.file.type, size: item.file.size }
          : null,
        createdAt,
        updatedAt,
      });
    }
  }
  return counts;
}

/**
 * Every tool, the ones in Recently deleted too, everything tools saved, and what they kept with
 * lab.memory (items and this device's files); with an account, the ones published are taken out of the
 * community first.
 */
export async function deleteAllTools(
  stores: Pick<
    DataStores,
    "tools" | "progress" | "memory" | "memoryFiles" | "setups"
  >,
  account?: { repository: CommunityRepository; uid: string },
) {
  // The account may be deleted next: everything has to be gone by then.
  const tools = stores.tools.untilSaved?.() ?? stores.tools;
  for (const tool of [
    ...(await tools.list()),
    ...(await tools.listDeleted()),
  ]) {
    if (account) await unpublishTool(account.repository, account.uid, tool.id);
    await tools.remove(tool.id);
  }
  await stores.progress.clearAll();
  // Setups are named states of tools: with every saved state gone, so are they.
  for (const setup of (await stores.setups?.list()) ?? [])
    await stores.setups!.remove(setup.id);
  for (const item of (await stores.memory?.list()) ?? [])
    await stores.memory!.remove(item.id);
  for (const file of (await stores.memoryFiles?.list()) ?? [])
    await stores.memoryFiles!.remove(file.id);
}

/**
 * Every lesson, and the score files attached to them (kept on this device). An `account`'s lessons need a
 * connection: offline the first deletion would wait for ever, and the rest would never be asked for.
 */
export async function deleteAllLessons(
  stores: Pick<DataStores, "lessons" | "scores">,
  { account = false } = {},
) {
  if (account) needConnection();
  for (const lesson of await stores.lessons.list())
    await stores.lessons.remove(lesson.id);
  for (const score of (await stores.scores?.list()) ?? [])
    await stores.scores!.remove(score.id);
}

export async function deleteAllVideos({
  videos,
  playlists,
}: Pick<DataStores, "videos" | "playlists">) {
  if (videos)
    for (const video of await videos.list()) await videos.remove(video.id);
  if (playlists)
    for (const playlist of await playlists.list())
      await playlists.remove(playlist.id);
}

/**
 * Every routine, session and calendar week. `unshare` (signed in) first stops every link the person
 * shared with students, with the recaps sent back, so no share outlives its routine.
 */
export async function deleteAllRoutines(
  stores: Pick<DataStores, "routines" | "sessions" | "calendar">,
  unshare?: () => Promise<void>,
) {
  if (unshare) await unshare();
  for (const routine of await stores.routines.list())
    await stores.routines.remove(routine.id);
  for (const session of await stores.sessions.list())
    await stores.sessions.remove(session.id);
  for (const week of (await stores.calendar?.list()) ?? [])
    await stores.calendar!.remove(week.id);
}

/** Everything a guest made on this device, but not its settings (Settings → Clear this device). */
export async function clearGuestData(device: DataStores) {
  await deleteAllTools(device);
  await deleteAllLessons(device);
  await deleteAllRoutines(device);
  await deleteAllVideos(device);
  await deleteAllExcerpts(device);
}

async function deleteAllExcerpts({ excerpts }: Pick<DataStores, "excerpts">) {
  for (const excerpt of (await excerpts?.list()) ?? [])
    await excerpts!.remove(excerpt.id);
}

/**
 * Everything stored for this person: tools, progress, lessons and their scores, routines (and the links
 * shared from them, through `account.unshare`), history and settings.
 */
export async function deleteEverything(
  stores: DataStores,
  account?: {
    repository: CommunityRepository;
    uid: string;
    unshare?: () => Promise<void>;
  },
) {
  if (account) await account.repository.removeAllBy(account.uid);
  await deleteAllTools(stores);
  await deleteAllLessons(stores, { account: Boolean(account) });
  await deleteAllRoutines(stores, account?.unshare);
  await deleteAllVideos(stores);
  await deleteAllExcerpts(stores);
  await stores.settings.clear();
}

/** How much there is, for confirmation messages. */
export async function countAll(stores: DataStores) {
  const [tools, lessons, routines, sessions, videos, playlists, passages] =
    await Promise.all([
      stores.tools.list(),
      stores.lessons.list(),
      stores.routines.list(),
      stores.sessions.list(),
      stores.videos?.list(),
      stores.playlists?.list(),
      stores.excerpts?.list(),
    ]);
  return {
    tools: tools.length,
    lessons: lessons.length,
    routines: routines.length,
    sessions: sessions.length,
    videos: videos?.length ?? 0,
    playlists: playlists?.length ?? 0,
    passages: passages?.length ?? 0,
  };
}
