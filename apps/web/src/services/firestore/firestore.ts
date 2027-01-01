import { parseUserSettings, type UserSettings } from "@practice-lab/protocol";
import { offlineFirstProgress } from "../tools/offline-progress";
import { WRITE_WAIT_MS, inTurn } from "./queued-write";
import {
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  getDocsFromServer,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import type { AppUser } from "../sign-in/auth";
import type { CalendarWeek } from "../practice/calendar/calendar";
import type { ExcerptRecord } from "../lessons/excerpts";
import type { SavedVideo, VideoPlaylist } from "../tools/youtube-library";
import type { RoutineRecord, SessionRecord } from "../practice/routines/routines";
import type { Profile, ProfileRepository } from "../account/profiles";
import {
  sortLessons,
  type LessonRecord,
  type LessonRepository,
} from "../lessons/lessons";
import type { EditableRecords, MapEntries, OwnedRecord } from "../records";
import { pickSettings } from "../account/user-settings";
import type { AccountSettings } from "../account/settings-edits";
import type { ProgressRepository } from "../tools/progress";
import type { SetupRecord } from "../tools/setups";
import type { MemoryRepository, StoredMemoryRecord } from "../tools/memory";
import type { MemoryRecord } from "@practice-lab/protocol";
import {
  communityCopy,
  keptRecord,
  type NewVersion,
  type ToolRecord,
  type ToolRepository,
  type ToolThumbnail,
  type ToolVersionRecord,
} from "../tools/tools";

/**
 * How a repository reads: `getDoc(s)` answer from this browser's cache when the account can't be reached, which may be
 * old or hold only part of it. "server" fails then instead, for a backup: nobody can see what is missing from one.
 */
type ReadFrom = "any" | "server";
const docAt = (ref: DocumentReference, from: ReadFrom) =>
  from === "server" ? getDocFromServer(ref) : getDoc(ref);
const docsOf = (q: Query, from: ReadFrom) =>
  from === "server" ? getDocsFromServer(q) : getDocs(q);

/**
 * The account's tools in Firestore, mirroring IndexedDbToolRepository:
 *   users/{uid}/tools/{toolId}                      ToolRecord
 *   users/{uid}/tools/{toolId}/versions/{versionId} ToolVersionRecord
 * firestore.rules lets each user reach only their own subtree. Writes use batches rather than
 * transactions so they also work offline (Firestore queues them and syncs later). Offline a write's promise never
 * settles, so none is waited on for longer than `wait`; it is on this device by then. `untilSaved` waits for ever.
 */
export class FirestoreToolRepository implements ToolRepository {
  constructor(
    private readonly db: Firestore,
    private readonly uid: string,
    private readonly wait = WRITE_WAIT_MS,
    private readonly from: ReadFrom = "any",
  ) {}

  untilSaved(): ToolRepository {
    return new FirestoreToolRepository(this.db, this.uid, Infinity);
  }

  #send(...writes: (() => Promise<unknown>)[]) {
    return inTurn(writes, this.wait);
  }

  #tools() {
    return collection(this.db, "users", this.uid, "tools");
  }
  #tool(id: string) {
    return doc(this.db, "users", this.uid, "tools", id);
  }
  #versions(toolId: string) {
    return collection(this.db, "users", this.uid, "tools", toolId, "versions");
  }

  async #all() {
    const snapshot = await docsOf(
      query(this.#tools(), orderBy("updatedAt", "desc")),
      this.from,
    );
    return snapshot.docs.map((d) => d.data() as ToolRecord);
  }

  // Firestore can't query for a missing field, so deleted tools are filtered here (an account has few).
  async list({ includeDeleted = false } = {}) {
    const records = await this.#all();
    return includeDeleted
      ? records
      : records.filter((t) => t.deletedAt === undefined);
  }

  async getFromServer(id: string) {
    const snapshot = await getDocFromServer(this.#tool(id));
    return snapshot.exists() ? (snapshot.data() as ToolRecord) : null;
  }

  async listBasedOn(publishedId: string) {
    const snapshot = await getDocs(
      query(this.#tools(), where("basedOn", "==", publishedId)),
    );
    return snapshot.docs
      .map((d) => d.data() as ToolRecord)
      .filter((t) => t.deletedAt === undefined)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async listDeleted() {
    return (await this.#all())
      .filter((t) => t.deletedAt !== undefined)
      .sort((a, b) => b.deletedAt! - a.deletedAt!);
  }

  async get(id: string, options: { includeDeleted?: boolean } = {}) {
    const snapshot = await getDoc(this.#tool(id));
    if (!snapshot.exists()) return null;
    const record = snapshot.data() as ToolRecord;
    return options.includeDeleted || record.deletedAt === undefined
      ? record
      : null;
  }

  async versions(toolId: string) {
    const snapshot = await docsOf(
      query(this.#versions(toolId), orderBy("number")),
      this.from,
    );
    return snapshot.docs.map((d) => d.data() as ToolVersionRecord);
  }

  async current(toolId: string) {
    const record = await this.get(toolId);
    if (!record) return null;
    const snapshot = await getDoc(
      doc(this.#versions(toolId), record.currentVersionId),
    );
    return snapshot.exists() ? (snapshot.data() as ToolVersionRecord) : null;
  }

  /** The version with this id and its tool, when it is saved already. */
  async #saved(toolId: string, versionId: string | undefined) {
    if (!versionId) return null;
    const version = await getDoc(doc(this.#versions(toolId), versionId));
    const record = version.exists()
      ? await this.get(toolId, { includeDeleted: true })
      : null;
    return record
      ? { record, version: version.data() as ToolVersionRecord }
      : null;
  }

  async addVersion(input: NewVersion) {
    const id = input.tool.manifest.id;
    // Not read (offline): the write below is refused if it is there.
    const already = await this.#saved(id, input.versionId).catch(() => null);
    if (already) return already;
    const existing = await this.get(id, { includeDeleted: true });
    const now = Date.now();
    const number = (existing?.versionCount ?? 0) + 1;
    const versionRef = input.versionId
      ? doc(this.#versions(id), input.versionId)
      : doc(this.#versions(id));
    const tool = {
      ...input.tool,
      manifest: { ...input.tool.manifest, version: number },
    };
    const version: ToolVersionRecord = {
      id: versionRef.id,
      toolId: id,
      number,
      label: input.label.slice(0, 500),
      kind: input.kind,
      tool,
      createdAt: now,
      ...(input.usage ? { usage: input.usage } : {}),
      ...(input.madeWith ? { madeWith: input.madeWith } : {}),
      ...(input.replaces ? { replaces: input.replaces } : {}),
    };
    const basedOn = existing?.basedOn ?? input.basedOn;
    const basedOnVersion = input.basedOnVersion ?? existing?.basedOnVersion;
    const record: ToolRecord = {
      id,
      ownerId: this.uid,
      title: tool.manifest.title,
      description: tool.manifest.description,
      category: tool.manifest.category,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      currentVersionId: version.id,
      versionCount: number,
      ...(basedOn ? { basedOn } : {}),
      ...(basedOnVersion !== undefined ? { basedOnVersion } : {}),
      ...communityCopy(existing, input),
      // The last picture stays until the new version has its own.
      ...(existing?.thumbnail ? { thumbnail: existing.thumbnail } : {}),
      ...(existing?.drawing !== undefined ? { drawing: existing.drawing } : {}),
      // A save never brings a deleted tool back by itself (a build finishing in another tab); Restore does.
      ...(existing?.deletedAt !== undefined
        ? { deletedAt: existing.deletedAt }
        : {}),
    };
    const batch = writeBatch(this.db);
    batch.set(versionRef, version);
    batch.set(this.#tool(id), record);
    try {
      await this.#send(() => batch.commit());
    } catch (error) {
      // Another device saved it meanwhile: versions are written once (firestore.rules), so this one was refused.
      const theirs = await this.#saved(id, input.versionId).catch(() => null);
      if (theirs) return theirs;
      throw error;
    }
    return { record, version };
  }

  async setCurrent(toolId: string, versionId: string) {
    const [record, version] = await Promise.all([
      this.get(toolId),
      getDoc(doc(this.#versions(toolId), versionId)),
    ]);
    if (!record || !version.exists()) throw new Error("Version not found.");
    const manifest = (version.data() as ToolVersionRecord).tool.manifest;
    const updated: ToolRecord = {
      ...record,
      currentVersionId: versionId,
      title: manifest.title,
      description: manifest.description,
      category: manifest.category,
      updatedAt: Date.now(),
    };
    await this.#send(() =>
      updateDoc(this.#tool(toolId), {
        currentVersionId: versionId,
        title: manifest.title,
        description: manifest.description,
        category: manifest.category,
        updatedAt: updated.updatedAt,
      }),
    );
    return updated;
  }

  async keepOnly(
    toolId: string,
    versionId: string,
    replaced: readonly string[],
  ) {
    const [record, snapshot, all] = await Promise.all([
      this.get(toolId),
      getDoc(doc(this.#versions(toolId), versionId)),
      getDocs(this.#versions(toolId)),
    ]);
    if (!record || !snapshot.exists()) throw new Error("Version not found.");
    const version = snapshot.data() as ToolVersionRecord;
    const kept = keptRecord(record, version);
    const others = all.docs.filter(
      (d) => d.id !== versionId && replaced.includes(d.id),
    );
    // The tool points at the kept version before any other goes: stopped halfway, it still opens.
    const first = writeBatch(this.db);
    first.update(this.#tool(toolId), {
      currentVersionId: kept.currentVersionId,
      title: kept.title,
      description: kept.description,
      category: kept.category,
      updatedAt: kept.updatedAt,
      ...(kept.thumbnail ? {} : { thumbnail: deleteField() }),
    });
    await this.#send(() => first.commit(), ...this.#deletes(others));
    return { record: kept, version };
  }

  async setThumbnail(toolId: string, thumbnail: ToolThumbnail) {
    await this.#send(() => updateDoc(this.#tool(toolId), { thumbnail }));
  }

  async setDrawing(toolId: string, drawing: string) {
    await this.#send(() => updateDoc(this.#tool(toolId), { drawing }));
  }

  async trash(toolId: string, at = Date.now()) {
    await this.#send(() => updateDoc(this.#tool(toolId), { deletedAt: at }));
  }

  async restore(toolId: string) {
    await this.#send(() =>
      updateDoc(this.#tool(toolId), { deletedAt: deleteField() }),
    );
  }

  async remove(toolId: string) {
    const versions = await getDocs(this.#versions(toolId));
    await this.#send(...this.#deletes(versions.docs), () =>
      deleteDoc(this.#tool(toolId)),
    );
  }

  /** Batches hold up to 500 writes. */
  #deletes(docs: readonly QueryDocumentSnapshot[]) {
    const writes: (() => Promise<void>)[] = [];
    for (let i = 0; i < docs.length; i += 450)
      writes.push(() => {
        const batch = writeBatch(this.db);
        for (const v of docs.slice(i, i + 450)) batch.delete(v.ref);
        return batch.commit();
      });
    return writes;
  }
}

/** What tools save with lab.save(), per account: users/{uid}/progress/{toolId}. */
export class FirestoreProgressRepository implements ProgressRepository {
  constructor(
    private readonly db: Firestore,
    private readonly uid: string,
  ) {}

  #ref(toolId: string) {
    return doc(this.db, "users", this.uid, "progress", toolId);
  }

  async load(toolId: string) {
    return (await this.loadWithSource(toolId)).data;
  }

  async loadWithSource(toolId: string) {
    const snapshot = await getDoc(this.#ref(toolId));
    const cached = snapshot.metadata.fromCache;
    if (!snapshot.exists()) return { data: null, cached };
    try {
      const { json } = snapshot.data() as { json: string };
      return { data: JSON.parse(json) as unknown, cached };
    } catch {
      return { data: null, cached };
    }
  }

  async loadDated(toolId: string) {
    const snapshot = await getDocFromServer(this.#ref(toolId));
    if (!snapshot.exists()) return null;
    const { json, updatedAt } = snapshot.data() as {
      json: string;
      updatedAt?: { toMillis?(): number };
    };
    try {
      return {
        data: JSON.parse(json) as unknown,
        at: updatedAt?.toMillis?.() ?? 0,
      };
    } catch {
      return null;
    }
  }

  async save(toolId: string, data: unknown) {
    // Stored as JSON text: Firestore can't hold nested arrays (like a drum pattern).
    await setDoc(this.#ref(toolId), {
      json: JSON.stringify(data),
      updatedAt: serverTimestamp(),
    });
  }

  async clear(toolId: string) {
    await deleteDoc(this.#ref(toolId));
  }

  async list({ whole = false } = {}) {
    const snapshot = await docsOf(
      collection(this.db, "users", this.uid, "progress"),
      whole ? "server" : "any",
    );
    return snapshot.docs.flatMap((d) => {
      try {
        return [
          {
            toolId: d.id,
            data: JSON.parse((d.data() as { json: string }).json) as unknown,
          },
        ];
      } catch {
        return [];
      }
    });
  }

  async clearAll() {
    const snapshot = await getDocs(
      collection(this.db, "users", this.uid, "progress"),
    );
    for (let i = 0; i < snapshot.docs.length; i += 450) {
      const batch = writeBatch(this.db);
      for (const d of snapshot.docs.slice(i, i + 450)) batch.delete(d.ref);
      await batch.commit();
    }
  }
}

/**
 * What tools keep with lab.memory, per account: users/{uid}/memory/{itemId}, one document per item,
 * the data as JSON text. Files aren't here: they stay on the device (services/tools/memory.ts).
 */
export class FirestoreMemoryRepository implements MemoryRepository {
  constructor(
    private readonly db: Firestore,
    private readonly uid: string,
    private readonly from: ReadFrom = "any",
  ) {}

  #collection() {
    return collection(this.db, "users", this.uid, "memory");
  }

  async listFor(tool: string) {
    return (
      await getDocs(query(this.#collection(), where("tool", "==", tool)))
    ).docs.map((d) => d.data() as StoredMemoryRecord);
  }

  async list() {
    return (await docsOf(this.#collection(), this.from)).docs.map(
      (d) => d.data() as StoredMemoryRecord,
    );
  }

  async get(id: string) {
    const snapshot = await getDoc(doc(this.#collection(), id));
    return snapshot.exists() ? (snapshot.data() as StoredMemoryRecord) : null;
  }

  async save(record: MemoryRecord) {
    const saved: StoredMemoryRecord = {
      id: record.id,
      ownerId: this.uid,
      tool: record.tool,
      shelf: record.shelf,
      name: record.name,
      json: record.json,
      size: record.size,
      file: record.file
        ? {
            name: record.file.name,
            type: record.file.type,
            size: record.file.size,
          }
        : null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
    await setDoc(doc(this.#collection(), record.id), saved);
    return saved;
  }

  async remove(id: string) {
    await deleteDoc(doc(this.#collection(), id));
  }
}

export class FirestoreRecords<
  T extends OwnedRecord,
> implements EditableRecords<T> {
  constructor(
    private readonly db: Firestore,
    private readonly uid: string,
    private readonly name: string,
    private readonly from: ReadFrom = "any",
  ) {}

  #collection() {
    return collection(this.db, "users", this.uid, this.name);
  }

  async list() {
    return (await docsOf(this.#collection(), this.from)).docs.map(
      (d) => d.data() as T,
    );
  }

  async get(id: string) {
    const snapshot = await getDoc(doc(this.#collection(), id));
    return snapshot.exists() ? (snapshot.data() as T) : null;
  }

  async save(record: T) {
    const saved = { ...record, ownerId: this.uid, updatedAt: Date.now() };
    await setDoc(doc(this.#collection(), record.id), saved);
    return saved;
  }

  async update(id: string, change: (record: T) => T, fresh?: T) {
    const ref = doc(this.#collection(), id);
    return runTransaction(this.db, async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists() && !fresh)
        throw new Error("This item is no longer available.");
      const saved = {
        ...(snapshot.exists() ? change(snapshot.data() as T) : fresh!),
        id,
        ownerId: this.uid,
        updatedAt: Date.now(),
      };
      tx.set(ref, saved);
      return saved;
    });
  }

  async patch(
    id: string,
    fields: Partial<Omit<T, keyof OwnedRecord>>,
    entries: MapEntries = {},
  ) {
    await updateDoc(doc(this.#collection(), id), {
      ...fields,
      ...Object.fromEntries(
        Object.entries(entries).flatMap(([field, changed]) =>
          Object.entries(changed).map(([key, value]) => [
            `${field}.${key}`,
            value,
          ]),
        ),
      ),
      updatedAt: Date.now(),
    });
  }

  async add(record: T, entries: MapEntries) {
    // Adding nothing to a list keeps one that is there and makes an empty one where there is none, so the
    // document is whole however it was before.
    const lists = (map: object) =>
      Object.fromEntries(
        Object.entries(map).flatMap(([key, value]) =>
          Array.isArray(value)
            ? [[key, arrayUnion(...(value as unknown[]))]]
            : [],
        ),
      );
    const maps = Object.entries(entries).map(([field, changed]) => {
      const all = record[field as keyof T] as Record<string, object>;
      return [
        field,
        Object.fromEntries(
          Object.entries(all).map(([key, value]) => [
            key,
            changed[key] ?? lists(value),
          ]),
        ),
      ] as const;
    });
    await setDoc(
      doc(this.#collection(), record.id),
      {
        id: record.id,
        ownerId: this.uid,
        updatedAt: Date.now(),
        ...lists(record),
        ...Object.fromEntries(maps),
      },
      { merge: true },
    );
  }

  async remove(id: string) {
    await deleteDoc(doc(this.#collection(), id));
  }
}

/** The account's lessons: users/{uid}/lessons/{lessonId}, newest lesson date first. */
export class FirestoreLessonRepository
  extends FirestoreRecords<LessonRecord>
  implements LessonRepository
{
  constructor(db: Firestore, uid: string, from?: ReadFrom) {
    super(db, uid, "lessons", from);
  }

  override async list() {
    return sortLessons(await super.list());
  }
}

export class FirestoreSettingsRepository implements AccountSettings {
  constructor(
    private readonly db: Firestore,
    private readonly uid: string,
    private readonly from: ReadFrom = "any",
  ) {}

  #ref() {
    return doc(this.db, "users", this.uid, "settings", "prefs");
  }

  async load() {
    const snapshot = await docAt(this.#ref(), this.from);
    return snapshot.exists() ? parseUserSettings(snapshot.data()) : null;
  }

  async save(
    settings: UserSettings,
    changed?: readonly (keyof UserSettings)[],
  ) {
    // mergeFields replaces each named field whole; a plain merge would mix two versions of a map.
    if (changed)
      await setDoc(this.#ref(), pickSettings(settings, changed), {
        mergeFields: [...changed],
      });
    else await setDoc(this.#ref(), settings);
  }

  async change(
    change: (stored: UserSettings | null) => Partial<UserSettings>,
  ) {
    await runTransaction(this.db, async (tx) => {
      const snapshot = await tx.get(this.#ref());
      const fields = change(
        snapshot.exists() ? parseUserSettings(snapshot.data()) : null,
      );
      const names = Object.keys(fields);
      if (names.length)
        tx.set(this.#ref(), fields, { mergeFields: names });
    });
  }

  async clear() {
    await deleteDoc(this.#ref());
  }
}

const HOUR = 3_600_000;
const touchedKey = (uid: string) => `practice-lab:profile-touched:${uid}`;

export class FirestoreProfiles implements ProfileRepository {
  constructor(private readonly db: Firestore) {}

  async #write(user: AppUser, change: Partial<Profile>) {
    const ref = doc(this.db, "users", user.id);
    const existing = await getDoc(ref);
    const now = Date.now();
    const base: Profile = existing.exists()
      ? (existing.data() as Profile)
      : {
          uid: user.id,
          name: user.name.slice(0, 80),
          createdAt: now,
          lastActiveAt: now,
          lastPracticedAt: null,
        };
    await setDoc(ref, {
      ...base,
      name: user.name.slice(0, 80),
      lastActiveAt: now,
      ...change,
    });
  }

  async touch(user: AppUser) {
    if (user.isGuest) return;
    const last = Number(localStorage.getItem(touchedKey(user.id)) ?? 0);
    if (Date.now() - last < HOUR) return;
    localStorage.setItem(touchedKey(user.id), String(Date.now()));
    await this.#write(user, {});
  }

  async practiced(user: AppUser) {
    if (user.isGuest) return;
    await this.#write(user, { lastPracticedAt: Date.now() });
  }

  async remove(uid: string) {
    await deleteDoc(doc(this.db, "users", uid));
    localStorage.removeItem(touchedKey(uid));
  }
}

export function createAccountStorage(db: Firestore) {
  const parts = (uid: string, from: ReadFrom) => ({
    tools: new FirestoreToolRepository(db, uid, undefined, from),
    memory: new FirestoreMemoryRepository(db, uid, from) as MemoryRepository,
    lessons: new FirestoreLessonRepository(db, uid, from),
    routines: new FirestoreRecords<RoutineRecord>(db, uid, "routines", from),
    sessions: new FirestoreRecords<SessionRecord>(db, uid, "sessions", from),
    calendar: new FirestoreRecords<CalendarWeek>(db, uid, "calendar", from),
    excerpts: new FirestoreRecords<ExcerptRecord>(db, uid, "excerpts", from),
    videos: new FirestoreRecords<SavedVideo>(db, uid, "videos", from),
    playlists: new FirestoreRecords<VideoPlaylist>(db, uid, "playlists", from),
    setups: new FirestoreRecords<SetupRecord>(db, uid, "setups", from),
    settings: new FirestoreSettingsRepository(db, uid, from),
  });
  return {
    db,
    profiles: new FirestoreProfiles(db),
    repositories(uid: string) {
      return {
        ...parts(uid, "any"),
        // Saved on the device first, so practice progress keeps working offline (offline-progress.ts).
        progress: offlineFirstProgress(
          new FirestoreProgressRepository(db, uid),
          uid,
        ),
        /** For a backup: read from the account itself, or not at all (exportAll). */
        fromServer: () => parts(uid, "server"),
      };
    },
  };
}
