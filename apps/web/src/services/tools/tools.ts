import { readEngraving } from "../../art/engraving";
import type {
  Category,
  GenerateUsage,
  MadeWith,
  Tool,
} from "@practice-lab/protocol";
import type { DBSchema, IDBPDatabase } from "idb";
import { keptDatabase } from "../kept-database";
import { readInTime } from "../firestore/queued-write";

/**
 * Saved tools and their full version history. The app depends on this interface only: today
 * it's IndexedDB in the browser; with accounts it becomes Firestore (or Postgres) without the
 * pages changing.
 */

export type VersionKind =
  | "created"
  | "changed"
  | "repaired"
  | "edited"
  | "imported"
  | "copied";

export interface ToolRecord {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: Category;
  createdAt: number;
  updatedAt: number;
  currentVersionId: string;
  versionCount: number;
  /** The template or tool this one was copied from, if any. */
  basedOn?: string;
  /**
   * For a copy of a template: the template's manifest `version` when the copy was made, or last
   * updated from it. Copies saved before 9 December 2026 don't have it (library/templates/template-update.ts).
   */
  basedOnVersion?: number;
  /**
   * This copy's code came from someone else's Community entry (added from its page, or with a shared
   * routine). It stays set however the copy is edited, moved or restored, and limits the tool as its
   * Community page does: it sees only its own takes (sandbox/recording/takes.ts). Copies made before 25 December
   * 2026 don't have it. `basedOn` can't say this: edits and moves set it too.
   */
  fromCommunity?: true;
  /** A picture of the tool, taken when a version built with AI first ran: its card image. */
  thumbnail?: ToolThumbnail;
  /**
   * A drawing of the tool in the site's own style (services/tools/drawings.ts), one for all its versions: an engraving
   * (art/engraving.ts), or a JPEG data: URL from before 29 December 2026. "" when its owner took it off, so none is
   * drawn again by itself.
   */
  drawing?: string;
  /**
   * When it was deleted: it waits in Recently deleted, out of every list and picker, until restored
   * or purged DELETED_KEEP_MS later. Its version and saved progress are kept meanwhile.
   */
  deletedAt?: number;
}

/** How long a deleted tool can be restored: 30 days. */
export const DELETED_KEEP_DAYS = 30;
export const DELETED_KEEP_MS = DELETED_KEEP_DAYS * 86_400_000;

/** Whole days left before a deleted tool is purged (0 on its last day or after). */
export const daysLeft = (deletedAt: number, now = Date.now()) =>
  Math.max(0, Math.ceil((deletedAt + DELETED_KEEP_MS - now) / 86_400_000));

/** Whether a deleted tool's 30 days are up. */
export const expired = (
  record: Pick<ToolRecord, "deletedAt">,
  now = Date.now(),
) =>
  record.deletedAt !== undefined && now - record.deletedAt >= DELETED_KEEP_MS;

export interface ToolThumbnail {
  /** A JPEG data: URL, SNAPSHOT_SIZE (800 × 420). */
  image: string;
  /** The version it shows, so a newer version gets a new picture. */
  versionId: string;
  takenAt: number;
}

/** The size of the JPEG drawings made before 29 December 2026; engravings carry their own. */
export const DRAWING_WIDTH = 720;
export const DRAWING_HEIGHT = 480;
/** The longest drawing kept. A community entry holds it beside its screenshot and its tool, all in 1 MiB. */
export const DRAWING_MAX_CHARS = 200_000;

/** The longest thumbnail kept (Firestore documents hold 1 MiB; the rules allow the same). */
export const THUMBNAIL_MAX_CHARS = 400_000;

/** Versions made with AI: each gets a new picture. Other versions get one only when the tool has none. */
export const AI_KINDS: readonly VersionKind[] = [
  "created",
  "changed",
  "repaired",
];

/**
 * Whether this version should get a new picture: it was built with AI and the tool has no picture of
 * it yet, or the tool has no picture at all (an import, a template or community copy, a hand-made
 * tool), so its card isn't left with a bare label. A copy or hand edit keeps the picture it has.
 */
export const wantsThumbnail = (
  record: ToolRecord,
  version: Pick<ToolVersionRecord, "id" | "kind">,
) =>
  record.thumbnail?.versionId !== version.id &&
  (AI_KINDS.includes(version.kind) || !record.thumbnail);

/** Whether a stored picture is one the app shows (a JPEG data: URL of a sane size); anything else is ignored. */
export const showableImage = (image: unknown): image is string =>
  typeof image === "string" &&
  image.length <= THUMBNAIL_MAX_CHARS &&
  image.startsWith("data:image/jpeg;base64,");

/** Whether a card can show this drawing: an engraving, or a JPEG from before them. */
export const showableDrawing = (drawing: unknown): drawing is string =>
  showableImage(drawing) || readEngraving(drawing) !== null;

/** The thumbnail to keep, or null when the picture isn't one we accept (wrong type or too big). */
export function checkedThumbnail(
  image: string,
  versionId: string,
  now = Date.now(),
): ToolThumbnail | null {
  if (
    image.length > THUMBNAIL_MAX_CHARS ||
    !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)
  )
    return null;
  return { image, versionId, takenAt: now };
}

export interface ToolVersionRecord {
  id: string;
  toolId: string;
  /** 1, 2, 3… in the order they were saved. */
  number: number;
  label: string;
  kind: VersionKind;
  tool: Tool;
  createdAt: number;
  usage?: GenerateUsage;
  /** The gear's choices it was made with, where they weren't the defaults. */
  madeWith?: MadeWith;
  /**
   * An AI change waiting for the musician's Keep or Undo: the version it would replace. Keep deletes
   * that version (and any others); Undo goes back to it and deletes this one. A tool keeps one version,
   * so once the version it names is gone, this means nothing.
   */
  replaces?: string;
}

export interface NewVersion {
  /**
   * The version's own id, for a result more than one page or device may save (a hosted build,
   * workshop/build/collect-builds.ts). One that is there already is returned as it is, never saved twice.
   */
  versionId?: string;
  tool: Tool;
  label: string;
  kind: VersionKind;
  usage?: GenerateUsage;
  madeWith?: MadeWith;
  basedOn?: string;
  /** The template version this copy is of; replaces the one recorded before (an update). */
  basedOnVersion?: number;
  /** The code is someone else's, from the Community (ToolRecord.fromCommunity). No later version unsets it. */
  fromCommunity?: true;
  replaces?: string;
}

/** Whether a tool is a Community copy once `input` is saved: once it is, it stays one. */
export const communityCopy = (
  existing: Pick<ToolRecord, "fromCommunity"> | null | undefined,
  input: Pick<NewVersion, "fromCommunity">,
): Pick<ToolRecord, "fromCommunity"> =>
  existing?.fromCommunity || input.fromCommunity ? { fromCommunity: true } : {};

export interface ToolRepository {
  /** The owner's tools, most recently changed first; deleted tools are left out by default. */
  list(options?: { includeDeleted?: boolean }): Promise<ToolRecord[]>;
  /** The deleted tools waiting in Recently deleted, most recently deleted first. */
  listDeleted(): Promise<ToolRecord[]>;
  /**
   * One tool, deleted or not, read from the server and never from a cache; null when it doesn't exist,
   * and rejects when the server can't be reached. Only synced libraries have it (the orphan clean-up,
   * bug hunt P).
   */
  getFromServer?(id: string): Promise<ToolRecord | null>;
  /**
   * Your copies of a community tool (`basedOn` its published id), deleted ones left out. A synced
   * library asks for just those; without it, callers filter list().
   */
  listBasedOn?(publishedId: string): Promise<ToolRecord[]>;
  /** A tool, or null; a deleted tool only with `includeDeleted` (to check an id is free, or to restore it). */
  get(
    id: string,
    options?: { includeDeleted?: boolean },
  ): Promise<ToolRecord | null>;
  /** A tool's versions, oldest first (a deleted tool's too). */
  versions(toolId: string): Promise<ToolVersionRecord[]>;
  /** The version the tool currently shows. */
  current(toolId: string): Promise<ToolVersionRecord | null>;
  /** Save a version of `tool` (by its manifest id), creating the tool if it's new, and make it current. */
  addVersion(
    input: NewVersion,
  ): Promise<{ record: ToolRecord; version: ToolVersionRecord }>;
  /** Switch which version a tool shows. */
  setCurrent(toolId: string, versionId: string): Promise<ToolRecord>;
  /**
   * Keep this version: make it current, delete the ones in `replaced`, and drop the card picture if it
   * showed another version. `replaced` names only versions the page has shown: one saved meanwhile in
   * another tab or on another device stays, waiting to be looked at (reviewBase). Versions are written
   * once, so a kept change keeps its `replaces`; with no other version left, it no longer waits for review.
   */
  keepOnly(
    toolId: string,
    versionId: string,
    replaced: readonly string[],
  ): Promise<{ record: ToolRecord; version: ToolVersionRecord }>;
  /** Keep a picture of the tool (its card image). */
  setThumbnail(toolId: string, thumbnail: ToolThumbnail): Promise<void>;
  /** Keep the drawing of the tool (services/tools/drawings.ts). */
  setDrawing(toolId: string, drawing: string): Promise<void>;
  /** Move a tool to Recently deleted (soft delete): it keeps its version and progress. */
  trash(toolId: string, at?: number): Promise<void>;
  /** Bring a deleted tool back. */
  restore(toolId: string): Promise<void>;
  /** Delete a tool and all its versions for good. */
  remove(toolId: string): Promise<void>;
  /**
   * The same tools, but every write waits until the server has it: for what must not go on before that (the copy
   * on this device is deleted next, or the account is). A synced library otherwise goes on once a write is queued.
   */
  untilSaved?(): ToolRepository;
}

/** Both sections come from the same owner query. Active tools can render before cleanup finishes. */
export async function listLibrary(tools: ToolRepository) {
  const records = await tools.list({ includeDeleted: true });
  return {
    active: records.filter((record) => record.deletedAt === undefined),
    deleted: records
      .filter((record) => record.deletedAt !== undefined)
      .sort((a, b) => b.deletedAt! - a.deletedAt!),
  };
}

/**
 * Purge tools deleted at least 30 days ago and return the ones still available to restore. The list can be an
 * old copy on this device, and another device may have restored a tool since: a synced library is asked about
 * each one first, and without its answer nothing is purged this time.
 */
export async function remainingDeleted(
  tools: ToolRepository,
  progress?: { clear(toolId: string): Promise<void> },
  deleted?: ToolRecord[],
  now = Date.now(),
): Promise<ToolRecord[]> {
  const remaining: ToolRecord[] = [];
  let answers = true;
  try {
    for (const record of deleted ?? (await tools.listDeleted())) {
      if (!expired(record, now)) {
        remaining.push(record);
        continue;
      }
      if (tools.getFromServer) {
        const asked: { stored: ToolRecord | null } | null = answers
          ? await readInTime(
              tools.getFromServer(record.id).then((stored) => ({ stored })),
            ).answer
          : null;
        answers = asked !== null;
        if (!asked) {
          remaining.push(record);
          continue;
        }
        const { stored } = asked;
        // Restored on another device, and perhaps deleted again since: its 30 days start over.
        if (stored && !expired(stored, now)) {
          if (stored.deletedAt !== undefined) remaining.push(stored);
          continue;
        }
      }
      await tools.remove(record.id);
      await progress?.clear(record.id).catch(() => {});
    }
  } catch {
    // A partial purge may have removed some records. Show what's actually left.
    return tools.listDeleted();
  }
  return remaining;
}

interface Schema extends DBSchema {
  tools: { key: string; value: ToolRecord; indexes: { byOwner: string } };
  versions: {
    key: string;
    value: ToolVersionRecord;
    indexes: { byTool: string };
  };
}

const newId = () => crypto.randomUUID();

export class IndexedDbToolRepository implements ToolRepository {
  readonly #open: () => Promise<IDBPDatabase<Schema>>;

  constructor(
    private readonly ownerId: string,
    name = "practice-lab",
  ) {
    this.#open = keptDatabase<Schema>(name, 1, {
      upgrade(db) {
        db.createObjectStore("tools", { keyPath: "id" }).createIndex(
          "byOwner",
          "ownerId",
        );
        db.createObjectStore("versions", { keyPath: "id" }).createIndex(
          "byTool",
          "toolId",
        );
      },
    });
  }

  get #db() {
    return this.#open();
  }

  async #all() {
    return (await this.#db).getAllFromIndex("tools", "byOwner", this.ownerId);
  }

  async list({ includeDeleted = false } = {}) {
    return (await this.#all())
      .filter((t) => includeDeleted || t.deletedAt === undefined)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async listDeleted() {
    return (await this.#all())
      .filter((t) => t.deletedAt !== undefined)
      .sort((a, b) => b.deletedAt! - a.deletedAt!);
  }

  async get(id: string, options: { includeDeleted?: boolean } = {}) {
    const tool = await (await this.#db).get("tools", id);
    return tool &&
      tool.ownerId === this.ownerId &&
      (options.includeDeleted || tool.deletedAt === undefined)
      ? tool
      : null;
  }

  // A deleted tool's versions are still there (to move or restore it); `current` and `get` hide it.
  async versions(toolId: string) {
    if (!(await this.get(toolId, { includeDeleted: true }))) return [];
    const versions = await (
      await this.#db
    ).getAllFromIndex("versions", "byTool", toolId);
    return versions.sort((a, b) => a.number - b.number);
  }

  async current(toolId: string) {
    const record = await this.get(toolId);
    if (!record) return null;
    return (
      (await (await this.#db).get("versions", record.currentVersionId)) ?? null
    );
  }

  async addVersion(input: NewVersion) {
    const db = await this.#db;
    const tx = db.transaction(["tools", "versions"], "readwrite");
    const id = input.tool.manifest.id;
    const existing = await tx.objectStore("tools").get(id);
    if (existing && existing.ownerId !== this.ownerId)
      throw new Error("That tool belongs to someone else.");
    const already =
      existing && input.versionId
        ? await tx.objectStore("versions").get(input.versionId)
        : undefined;
    if (existing && already) {
      await tx.done;
      return { record: existing, version: already };
    }
    const now = Date.now();
    const number = (existing?.versionCount ?? 0) + 1;
    // The manifest's version always matches the saved version number.
    const tool: Tool = {
      ...input.tool,
      manifest: { ...input.tool.manifest, version: number },
    };
    const version: ToolVersionRecord = {
      id: input.versionId ?? newId(),
      toolId: id,
      number,
      label: input.label,
      kind: input.kind,
      tool,
      createdAt: now,
      ...(input.usage ? { usage: input.usage } : {}),
      ...(input.madeWith ? { madeWith: input.madeWith } : {}),
      ...(input.replaces ? { replaces: input.replaces } : {}),
    };
    const record: ToolRecord = {
      id,
      ownerId: this.ownerId,
      title: tool.manifest.title,
      description: tool.manifest.description,
      category: tool.manifest.category,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      currentVersionId: version.id,
      versionCount: number,
      ...((existing?.basedOn ?? input.basedOn)
        ? { basedOn: existing?.basedOn ?? input.basedOn }
        : {}),
      ...((input.basedOnVersion ?? existing?.basedOnVersion) !== undefined
        ? { basedOnVersion: input.basedOnVersion ?? existing?.basedOnVersion }
        : {}),
      ...communityCopy(existing, input),
      // The last picture stays until the new version has its own.
      ...(existing?.thumbnail ? { thumbnail: existing.thumbnail } : {}),
      ...(existing?.drawing !== undefined ? { drawing: existing.drawing } : {}),
      // A save never brings a deleted tool back by itself (a build finishing in another tab); Restore does.
      ...(existing?.deletedAt !== undefined
        ? { deletedAt: existing.deletedAt }
        : {}),
    };
    await tx.objectStore("versions").put(version);
    await tx.objectStore("tools").put(record);
    await tx.done;
    return { record, version };
  }

  async setCurrent(toolId: string, versionId: string) {
    const db = await this.#db;
    const tx = db.transaction(["tools", "versions"], "readwrite");
    const record = await tx.objectStore("tools").get(toolId);
    const version = await tx.objectStore("versions").get(versionId);
    if (
      !record ||
      record.ownerId !== this.ownerId ||
      !version ||
      version.toolId !== toolId
    )
      throw new Error("Version not found.");
    // Showing an older version also shows its title and description in the library.
    const updated: ToolRecord = {
      ...record,
      currentVersionId: versionId,
      title: version.tool.manifest.title,
      description: version.tool.manifest.description,
      category: version.tool.manifest.category,
      updatedAt: Date.now(),
    };
    await tx.objectStore("tools").put(updated);
    await tx.done;
    return updated;
  }

  async keepOnly(
    toolId: string,
    versionId: string,
    replaced: readonly string[],
  ) {
    const db = await this.#db;
    const tx = db.transaction(["tools", "versions"], "readwrite");
    const record = await tx.objectStore("tools").get(toolId);
    const version = await tx.objectStore("versions").get(versionId);
    if (
      !record ||
      record.ownerId !== this.ownerId ||
      !version ||
      version.toolId !== toolId
    )
      throw new Error("Version not found.");
    for (const key of await tx
      .objectStore("versions")
      .index("byTool")
      .getAllKeys(toolId)) {
      if (key !== versionId && replaced.includes(key))
        await tx.objectStore("versions").delete(key);
    }
    const kept = keptRecord(record, version);
    await tx.objectStore("tools").put(kept);
    await tx.done;
    return { record: kept, version };
  }

  async setThumbnail(toolId: string, thumbnail: ToolThumbnail) {
    const db = await this.#db;
    const tx = db.transaction("tools", "readwrite");
    const record = await tx.store.get(toolId);
    if (!record || record.ownerId !== this.ownerId) return;
    await tx.store.put({ ...record, thumbnail });
    await tx.done;
  }

  async setDrawing(toolId: string, drawing: string) {
    const db = await this.#db;
    const tx = db.transaction("tools", "readwrite");
    const record = await tx.store.get(toolId);
    if (!record || record.ownerId !== this.ownerId) return;
    await tx.store.put({ ...record, drawing });
    await tx.done;
  }

  async trash(toolId: string, at = Date.now()) {
    const db = await this.#db;
    const tx = db.transaction("tools", "readwrite");
    const record = await tx.store.get(toolId);
    if (!record || record.ownerId !== this.ownerId) return;
    await tx.store.put({ ...record, deletedAt: at });
    await tx.done;
  }

  async restore(toolId: string) {
    const db = await this.#db;
    const tx = db.transaction("tools", "readwrite");
    const record = await tx.store.get(toolId);
    if (!record || record.ownerId !== this.ownerId) return;
    const { deletedAt: _, ...rest } = record;
    await tx.store.put(rest);
    await tx.done;
  }

  async remove(toolId: string) {
    const db = await this.#db;
    const tx = db.transaction(["tools", "versions"], "readwrite");
    const record = await tx.objectStore("tools").get(toolId);
    if (!record || record.ownerId !== this.ownerId) return;
    for (const key of await tx
      .objectStore("versions")
      .index("byTool")
      .getAllKeys(toolId))
      await tx.objectStore("versions").delete(key);
    await tx.objectStore("tools").delete(toolId);
    await tx.done;
  }
}

/** The tool record once `version` is the one kept: it's current, and a picture of another version goes. */
export function keptRecord(
  record: ToolRecord,
  version: ToolVersionRecord,
  now = Date.now(),
): ToolRecord {
  const { thumbnail, ...rest } = record;
  return {
    ...rest,
    currentVersionId: version.id,
    title: version.tool.manifest.title,
    description: version.tool.manifest.description,
    category: version.tool.manifest.category,
    updatedAt: now,
    ...(thumbnail && thumbnail.versionId === version.id ? { thumbnail } : {}),
  };
}

/**
 * The version an AI change would replace, when the current one is waiting for Keep or Undo: the one
 * it names, or (for a tool saved before one version per tool) the newest other version.
 */
export function reviewBase(
  versions: readonly ToolVersionRecord[],
  current: ToolVersionRecord | null,
): ToolVersionRecord | null {
  if (!current || versions.length < 2) return null;
  const named = current.replaces
    ? versions.find((v) => v.id === current.replaces)
    : undefined;
  if (named) return named;
  const others = versions.filter((v) => v.id !== current.id);
  return others.length
    ? others.reduce((a, b) => (b.number > a.number ? b : a))
    : null;
}

/** The version a hosted build is saved as (NewVersion.versionId): one per run, whoever saves it. */
export const buildVersionId = (runId: string) => `run-${runId}`;

/** A manifest id for a new tool: a readable slug plus a random suffix. */
export function newToolId(title: string) {
  const slug =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "tool";
  return `${slug}-${crypto.randomUUID().slice(0, 6)}`;
}

/** A copy of `tool` under a fresh id, so it saves as a new tool (e.g. customizing a template). */
export function asNewTool(tool: Tool, title = tool.manifest.title): Tool {
  return {
    ...tool,
    manifest: { ...tool.manifest, id: newToolId(title), version: 1 },
  };
}
