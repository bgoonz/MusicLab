import { uniqueName } from "../../layout";
import { samePath } from "../../store";
import {
  CloudError,
  placeKey,
  type ChangePage,
  type CloudChange,
  type CloudFile,
  type CloudReason,
  type CloudService,
  type Place,
  type Upload,
} from "../clouds/cloud-service";

/** Something that goes wrong once. `after`: the service did it, but the answer never arrived. */
export interface Fault {
  call: keyof CloudService;
  reason: CloudReason;
  after?: boolean;
}

interface Stored {
  file: CloudFile;
  blob: Blob;
  trashed: boolean;
}

/**
 * A musician's cloud folder in memory, for tests: one for all the devices in a test. It behaves like Drive (ids
 * made beforehand, two files may share a name) or, with `uniqueNames`, like Dropbox. The methods at the end are
 * the musician using the service's own app.
 */
export class FakeService implements CloudService {
  readonly files = new Map<string, Stored>();
  /** Every change, in order; a cursor is a place in it. */
  #log: CloudChange[] = [];
  #next = 0;
  /** Cursors before this are refused (`reset`). */
  #oldest = 0;
  readonly calls: (keyof CloudService)[] = [];
  faults: Fault[] = [];
  offline = false;
  signedOut = false;
  capacity = Infinity;
  pageSize = 3;
  /** Runs before each call is answered: something happening meanwhile. */
  meanwhile: ((call: keyof CloudService) => Promise<void> | void) | null = null;

  constructor(readonly uniqueNames = false) {}

  async #answer<T>(
    call: keyof CloudService,
    signal: AbortSignal,
    work: () => T | Promise<T>,
  ): Promise<T> {
    this.calls.push(call);
    await this.meanwhile?.(call);
    if (signal.aborted) throw new CloudError("offline", "stopped");
    if (this.offline) throw new CloudError("offline");
    if (this.signedOut) throw new CloudError("signed-out");
    const at = this.faults.findIndex((fault) => fault.call === call);
    const fault = at < 0 ? undefined : this.faults.splice(at, 1)[0];
    if (fault && !fault.after) throw new CloudError(fault.reason);
    const result = await work();
    if (fault) throw new CloudError(fault.reason);
    return result;
  }

  #id() {
    // Not in the order they were made, as Drive's aren't.
    const n = ++this.#next;
    return `${((n * 7919) % 1000).toString().padStart(3, "0")}-${n}`;
  }

  #put(stored: Stored) {
    this.files.set(stored.file.id, stored);
    this.#log.push({ type: "file", file: stored.file });
    return stored.file;
  }

  #live(id: string): Stored {
    const stored = this.files.get(id);
    if (!stored || stored.trashed) throw new CloudError("missing");
    return stored;
  }

  #room(bytes: number) {
    let used = bytes;
    for (const { file } of this.files.values()) used += file.size;
    if (used > this.capacity) throw new CloudError("full");
  }

  #free(place: Place, except?: string) {
    if (!this.uniqueNames) return;
    for (const { file, trashed } of this.files.values())
      if (!trashed && file.id !== except && placeKey(file) === placeKey(place))
        throw new CloudError("taken");
  }

  changes(cursor: string | null, signal: AbortSignal): Promise<ChangePage> {
    return this.#answer("changes", signal, () => {
      const from = cursor === null ? null : Number(cursor);
      if (from === null)
        return {
          changes: this.live().map((file) => ({ type: "file" as const, file })),
          cursor: String(this.#log.length),
          more: false,
        };
      if (from < this.#oldest) throw new CloudError("reset");
      const to = Math.min(this.#log.length, from + this.pageSize);
      return {
        changes: this.#log.slice(from, to),
        cursor: String(to),
        more: to < this.#log.length,
      };
    });
  }

  reserve(signal: AbortSignal): Promise<string> {
    return this.#answer("reserve", signal, () => this.#id());
  }

  create(token: string, upload: Upload) {
    return this.#answer("create", upload.signal, async () => {
      const made = this.files.get(token);
      if (made) return { file: this.#live(token).file, existed: true };
      this.#room(upload.blob.size);
      this.#free(upload);
      await upload.onSession(`session-${token}`);
      for (const share of [0.5, 0.501, 1])
        upload.onProgress?.(share * upload.blob.size);
      const file = await this.#describe(token, upload);
      return {
        file: this.#put({ file, blob: upload.blob, trashed: false }),
        existed: false,
      };
    });
  }

  async #describe(id: string, upload: Upload): Promise<CloudFile> {
    return {
      id,
      rev: this.#id(),
      path: [...upload.path],
      name: upload.name,
      size: upload.blob.size,
      modified: upload.modified,
      hash: await this.hash(upload.blob),
    };
  }

  created(token: string, signal: AbortSignal) {
    return this.#answer("created", signal, () => {
      const made = this.files.get(token);
      return made && !made.trashed ? made.file : null;
    });
  }

  update(id: string, rev: string, upload: Upload) {
    return this.#answer("update", upload.signal, async () => {
      const stored = this.#live(id);
      if (stored.file.rev !== rev) throw new CloudError("changed");
      this.#room(upload.blob.size - stored.file.size);
      const file = await this.#describe(id, { ...upload, ...place(stored) });
      return this.#put({ file, blob: upload.blob, trashed: false });
    });
  }

  relocate(id: string, to: Place, signal: AbortSignal) {
    return this.#answer("relocate", signal, () => {
      const stored = this.#live(id);
      this.#free(to, id);
      const file = { ...stored.file, path: [...to.path], name: to.name };
      return this.#put({ ...stored, file });
    });
  }

  trash(id: string, rev: string, signal: AbortSignal) {
    return this.#answer("trash", signal, () => {
      const stored = this.#live(id);
      if (stored.file.rev !== rev) throw new CloudError("changed");
      this.trashThere(id);
    });
  }

  look(id: string, signal: AbortSignal) {
    return this.#answer("look", signal, () => {
      const stored = this.files.get(id);
      return stored && !stored.trashed ? stored.file : null;
    });
  }

  read(file: CloudFile, signal: AbortSignal) {
    return this.#answer("read", signal, () => this.#live(file.id).blob);
  }

  async hash(blob: Blob): Promise<string> {
    return `hash:${await blob.text()}`;
  }

  // The musician, in the service's own app.

  live(): CloudFile[] {
    return [...this.files.values()]
      .filter((stored) => !stored.trashed)
      .map((stored) => stored.file);
  }

  /** "Recordings/Take.m4a=bytes" for every file, for checking a test's result. */
  async tree(): Promise<string[]> {
    const lines = this.live().map(
      async (file) =>
        `${[...file.path, file.name].join("/")}=${await this.files.get(file.id)!.blob.text()}`,
    );
    return (await Promise.all(lines)).sort();
  }

  named(name: string): CloudFile {
    const file = this.live().find((item) => item.name === name);
    if (!file) throw new Error(`No ${name} in the cloud`);
    return file;
  }

  async putThere(path: string[], name: string, text: string) {
    const names = this.live()
      .filter((file) => samePath(file.path, path))
      .map((file) => file.name);
    const upload = {
      path,
      name: this.uniqueNames ? uniqueName(name, names) : name,
      blob: new Blob([text]),
      modified: 5_000,
    } as unknown as Upload;
    const file = await this.#describe(this.#id(), upload);
    return this.#put({ file, blob: upload.blob, trashed: false });
  }

  async editThere(id: string, text: string) {
    const stored = this.#live(id);
    const blob = new Blob([text]);
    const upload = { ...place(stored), blob, modified: 6_000 } as Upload;
    this.#put({
      file: await this.#describe(id, upload),
      blob,
      trashed: false,
    });
  }

  trashThere(id: string) {
    this.files.get(id)!.trashed = true;
    this.#log.push({ type: "gone", id, trashed: true });
  }

  /** Deleted for good, or our access to it taken away. */
  loseThere(id: string) {
    this.files.delete(id);
    this.#log.push({ type: "gone", id, trashed: false });
  }

  expireCursors() {
    this.#oldest = this.#log.length + 1;
    this.#log.push({ type: "gone", id: "none", trashed: false });
  }
}

const place = (stored: Stored): Place => ({
  path: stored.file.path,
  name: stored.file.name,
});
