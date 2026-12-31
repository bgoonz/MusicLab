/**
 * A signed-in person's practice progress (what tools write with lab.save), kept usable with no network
 * (docs/plans/mobile-offline.md).
 *
 * Firestore's `setDoc` only resolves once the server has the write, so offline a tool's save never
 * finished. This keeps a copy of each tool's progress on the device: a save lands there at once and is
 * sent to the account in the background, again when the connection comes back, and again at the next
 * start if the app was closed first. A save counts as sent only if nothing newer was saved meanwhile.
 * One that waited, or that began from a copy which may be out of date, is compared with the account first: when
 * another device has saved since this one last looked, the best of both is kept, with the settings of the later one.
 */
import { bestOfBoth, withLateSave } from "../account/move";
import { ProgressStoreError, type ProgressRepository } from "./progress";

/** The part of `Storage` this needs (localStorage in the app; a map in tests). */
export type KeyValueStore = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem" | "key" | "length"
>;

interface Entry {
  /** The progress itself; null after a clear. */
  data: unknown;
  /** What still has to reach the account, if anything. */
  pending: "save" | "clear" | null;
  /** When this copy was written (ms), so a slow send can't mark a newer save as sent. */
  at: number;
  /**
   * The account's copy as this device last read or sent it (`printOf`). Another one there is another device's. Not told
   * by the time: a save the connection held up reaches the server later than the ones made after it. Null: the account
   * couldn't be read, so whatever is there is news. Not set by versions before 30 December 2026: those go by the time.
   */
  seen?: string | null;
}

/** A short print of some progress, to tell two copies apart. */
function printOf(data: unknown): string {
  const text = JSON.stringify(data) ?? "";
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = (Math.imul(a, 33) ^ code) >>> 0;
    b = (Math.imul(b, 31) + code) >>> 0;
  }
  return `${text.length}.${a.toString(36)}.${b.toString(36)}`;
}

export interface OfflineProgressOptions {
  store?: KeyValueStore;
  /** How long to wait for the account before using the device's copy. */
  loadTimeoutMs?: number;
  now?: () => number;
}

const PREFIX = "practice-lab:offline-progress:";

/** A save sent later than this after it was made has waited, and another device may have saved since. */
const WAITED_MS = 10_000;
/** A tool left open this long since the account was last read or written looks again before it saves. */
const LOOK_AGAIN_MS = 5 * 60_000;

/** A saved setup is one thing: it is replaced whole, never joined. */
const isSetup = (toolId: string) => toolId.startsWith("setup:");

/** The account can't be reached, rather than refusing. */
const outOfReach = (error: unknown) =>
  offline() || (error as { code?: unknown } | null)?.code === "unavailable";

const offline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;

/**
 * localStorage in the app. Node's built-in localStorage throws when no file is configured
 * (the rules tests run there), and a private window can refuse it: a memory map then, so a
 * save still reaches the account.
 */
function storageOrMemory(): KeyValueStore {
  try {
    const store = globalThis.localStorage;
    if (!store) return new MemoryStore();
    void store.getItem("practice-lab:storage-probe");
    return store;
  } catch {
    return new MemoryStore();
  }
}

class MemoryStore implements KeyValueStore {
  readonly #map = new Map<string, string>();
  get length() {
    return this.#map.size;
  }
  getItem(key: string) {
    return this.#map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.#map.set(key, value);
  }
  removeItem(key: string) {
    this.#map.delete(key);
  }
  key(index: number) {
    return [...this.#map.keys()][index] ?? null;
  }
}

export class OfflineFirstProgressRepository implements ProgressRepository {
  readonly #remote: ProgressRepository;
  readonly #prefix: string;
  readonly #store: KeyValueStore;
  readonly #loadTimeoutMs: number;
  readonly #now: () => number;
  /** Sends in progress, so a flush doesn't send the same save twice at once. */
  readonly #sending = new Map<string, Promise<void>>();
  /** Saves the device's storage refused (full or blocked), held until the account has them. */
  readonly #unstored = new Map<string, Entry>();
  /** What another device had saved, for a tool open here that hasn't loaded it: its next saves keep the best of both. */
  readonly #others = new Map<string, unknown>();
  /** Tools opened here on the device's copy, as the account didn't answer: it may hold more. */
  readonly #unsure = new Set<string>();
  /** When the account was last read or written for a tool, by this page. */
  readonly #looked = new Map<string, number>();
  /** The device's copy as this page last read or wrote it: another one there is another tab's. */
  readonly #mine = new Map<string, string>();

  constructor(
    remote: ProgressRepository,
    scope: string,
    options: OfflineProgressOptions = {},
  ) {
    this.#remote = remote;
    this.#prefix = `${PREFIX}${scope}:`;
    this.#store = options.store ?? storageOrMemory();
    this.#loadTimeoutMs = options.loadTimeoutMs ?? 4_000;
    this.#now = options.now ?? Date.now;
  }

  #read(toolId: string): Entry | null {
    const held = this.#unstored.get(toolId);
    if (held) return held;
    const raw = this.#store.getItem(this.#prefix + toolId);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as Entry;
    } catch {
      return null;
    }
  }

  #write(toolId: string, entry: Entry) {
    try {
      this.#store.setItem(this.#prefix + toolId, JSON.stringify(entry));
      this.#unstored.delete(toolId);
    } catch {
      // Storage full or unavailable: a save is held here until the account has it (#deliver). One the
      // account already has needs no copy, and an older copy must not be sent over it later.
      if (entry.pending) this.#unstored.set(toolId, entry);
      else this.#drop(toolId);
    }
  }

  #drop(toolId: string) {
    this.#unstored.delete(toolId);
    try {
      this.#store.removeItem(this.#prefix + toolId);
    } catch {
      // Storage blocked: nothing was kept in it.
    }
  }

  #toolIds(): string[] {
    const ids = new Set(this.#unstored.keys());
    for (let i = 0; i < this.#store.length; i++) {
      const key = this.#store.key(i);
      if (key?.startsWith(this.#prefix))
        ids.add(key.slice(this.#prefix.length));
    }
    return [...ids];
  }

  async load(toolId: string): Promise<unknown | null> {
    let local = this.#read(toolId);
    // One that waited goes first, so the tool opens on what comes of it and another device's progress.
    if (local?.pending && this.#waited(local) && !offline()) {
      await withTimeout(this.#send(toolId), this.#loadTimeoutMs).catch(
        () => {},
      );
      local = this.#read(toolId);
    }
    if (local) this.#mine.set(toolId, printOf(local.data));
    // Not yet sent: the device's copy is the newest there is.
    if (local?.pending)
      return local.pending === "clear"
        ? null
        : this.#joined(toolId, local.data);
    this.#others.delete(toolId);
    const remote = this.#remote.load(toolId);
    const keep = (data: unknown, seen: string | null) => {
      if (this.#read(toolId)?.pending) return;
      this.#write(toolId, { data, pending: null, at: this.#now(), seen });
      this.#mine.set(toolId, printOf(data));
    };
    const answered = (data: unknown) => {
      keep(data, printOf(data));
      this.#unsure.delete(toolId);
      this.#looked.set(toolId, this.#now());
      return data;
    };
    // With no copy on the device there's nothing to fall back to, so wait for the account however long
    // it takes (Firestore answers from its own cache when offline).
    if (!local)
      try {
        return answered(await remote);
      } catch (error) {
        if (isSetup(toolId) || !outOfReach(error)) throw error;
        // The tool starts afresh, and what it saves is joined with what the account turns out to have.
        keep(null, null);
        return null;
      }
    try {
      return answered(await withTimeout(remote, this.#loadTimeoutMs));
    } catch {
      remote.catch(() => {});
      this.#unsure.add(toolId);
      return local.data;
    }
  }

  /**
   * When a save or clear was made: later than the one before it, even inside the same millisecond.
   * #sendNow tells "nothing newer was saved while I was sending" by this number, so two saves with
   * the same time used to let the first send put its older data back over the second.
   */
  #stamp(toolId: string): number {
    return Math.max(this.#now(), (this.#read(toolId)?.at ?? 0) + 1);
  }

  async save(toolId: string, given: unknown): Promise<void> {
    const before = this.#read(toolId);
    const mine = this.#mine.get(toolId);
    // Another tab of this browser saved since: this tool never saw it.
    if (
      mine !== undefined &&
      before &&
      before.data !== null &&
      printOf(before.data) !== mine
    )
      this.#others.set(toolId, before.data);
    const data = this.#joined(toolId, given);
    this.#mine.set(toolId, printOf(data));
    this.#write(toolId, {
      data,
      pending: "save",
      at: this.#stamp(toolId),
      seen: before?.seen,
    });
    await this.#deliver(toolId);
  }

  async clear(toolId: string): Promise<void> {
    this.#others.delete(toolId);
    this.#mine.set(toolId, printOf(null));
    this.#write(toolId, {
      data: null,
      pending: "clear",
      at: this.#stamp(toolId),
      seen: this.#read(toolId)?.seen,
    });
    await this.#deliver(toolId);
  }

  /**
   * Send what was just written: in the background when the device holds it. When the device's storage
   * refused it, the save is done only once the account has it, and fails when that doesn't happen soon,
   * so nobody (a move from the guest's data) takes it for kept and deletes the original.
   */
  async #deliver(toolId: string): Promise<void> {
    const sent = this.#send(toolId);
    if (!this.#unstored.has(toolId)) return;
    await withTimeout(sent, this.#loadTimeoutMs).catch(() => {});
    if (this.#unstored.has(toolId)) throw new ProgressStoreError();
  }

  async list({ whole = false } = {}): Promise<
    { toolId: string; data: unknown }[]
  > {
    const pending = new Map<string, Entry>();
    for (const toolId of this.#toolIds()) {
      const entry = this.#read(toolId);
      if (entry?.pending) pending.set(toolId, entry);
    }
    let remote: { toolId: string; data: unknown }[];
    try {
      const all = this.#remote.list();
      remote = await (whole ? all : withTimeout(all, this.#loadTimeoutMs));
    } catch (error) {
      if (whole) throw error;
      const local = this.#toolIds().flatMap((toolId) => {
        const entry = this.#read(toolId);
        return entry && entry.data !== null
          ? [{ toolId, data: entry.data }]
          : [];
      });
      if (local.length === 0) throw error;
      return local;
    }
    const merged = new Map(remote.map((item) => [item.toolId, item.data]));
    for (const [toolId, entry] of pending) {
      if (entry.pending === "clear") merged.delete(toolId);
      else merged.set(toolId, entry.data);
    }
    return [...merged].map(([toolId, data]) => ({ toolId, data }));
  }

  async clearAll(): Promise<void> {
    this.#unstored.clear();
    this.#others.clear();
    this.#mine.clear();
    for (const toolId of this.#toolIds())
      this.#store.removeItem(this.#prefix + toolId);
    await this.#remote.clearAll();
  }

  /** Sends every save the account doesn't have yet. Safe to call often. */
  async flush(): Promise<void> {
    await Promise.all(
      this.#toolIds()
        .filter((toolId) => this.#read(toolId)?.pending)
        .map((toolId) => this.#send(toolId)),
    );
  }

  /** How many saves are waiting for the connection. */
  pendingCount(): number {
    return this.#toolIds().filter((toolId) => this.#read(toolId)?.pending)
      .length;
  }

  #send(toolId: string): Promise<void> {
    const running = this.#sending.get(toolId);
    // A newer save waits for the send in progress, then goes itself.
    const next = (running ?? Promise.resolve()).then(() =>
      this.#sendNow(toolId),
    );
    const tracked = next.finally(() => {
      if (this.#sending.get(toolId) === tracked) this.#sending.delete(toolId);
    });
    this.#sending.set(toolId, tracked);
    return tracked;
  }

  /** Whether another device may have saved what this save doesn't know. */
  #mustLook(toolId: string, entry: Entry): boolean {
    const looked = this.#looked.get(toolId);
    return (
      this.#waited(entry) ||
      (Boolean(this.#remote.loadDated) &&
        (entry.seen === null ||
          this.#unsure.has(toolId) ||
          (looked !== undefined && this.#now() - looked > LOOK_AGAIN_MS)))
    );
  }

  #waited(entry: Entry): boolean {
    return (
      Boolean(this.#remote.loadDated) && this.#now() - entry.at > WAITED_MS
    );
  }

  async #sendNow(toolId: string): Promise<void> {
    const entry = this.#read(toolId);
    // Offline it waits here, not in Firestore's own queue, which would write it over anything newer.
    if (!entry?.pending || offline()) return;
    let data = entry.data;
    try {
      const there = this.#mustLook(toolId, entry)
        ? await this.#remote.loadDated!(toolId)
        : null;
      const seen = this.#read(toolId)?.seen;
      const later = there !== null && there.at > entry.at;
      const elsewhere =
        there !== null &&
        (seen === undefined ? later : printOf(there.data) !== seen);
      const newer = later && elsewhere;
      if (entry.pending === "save") {
        if (elsewhere) this.#others.set(toolId, there.data);
        data = newer
          ? withLateSave(entry.data, there.data, toolId)
          : this.#joined(toolId, data);
        // Noted before it goes: the answer may never come, though the account gets it.
        const now = this.#read(toolId);
        if (now) this.#write(toolId, { ...now, seen: printOf(data) });
        await this.#remote.save(toolId, data);
        this.#unsure.delete(toolId);
        this.#looked.set(toolId, this.#now());
      } else if (!newer) await this.#remote.clear(toolId);
    } catch {
      return; // Still pending: the next flush tries again.
    }
    const now = this.#read(toolId);
    if (!now || now.at !== entry.at || now.pending !== entry.pending) return;
    if (entry.pending === "clear") this.#drop(toolId);
    else {
      this.#write(toolId, { ...now, data, pending: null });
      if (this.#mine.has(toolId)) this.#mine.set(toolId, printOf(data));
    }
  }

  /** A save from a tool that opened before another device's progress was found: the best of both, its own settings. */
  #joined(toolId: string, data: unknown): unknown {
    if (!this.#others.has(toolId) || isSetup(toolId)) return data;
    return bestOfBoth(this.#others.get(toolId), data, toolId, true);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

/**
 * F-5 (Bryan, 16 December 2026): the device's copies of an account's progress go when it signs out
 * (`all` false: only what the account already has; a save still waiting for the connection stays, and
 * is sent the next time this account signs in here) or is deleted (`all` true). Returns how many went.
 */
export function forgetAccountProgress(
  scope: string,
  all: boolean,
  store: KeyValueStore = storageOrMemory(),
): number {
  const prefix = `${PREFIX}${scope}:`;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  let removed = 0;
  for (const key of keys) {
    let pending = false;
    try {
      pending = Boolean(
        (JSON.parse(store.getItem(key) ?? "null") as Entry | null)?.pending,
      );
    } catch {
      pending = false;
    }
    if (all || !pending) {
      store.removeItem(key);
      removed += 1;
    }
  }
  if (all) byScope.delete(scope);
  return removed;
}

/** One per account, so every page shares the same queue, and one listener sends them when back online. */
const byScope = new Map<string, OfflineFirstProgressRepository>();
let listening = false;

export function offlineFirstProgress(
  remote: ProgressRepository,
  scope: string,
): OfflineFirstProgressRepository {
  let repository = byScope.get(scope);
  if (!repository) {
    repository = new OfflineFirstProgressRepository(remote, scope);
    byScope.set(scope, repository);
  }
  // Saves left from the last time the app was open, or from before this account signed out here.
  void repository.flush();
  if (!listening && typeof window !== "undefined") {
    listening = true;
    window.addEventListener("online", () => {
      for (const each of byScope.values()) void each.flush();
    });
  }
  return repository;
}
