import { parseUserSettings, type UserSettings } from "@practice-lab/protocol";
import type { CalendarWeek } from "./calendar";
import type { CommunityRepository } from "./community";
import type { ExcerptRecord } from "./excerpts";
import type { PieceRecord } from "./repertoire";
import type { LessonRecord, LessonRepository } from "./lessons";
import type { ProgressRepository } from "./progress";
import type { RecordRepository } from "./records";
import type { RoutineRecord, SessionRecord } from "./routines";
import { newToolId, type ToolRecord, type ToolRepository, type ToolVersionRecord } from "./tools";
import type { SettingsRepository } from "./user-settings";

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
  pieces?: RecordRepository<PieceRecord>;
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
  pieces?: PieceRecord[];
  settings: UserSettings | null;
}

export async function exportAll(stores: DataStores): Promise<DataExport> {
  const records = await stores.tools.list();
  const [tools, progress, lessons, routines, sessions, calendar, excerpts, pieces, settings] = await Promise.all([
    Promise.all(records.map(async (record) => ({ record, versions: await stores.tools.versions(record.id) }))),
    stores.progress.list(),
    stores.lessons.list(),
    stores.routines.list(),
    stores.sessions.list(),
    stores.calendar?.list() ?? Promise.resolve([]),
    stores.excerpts?.list() ?? Promise.resolve([]),
    stores.pieces?.list() ?? Promise.resolve([]),
    stores.settings.load(),
  ]);
  return { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), tools, progress, lessons, routines, sessions, calendar, excerpts, pieces, settings };
}

export function downloadExport(data: DataExport) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `practice-lab-${data.exportedAt.slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ImportCounts {
  tools: number;
  lessons: number;
  routines: number;
  sessions: number;
  weeks: number;
  skipped: number;
}

export function parseExport(text: string): DataExport {
  let data: Partial<DataExport>;
  try {
    data = JSON.parse(text) as Partial<DataExport>;
  } catch {
    throw new Error("That file isn't a Practice Lab export (it isn't JSON).");
  }
  if (data.format !== EXPORT_FORMAT || data.version !== 1) throw new Error("That file isn't a Practice Lab export.");
  return {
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
    pieces: Array.isArray(data.pieces) ? data.pieces : [],
    settings: data.settings ? parseUserSettings(data.settings) : null,
  };
}

export async function importAll(stores: DataStores, data: DataExport, onProgress?: (message: string) => void): Promise<ImportCounts> {
  const counts: ImportCounts = { tools: 0, lessons: 0, routines: 0, sessions: 0, weeks: 0, skipped: 0 };
  const renamed = new Map<string, string>();

  for (const [index, { record, versions }] of data.tools.entries()) {
    onProgress?.(`Importing tool ${index + 1} of ${data.tools.length}…`);
    if (!versions?.length) { counts.skipped += 1; continue; }
    const taken = (await stores.tools.get(record.id)) !== null;
    const id = taken ? newToolId(record.title) : record.id;
    if (taken) renamed.set(record.id, id);
    for (const version of [...versions].sort((a, b) => a.number - b.number)) {
      await stores.tools.addVersion({
        tool: { ...version.tool, manifest: { ...version.tool.manifest, id } },
        label: version.label,
        kind: version.kind,
        usage: version.usage,
        basedOn: record.basedOn ?? (taken ? record.id : undefined),
      });
    }
    counts.tools += 1;
  }

  for (const { toolId, data: saved } of data.progress) {
    const id = renamed.get(toolId) ?? toolId;
    if ((await stores.progress.load(id)) === null) await stores.progress.save(id, saved);
  }

  const follow = (toolId: string | null) => (toolId && renamed.has(toolId) ? renamed.get(toolId)! : toolId);
  for (const lesson of data.lessons) {
    if (await stores.lessons.get(lesson.id)) { counts.skipped += 1; continue; }
    await stores.lessons.save({ ...lesson, plan: lesson.plan.map((item) => ({ ...item, toolId: follow(item.toolId) })) });
    counts.lessons += 1;
  }
  for (const routine of data.routines) {
    if (await stores.routines.get(routine.id)) { counts.skipped += 1; continue; }
    await stores.routines.save({ ...routine, drills: routine.drills.map((d) => (d.source.kind === "tool" ? { ...d, source: { kind: "tool", id: follow(d.source.id)! } } : d)) });
    counts.routines += 1;
  }
  for (const session of data.sessions) {
    if (await stores.sessions.get(session.id)) { counts.skipped += 1; continue; }
    await stores.sessions.save(session);
    counts.sessions += 1;
  }
  // A week already planned here is kept as it is.
  for (const week of data.calendar ?? []) {
    if (!stores.calendar || !/^\d{4}-W\d{2}$/.test(week.id)) continue;
    if (await stores.calendar.get(week.id)) { counts.skipped += 1; continue; }
    await stores.calendar.save(week);
    counts.weeks += 1;
  }
  for (const excerpt of data.excerpts ?? []) {
    if (!stores.excerpts || typeof excerpt?.id !== "string" || !excerpt.source?.measures?.length) continue;
    if (await stores.excerpts.get(excerpt.id)) { counts.skipped += 1; continue; }
    await stores.excerpts.save(excerpt);
  }
  for (const piece of data.pieces ?? []) {
    if (!stores.pieces || typeof piece?.id !== "string" || !Array.isArray(piece.sections)) continue;
    if (await stores.pieces.get(piece.id)) { counts.skipped += 1; continue; }
    await stores.pieces.save({ ...piece, sections: piece.sections.map((s) => (s.drill?.kind === "tool" ? { ...s, drill: { kind: "tool", id: follow(s.drill.id)! } } : s)) });
  }
  return counts;
}

export async function deleteAllTools(stores: Pick<DataStores, "tools" | "progress">) {
  for (const tool of await stores.tools.list()) await stores.tools.remove(tool.id);
  await stores.progress.clearAll();
}

export async function deleteAllLessons(stores: Pick<DataStores, "lessons">) {
  for (const lesson of await stores.lessons.list()) await stores.lessons.remove(lesson.id);
}

export async function deleteAllRoutines(stores: Pick<DataStores, "routines" | "sessions" | "calendar">) {
  for (const routine of await stores.routines.list()) await stores.routines.remove(routine.id);
  for (const session of await stores.sessions.list()) await stores.sessions.remove(session.id);
  for (const week of (await stores.calendar?.list()) ?? []) await stores.calendar!.remove(week.id);
}

/** Everything stored for this person: tools, progress, lessons, routines, history and settings. */
export async function deleteEverything(stores: DataStores, community?: { repository: CommunityRepository; uid: string }) {
  if (community) await community.repository.removeAllBy(community.uid);
  await deleteAllTools(stores);
  await deleteAllLessons(stores);
  await deleteAllRoutines(stores);
  for (const excerpt of (await stores.excerpts?.list()) ?? []) await stores.excerpts!.remove(excerpt.id);
  for (const piece of (await stores.pieces?.list()) ?? []) await stores.pieces!.remove(piece.id);
  await stores.settings.clear();
}

/** How much there is, for confirmation messages. */
export async function countAll(stores: DataStores) {
  const [tools, lessons, routines, sessions] = await Promise.all([stores.tools.list(), stores.lessons.list(), stores.routines.list(), stores.sessions.list()]);
  return { tools: tools.length, lessons: lessons.length, routines: routines.length, sessions: sessions.length };
}
