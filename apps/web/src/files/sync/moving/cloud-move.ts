import { uniqueName } from "../../layout";
import { partKey, samePath } from "../../store";
import {
  CloudError,
  atPlace,
  everyChange,
  placeKey,
  reasonOf,
  safePlace,
  type CloudFile,
  type CloudReason,
  type CloudService,
  type Place,
  type Upload,
} from "../clouds/cloud-service";
import {
  isCopied,
  newMove,
  placeOf,
  versionOf,
  type CopyProblem,
  type MoveInfo,
  type MovePhase,
  type MoveRecord,
  type MoveRecords,
} from "./move-records";
import { MANY_DELETES } from "../sync-engine";
import { LockTimeout, type Locks } from "../sync-locks";

/**
 * Copies everything My files has in one service to the other, through this device
 * (docs/plans/product/move-between-clouds.md#how-one-file-is-copied-safely). It works from the records (move-records.ts), so
 * one that was cut off anywhere is simply done again. What must stay true:
 *
 * - Copying only reads the originals. Only `remove`, after a press of its own, puts them in the first service's trash.
 * - A file counts as copied only once the second service gives the checksum that these bytes have to have there.
 * - A file of theirs at the second service is never overwritten, moved or put in the trash: only a copy this move made,
 *   and only while it is exactly as it was made.
 */

/** Bigger files are left out, and listed: a browser holds a whole one in memory on its way. */
export const BIGGEST_BYTES = 500 * 1024 * 1024;
/** One browser tab copies at a time. */
export const MOVE_LOCK = "practice-lab-files-move";
const LOCK_WAIT_MS = 500;
/** A file that fails is tried once more, and then listed. */
const TRIES = 2;
/** New names tried for a file when others there keep taking the one it was to have. */
const NAMES = 5;
/** Its trash was asked for, and the answer never came: only `remove` can tell what became of it. */
const isUnsure = (record: MoveRecord) =>
  record.going === true && !record.removed && !record.stays;

/** How often our server is asked, while removing, whether the second service is still the one in use. */
const ASK_USE_MS = 60_000;
/** How long Stop waits for the original that is just going: cut off between its requests, it would be left half removed. */
const LAST_ONE_MS = 5_000;
/** Waits after which Drive is asked again for the checksum of what it was just sent. */
const HASH_WAITS_MS = [1_000, 3_000, 10_000];
const WAIT_FIRST_MS = 2_000;
const WAIT_MOST_MS = 60_000;
/** However long the service says; then it is asked again. */
const WAIT_LONGEST_MS = 15 * 60_000;
/** Something unexpected, this often in a row, ends it. */
const ERRORS_MOST = 3;

export type Side = "from" | "to";

export interface FailedCopy {
  name: string;
  path: readonly string[];
  size: number;
  problem: CopyProblem;
}

export interface MoveStatus {
  state:
    | "idle"
    /** Counting what there is. */
    | "looking"
    | "copying"
    | "paused"
    /** It goes on by itself. */
    | "offline"
    /** No room at the second service. */
    | "full"
    /** The permission of one of the two is gone (`side`). */
    | "signed-out"
    /** Another tab of this browser is copying. */
    | "elsewhere"
    /** Everything that can be is there. */
    | "copied"
    /** Putting the originals in the trash. */
    | "removing"
    /** That is done. */
    | "removed"
    /** It stopped, because the second service isn't the one in use any more. */
    | "not-in-use"
    | "error";
  side: Side | null;
  /** What there is to copy, and how much of it is there, checked. */
  files: number;
  bytes: number;
  done: number;
  doneBytes: number;
  /** Copies that got another name, because a file there had theirs. */
  renamed: number;
  failed: readonly FailedCopy[];
  /** Once the second service is in use: originals that can go, that went, and that stay because one of the two changed. */
  originals: number;
  removed: number;
  stayed: number;
}

export interface MoveOptions {
  from: CloudService;
  to: CloudService;
  records: MoveRecords;
  /** Which move this is, for one that has no records yet. */
  move: Omit<MoveInfo, "phase" | "cursor">;
  locks: Locks;
  /** Waits, unless `signal` aborts or `goOn()` is called first. */
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
}

/** Which of the two services threw. */
class SideError extends Error {
  constructor(
    readonly side: Side,
    override readonly cause: unknown,
  ) {
    super(String(cause));
  }
}
/** This browser couldn't note how far it is: going on could make doubles. */
class NoteError extends Error {}
/** The bytes couldn't be proved to be the file's. */
class Unverified extends Error {}

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const end = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", end);
      resolve();
    };
    const timer = setTimeout(end, ms);
    signal.addEventListener("abort", end);
  });

export class CloudMove {
  readonly #options: MoveOptions;
  readonly #listeners = new Set<() => void>();
  /** The records by the original's id, as they are in the database. */
  #all = new Map<string, MoveRecord>();
  /** What is at the second service, by id. */
  #there = new Map<string, CloudFile>();
  #info: MoveInfo;
  /** Of an earlier go with late files: not counted in this one. */
  #before = new Set<string>();
  #stop = new AbortController();
  #running: Promise<void> | null = null;
  /** Ends a wait early. */
  #wake = new AbortController();
  /** Goes up with every file that got further: then a wait starts short again. */
  #steps = 0;
  #status: MoveStatus = {
    state: "idle",
    side: null,
    files: 0,
    bytes: 0,
    done: 0,
    doneBytes: 0,
    renamed: 0,
    failed: [],
    originals: 0,
    removed: 0,
    stayed: 0,
  };

  constructor(options: MoveOptions) {
    this.#options = options;
    this.#info = { ...options.move, phase: "stopped", cursor: null };
  }

  get phase(): MovePhase {
    return this.#info.phase;
  }

  get status(): MoveStatus {
    return this.#status;
  }

  onStatus(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #set(change: Partial<MoveStatus>) {
    this.#status = { ...this.#status, ...change };
    for (const listener of [...this.#listeners]) listener();
  }

  /** Reads how far it was, without asking either service. */
  async open(): Promise<void> {
    await this.#load();
    this.#count();
  }

  /** The musician decided something, or all of it is done. */
  enter(phase: MovePhase): Promise<void> {
    return this.#exclusive(async () => {
      await this.#load();
      await this.#save([], [], { phase });
      this.#before.clear();
      this.#count();
      this.#set({ state: "idle" });
    });
  }

  /** What there is to copy now. Copies nothing. */
  look(): Promise<void> {
    return this.#exclusive(async () => {
      this.#set({ state: "looking", side: null });
      await this.#load();
      await this.#hear();
      this.#count();
      this.#set({ state: "idle" });
    });
  }

  /**
   * Copies until a look at the first service finds nothing more to do, or something needs the musician. Never throws:
   * see `status`.
   */
  run(): Promise<void> {
    return this.#exclusive(() => this.#copyAll());
  }

  /** Stops where it is. `run` goes on from there. */
  async pause(): Promise<void> {
    this.#stop.abort();
    await this.#running;
  }

  /** The connection is back: doesn't wait any longer. */
  goOn() {
    this.#wake.abort();
  }

  /** The files that couldn't be copied may be tried again. */
  async forgive(): Promise<void> {
    await this.#exclusive(async () => {
      await this.#load();
      await this.#save(
        [...this.#all.values()]
          .filter(({ tries, problem }) => tries && problem !== "large")
          .map((record) => ({ ...record, tries: 0, problem: null })),
      );
      this.#count();
    });
  }

  /**
   * How many files came into the first service, or changed there, since the second one is in use. One that the second
   * already seems to have, because the device it is from changed over since, isn't counted.
   */
  async late(): Promise<number> {
    await this.#exclusive(async () => {
      await this.#load();
      await this.#hear();
      const late = this.#toCopy();
      if (late.length) {
        await this.#lookThere();
        const there = new Map(
          [...this.#there.values()].map((file) => [placeKey(file), file]),
        );
        await this.#save(
          late.flatMap((record) => {
            const file =
              record.place && there.get(placeKey(safePlace(record.place)));
            const alike =
              file &&
              file.size === record.from.size &&
              // Dropbox keeps whole seconds.
              Math.abs(file.modified - record.from.modified) < 1_000;
            return alike ? [{ ...record, late: false }] : [];
          }),
        );
      }
      this.#count();
    });
    return this.#toCopy().length;
  }

  /**
   * Puts the originals in the first service's trash, never further: each one only if it is still the version that was
   * copied, and the second service, asked just before, still has the copy with the checksum noted then. Any doubt, and it
   * stays. `inUse` asks our server whether the second service is the one in use; it throws when that can't be said.
   */
  remove(inUse: () => Promise<boolean>): Promise<void> {
    return this.#exclusive(async () => {
      await this.#load();
      if (!this.#inUse) return;
      this.#set({ state: "removing", side: null });
      // Changed at the first service since: that version is only there.
      await this.#save(
        [...this.#all.values()]
          .filter((record) => record.late && record.copy && !isCopied(record))
          .map((record) => ({ ...record, stays: true })),
        [],
        { phase: "removing" },
      );
      this.#count();
      let asked = -Infinity;
      const refused = new Set<string>();
      await this.#persist(async () => {
        this.#set({ state: "removing", side: null });
        for (const record of this.#originals()) {
          if (refused.has(record.key)) continue;
          if (performance.now() - asked > ASK_USE_MS) {
            if (!(await inUse())) return this.#set({ state: "not-in-use" });
            asked = performance.now();
          }
          this.#stop.signal.throwIfAborted();
          try {
            await this.#removeOne(record);
            this.#steps += 1;
          } catch (error) {
            if (this.#stops(error)) throw error;
            refused.add(record.key);
          }
          this.#count();
        }
        if (this.#originals().length)
          return this.#set({ state: "error", side: "from" });
        await this.#save([], [], { phase: "done" });
        this.#set({ state: "removed" });
      });
    });
  }

  /** The originals that may go: copied before the second service was in use, and checked. Late ones never. */
  #originals(): MoveRecord[] {
    return [...this.#all.values()].filter(
      (record) =>
        isCopied(record) &&
        !record.late &&
        !record.removed &&
        !record.stays &&
        !record.gone,
    );
  }

  async #removeOne(record: MoveRecord): Promise<void> {
    const { key, copy } = record;
    const original = await this.#ask("from", (from, signal) =>
      from.look(key, signal),
    );
    const kept = async (work: Promise<void>) => {
      try {
        await work;
        return false;
      } catch (error) {
        if (error instanceof SideError && reasonOf(error.cause) === "changed")
          return true;
        throw error;
      }
    };
    let stays: boolean;
    if (!original)
      // Deleted by them, or by a try whose answer was lost: new bytes may have gone with it in that moment.
      stays =
        record.going === true &&
        (await kept(
          this.#ask("from", async (from, signal) =>
            from.settle?.(key, copy!.of, signal),
          ),
        ));
    else if (original.rev !== copy!.of || !(await this.#isThere(record)))
      stays = true;
    else {
      await this.#change(key, { going: true });
      stays = await kept(
        this.#whole((signal) =>
          this.#ask("from", (from) => from.trash(key, original.rev, signal)),
        ),
      );
    }
    await this.#change(key, stays ? { stays: true } : { removed: true });
  }

  /** Stop lets this one finish, for a moment: it is more than one request. */
  async #whole(work: (signal: AbortSignal) => Promise<void>): Promise<void> {
    const { signal } = this.#stop;
    signal.throwIfAborted();
    const late = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      timer = setTimeout(() => late.abort(), LAST_ONE_MS);
    };
    signal.addEventListener("abort", stop);
    try {
      await work(late.signal);
    } finally {
      signal.removeEventListener("abort", stop);
      clearTimeout(timer);
    }
  }

  /** The second service has these bytes now: in the copy, or in a file that took its place there. */
  async #isThere({ copy }: MoveRecord): Promise<boolean> {
    const look = (id: string) =>
      this.#ask("to", (to, signal) => to.look(id, signal));
    const there = await look(copy!.id);
    if (there) return there.hash === copy!.hash;
    const { place } = copy!;
    if (!place) return false;
    await this.#lookThere();
    const other = [...this.#there.values()].find(
      (file) => file.hash === copy!.hash && atPlace(file, place),
    );
    return Boolean(other && (await look(other.id))?.hash === copy!.hash);
  }

  /** One thing at a time, in this tab and in the browser. */
  #exclusive(work: () => Promise<void>): Promise<void> {
    if (this.#running) return this.#running.then(() => this.#exclusive(work));
    this.#stop = new AbortController();
    this.#running = this.#options.locks
      .hold(MOVE_LOCK, work, LOCK_WAIT_MS)
      .catch((error: unknown) => {
        if (error instanceof LockTimeout) this.#set({ state: "elsewhere" });
        else this.#fail(error);
      })
      .finally(() => {
        this.#running = null;
      });
    return this.#running;
  }

  /** Something that ends it, in words for the page. */
  #fail(error: unknown) {
    if (this.#stop.signal.aborted)
      return this.#set({ state: "paused", side: null });
    const side = error instanceof SideError ? error.side : null;
    const reason = reasonOf(error instanceof SideError ? error.cause : error);
    const state =
      reason === "offline" || reason === "signed-out" || reason === "full"
        ? reason
        : "error";
    if (state === "error")
      console.warn("My files couldn't go on copying", error);
    this.#set({ state, side });
  }

  async #copyAll(): Promise<void> {
    this.#set({ state: "copying", side: null });
    await this.#load();
    this.#before = new Set(
      [...this.#all.values()]
        .filter((record) => this.#inUse && isCopied(record))
        .map(({ key }) => key),
    );
    this.#count();
    await this.#persist(async () => {
      let more = true;
      while (more) {
        await this.#hear();
        await this.#lookThere();
        this.#set({ state: "copying" });
        this.#count();
        more = await this.#pass();
      }
      if (this.#info.phase === "copying")
        await this.#save([], [], { phase: "copied" });
      this.#set({ state: "copied" });
    });
  }

  /** Does it again, after a wait, for what passes by itself. Anything else ends it, in `status`. */
  async #persist(work: () => Promise<void>): Promise<void> {
    let waits = 0;
    let errors = 0;
    for (let steps = this.#steps; ; ) {
      try {
        return await work();
      } catch (error) {
        const { signal } = this.#stop;
        const cause = error instanceof SideError ? error.cause : error;
        const reason = reasonOf(cause);
        if (this.#steps !== steps) waits = errors = 0;
        steps = this.#steps;
        const ends =
          signal.aborted ||
          error instanceof NoteError ||
          reason === "signed-out" ||
          reason === "full" ||
          (reason !== "offline" &&
            reason !== "busy" &&
            ++errors >= ERRORS_MOST);
        if (ends) return this.#fail(error);
        if (reason === "offline") this.#set({ state: "offline" });
        const asked = cause instanceof CloudError ? cause.retryAfterMs : null;
        await this.#wait(
          asked
            ? Math.min(asked, WAIT_LONGEST_MS)
            : Math.min(WAIT_MOST_MS, WAIT_FIRST_MS * 2 ** waits),
        );
        waits += 1;
        if (signal.aborted) return this.#fail(error);
      }
    }
  }

  async #wait(ms: number): Promise<void> {
    this.#wake = new AbortController();
    const either = new AbortController();
    const end = () => either.abort();
    this.#stop.signal.addEventListener("abort", end);
    this.#wake.signal.addEventListener("abort", end);
    if (this.#stop.signal.aborted) end();
    await (this.#options.wait ?? pause)(ms, either.signal);
    this.#stop.signal.removeEventListener("abort", end);
  }

  async #ask<T>(
    side: Side,
    work: (service: CloudService, signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    try {
      return await work(this.#options[side], this.#stop.signal);
    } catch (error) {
      throw error instanceof NoteError ? error : new SideError(side, error);
    }
  }

  // The records.

  async #load() {
    const { records } = this.#options;
    this.#info = (await records.info()) ?? this.#info;
    this.#all = new Map(
      (await records.all()).map((record) => [record.key, record]),
    );
  }

  async #save(
    put: readonly MoveRecord[],
    drop: readonly string[] = [],
    about?: Partial<Pick<MoveInfo, "phase" | "cursor">>,
  ) {
    const info = about && { ...this.#info, ...about };
    try {
      await this.#options.records.write({
        put,
        drop,
        ...(info ? { info } : {}),
      });
    } catch (error) {
      throw new NoteError(`Couldn't note how far the copying is: ${error}`);
    }
    if (info) this.#info = info;
    for (const record of put) this.#all.set(record.key, record);
    for (const key of drop) this.#all.delete(key);
  }

  async #change(key: string, change: Partial<MoveRecord>): Promise<MoveRecord> {
    const next = { ...this.#all.get(key)!, ...change };
    await this.#save([next]);
    return next;
  }

  /** The second service is in use: what the musician does there is theirs, and only new files are of interest here. */
  get #inUse() {
    return !["copying", "stopped", "copied"].includes(this.#info.phase);
  }
  /** Renames, deletes and copies that went are followed only while the second service isn't in use. */
  get #follows() {
    return this.#info.phase === "copying";
  }

  /** What still has to be copied, small files first: should the room run out, most are across. */
  #toCopy(): MoveRecord[] {
    return [...this.#all.values()]
      .filter(
        (record) =>
          !record.gone &&
          !record.removed &&
          !isCopied(record) &&
          record.problem !== "large" &&
          record.tries < TRIES &&
          (record.late || !this.#inUse),
      )
      .sort((a, b) => a.from.size - b.from.size);
  }

  #count(sending = 0) {
    const status = {
      files: 0,
      bytes: 0,
      done: 0,
      doneBytes: Math.floor(sending),
      renamed: 0,
      failed: [] as FailedCopy[],
      originals: this.#inUse ? this.#originals().length : 0,
      removed: 0,
      stayed: 0,
    };
    for (const record of this.#all.values()) {
      if (record.removed) status.removed += 1;
      else if (record.stays) status.stayed += 1;
      if (record.gone || record.removed) continue;
      if (this.#inUse && (!record.late || this.#before.has(record.key)))
        continue;
      const { size } = record.from;
      status.files += 1;
      status.bytes += size;
      if (isCopied(record)) {
        status.done += 1;
        status.doneBytes += size;
        if (record.copy!.renamed) status.renamed += 1;
      } else if (record.problem && record.tries >= TRIES)
        status.failed.push({
          name: record.place?.name ?? "",
          path: record.place?.path ?? [],
          size,
          problem: record.problem,
        });
    }
    this.#set(status);
  }

  // What there is.

  /** What changed at the first service since the last look. */
  async #hear() {
    const { latest, cursor, whole } = await this.#ask("from", (from, signal) =>
      everyChange(from, this.#info.cursor, signal),
    );
    const put: MoveRecord[] = [];
    const drop: string[] = [];
    for (const change of latest.values()) {
      if (change.type === "gone") {
        const record = this.#all.get(change.id);
        if (!record || record.removed || isUnsure(record)) continue;
        // Out of reach isn't deleted: its copy stays.
        const follows = !this.#inUse && this.#info.phase !== "copied";
        if (change.trashed && record.copy && follows)
          put.push({ ...record, gone: true });
        else drop.push(change.id);
        continue;
      }
      const { file } = change;
      const record = this.#all.get(file.id);
      if (!record) {
        put.push(this.#fits(newMove(file, this.#inUse)));
        continue;
      }
      const same = file.rev === record.from.rev;
      if (
        same &&
        !record.gone &&
        !record.removed &&
        record.place &&
        atPlace(record.place, file)
      )
        continue;
      put.push(
        this.#fits({
          ...record,
          from: versionOf(file),
          place: placeOf(file),
          gone: false,
          // Taken out of the trash again: they want it there.
          removed: false,
          stays: record.stays || record.removed,
          ...(same
            ? {}
            : { tries: 0, problem: null, late: record.late || this.#inUse }),
        }),
      );
    }
    // A full list has no "gone": what it leaves out is out of reach.
    if (whole)
      for (const record of this.#all.values())
        if (!latest.has(record.key) && !record.removed && !isUnsure(record))
          drop.push(record.key);
    await this.#save(put, drop, { cursor });
  }

  #fits(record: MoveRecord): MoveRecord {
    return record.from.size > BIGGEST_BYTES
      ? { ...record, problem: "large", tries: TRIES }
      : record;
  }

  async #lookThere() {
    const { latest } = await this.#ask("to", (to, signal) =>
      everyChange(to, null, signal),
    );
    this.#there.clear();
    for (const change of latest.values())
      if (change.type === "file") this.#there.set(change.file.id, change.file);
  }

  // One time through what is to do. True when there was something: then it is looked at once more.

  async #pass(): Promise<boolean> {
    let did = false;
    if (this.#follows) {
      did = await this.#followDeletes();
      for (const record of [...this.#all.values()])
        if (record.copy && !record.gone && (await this.#followCopy(record)))
          did = true;
    }
    for (const { key } of this.#toCopy()) {
      did = true;
      await this.#attempt(key);
    }
    return did;
  }

  /** What was deleted at the first service while copying goes at the second too: our own copies, to the trash. */
  async #followDeletes(): Promise<boolean> {
    const all = [...this.#all.values()];
    const gone = all.filter((record) => record.gone);
    const copied = all.filter((record) => record.copy).length;
    // As when syncing: many at once may be a mistake.
    const many = gone.length >= MANY_DELETES && gone.length > copied / 2;
    for (const { key, copy } of gone) {
      if (copy?.made && !many)
        await this.#leniently(async () => {
          const there = await this.#untouched(copy);
          // One they moved is theirs.
          if (!there || !isAt(there, copy.place)) return;
          await this.#ask("to", (to, signal) =>
            to.trash(there.id, there.rev, signal),
          );
          this.#there.delete(there.id);
        });
      await this.#save([], [key]);
    }
    return gone.length > 0;
  }

  /** The copy as we made it, or null when it isn't any more. */
  async #untouched(copy: MoveRecord["copy"]): Promise<CloudFile | null> {
    if (!copy?.made) return null;
    const there = await this.#ask("to", (to, signal) =>
      to.look(copy.id, signal),
    );
    return there && there.hash === copy.hash ? there : null;
  }

  /** Something nice to have: when the service says no, it stays as it is. Not for what stops everything. */
  async #leniently(work: () => Promise<void>) {
    try {
      await work();
    } catch (error) {
      if (this.#stops(error)) throw error;
    }
  }

  /** Whether an error is of more than this one file. */
  #stops(error: unknown): boolean {
    if (this.#stop.signal.aborted || error instanceof NoteError) return true;
    if (!(error instanceof SideError)) return !(error instanceof Unverified);
    return (
      ["offline", "signed-out", "busy", "full"] as CloudReason[]
    ).includes(reasonOf(error.cause));
  }

  /** A copy that went is made again; one whose original has a new name or folder gets that too. */
  async #followCopy(record: MoveRecord): Promise<boolean> {
    const copy = record.copy!;
    if (!this.#there.has(copy.id)) {
      const there = await this.#ask("to", (to, signal) =>
        to.look(copy.id, signal),
      );
      if (!there) {
        await this.#change(record.key, { copy: null, tries: 0 });
        return true;
      }
      this.#there.set(there.id, there);
    }
    if (!record.place || !copy.from || atPlace(copy.from, record.place))
      return false;
    const place = record.place;
    await this.#leniently(async () => {
      const there = await this.#untouched(copy);
      const wanted = safePlace(place);
      // They moved it there themselves, or it needs no new name. Dropbox may give a folder's name in another case.
      if (!there || !isAt(there, copy.place)) return;
      if (placeKey(there) === placeKey(wanted) && there.name === wanted.name)
        return;
      for (let go = 0; go < NAMES; go++) {
        const to = this.#free(wanted, there.id);
        try {
          const moved = await this.#ask("to", (service, signal) =>
            service.relocate(there.id, to, signal),
          );
          this.#there.set(moved.id, moved);
          await this.#change(record.key, {
            copy: {
              ...copy,
              place: placeOf(moved),
              from: place,
              renamed: to.name !== wanted.name,
            },
          });
          return;
        } catch (error) {
          if (!isTaken(error)) throw error;
          await this.#lookThere();
        }
      }
    });
    const now = this.#all.get(record.key)!;
    if (now.copy && !(now.copy.from && atPlace(now.copy.from, place)))
      await this.#change(record.key, { copy: { ...now.copy, from: place } });
    return true;
  }

  /** `wanted`, with the first free name in that folder. `own`: the file that is to get it. */
  #free(wanted: Place, own?: string): Place {
    const { path } = wanted;
    const taken: string[] = [];
    for (const file of this.#there.values()) {
      if (file.id !== own && samePath(file.path, path)) taken.push(file.name);
      // A folder has its name too.
      if (
        file.path.length > path.length &&
        samePath(file.path.slice(0, path.length), path)
      )
        taken.push(file.path[path.length]!);
    }
    return { path, name: uniqueName(wanted.name, taken) };
  }

  /** Copies one file; what goes wrong with this one only is noted, and the others go on. */
  async #attempt(key: string) {
    try {
      await this.#copy(key);
      this.#steps += 1;
    } catch (error) {
      if (this.#stops(error)) throw error;
      const record = this.#all.get(key)!;
      const next: MoveRecord = {
        ...record,
        tries: record.tries + 1,
        problem: error instanceof Unverified ? "unverified" : "refused",
      };
      // Gone, and the list of changes may not say so: one deleted while Dropbox was listed is missed. So all is listed again.
      const missing =
        error instanceof SideError &&
        error.side === "from" &&
        reasonOf(error.cause) === "missing";
      await this.#save([next], [], missing ? { cursor: null } : undefined);
    }
    this.#count();
  }

  async #copy(key: string) {
    const now = await this.#ask("from", (from, signal) =>
      from.look(key, signal),
    );
    // Gone meanwhile.
    if (!now) throw new SideError("from", new CloudError("missing"));
    let record = this.#all.get(key)!;
    // The same place but for the case of a folder, which the list knows better.
    const moved = !record.place || placeKey(record.place) !== placeKey(now);
    const place = moved ? placeOf(now) : { ...record.place!, name: now.name };
    if (now.rev !== record.from.rev || moved) {
      record = this.#fits({ ...record, from: versionOf(now), place });
      await this.#save([record]);
      if (record.problem === "large") return;
    }
    if (record.sending) record = await this.#settleSending(record);
    if (isCopied(record)) return;

    const blob = await this.#ask("from", (from, signal) =>
      from.read(now, signal),
    );
    const { from, to } = this.#options;
    if (
      blob.size !== now.size ||
      now.hash === null ||
      (await sumOf(from, blob)) !== now.hash
    )
      throw new Unverified();
    const hash = await sumOf(to, blob);
    if (record.copy && (await this.#renew(record, now, blob, hash))) return;

    const wanted = safePlace(place);
    const same = this.#sameThere(wanted, hash, blob.size);
    if (same) {
      await this.#copied(key, now, same, hash, {
        made: false,
        renamed: placeKey(same) !== placeKey(wanted),
      });
      return;
    }
    await this.#send(key, now, wanted, blob, hash);
  }

  /** An upload whose answer never came: it may have arrived. */
  async #settleSending(record: MoveRecord): Promise<MoveRecord> {
    const { key, copy, from } = record;
    const { token, hash, of, place } = record.sending!;
    const there = await this.#ask("to", async (to, signal) =>
      token !== null
        ? to.created(token, signal)
        : copy && to.look(copy.id, signal),
    );
    if (there?.hash === hash) {
      this.#there.set(there.id, there);
      // Sent before its original got a new name or folder: then that is still to be followed.
      const wanted = record.place && safePlace(record.place);
      const fits =
        wanted &&
        samePath(place.path, wanted.path) &&
        (partKey(place.name) === partKey(wanted.name) ||
          isNumbered(place.name, wanted.name));
      return this.#change(key, {
        sending: null,
        copy: {
          id: there.id,
          hash,
          size: there.size,
          of,
          made: true,
          renamed: wanted !== null && place.name !== wanted.name,
          place,
          from: fits ? record.place : place,
        },
      });
    }
    // It goes on where it was only with the same version. One that is there with other bytes is theirs by now, unless
    // it has no checksum yet.
    const theirs = token !== null && there !== null && there.hash !== null;
    return of === from.rev && !theirs
      ? record
      : this.#change(key, { sending: null });
  }

  /**
   * The original changed after it was copied. The copy gets the new bytes if it is still as it was made. Else it stays,
   * and false says that the new version needs a file of its own.
   */
  async #renew(
    record: MoveRecord,
    now: CloudFile,
    blob: Blob,
    hash: string,
  ): Promise<boolean> {
    const copy = record.copy!;
    const there = await this.#untouched(copy);
    if (!there) {
      // It may have these bytes all the same: changed at both ends alike.
      await this.#change(record.key, { copy: null, sending: null });
      return false;
    }
    if (copy.hash === hash) {
      await this.#change(record.key, {
        copy: { ...copy, of: now.rev },
        sending: null,
      });
      return true;
    }
    const session =
      record.sending?.token === null && record.sending.hash === hash
        ? record.sending.session
        : null;
    await this.#change(record.key, {
      sending: {
        token: null,
        session,
        hash,
        of: now.rev,
        place: placeOf(there),
      },
    });
    let sent: CloudFile;
    try {
      sent = await this.#ask("to", (to) =>
        to.update(
          there.id,
          there.rev,
          this.#upload(record.key, there, now, blob, session),
        ),
      );
    } catch (error) {
      const reason =
        error instanceof SideError ? reasonOf(error.cause) : "failed";
      if (reason !== "changed" && reason !== "missing") throw error;
      await this.#change(record.key, { copy: null, sending: null });
      return false;
    }
    await this.#check(record.key, now, sent, blob, hash, {
      made: true,
      renamed: copy.renamed,
    });
    return true;
  }

  /**
   * A file that is there already with these bytes: at this place, or beside it with the name an earlier try had to give
   * it. Not one that already stands for another original, or is where another one belongs.
   */
  #sameThere(wanted: Place, hash: string, size: number): CloudFile | null {
    const claimed = new Set(
      [...this.#all.values()].map((record) => record.copy?.id),
    );
    const alike = [...this.#there.values()].filter(
      (file) =>
        file.hash === hash &&
        file.size === size &&
        !claimed.has(file.id) &&
        samePath(file.path, wanted.path),
    );
    const at = placeKey(wanted);
    const here = alike.find((file) => placeKey(file) === at);
    if (here) return here;
    const others = new Set(
      [...this.#all.values()].map(
        ({ place }) => place && placeKey(safePlace(place)),
      ),
    );
    // Only when the name itself is taken: else that one is just another file of theirs.
    const taken = [...this.#there.values()].some(
      (file) => placeKey(file) === at,
    );
    return (
      (taken &&
        alike.find(
          (file) =>
            isNumbered(file.name, wanted.name) && !others.has(placeKey(file)),
        )) ||
      null
    );
  }

  async #send(
    key: string,
    now: CloudFile,
    wanted: Place,
    blob: Blob,
    hash: string,
  ) {
    for (let go = 0; ; go++) {
      const before = this.#all.get(key)!.sending;
      const goesOn = before?.token && before.hash === hash;
      const place = goesOn ? before.place : this.#free(wanted);
      const token = goesOn
        ? before.token!
        : await this.#ask("to", (to, signal) =>
            to.reserve(signal, { ...place, blob, modified: now.modified }),
          );
      if (!goesOn)
        await this.#change(key, {
          sending: { token, session: null, hash, of: now.rev, place },
        });
      const session = goesOn ? before.session : null;
      let sent: { file: CloudFile; existed: boolean };
      try {
        sent = await this.#ask("to", (to) =>
          to.create(token, this.#upload(key, place, now, blob, session)),
        );
      } catch (error) {
        const reason =
          error instanceof SideError ? reasonOf(error.cause) : "failed";
        // Taken since the last look, or an earlier try had arrived and is gone again: once more, as a new file.
        if ((reason !== "taken" && reason !== "missing") || go >= NAMES)
          throw error;
        await this.#change(key, { sending: null });
        await this.#lookThere();
        continue;
      }
      await this.#check(
        key,
        now,
        sent.file,
        blob,
        hash,
        { made: true, renamed: place.name !== wanted.name },
        sent.existed,
      );
      return;
    }
  }

  #upload(
    key: string,
    place: Place,
    now: CloudFile,
    blob: Blob,
    session: string | null,
  ): Upload {
    let told = 0;
    return {
      ...placeOf(place),
      blob,
      modified: now.modified,
      session,
      onSession: async (started) => {
        const { sending } = this.#all.get(key)!;
        if (sending)
          await this.#change(key, {
            sending: { ...sending, session: started },
          });
      },
      onProgress: (bytes) => {
        const percent = Math.floor((100 * (bytes ?? 0)) / (blob.size || 1));
        if (percent === told) return;
        told = percent;
        this.#count(bytes ?? 0);
      },
      signal: this.#stop.signal,
    };
  }

  /** Counts as copied only with the checksum these bytes have to have there. */
  async #check(
    key: string,
    now: CloudFile,
    sent: CloudFile,
    blob: Blob,
    hash: string,
    about: { made: boolean; renamed: boolean },
    existed = false,
  ) {
    let file: CloudFile | null = sent;
    for (const ms of HASH_WAITS_MS) {
      if (file && file.hash !== null) break;
      await this.#wait(ms);
      file = await this.#ask("to", (to, signal) => to.look(sent.id, signal));
    }
    if (file?.hash === hash && file.size === blob.size)
      return this.#copied(key, now, file, hash, about);
    // Without a checksum it isn't known to be bad: it stays, and the next try asks for it again.
    if (!file || file.hash === null) throw new Unverified();
    // Not the bytes we sent. One that was there before, or changed since, is the musician's by now, and stays.
    if (!existed && file.rev === sent.rev)
      await this.#leniently(() =>
        this.#ask("to", (to, signal) => to.trash(file.id, file.rev, signal)),
      );
    this.#there.delete(file.id);
    await this.#change(key, { sending: null, copy: null });
    throw new Unverified();
  }

  async #copied(
    key: string,
    now: CloudFile,
    there: CloudFile,
    hash: string,
    { made, renamed }: { made: boolean; renamed: boolean },
  ) {
    this.#there.set(there.id, there);
    await this.#change(key, {
      copy: {
        id: there.id,
        hash,
        size: there.size,
        of: now.rev,
        made,
        renamed,
        place: placeOf(there),
        from: this.#all.get(key)!.place ?? placeOf(now),
      },
      sending: null,
      tries: 0,
      problem: null,
    });
  }
}

/** The checksum this service gives these bytes. */
async function sumOf(service: CloudService, blob: Blob): Promise<string> {
  try {
    return await service.hash(blob);
  } catch {
    // The browser let go of the bytes.
    throw new Unverified();
  }
}

const isAt = (file: Place, place: Place | null) =>
  place !== null && placeKey(file) === placeKey(place);

const isTaken = (error: unknown) =>
  error instanceof SideError && reasonOf(error.cause) === "taken";

/** "Take (2).m4a" for "Take.m4a", as `uniqueName` makes them. */
function isNumbered(name: string, base: string): boolean {
  const number = / \((\d{1,6})\)(?=(?:\.[^.\s]{1,12})?$)/.exec(name);
  return (
    number !== null && partKey(name.replace(number[0], "")) === partKey(base)
  );
}
