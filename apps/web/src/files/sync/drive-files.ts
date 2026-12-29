import { featureNow } from "../../app/features";
import { showNotice } from "../../app/undo";
import { t, tn } from "../../i18n";
import { announce } from "../announce";
import { DirectoryStore, type DirHandle } from "../directory-store";
import { setCloudFlag } from "../flags";
import {
  filesBase,
  loadFiles,
  onFilesBase,
  setCloudFiles,
  type Connect,
  type DriveSync,
} from "../location";
import type { FileStore } from "../store";
import { placeKey, type CloudService } from "./cloud-service";
import type { CloudStore } from "./cloud-store";
import {
  DriveAccount,
  type Account,
  type Ask,
  type FinishResult,
} from "./drive-account";
import { GoogleDrive, type AccessTokens } from "./google-drive";
import { openCloudStore } from "./open-cloud-store";
import { DeviceIndex } from "./sync-index";
import { hasWebLocks, webLocks } from "./sync-locks";
import {
  CHANGE,
  entryOf,
  isWaiting,
  sameBytes,
  type SyncEvent,
} from "./sync-engine";

/**
 * Follows who is signed in, and gives My files their Google Drive (docs/plans/my-files-sync.md#no-folder-to-pick):
 *
 * - Connected on any device: My files is there on this one too, by itself, in a folder the browser keeps. Someone
 *   who picked a folder on this computer keeps that one, and is asked before what is already in it goes up.
 * - Signed out: what is safely in Drive goes from the browser's folder. What isn't stays, for that account only.
 * - Disconnected, or sync switched off: the files stay, and My files stays open for them.
 */

export interface DriveDeps {
  ask?: Ask;
  on(): boolean;
  /** The browser's private storage; null where a page can't write to it. */
  root(): Promise<DirHandle | null>;
  service(tokens: AccessTokens): CloudService;
  go(url: string): void;
}

interface Opened {
  id: string;
  local: DirectoryStore;
  /** Null: the browser's own folder. */
  folder: FileStore | null;
  store: CloudStore;
  sync: DriveSync;
}

/** What this browser remembers of an account, by its id, so that My files opens offline too. */
interface Known {
  /** The connection, an opaque id. */
  id?: string;
  on?: boolean;
  offered?: boolean;
}

const KNOWN = "practice-lab:files-drive";
const RETURN = "practice-lab:files-drive-return";
const LEFT = "practice-lab:files-drive-left";
const FOLDER = "my-files";
/** How long signing out waits for the last files to go up. */
const LAST_SEND_MS = 5_000;
const ROUND_MS = 5 * 60_000;
/** Coming back to the page looks for changes, but not on every glance away. */
const GLANCE_MS = 30_000;

function allKnown(): Record<string, Known> {
  try {
    return JSON.parse(localStorage.getItem(KNOWN) ?? "{}") as Record<
      string,
      Known
    >;
  } catch {
    return {};
  }
}

function setKnown(uid: string, change: Known | null) {
  try {
    const all = allKnown();
    if (change) all[uid] = { ...all[uid], ...change };
    else delete all[uid];
    localStorage.setItem(KNOWN, JSON.stringify(all));
  } catch {
    // Storage blocked: the Worker is asked each time.
  }
}

function takeSession(key: string): string | null {
  try {
    const value = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return value;
  } catch {
    return null;
  }
}
function setSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Storage blocked: back to My files, without the note.
  }
}

/** "Chrome on Mac", for the name of a second version of a file. */
export function deviceName(agent = navigator.userAgent): string {
  const first = (names: [RegExp, string][], other: string) =>
    names.find(([pattern]) => pattern.test(agent))?.[1] ?? other;
  const browser = first(
    [
      [/Edg/, "Edge"],
      [/Firefox|FxiOS/, "Firefox"],
      [/Chrome|CriOS/, "Chrome"],
      [/Safari/, "Safari"],
    ],
    "Browser",
  );
  const system = first(
    [
      [/iPhone/, "iPhone"],
      [/iPad/, "iPad"],
      [/Android/, "Android"],
      [/CrOS/, "Chromebook"],
      [/Mac/, "Mac"],
      [/Windows/, "Windows"],
    ],
    "computer",
  );
  return `${browser} on ${system}`;
}

async function browserRoot(): Promise<DirHandle | null> {
  if (
    !hasWebLocks() ||
    typeof FileSystemFileHandle === "undefined" ||
    !("createWritable" in FileSystemFileHandle.prototype)
  )
    return null;
  try {
    return (await navigator.storage.getDirectory()) as unknown as DirHandle;
  } catch {
    // Private windows in some browsers.
    return null;
  }
}

const usual: DriveDeps = {
  on: () => featureNow("filesSync"),
  root: browserRoot,
  service: (tokens) => new GoogleDrive(tokens),
  go: (url) => location.assign(url),
};

export class DriveFiles {
  #account: DriveAccount | null = null;
  /** The account is known, even if it is nobody. */
  #followed = false;
  #open: Opened | null = null;
  #kept: { id: string; store: DirectoryStore } | null = null;
  #canConnect = false;
  #googleAccount = false;
  /** The Worker hasn't answered yet: ask again. */
  #unsure = false;
  #lastLook = 0;
  /** One change of account, folder or connection at a time. */
  #work: Promise<unknown> = Promise.resolve();
  readonly #listeners = new Set<() => void>();

  constructor(private readonly deps: DriveDeps = usual) {}

  /** "waiting" until it is known who is signed in. */
  get signedIn(): "waiting" | boolean {
    return this.#followed ? this.#account !== null : "waiting";
  }
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #next<T>(work: () => Promise<T>): Promise<T> {
    const next = this.#work.then(work);
    this.#work = next.catch((error: unknown) => {
      console.warn("My files couldn't open Google Drive", error);
    });
    return next;
  }

  /** The signed-in account, or null. `fresh`: they signed in just now, on this page. */
  follow(account: Account | null, fresh = false): Promise<void> {
    if (this.#followed && this.#account?.account.id === account?.id)
      return this.#next(async () => {});
    this.#account = account && new DriveAccount(account, this.deps.ask);
    this.#followed = true;
    for (const listener of this.#listeners) listener();
    const mine = this.#account;
    return this.#next(async () => {
      await this.#leave();
      if (this.#account !== mine) return;
      this.#canConnect = false;
      this.#kept = null;
      if (!mine) {
        setCloudFlag(null);
        setCloudFiles(null);
        return;
      }
      await loadFiles();
      const known = allKnown()[mine.account.id];
      if (this.deps.on() && known?.on && known.id) await this.#show(known.id);
      await this.#check();
      if (fresh) this.#offer();
    });
  }

  /** Watches for the page coming back, the connection coming back, and time passing. */
  watch(): () => void {
    const look = () => {
      if (document.visibilityState === "visible") this.look();
    };
    const online = () => this.look(true);
    const offBase = onFilesBase(() => void this.#next(() => this.#again()));
    const timer = window.setInterval(look, ROUND_MS);
    document.addEventListener("visibilitychange", look);
    window.addEventListener("online", online);
    return () => {
      offBase();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("online", online);
    };
  }

  look(now = false) {
    if (!now && Date.now() - this.#lastLook < GLANCE_MS) return;
    this.#lastLook = Date.now();
    if (this.#unsure) void this.#next(() => this.#check());
    void this.#open?.store.engine.sync();
  }

  /** The feature was switched on or off. */
  recheck(): Promise<void> {
    return this.#next(() => this.#check());
  }

  /** What the Worker says of this account's connection; without an answer, things stay as they are. */
  async #check(): Promise<void> {
    const account = this.#account;
    if (!account) return;
    const uid = account.account.id;
    if (!this.deps.on() || !(await this.deps.root())) {
      this.#canConnect = false;
      return this.#rest();
    }
    let answer;
    try {
      answer = await account.connections();
    } catch {
      this.#unsure = true;
      return this.#open ? this.#publish() : this.#rest();
    }
    if (this.#account !== account) return;
    this.#unsure = false;
    const { drive, available, googleAccount } = answer;
    this.#googleAccount = googleAccount;
    this.#canConnect = available && (!drive || drive.ended);
    if (drive && available) {
      setKnown(uid, { id: drive.id, on: true });
      return this.#show(drive.id);
    }
    if (allKnown()[uid]) setKnown(uid, { on: false });
    return this.#rest();
  }

  /** After the folder was picked, allowed or given up. */
  async #again() {
    if (!this.#account) return;
    const known = allKnown()[this.#account.account.id];
    if (this.deps.on() && known?.on && known.id) await this.#show(known.id);
    else await this.#rest();
  }

  async #browserFolder(id: string, create: boolean) {
    const root = await this.deps.root();
    if (!root) return null;
    try {
      const all = await root.getDirectoryHandle(FOLDER, { create });
      const dir = await all.getDirectoryHandle(id, { create });
      return new DirectoryStore(dir, t("My files"));
    } catch (error) {
      if ((error as Error)?.name === "NotFoundError") return null;
      throw error;
    }
  }

  /** My files with this connection. */
  async #show(id: string): Promise<void> {
    const base = filesBase();
    if (base.status === "locked") {
      this.#close();
      return this.#publish();
    }
    const folder = base.status === "ready" ? base.store : null;
    if (this.#open?.id === id && this.#open.folder === folder)
      return this.#publish();
    this.#close();
    if (folder) await this.#moveInto(folder, id);
    const local = folder
      ? (folder as DirectoryStore)
      : await this.#browserFolder(id, true);
    const store =
      local &&
      openCloudStore(local, this.deps.service(this.#account!.tokens(id)), {
        connection: id,
        device: deviceName(),
        place: folder ? "folder" : "browser",
      });
    if (!store) return this.#rest();
    const { engine } = store;
    const sync: DriveSync = {
      status: () => engine.status,
      onStatus: (listener) => engine.onStatus(listener),
      begin: () => engine.begin(),
      uploadKept: () => engine.uploadKept(),
      disconnect: () => this.disconnect(),
    };
    this.#open = { id, local, folder, store, sync };
    this.#kept = null;
    engine.onEvent(tell);
    let was = engine.status.state;
    engine.onStatus(({ state }) => {
      // Taken back, ended or disconnected elsewhere: the Worker knows which.
      if (state === "signed-out" && was !== state) void this.recheck();
      if (state !== "syncing") was = state;
    });
    // Everything in the browser's own folder was saved with this connection. A picked one may hold anything.
    const mayBegin = !folder || (await local.all()).length === 0;
    this.#publish();
    void (mayBegin ? engine.begin() : engine.sync()).catch((error: unknown) => {
      console.warn("My files couldn't start syncing", error);
    });
  }

  /** Not connected: what is still in the browser's folder, if anything. */
  async #rest(): Promise<void> {
    this.#close();
    const uid = this.#account!.account.id;
    const id = allKnown()[uid]?.id;
    const base = filesBase();
    if (id && base.status === "ready") await this.#moveInto(base.store, id);
    if (this.#kept?.id !== id) this.#kept = null;
    if (id && !this.#kept) {
      const store = await this.#browserFolder(id, false);
      if (store && (await store.all()).length) this.#kept = { id, store };
    }
    this.#publish();
  }

  /** Someone picked a folder after all: what the browser kept goes there, so that nothing is left out of sight. */
  async #moveInto(folder: FileStore, id: string) {
    const from = await this.#browserFolder(id, false);
    for (const file of from ? await from.all() : []) {
      await folder.save(file.path, file.name, await from!.read(file));
      await from!.remove(file);
    }
    this.#kept = null;
  }

  #publish() {
    const open = this.#open;
    const inBrowser =
      open && !open.folder ? open.store : (this.#kept?.store ?? null);
    setCloudFlag(
      open && !open.folder
        ? "on"
        : open || inBrowser || this.#canConnect
          ? "here"
          : null,
    );
    setCloudFiles({
      connect: this.#canConnect ? this.connect : null,
      sync: open?.sync ?? null,
      inBrowser,
      over: open?.folder ? { folder: open.folder, store: open.store } : null,
    });
  }

  #close(): Opened | null {
    const open = this.#open;
    this.#open = null;
    open?.store.engine.stop();
    return open;
  }

  /**
   * Their account is gone from this page: so are its files in the browser's folder, as far as they are safely in
   * Drive. Any other account's too, whose sign-out was cut short by a closed tab.
   */
  async #leave() {
    const open = this.#close();
    if (open?.folder)
      await holdChanges(() => new DeviceIndex(indexName(open)).rest());
    const now = this.#account?.account.id;
    for (const [uid, { id }] of Object.entries(allKnown())) {
      if (uid === now || !id) continue;
      const local = await this.#browserFolder(id, false);
      if (!local) continue;
      const left = await holdChanges(() => tidy(id, local));
      if (left && open?.id === id) setSession(LEFT, String(left));
    }
  }

  /** Before signing out: the last files get a moment to go up. */
  async send(): Promise<void> {
    if (!this.#open) return;
    await Promise.race([
      this.#open.store.engine.sync(),
      new Promise((resolve) => setTimeout(resolve, LAST_SEND_MS)),
    ]);
  }

  /** How many files are only in this browser: neither in Drive nor in a folder on the computer. */
  async unsent(): Promise<number> {
    await this.#work;
    if (this.#kept) return (await this.#kept.store.all()).length;
    if (!this.#open || this.#open.folder) return 0;
    await this.send();
    return (await sortOut(this.#open.id, this.#open.local)).unsent;
  }

  /** The account was deleted: nothing of it stays in the browser's storage. */
  async forget(uid: string): Promise<void> {
    await this.follow(null);
    const id = allKnown()[uid]?.id;
    setKnown(uid, null);
    if (!id) return;
    for (const place of ["browser", "folder"])
      await new DeviceIndex(`${id}:${place}`).clear();
    const root = await this.deps.root();
    const all = await root?.getDirectoryHandle(FOLDER).catch(() => null);
    await all?.removeEntry(id, { recursive: true }).catch(() => {});
  }

  /** What signing out left behind, said once the page has started again. */
  sayWhatStayed() {
    const left = Number(takeSession(LEFT));
    if (left)
      showNotice(
        tn(
          left,
          "{count} file hasn't reached your Google Drive yet. It's kept in this browser and goes up when you sign in here again.",
          "{count} files haven't reached your Google Drive yet. They're kept in this browser and go up when you sign in here again.",
        ),
      );
  }

  /** Offered once by itself, to someone whose sign-in already is their Google account. */
  #offer() {
    const uid = this.#account?.account.id;
    if (!uid || !this.#canConnect || !this.#googleAccount) return;
    if (this.#open || allKnown()[uid]?.offered) return;
    // My files says it itself; and never where leaving the page could lose work.
    if (/^\/(files|new|live)\b|\/edit$/.test(location.pathname)) return;
    setKnown(uid, { offered: true });
    announce({ type: "drive", connect: this.connect });
  }

  readonly connect: Connect = async (from) => {
    const url = await this.#account!.start();
    setSession(RETURN, from);
    // Fewer browsers clear it by themselves then. Not waited for: Firefox asks the musician.
    void navigator.storage?.persist?.().catch(() => {});
    this.deps.go(url);
  };

  /** Where Connect was pressed. */
  takeReturn(): string {
    const from = takeSession(RETURN) ?? "";
    return /^\/(?![/\\])/.test(from) ? from : "/files";
  }

  /** Back from Google. */
  async finish(state: string, code: string): Promise<FinishResult> {
    const result = await this.#account!.finish(state, code);
    if (result === "connected") await this.recheck();
    return result;
  }

  async disconnect(): Promise<void> {
    await this.#account!.disconnect();
    await this.#next(async () => {
      const open = this.#close();
      if (open) {
        await holdChanges(() => new DeviceIndex(indexName(open)).rest());
      }
      await this.#check();
    });
  }
}

const indexName = ({ id, folder }: Pick<Opened, "id" | "folder">) =>
  `${id}:${folder ? "folder" : "browser"}`;

/** Changes to files and records, with no round in between, in any tab. */
function holdChanges<T>(work: () => Promise<T>): Promise<T> {
  return webLocks.hold(CHANGE, work);
}

/** The files in the browser's folder that Drive has exactly so, and how many it doesn't. */
async function sortOut(id: string, local: DirectoryStore) {
  const files = await local.all();
  const index = new DeviceIndex(indexName({ id, folder: null }));
  const records = await index.all();
  const sent = files.flatMap((file) => {
    const record = records.find(
      (item) =>
        item.local &&
        item.cloud &&
        !item.kept &&
        !isWaiting(item) &&
        placeKey(item.local) === placeKey(file) &&
        sameBytes(entryOf(item.local), file),
    );
    return record ? [{ file, key: record.key }] : [];
  });
  return { index, sent, unsent: files.length - sent.length };
}

/** Takes out what Drive has. How many files stay. */
async function tidy(id: string, local: DirectoryStore): Promise<number> {
  const { index, sent, unsent } = await sortOut(id, local);
  for (const { file } of sent) await local.remove(file);
  await index.write({ drop: sent.map(({ key }) => key) });
  await index.rest();
  return unsent;
}

function tell(event: SyncEvent) {
  showNotice(
    event.type === "kept-both"
      ? t(
          "{name} was changed in two places. Both are in My files; the one from here is now {kept}.",
          { name: event.name, kept: event.kept },
        )
      : tn(
          event.count,
          "{count} file went from your Google Drive at once. The copy here was kept.",
          "{count} files went from your Google Drive at once. The copies here were kept.",
        ),
  );
}

export const driveFiles = new DriveFiles();
