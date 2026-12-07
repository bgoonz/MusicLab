import type { Category, GenerateUsage, Tool } from "@practice-lab/protocol";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";

/**
 * Saved tools and their full version history. The app depends on this interface only: today
 * it's IndexedDB in the browser; with accounts it becomes Firestore (or Postgres) without the
 * pages changing.
 */

export type VersionKind = "created" | "changed" | "repaired" | "edited" | "imported" | "copied";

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
  /** A picture of the tool, taken when a version built with AI first ran: its card image. */
  thumbnail?: ToolThumbnail;
}

export interface ToolThumbnail {
  /** A JPEG data: URL, SNAPSHOT_SIZE (800 × 420). */
  image: string;
  /** The version it shows, so a newer version gets a new picture. */
  versionId: string;
  takenAt: number;
}

/** The longest thumbnail kept (Firestore documents hold 1 MiB; the rules allow the same). */
export const THUMBNAIL_MAX_CHARS = 400_000;

/** Versions made with AI; a tool's picture is taken only for these, not for template copies or hand edits. */
const AI_KINDS: readonly VersionKind[] = ["created", "changed", "repaired"];

/**
 * Whether this version should get a new picture: it was built with AI and the tool has no picture of
 * it yet, or the tool has no picture at all (an import, a hand-made or community tool), so its card
 * isn't left with a bare label. A template copy keeps the template's look until AI changes it, and a
 * hand edit keeps the picture it had.
 */
export const wantsThumbnail = (record: ToolRecord, version: Pick<ToolVersionRecord, "id" | "kind">) =>
  record.thumbnail?.versionId !== version.id &&
  (AI_KINDS.includes(version.kind) || (!record.thumbnail && version.kind !== "copied"));

/** Whether a stored picture is one the app shows (a JPEG data: URL of a sane size); anything else is ignored. */
export const showableImage = (image: unknown): image is string =>
  typeof image === "string" && image.length <= THUMBNAIL_MAX_CHARS && image.startsWith("data:image/jpeg;base64,");

/** The thumbnail to keep, or null when the picture isn't one we accept (wrong type or too big). */
export function checkedThumbnail(image: string, versionId: string, now = Date.now()): ToolThumbnail | null {
  if (image.length > THUMBNAIL_MAX_CHARS || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)) return null;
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
  /**
   * An AI change waiting for the musician's Keep or Undo: the version it would replace. Keep deletes
   * that version (and any others); Undo goes back to it and deletes this one. A tool keeps one version,
   * so once the version it names is gone, this means nothing.
   */
  replaces?: string;
}

export interface NewVersion {
  tool: Tool;
  label: string;
  kind: VersionKind;
  usage?: GenerateUsage;
  basedOn?: string;
  replaces?: string;
}

export interface ToolRepository {
  /** The owner's tools, most recently changed first. */
  list(): Promise<ToolRecord[]>;
  get(id: string): Promise<ToolRecord | null>;
  /** A tool's versions, oldest first. */
  versions(toolId: string): Promise<ToolVersionRecord[]>;
  /** The version the tool currently shows. */
  current(toolId: string): Promise<ToolVersionRecord | null>;
  /** Save a version of `tool` (by its manifest id), creating the tool if it's new, and make it current. */
  addVersion(input: NewVersion): Promise<{ record: ToolRecord; version: ToolVersionRecord }>;
  /** Switch which version a tool shows. */
  setCurrent(toolId: string, versionId: string): Promise<ToolRecord>;
  /**
   * Keep only this version: make it current, delete every other one, and drop the card picture if it
   * showed a deleted version. Versions are written once, so a kept change keeps its `replaces`; with
   * no other version left, it no longer waits for review.
   */
  keepOnly(toolId: string, versionId: string): Promise<{ record: ToolRecord; version: ToolVersionRecord }>;
  /** Keep a picture of the tool (its card image). */
  setThumbnail(toolId: string, thumbnail: ToolThumbnail): Promise<void>;
  /** Delete a tool and all its versions. */
  remove(toolId: string): Promise<void>;
}

interface Schema extends DBSchema {
  tools: { key: string; value: ToolRecord; indexes: { byOwner: string } };
  versions: { key: string; value: ToolVersionRecord; indexes: { byTool: string } };
}

const newId = () => crypto.randomUUID();

export class IndexedDbToolRepository implements ToolRepository {
  #db: Promise<IDBPDatabase<Schema>>;

  constructor(private readonly ownerId: string, name = "practice-lab") {
    this.#db = openDB<Schema>(name, 1, {
      upgrade(db) {
        db.createObjectStore("tools", { keyPath: "id" }).createIndex("byOwner", "ownerId");
        db.createObjectStore("versions", { keyPath: "id" }).createIndex("byTool", "toolId");
      },
    });
  }

  async list() {
    const tools = await (await this.#db).getAllFromIndex("tools", "byOwner", this.ownerId);
    return tools.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async get(id: string) {
    const tool = await (await this.#db).get("tools", id);
    return tool && tool.ownerId === this.ownerId ? tool : null;
  }

  async versions(toolId: string) {
    if (!(await this.get(toolId))) return [];
    const versions = await (await this.#db).getAllFromIndex("versions", "byTool", toolId);
    return versions.sort((a, b) => a.number - b.number);
  }

  async current(toolId: string) {
    const record = await this.get(toolId);
    if (!record) return null;
    return (await (await this.#db).get("versions", record.currentVersionId)) ?? null;
  }

  async addVersion(input: NewVersion) {
    const db = await this.#db;
    const tx = db.transaction(["tools", "versions"], "readwrite");
    const id = input.tool.manifest.id;
    const existing = await tx.objectStore("tools").get(id);
    if (existing && existing.ownerId !== this.ownerId) throw new Error("That tool belongs to someone else.");
    const now = Date.now();
    const number = (existing?.versionCount ?? 0) + 1;
    // The manifest's version always matches the saved version number.
    const tool: Tool = { ...input.tool, manifest: { ...input.tool.manifest, version: number } };
    const version: ToolVersionRecord = {
      id: newId(), toolId: id, number, label: input.label, kind: input.kind, tool, createdAt: now,
      ...(input.usage ? { usage: input.usage } : {}),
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
      ...((existing?.basedOn ?? input.basedOn) ? { basedOn: existing?.basedOn ?? input.basedOn } : {}),
      // The last picture stays until the new version has its own.
      ...(existing?.thumbnail ? { thumbnail: existing.thumbnail } : {}),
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
    if (!record || record.ownerId !== this.ownerId || !version || version.toolId !== toolId) throw new Error("Version not found.");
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

  async keepOnly(toolId: string, versionId: string) {
    const db = await this.#db;
    const tx = db.transaction(["tools", "versions"], "readwrite");
    const record = await tx.objectStore("tools").get(toolId);
    const version = await tx.objectStore("versions").get(versionId);
    if (!record || record.ownerId !== this.ownerId || !version || version.toolId !== toolId) throw new Error("Version not found.");
    for (const key of await tx.objectStore("versions").index("byTool").getAllKeys(toolId)) {
      if (key !== versionId) await tx.objectStore("versions").delete(key);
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

  async remove(toolId: string) {
    const db = await this.#db;
    const tx = db.transaction(["tools", "versions"], "readwrite");
    const record = await tx.objectStore("tools").get(toolId);
    if (!record || record.ownerId !== this.ownerId) return;
    for (const key of await tx.objectStore("versions").index("byTool").getAllKeys(toolId)) await tx.objectStore("versions").delete(key);
    await tx.objectStore("tools").delete(toolId);
    await tx.done;
  }
}

/** The tool record once only `version` is left: it's current, and a picture of a deleted version goes. */
export function keptRecord(record: ToolRecord, version: ToolVersionRecord, now = Date.now()): ToolRecord {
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
export function reviewBase(versions: readonly ToolVersionRecord[], current: ToolVersionRecord | null): ToolVersionRecord | null {
  if (!current || versions.length < 2) return null;
  const named = current.replaces ? versions.find((v) => v.id === current.replaces) : undefined;
  if (named) return named;
  const others = versions.filter((v) => v.id !== current.id);
  return others.length ? others.reduce((a, b) => (b.number > a.number ? b : a)) : null;
}

/** A manifest id for a new tool: a readable slug plus a random suffix. */
export function newToolId(title: string) {
  const slug = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "tool";
  return `${slug}-${crypto.randomUUID().slice(0, 6)}`;
}

/** A copy of `tool` under a fresh id, so it saves as a new tool (e.g. customizing a template). */
export function asNewTool(tool: Tool, title = tool.manifest.title): Tool {
  return { ...tool, manifest: { ...tool.manifest, id: newToolId(title), version: 1 } };
}
