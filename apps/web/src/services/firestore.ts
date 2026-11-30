import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { sortLessons, type LessonRecord, type LessonRepository } from "./lessons";
import type { ProgressRepository } from "./progress";
import type { NewVersion, ToolRecord, ToolRepository, ToolVersionRecord } from "./tools";

/**
 * The account's tools in Firestore, mirroring IndexedDbToolRepository:
 *   users/{uid}/tools/{toolId}                      ToolRecord
 *   users/{uid}/tools/{toolId}/versions/{versionId} ToolVersionRecord
 * firestore.rules lets each user reach only their own subtree. Writes use batches rather than
 * transactions so they also work offline (Firestore queues them and syncs later).
 */
export class FirestoreToolRepository implements ToolRepository {
  constructor(private readonly db: Firestore, private readonly uid: string) {}

  #tools() {
    return collection(this.db, "users", this.uid, "tools");
  }
  #tool(id: string) {
    return doc(this.db, "users", this.uid, "tools", id);
  }
  #versions(toolId: string) {
    return collection(this.db, "users", this.uid, "tools", toolId, "versions");
  }

  async list() {
    const snapshot = await getDocs(query(this.#tools(), orderBy("updatedAt", "desc")));
    return snapshot.docs.map((d) => d.data() as ToolRecord);
  }

  async get(id: string) {
    const snapshot = await getDoc(this.#tool(id));
    return snapshot.exists() ? (snapshot.data() as ToolRecord) : null;
  }

  async versions(toolId: string) {
    const snapshot = await getDocs(query(this.#versions(toolId), orderBy("number")));
    return snapshot.docs.map((d) => d.data() as ToolVersionRecord);
  }

  async current(toolId: string) {
    const record = await this.get(toolId);
    if (!record) return null;
    const snapshot = await getDoc(doc(this.#versions(toolId), record.currentVersionId));
    return snapshot.exists() ? (snapshot.data() as ToolVersionRecord) : null;
  }

  async addVersion(input: NewVersion) {
    const id = input.tool.manifest.id;
    const existing = await this.get(id);
    const now = Date.now();
    const number = (existing?.versionCount ?? 0) + 1;
    const versionRef = doc(this.#versions(id));
    const tool = { ...input.tool, manifest: { ...input.tool.manifest, version: number } };
    const version: ToolVersionRecord = {
      id: versionRef.id, toolId: id, number, label: input.label.slice(0, 500), kind: input.kind, tool, createdAt: now,
      ...(input.usage ? { usage: input.usage } : {}),
    };
    const basedOn = existing?.basedOn ?? input.basedOn;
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
    };
    const batch = writeBatch(this.db);
    batch.set(versionRef, version);
    batch.set(this.#tool(id), record);
    await batch.commit();
    return { record, version };
  }

  async setCurrent(toolId: string, versionId: string) {
    const [record, version] = await Promise.all([this.get(toolId), getDoc(doc(this.#versions(toolId), versionId))]);
    if (!record || !version.exists()) throw new Error("Version not found.");
    const manifest = (version.data() as ToolVersionRecord).tool.manifest;
    const updated: ToolRecord = { ...record, currentVersionId: versionId, title: manifest.title, description: manifest.description, category: manifest.category, updatedAt: Date.now() };
    await updateDoc(this.#tool(toolId), { currentVersionId: versionId, title: manifest.title, description: manifest.description, category: manifest.category, updatedAt: updated.updatedAt });
    return updated;
  }

  async remove(toolId: string) {
    const versions = await getDocs(this.#versions(toolId));
    // Batches hold up to 500 writes.
    for (let i = 0; i < versions.docs.length; i += 450) {
      const batch = writeBatch(this.db);
      for (const v of versions.docs.slice(i, i + 450)) batch.delete(v.ref);
      await batch.commit();
    }
    await deleteDoc(this.#tool(toolId));
  }
}

/** What tools save with lab.save(), per account: users/{uid}/progress/{toolId}. */
export class FirestoreProgressRepository implements ProgressRepository {
  constructor(private readonly db: Firestore, private readonly uid: string) {}

  #ref(toolId: string) {
    return doc(this.db, "users", this.uid, "progress", toolId);
  }

  async load(toolId: string) {
    const snapshot = await getDoc(this.#ref(toolId));
    if (!snapshot.exists()) return null;
    try {
      return JSON.parse((snapshot.data() as { json: string }).json) as unknown;
    } catch {
      return null;
    }
  }

  async save(toolId: string, data: unknown) {
    // Stored as JSON text: Firestore can't hold nested arrays (like a drum pattern).
    await setDoc(this.#ref(toolId), { json: JSON.stringify(data), updatedAt: serverTimestamp() });
  }

  async clear(toolId: string) {
    await deleteDoc(this.#ref(toolId));
  }

  async list() {
    const snapshot = await getDocs(collection(this.db, "users", this.uid, "progress"));
    return snapshot.docs.flatMap((d) => {
      try {
        return [{ toolId: d.id, data: JSON.parse((d.data() as { json: string }).json) as unknown }];
      } catch {
        return [];
      }
    });
  }

  async clearAll() {
    const snapshot = await getDocs(collection(this.db, "users", this.uid, "progress"));
    for (let i = 0; i < snapshot.docs.length; i += 450) {
      const batch = writeBatch(this.db);
      for (const d of snapshot.docs.slice(i, i + 450)) batch.delete(d.ref);
      await batch.commit();
    }
  }
}

/** The account's lessons: users/{uid}/lessons/{lessonId}. */
export class FirestoreLessonRepository implements LessonRepository {
  constructor(private readonly db: Firestore, private readonly uid: string) {}

  #lessons() {
    return collection(this.db, "users", this.uid, "lessons");
  }

  async list() {
    return sortLessons((await getDocs(this.#lessons())).docs.map((d) => d.data() as LessonRecord));
  }

  async get(id: string) {
    const snapshot = await getDoc(doc(this.#lessons(), id));
    return snapshot.exists() ? (snapshot.data() as LessonRecord) : null;
  }

  async save(lesson: LessonRecord) {
    const saved = { ...lesson, ownerId: this.uid, updatedAt: Date.now() };
    await setDoc(doc(this.#lessons(), lesson.id), saved);
    return saved;
  }

  async remove(id: string) {
    await deleteDoc(doc(this.#lessons(), id));
  }
}
