import type { LessonRepository } from "../lessons/lessons";
import type { ProgressRepository } from "../tools/progress";
import {
  newToolId,
  type ToolRepository,
  type ToolVersionRecord,
} from "../tools/tools";

/** Whether `target` is an earlier, interrupted copy of `source`: every version, in order, or only the first ones. */
export function copiedBefore(
  source: ToolVersionRecord[],
  target: ToolVersionRecord[],
) {
  return (
    target.length > 0 &&
    source
      .slice(0, target.length)
      .every(
        (version, i) =>
          target[i]!.tool.html === version.tool.html &&
          target[i]!.label === version.label,
      )
  );
}

/**
 * Move the tools made on this device as a guest into the signed-in account: every version in
 * order, plus what each tool saved. A tool whose id is already in the account gets a new id.
 * Each tool is removed from the device only after it has been copied. Safe to run again after a
 * failure: a tool copied by an earlier attempt (found through `renamed`, or under its own id with
 * the same versions) isn't copied twice, and one copied in part gets the versions it still misses.
 */
export async function moveDeviceTools(
  from: { tools: ToolRepository; progress: ProgressRepository },
  to: { tools: ToolRepository; progress: ProgressRepository },
  onProgress?: (done: number, total: number) => void,
  /** Old id → new id for renamed tools. Pass the map from an earlier attempt to resume it. */
  renamed: Map<string, string> = new Map(),
  /** A tool got a new id, before anything is copied under it: the time to keep `renamed`. */
  onRenamed?: () => void,
): Promise<number> {
  const account = to.tools.untilSaved?.() ?? to.tools;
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
    const copy = await account.get(earlier, { includeDeleted: true });
    const existing = copy ? await account.versions(earlier) : [];
    // One in Recently deleted takes no more versions: only a whole copy counts there.
    const resumed =
      copiedBefore(versions, existing) &&
      (existing.length >= versions.length || copy?.deletedAt === undefined);
    const taken =
      !resumed &&
      (await account.get(record.id, { includeDeleted: true })) !== null;
    const id = resumed ? earlier : taken ? newToolId(record.title) : record.id;
    if (id !== record.id) {
      renamed.set(record.id, id);
      onRenamed?.();
    }
    // The guest's selected version; on a resume, its number in the earlier copy (same order).
    const selected = versions.findIndex(
      (v) => v.id === record.currentVersionId,
    );
    let currentNumber =
      (resumed && existing[selected]?.number) || versions.length;
    for (const version of resumed
      ? versions.slice(existing.length)
      : versions) {
      const { version: saved } = await account.addVersion({
        tool: { ...version.tool, manifest: { ...version.tool.manifest, id } },
        label: version.label,
        kind: version.kind,
        usage: version.usage,
        ...(version.madeWith ? { madeWith: version.madeWith } : {}),
        basedOn: record.basedOn ?? (id !== record.id ? record.id : undefined),
        ...(record.basedOnVersion !== undefined
          ? { basedOnVersion: record.basedOnVersion }
          : {}),
        ...(record.fromCommunity ? { fromCommunity: true as const } : {}),
      });
      if (version.id === record.currentVersionId) currentNumber = saved.number;
    }
    // Keep showing the version the guest had selected.
    const moved = await account.versions(id);
    const current = moved.find((v) => v.number === currentNumber);
    // An earlier attempt may have selected it already and then put the tool in Recently deleted, where
    // its version can't be changed: asking again would fail every retry.
    const there = await account.get(id, { includeDeleted: true });
    if (current && current.id !== there?.currentVersionId)
      await account.setCurrent(id, current.id);
    // Its drawing and its picture (of the same version there). Without them the card draws its own again.
    if (record.drawing !== undefined && there?.drawing === undefined)
      await account.setDrawing(id, record.drawing).catch(() => {});
    const pictured = versions.findIndex(
      (v) => v.id === record.thumbnail?.versionId,
    );
    if (record.thumbnail && !there?.thumbnail && moved[pictured])
      await account
        .setThumbnail(id, {
          ...record.thumbnail,
          versionId: moved[pictured].id,
        })
        .catch(() => {});
    if (record.deletedAt !== undefined)
      await account.trash(id, record.deletedAt);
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

type Plain = Record<string, unknown>;
const isPlain = (value: unknown): value is Plain =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * How two saved records of the same thing compare, field by field in this order: more right answers,
 * then fewer seconds per note, then fewer seconds, then more stars, then a higher best or score (the
 * shapes the templates save: `{ right, seconds }`, `{ perNote, stars }`, `{ best, last }`).
 */
const RECORD_ORDER: readonly [string, 1 | -1][] = [
  ["right", 1],
  ["perNote", -1],
  ["seconds", -1],
  ["stars", 1],
  ["best", 1],
  ["score", 1],
];

/**
 * Tools whose own `best` is better the lower it is: Rhythm Reading keeps the average milliseconds off. It says
 * so itself now (`bestIs: "lowest"` beside the best), which a copy of it carries too; this is for what it saved
 * before.
 */
const LOWER_IS_BETTER: ReadonlySet<string> = new Set([
  "template:rhythm-reading",
  "rhythm-reading",
]);

/** The better of two saved records (a number, or an object compared by RECORD_ORDER); `b` on a tie. */
function betterRecord(a: unknown, b: unknown): unknown {
  if (a === undefined || a === null) return b;
  if (b === undefined || b === null) return a;
  if (isNumber(a) && isNumber(b)) return Math.max(a, b);
  if (isPlain(a) && isPlain(b))
    for (const [field, sign] of RECORD_ORDER) {
      const x = a[field];
      const y = b[field];
      if (isNumber(x) && isNumber(y) && x !== y)
        return (x - y) * sign > 0 ? a : b;
    }
  return b;
}

/** The answers added to `was` (kept to the last 100, so its start may have gone), or null when `now` doesn't go on from it. */
function addedSince(was: unknown, now: unknown): string | null {
  if (typeof was !== "string" || typeof now !== "string") return null;
  if (now.startsWith(was)) return now.slice(was.length);
  if (now.length < 100) return null;
  for (let from = 1; from < was.length; from++)
    if (now.startsWith(was.slice(from))) return now.slice(was.length - from);
  return null;
}

/** `{ item: "1101…" }` (lab.tally): both histories, the account's first, each item kept to 100 answers. */
function mergeTally(
  account: Plain,
  device: Plain,
  shared: boolean,
  base?: unknown,
): Plain {
  const out: Plain = { ...account };
  for (const [item, answers] of Object.entries(device)) {
    const before = out[item];
    const added = isPlain(base) ? addedSince(base[item], answers) : null;
    if (added !== null) {
      // Not there any more: a Reset took what was, so only the new answers count.
      const all = ((typeof before === "string" ? before : "") + added).slice(
        -100,
      );
      if (all) out[item] = all;
      continue;
    }
    out[item] =
      typeof before === "string" &&
      typeof answers === "string" &&
      /^[01]*$/.test(before) &&
      /^[01]*$/.test(answers)
        ? (
            before + answers.slice(shared ? sameStart(before, answers) : 0)
          ).slice(-100)
        : answers;
  }
  // Reset on this device: only what was answered in the account since stays.
  if (isPlain(base))
    for (const [item, answers] of Object.entries(account)) {
      if (item in device) continue;
      const added = addedSince(base[item], answers);
      if (added) out[item] = added;
      else if (added === "") delete out[item];
    }
  return out;
}

/** Several tallies by name (Staff Writer's `{ note: …, interval: … }`): each keeps both histories. */
function mergeTallies(
  account: Plain,
  device: Plain,
  shared: boolean,
  base?: unknown,
): Plain {
  const out: Plain = { ...account, ...device };
  for (const name of Object.keys(out)) {
    const was = isPlain(base) ? base[name] : null;
    // One a Reset took is as an empty one.
    const none = was ? {} : undefined;
    const [a, d] = [account[name] ?? none, device[name] ?? none];
    if (isPlain(a) && isPlain(d)) out[name] = mergeTally(a, d, shared, was);
  }
  return out;
}

/** The same JSON, whatever the order of its keys; a key that is undefined isn't there. */
export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((item, i) => sameData(item, b[i]));
  if (!isPlain(a) || !isPlain(b)) return false;
  return Object.keys({ ...a, ...b }).every((key) => sameData(a[key], b[key]));
}

/**
 * Two results that began as `was`: the one that changed, also when it went down or away (a Reset). Changed on both,
 * or not known what they began as: the better.
 */
function bestSince(
  a: unknown,
  d: unknown,
  was: unknown,
  better: (a: unknown, d: unknown) => unknown,
) {
  if (was !== undefined && was !== null) {
    if (sameData(d, was)) return a;
    if (sameData(a, was)) return d;
  }
  return better(a, d);
}

/** `data` as a Reset leaves it: its results and made things gone, its settings as they were. */
export function withoutResults(data: unknown, toolId = ""): unknown {
  if (!isPlain(data)) return data;
  const lowest = LOWER_IS_BETTER.has(toolId) || data.bestIs === "lowest";
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => {
      if (/^best/.test(key) && isNumber(value)) return [key, lowest ? null : 0];
      if (/^best/.test(key) && isPlain(value))
        // One record, or a map of them.
        return [
          key,
          RECORD_ORDER.some(([field]) => field in value) ? null : {},
        ];
      if (key === "tally" || key === "tallies") return [key, {}];
      if (isKeptList(value, key)) return [key, []];
      return [key, withoutResults(value, toolId)];
    }),
  );
}

/** Lists of made things without ids (Loop a Passage): never edited, so one is told by what it holds. */
const MADE_LISTS: ReadonlySet<string> = new Set(["passages"]);

/** A list of things that each have an id (My tabs in the Tab & Riff Trainer): made work, not a setting. */
const isKeptList = (value: unknown, key: string): value is Plain[] =>
  Array.isArray(value) &&
  value.every(
    (item) =>
      isPlain(item) && (typeof item.id === "string" || MADE_LISTS.has(key)),
  );

const byIdentity = (list: Plain[]) =>
  new Map(
    list.map((item) => [
      typeof item.id === "string" ? item.id : JSON.stringify(item),
      item,
    ]),
  );

/**
 * Everything in both lists, once: the account's in their order, then the device's. With `base`, what both began
 * from: one taken out on one side and untouched on the other goes, and the side that changed one wins. Changed on
 * both: the later `editedAt`, else the device's.
 */
function mergeKept(account: Plain[], device: Plain[], base: Plain[]) {
  const was = byIdentity(base);
  const there = byIdentity(account);
  const here = byIdentity(device);
  const untouched = (id: string, item: Plain) =>
    was.has(id) && sameData(was.get(id), item);
  const out: Plain[] = [];
  for (const [id, item] of there) {
    const mine = here.get(id);
    if (!mine) {
      if (!untouched(id, item)) out.push(item);
    } else if (untouched(id, mine)) out.push(item);
    else if (untouched(id, item)) out.push(mine);
    else out.push(editedAt(item) > editedAt(mine) ? item : mine);
  }
  for (const [id, item] of here)
    if (!there.has(id) && !untouched(id, item)) out.push(item);
  return out;
}

const editedAt = (item: Plain) => (isNumber(item.editedAt) ? item.editedAt : 0);

/** Something with things in it, which "nothing" on the other side doesn't replace. */
const isMade = (value: unknown) =>
  (isPlain(value) && Object.keys(value).length > 0) ||
  (Array.isArray(value) && value.length > 0 && value.every(isPlain));
const isNothing = (value: unknown) =>
  value === null || (Array.isArray(value) && value.length === 0);

/** How many letters two texts begin with in common. */
function sameStart(a: string, b: string): number {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n;
}

/**
 * C-1 (Bryan, 16 December 2026): after "Sign in to keep your score", when the account already has
 * progress for that tool, keep the best of both. What a tool saves is its own JSON, so this goes by
 * the names the templates use: a `best…` number keeps the higher (`best`, `bestBpm`, a held tone's
 * seconds; the lower one beside `bestIs: "lowest"`), and a `best…` map (`bests`) the better record per key; a `tally` (and each of `tallies`) keeps both histories, and a list of
 * things with ids (tabs someone wrote) every one of them. Everything else
 * (settings, the last pair or level chosen) is the device's, since that is what was just played, and
 * per-mode slots (`{ slots: { tuner: … } }`) are merged the same way, one level at a time. `toolId` is whose
 * progress it is: in a few tools the lower `best` is the better one.
 *
 * With `base`, the copy both sides began from, what only one side changed or took out is as that side has it, and
 * the device's wins only where both changed something. Without it, nothing (null, an empty list) never replaces
 * something made.
 */
export function bestOfBoth(
  account: unknown,
  device: unknown,
  toolId = "",
  /** Both went on from the same saved progress: the answers they begin with in common count once. */
  shared = false,
  base?: unknown,
): unknown {
  if (account === null || account === undefined) return device;
  if (device === null || device === undefined) return account;
  if (isNumber(account) && isNumber(device)) return Math.max(account, device);
  if (!isPlain(account) || !isPlain(device)) return device;
  const out: Plain = { ...account, ...device };
  const lowest =
    LOWER_IS_BETTER.has(toolId) ||
    account.bestIs === "lowest" ||
    device.bestIs === "lowest";
  const was = isPlain(base) ? base : {};
  for (const key of Object.keys(out)) {
    const a = account[key];
    const d = device[key];
    const b = was[key];
    if (a === undefined || d === undefined) {
      const left = a === undefined ? d : a;
      // Taken out on one side, and the other never touched it. Results stay.
      if (b !== undefined && !/^(best|tall)/.test(key) && sameData(left, b))
        delete out[key];
      else out[key] = left;
      continue;
    }
    if (/^best/.test(key) && isPlain(a) && isPlain(d)) {
      const merged: Plain = { ...a, ...d };
      for (const entry of Object.keys(merged)) {
        const kept = bestSince(
          a[entry],
          d[entry],
          isPlain(b) ? b[entry] : undefined,
          betterRecord,
        );
        if (kept === undefined) delete merged[entry];
        else merged[entry] = kept;
      }
      out[key] = merged;
    } else if (key === "tally" && isPlain(a) && isPlain(d))
      out[key] = mergeTally(a, d, shared, b);
    else if (key === "tallies" && isPlain(a) && isPlain(d))
      out[key] = mergeTallies(a, d, shared, b);
    else if (/^best/.test(key) && (isNumber(a) || a === null || d === null))
      out[key] = bestSince(a, d, b, () =>
        // Nothing beaten yet on this device: the account's best stays.
        isNumber(a) && isNumber(d)
          ? lowest
            ? Math.min(a, d)
            : Math.max(a, d)
          : (d ?? a),
      );
    else if (b !== undefined && sameData(a, b)) out[key] = d;
    else if (b !== undefined && sameData(d, b)) out[key] = a;
    else if (isKeptList(a, key) && isKeptList(d, key))
      out[key] = mergeKept(a, d, isKeptList(b, key) ? b : []);
    else if (isPlain(a) && isPlain(d))
      out[key] = bestOfBoth(a, d, toolId, shared, b);
    else if (isMade(a) && isNothing(d)) out[key] = a;
  }
  return out;
}

/**
 * Progress that waited on a device while another one saved newer: the best of both (C-1's rule), with the
 * settings of the newer where both changed them. A saved setup (setup:<id>) is one thing, so the newer replaces
 * it whole.
 */
export function withLateSave(
  late: unknown,
  newer: unknown,
  toolId: string,
  base?: unknown,
): unknown {
  if (toolId.startsWith("setup:")) return newer;
  return bestOfBoth(late, newer, toolId, true, base);
}

/**
 * Move the rest of what tools saved on this device: templates (`gap-click-ramp`…), community tools
 * (`community:<id>`) and anything else not moved with a guest tool. An entry the account already has
 * keeps the account's settings, with the best scores and the made things of both (a saved setup is kept as the
 * account has it). Each entry leaves the device once handled. Returns how many were copied.
 * Run after moveDeviceTools, which moves (and renames) the guest's own tools' progress. With `only`,
 * just those entries move (a public page's score after "Sign in to keep your score"): one the account
 * already has is merged with it, keeping the best of both (bestOfBoth, C-1), and leaves the device
 * only once the merge is saved.
 */
export async function moveDeviceProgress(
  from: ProgressRepository,
  to: ProgressRepository,
  only?: readonly string[],
): Promise<number> {
  let copied = 0;
  for (const { toolId, data } of await from.list()) {
    if (only && !only.includes(toolId)) continue;
    // Written back as it is first: a browser that refuses would refuse the clear at the end too, and the next try
    // would join the same answers again.
    if (data !== null) await from.save(toolId, data);
    const existing = data === null ? null : await to.load(toolId);
    if (data !== null && existing === null) {
      await to.save(toolId, data);
      copied += 1;
    } else if (only && data !== null) {
      // The score they asked to keep: merged with the account's, never thrown away.
      await to.save(toolId, bestOfBoth(existing, data, toolId));
      copied += 1;
    } else if (data !== null && !toolId.startsWith("setup:")) {
      await to.save(toolId, bestOfBoth(data, existing, toolId));
      copied += 1;
    }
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
 * new ids where a tool was renamed while moving. A lesson the account already has is kept as the
 * account has it. Returns how many were moved.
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
    if (!(await to.get(lesson.id))) await to.save({ ...lesson, plan });
    await from.remove(lesson.id);
  }
  return lessons.length;
}
