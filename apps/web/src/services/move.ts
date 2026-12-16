import type { LessonRepository } from "./lessons";
import type { ProgressRepository } from "./progress";
import {
  newToolId,
  type ToolRepository,
  type ToolVersionRecord,
} from "./tools";

/** Whether `target` already holds every version of `source`, in order (an earlier, interrupted move). */
function alreadyCopied(
  source: ToolVersionRecord[],
  target: ToolVersionRecord[],
) {
  return (
    target.length >= source.length &&
    source.every(
      (version, i) =>
        target[i]?.tool.html === version.tool.html &&
        target[i]?.label === version.label,
    )
  );
}

/**
 * Move the tools made on this device as a guest into the signed-in account: every version in
 * order, plus what each tool saved. A tool whose id is already in the account gets a new id.
 * Each tool is removed from the device only after it has been copied. Safe to run again after a
 * failure: a tool copied by an earlier attempt (found through `renamed`, or under its own id with
 * the same versions) isn't copied twice.
 */
export async function moveDeviceTools(
  from: { tools: ToolRepository; progress: ProgressRepository },
  to: { tools: ToolRepository; progress: ProgressRepository },
  onProgress?: (done: number, total: number) => void,
  /** Old id → new id for renamed tools. Pass the map from an earlier attempt to resume it. */
  renamed: Map<string, string> = new Map(),
): Promise<number> {
  // Deleted tools move too and stay in Recently deleted, keeping the day they were deleted, so the
  // musician can still restore them from the account until their 30 days are up.
  const tools = [
    ...(await from.tools.list()),
    ...(await from.tools.listDeleted()),
  ];
  let done = 0;
  for (const record of [...tools].reverse()) {
    const versions = await from.tools.versions(record.id);
    if (versions.length === 0) continue;
    // Resume an earlier attempt: the copy may already be in the account.
    const earlier = renamed.get(record.id) ?? record.id;
    const existing =
      (await to.tools.get(earlier, { includeDeleted: true })) !== null
        ? await to.tools.versions(earlier)
        : [];
    const resumed = existing.length > 0 && alreadyCopied(versions, existing);
    const taken =
      !resumed &&
      (await to.tools.get(record.id, { includeDeleted: true })) !== null;
    const id = resumed ? earlier : taken ? newToolId(record.title) : record.id;
    if (id !== record.id) renamed.set(record.id, id);
    // The guest's selected version; on a resume, its number in the earlier copy (same order).
    const selected = versions.findIndex(
      (v) => v.id === record.currentVersionId,
    );
    let currentNumber =
      resumed && selected >= 0 ? existing[selected]!.number : versions.length;
    for (const version of resumed ? [] : versions) {
      const { version: saved } = await to.tools.addVersion({
        tool: { ...version.tool, manifest: { ...version.tool.manifest, id } },
        label: version.label,
        kind: version.kind,
        usage: version.usage,
        basedOn: record.basedOn ?? (taken ? record.id : undefined),
        ...(record.basedOnVersion !== undefined
          ? { basedOnVersion: record.basedOnVersion }
          : {}),
      });
      if (version.id === record.currentVersionId) currentNumber = saved.number;
    }
    // Keep showing the version the guest had selected.
    const moved = await to.tools.versions(id);
    const current = moved.find((v) => v.number === currentNumber);
    if (current && current.number !== moved.length)
      await to.tools.setCurrent(id, current.id);
    if (record.deletedAt !== undefined)
      await to.tools.trash(id, record.deletedAt);
    const saved = await from.progress.load(record.id);
    if (saved !== null && (await to.progress.load(id)) === null)
      await to.progress.save(id, saved);
    await from.tools.remove(record.id);
    await from.progress.clear(record.id);
    // Counted outside the call: `onProgress?.(++done)` skips the ++ when there is no callback.
    done += 1;
    onProgress?.(done, tools.length);
  }
  return done;
}

/**
 * Move the rest of what tools saved on this device: templates (`gap-click-ramp`…), community tools
 * (`community:<id>`) and anything else not moved with a guest tool. An entry the account already has
 * is kept as the account has it. Each entry leaves the device once handled. Returns how many were copied.
 * Run after moveDeviceTools, which moves (and renames) the guest's own tools' progress. With `only`,
 * just those entries move (a public page's score after "Sign in to keep your score"); one the account
 * already has stays on the device instead of being thrown away, for the Library's move offer.
 */
export async function moveDeviceProgress(
  from: ProgressRepository,
  to: ProgressRepository,
  only?: readonly string[],
): Promise<number> {
  let copied = 0;
  for (const { toolId, data } of await from.list()) {
    if (only && !only.includes(toolId)) continue;
    if (data !== null && (await to.load(toolId)) === null) {
      await to.save(toolId, data);
      copied += 1;
    } else if (only && data !== null) continue; // The score they asked to keep: never delete it.
    await from.clear(toolId);
  }
  return copied;
}

/** How many progress entries on the device belong to something other than the guest's own tools (for the move offer). */
export async function otherProgressCount(
  progress: ProgressRepository,
  deviceToolIds: Iterable<string>,
): Promise<number> {
  const own = new Set(deviceToolIds);
  return (await progress.list()).filter((entry) => !own.has(entry.toolId))
    .length;
}

/**
 * Move the lessons saved on this device into the account, pointing plan items at the tools'
 * new ids where a tool was renamed while moving. Returns how many were moved.
 */
export async function moveDeviceLessons(
  from: LessonRepository,
  to: LessonRepository,
  renamed: Map<string, string> = new Map(),
): Promise<number> {
  const lessons = await from.list();
  for (const lesson of lessons) {
    const plan = lesson.plan.map((item) =>
      item.toolId && renamed.has(item.toolId)
        ? { ...item, toolId: renamed.get(item.toolId)! }
        : item,
    );
    await to.save({ ...lesson, plan });
    await from.remove(lesson.id);
  }
  return lessons.length;
}
