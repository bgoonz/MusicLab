import { showNotice } from "../../app/undo";
import { t, tn } from "../../i18n";
import { IS_NATIVE } from "../../platform";
import { announce } from "../announce";
import { cloudName, isService, type ServiceId } from "../cloud-name";
import { DirectoryStore, type DirHandle } from "../directory-store";
import type { DriveReturn } from "../drive-return";
import { DRIVE_RECORDS as KNOWN, setCloudFlag } from "../flags";
import {
  filesBase,
  loadFiles,
  onFilesBase,
  setCloudFiles,
  type Connect,
  type DriveSync,
} from "../location";
import type { FileStore } from "../store";
import { KEEP_OPEN_BYTES, syncKnown } from "../sync-on";
import { placeKey, type CloudService } from "./cloud-service";
import type { CloudStore } from "./cloud-store";
import {
  DriveAccount,
  type Account,
  type Ask,
  type Connection,
  type FinishResult,
} from "./drive-account";
import { Dropbox } from "./dropbox";
import { appOwner, folderOwner, type FolderOwner } from "./folder-owner";
import { GoogleDrive, type AccessTokens } from "./google-drive";
import { openCloudStore } from "./open-cloud-store";
import { DeviceIndex } from "./sync-index";
import { hasWebLocks, webLocks } from "./sync-locks";
import {
  CHANGE,
  entryOf,
  isWaiting,
  sameBytes,
  type Network,
  type SyncEvent,
} from "./sync-engine";

/**
 * Follows who is signed in, and gives My files their Google Drive or Dropbox, one at a time
 * (docs/plans/my-files-sync.md#automatic-and-no-folder-to-pick):
 *
 * - Connected on any device: My files is there on this one too, by itself, in a folder the browser keeps. Someone
 *   who picked a folder on this computer keeps that one, and is asked before what is already in it goes up.
 * - Signed out: what is safely in Drive goes from the browser's folder. Safely means that Drive was asked during this
 *   very sign-out: after an old answer, or none, everything stays, for that account only.
 * - The iPhone app has one folder of its own for everybody. It is treated like a picked one: asked about when it has
 *   files already, and left alone when signing out.
 * - Disconnected, or sync switched off: the files stay, and My files stays open for them.
 */

export interface DriveDeps {
  ask?: Ask;
  /** Whether the feature is on; null while that isn't known yet. */
  on(): boolean | null;
  /** The browser's private storage; null where a page can't write to it. */
  root(): Promise<DirHandle | null>;
  service(service: ServiceId, tokens: AccessTokens): CloudService;
  go(url: string): void;
  /** In the phone app, instead of `root` and `go`: its side, or null in a build that can't sync. */
  app?(): Promise<AppSide | null>;
}

/** What the phone app does natively (native/cloud-sync.ts). */
export interface AppSide {
  /** The service's Allow screen in the system's sign-in window. Null when it was closed. */
  signIn(url: string): Promise<DriveReturn | null>;
  network: Network;
  /** Keeps the screen on: a locked phone stops the upload. */
  awake(on: boolean): void;
}

interface Opened {
  id: string;
  service: ServiceId;
  local: FileStore;
  /** The picked folder, or the app's. Null: the browser's own folder. */
  folder: FileStore | null;
  store: CloudStore;
  sync: DriveSync;
  owner: FolderOwner;
  /** Nothing was in the folder, so its sync started without a question. */
  begun: boolean;
  stop(): void;
}

/** Files the browser kept, with no connection now. */
interface Kept {
  id: string;
  store: DirectoryStore;
}

/** What this browser remembers of an account, by its id, so that My files opens offline too. */
interface Known {
  /** The connection, an opaque id. */
  id?: string;
  /** Google Drive when it isn't said. */
  service?: ServiceId;
  /** Connections before it (another account or service), while the browser holds files of theirs. */
  before?: string[];
  on?: boolean;
  offered?: boolean;
}

const RETURN = "practice-lab:files-drive-return";
const RETURN_SERVICE = "practice-lab:files-return-service";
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

/** Notes the connection an account has now. */
function connected(uid: string, { id, service }: Connection) {
  const { id: was, before = [] } = allKnown()[uid] ?? {};
  const others = new Set(was ? [...before, was] : before);
  others.delete(id);
  setKnown(uid, { id, service, before: [...others], on: true });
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

/** "Chrome on Mac" or, in the app, "iPhone", for the name of a second version of a file. */
export function deviceName(
  agent = navigator.userAgent,
  native = IS_NATIVE,
): string {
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
  // An iPad's web view says it is a Mac.
  if (native) return system === "Mac" ? "iPad" : system;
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

let app: Promise<AppSide | null> | null = null;
const loadApp = () =>
  (app ??= import("../../native/cloud-sync").then((module) =>
    module.cloudSyncApp(),
  ));

const usual: DriveDeps = {
  on: syncKnown,
  root: IS_NATIVE ? async () => null : browserRoot,
  service: (service, tokens) =>
    service === "dropbox" ? new Dropbox(tokens) : new GoogleDrive(tokens),
  go: (url) => location.assign(url),
  ...(IS_NATIVE ? { app: loadApp } : {}),
};

/** What to say once the musician is back from the Allow screen, whether on our page or in the app. */
export function answerText(
  service: ServiceId,
  result: FinishResult | "cancelled",
): string {
  const cloud = cloudName(service);
  switch (result) {
    case "connected":
      return t(
        "{cloud} is connected. What you save now goes there too, on every device you sign in on.",
        { cloud },
      );
    case "cancelled":
      return t("{cloud} wasn't connected. Nothing changed.", { cloud });
    case "not_allowed":
      return t(
        "{cloud} didn't get your OK for Practice Lab's files, so nothing was connected. Try again, and press Allow or Continue there.",
        { cloud },
      );
    case "invalid":
      return t(
        "That took too long, or it was started with another account. Try again.",
      );
    case "failed":
      return t("{cloud} couldn't be connected. Try again.", { cloud });
  }
}

export class DriveFiles {
  #account: DriveAccount | null = null;
  /** The account is known, even if it is nobody. */
  #followed = false;
  #open: Opened | null = null;
  #kept: Kept | null = null;
  /** Signing out: the store that was asked to send its last files, and whether Drive then had the last word. */
  #leaving: { open: Opened; asked: boolean } | null = null;
  /** What Connect is offered for. */
  #offers: ServiceId[] = [];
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
      console.warn("My files couldn't open the musician's storage", error);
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
      this.#offers = [];
      this.#kept = null;
      if (!mine) {
        setCloudFlag(null);
        setCloudFiles(null);
        return;
      }
      await loadFiles();
      const known = allKnown()[mine.account.id];
      if (this.deps.on() !== false && known?.on && known.id)
        await this.#show(known.id, known.service);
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
    const status = this.#open?.store.engine.status;
    // Something was cut off, such as an upload when the phone app was left: that doesn't wait.
    const cutOff =
      status && (status.state === "offline" || status.waiting > status.held);
    if (!now && !cutOff && Date.now() - this.#lastLook < GLANCE_MS) return;
    this.#lastLook = Date.now();
    if (this.#unsure) void this.#next(() => this.#check());
    void this.#open?.store.engine.sync();
  }

  /** The feature was switched on or off. */
  recheck(): Promise<void> {
    return this.#next(() => this.#check());
  }

  /** Whether files can be kept in step here at all. */
  async #canSync(): Promise<boolean> {
    const { app, root } = this.deps;
    return (await (app ? app() : root())) !== null;
  }

  /** What the Worker says of this account's connection; without an answer, things stay as they are. */
  async #check(): Promise<void> {
    const account = this.#account;
    if (!account) return;
    const uid = account.account.id;
    const on = this.deps.on();
    const known = allKnown()[uid];
    if (!on || !(await this.#canSync())) {
      this.#offers = [];
      // Not known yet isn't off: things stay as this browser last saw them.
      if (on === null && known?.on && known.id)
        return this.#show(known.id, known.service);
      if (on === false && known) setKnown(uid, { on: false });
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
    const { connections, available, googleAccount } = answer;
    this.#googleAccount = googleAccount;
    // One at a time. Should there be two (made on two devices at once), this one goes on with the one it knows.
    const live = connections.filter(({ service }) =>
      available.includes(service),
    );
    const now =
      live.find(({ id }) => id === allKnown()[uid]?.id) ??
      live.find(({ ended }) => !ended) ??
      live[0];
    this.#offers = !now ? available : now.ended ? [now.service] : [];
    if (now) {
      connected(uid, now);
      return this.#show(now.id, now.service);
    }
    if (allKnown()[uid]) setKnown(uid, { on: false });
    return this.#rest();
  }

  /** After the folder was picked, allowed or given up. */
  async #again() {
    if (!this.#account) return;
    const known = allKnown()[this.#account.account.id];
    if (this.deps.on() !== false && known?.on && known.id)
      await this.#show(known.id, known.service);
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
  async #show(id: string, service: ServiceId = "google-drive"): Promise<void> {
    const base = filesBase();
    if (base.status === "locked") {
      this.#close();
      return this.#publish();
    }
    const inApp = base.status === "app";
    const folder = inApp || base.status === "ready" ? base.store : null;
    if (this.#open?.id === id && this.#open.folder === folder)
      return this.#publish();
    this.#close();
    const app = inApp ? await this.deps.app?.() : null;
    const local = folder ?? (await this.#browserFolder(id, true));
    if (local) await this.#gather(local, folder ? id : null);
    const owner = inApp
      ? appOwner()
      : local && folderOwner((local as DirectoryStore).root);
    const store =
      local &&
      owner &&
      openCloudStore(
        local,
        this.deps.service(service, this.#account!.tokens(service, id)),
        {
          connection: id,
          device: deviceName(navigator.userAgent, inApp),
          place: folder ? "folder" : "browser",
          owner,
          service,
          network: app?.network,
        },
      );
    if (!store) return this.#rest();
    const { engine } = store;
    const sync: DriveSync = {
      service,
      status: () => engine.status,
      onStatus: (listener) => engine.onStatus(listener),
      begin: () => engine.begin(),
      uploadKept: () => engine.uploadKept(),
      sendNow: () => engine.sendNow(),
      disconnect: () => this.disconnect(),
    };
    // Everything in the browser's own folder was saved with this connection. A picked one may hold anything.
    const begun = !folder || (await local.all()).length === 0;
    const stop = app ? this.#mind(app, engine) : () => {};
    this.#open = {
      id,
      service,
      local,
      folder,
      store,
      sync,
      owner,
      begun,
      stop,
    };
    this.#kept = null;
    engine.onEvent((event) => tell(event, service));
    let was = engine.status.state;
    engine.onStatus(({ state }) => {
      // Taken back, ended or disconnected elsewhere: the Worker knows which.
      if (state === "signed-out" && was !== state) void this.recheck();
      if (state !== "syncing") was = state;
    });
    this.#publish();
    void (begun ? engine.begin() : engine.sync()).catch((error: unknown) => {
      console.warn("My files couldn't start syncing", error);
    });
  }

  /** The phone app: the screen stays on for a big upload, Wi-Fi sends what waited for it. */
  #mind(app: AppSide, engine: CloudStore["engine"]): () => void {
    let big = false;
    const offStatus = engine.onStatus(({ sending }) => {
      const now = (sending ?? 0) > KEEP_OPEN_BYTES;
      if (now === big) return;
      big = now;
      app.awake(big);
      if (big && !/^\/files\b/.test(location.pathname))
        showNotice(t("Keep Practice Lab open while this uploads."));
    });
    const offNetwork = app.network.onChange(() => {
      if (!app.network.metered()) this.look(true);
    });
    return () => {
      offStatus();
      offNetwork();
      if (big) app.awake(false);
    };
  }

  /** Not connected: what is still in the browser's folder, if anything. */
  async #rest(): Promise<void> {
    this.#close();
    const uid = this.#account!.account.id;
    const id = allKnown()[uid]?.id;
    const base = filesBase();
    this.#kept = null;
    if (id && base.status === "ready") await this.#gather(base.store, id);
    else if (id && (await this.#countBefore(uid))) {
      const all = await this.#browserFolder(id, true);
      if (all) await this.#gather(all, null);
    }
    const store = id ? await this.#browserFolder(id, false) : null;
    if (id && store && (await store.all()).length) this.#kept = { id, store };
    this.#publish();
  }

  /**
   * Brings together what the browser kept in more than one place, so that nothing is out of sight: files of a
   * Google account connected before, and those of `id` when a folder was picked after all. A file leaves its old
   * place only once it is in the new one, and what can't be moved stays where it is until the next time.
   */
  async #gather(into: FileStore, id: string | null): Promise<void> {
    const uid = this.#account!.account.id;
    const before = allKnown()[uid]?.before ?? [];
    for (const from of id ? [id, ...before] : before) {
      try {
        const store = await this.#browserFolder(from, false);
        for (const file of store ? await store.all() : [])
          await holdChanges(async () => {
            await into.save(file.path, file.name, await store!.read(file));
            await store!.remove(file);
          });
        // Another tab may have saved one there meanwhile.
        if ((await store?.all())?.length) continue;
        await new DeviceIndex(`${from}:browser`).clear();
      } catch (error) {
        console.warn("My files couldn't bring all files together", error);
        continue;
      }
      if (from !== id)
        setKnown(uid, {
          before: (allKnown()[uid]?.before ?? []).filter((old) => old !== from),
        });
    }
  }

  /** Files of Google accounts connected before that are still where they were. */
  async #countBefore(uid: string): Promise<number> {
    let count = 0;
    for (const id of allKnown()[uid]?.before ?? [])
      count +=
        (await (await this.#browserFolder(id, false))?.all())?.length ?? 0;
    return count;
  }

  #publish() {
    const open = this.#open;
    const inBrowser =
      open && !open.folder ? open.store : (this.#kept?.store ?? null);
    setCloudFlag(
      open && !open.folder
        ? "on"
        : open || inBrowser || this.#offers.length
          ? "here"
          : null,
    );
    setCloudFiles({
      connect: this.#offers.map((service) => this.#connect(service)),
      sync: open?.sync ?? null,
      inBrowser,
      over: open?.folder ? { folder: open.folder, store: open.store } : null,
    });
  }

  #close(): Opened | null {
    const open = this.#open;
    this.#open = null;
    open?.store.engine.stop();
    open?.stop();
    return open;
  }

  /**
   * Their account is gone from this page. So are its files in the browser's folder, as far as Drive has just said
   * that it has them (`send`). Without that nothing goes: the copy here may be the last one. Nor does anything of
   * another account, whose records may be of any age.
   */
  async #leave() {
    const open = this.#close();
    const leaving = this.#leaving;
    this.#leaving = null;
    if (!open) return;
    if (open.folder)
      return holdChanges(() => new DeviceIndex(indexName(open)).rest());
    if (leaving?.open === open && leaving.asked) {
      const left = await holdChanges(() => tidy(open.id, open.local));
      if (left) setSession(LEFT, String(left));
      return;
    }
    await holdChanges(() => new DeviceIndex(indexName(open)).rest());
    const all = (await open.local.all()).length;
    // Signed out in this tab. In another one, that tab says it.
    if (all && leaving?.open === open) setSession(LEFT, `?${all}`);
  }

  /** Before signing out: the last files get a moment to go up, and the service to say what it has. */
  async send(): Promise<void> {
    const open = this.#open;
    this.#leaving = null;
    if (open)
      this.#leaving = { open, asked: open.folder ? false : await ask(open) };
  }

  /**
   * How many files are only in this browser: neither in Drive nor in a folder on the computer. Throws when that
   * can't be said now, because nobody is known to be signed in yet or Drive doesn't answer.
   */
  async unsent(): Promise<number> {
    await this.#work;
    if (!this.#account) throw new Error("My files isn't open yet");
    const before = await this.#countBefore(this.#account.account.id);
    if (this.#kept) return before + (await this.#kept.store.all()).length;
    const open = this.#open;
    if (!open || open.folder) return before;
    const asked = await ask(open);
    const files = (await open.local.all()).length;
    if (!files) return before;
    const { unsent } = await sortOut(open.id, open.local);
    if (asked || unsent) return before + unsent;
    // The connection was ended: the service won't say, so all of them count.
    if (open.store.engine.status.state === "signed-out") return before + files;
    throw new Error(`${open.service} didn't answer`);
  }

  /** The account was deleted: nothing of it stays in the browser's storage. */
  async forget(uid: string): Promise<void> {
    await this.follow(null);
    const { id, before = [] } = allKnown()[uid] ?? {};
    setKnown(uid, null);
    const root = await this.deps.root();
    const all = await root?.getDirectoryHandle(FOLDER).catch(() => null);
    for (const each of id ? [id, ...before] : before) {
      for (const place of ["browser", "folder"])
        await new DeviceIndex(`${each}:${place}`).clear();
      await all?.removeEntry(each, { recursive: true }).catch(() => {});
    }
  }

  /** What signing out left behind, said once the page has started again. */
  sayWhatStayed() {
    const note = takeSession(LEFT) ?? "";
    const left = Number(note.replace("?", ""));
    if (left)
      showNotice(
        note.startsWith("?")
          ? tn(
              left,
              "Your cloud storage couldn't be reached, so {count} file stays in this browser. Sign in here again to bring it up to date.",
              "Your cloud storage couldn't be reached, so {count} files stay in this browser. Sign in here again to bring them up to date.",
            )
          : tn(
              left,
              "{count} file hasn't reached your cloud storage yet. It's kept in this browser and goes up when you sign in here again.",
              "{count} files haven't reached your cloud storage yet. They're kept in this browser and go up when you sign in here again.",
            ),
      );
  }

  /** Offered once by itself, to someone whose sign-in already is their Google account. */
  #offer() {
    const uid = this.#account?.account.id;
    if (!uid || !this.#offers.includes("google-drive")) return;
    if (!this.#googleAccount) return;
    if (this.#open || allKnown()[uid]?.offered) return;
    // My files says it itself; and never where leaving the page could lose work.
    if (/^\/(files|new|live)\b|\/edit$/.test(location.pathname)) return;
    setKnown(uid, { offered: true });
    announce({ type: "drive", connect: this.#connect("google-drive") });
  }

  #connect(service: ServiceId): Connect {
    return {
      service,
      start: async (from) => {
        const url = await this.#account!.start(service);
        const app = await this.deps.app?.();
        if (app) return this.#connectInApp(app, service, url);
        setSession(RETURN, from);
        setSession(RETURN_SERVICE, service);
        // Fewer browsers clear it by themselves then. Not waited for: Firefox asks the musician.
        void navigator.storage?.persist?.().catch(() => {});
        this.deps.go(url);
      },
    };
  }

  /** The app stays where it is, under the system's window, and hears the answer itself. */
  async #connectInApp(app: AppSide, service: ServiceId, url: string) {
    const account = this.#account;
    const back = await app.signIn(url);
    if (!back?.code || this.#account !== account) {
      showNotice(answerText(service, back?.code ? "invalid" : "cancelled"));
      return;
    }
    const result = await this.finish(back.state, back.code).catch(
      () => "failed" as const,
    );
    // Files that were here already wait for a yes, which My files asks for.
    if (result === "connected" && (await this.asks())) {
      if (!/^\/files\b/.test(location.pathname))
        showNotice(
          t(
            "{cloud} is connected. Open My files to choose whether the files you already have go there too.",
            { cloud: cloudName(service) },
          ),
        );
      return;
    }
    showNotice(answerText(service, result));
  }

  /** Whether My files has a question before anything goes up: this folder had files, and nobody has said yes. */
  async asks(): Promise<boolean> {
    const open = this.#open;
    if (!open?.folder || open.begun) return false;
    return (
      (await open.owner.read()) !== open.id ||
      !(await new DeviceIndex(indexName(open)).agreed())
    );
  }

  /** The service whose Allow screen this page went to. */
  get wentTo(): ServiceId {
    try {
      const service = sessionStorage.getItem(RETURN_SERVICE);
      return isService(service) ? service : "google-drive";
    } catch {
      return "google-drive";
    }
  }

  /** Where Connect was pressed. */
  takeReturn(): string {
    const from = takeSession(RETURN) ?? "";
    return /^\/(?![/\\])/.test(from) ? from : "/files";
  }

  /** Back from the Allow screen. */
  async finish(state: string, code: string): Promise<FinishResult> {
    const result = await this.#account!.finish(state, code);
    if (result === "connected") await this.recheck();
    return result;
  }

  /** Before the account is deleted: the Worker drops its key while it can still be asked. The files stay as they are. */
  async endKey(): Promise<void> {
    await this.#work;
    if (!this.#account) throw new Error("My files isn't open yet");
    await this.#account.disconnect();
  }

  async disconnect(): Promise<{ cancelled: boolean }> {
    const account = this.#account!;
    const answer = await account.disconnect(this.#open?.service);
    if (allKnown()[account.account.id])
      setKnown(account.account.id, { on: false });
    await this.#next(async () => {
      const open = this.#close();
      if (open) {
        await holdChanges(() => new DeviceIndex(indexName(open)).rest());
      }
      await this.#check();
    });
    return answer;
  }
}

const indexName = ({ id, folder }: Pick<Opened, "id" | "folder">) =>
  `${id}:${folder ? "folder" : "browser"}`;

/** Changes to files and records, with no round in between, in any tab. */
function holdChanges<T>(work: () => Promise<T>): Promise<T> {
  return webLocks.hold(CHANGE, work);
}

/** One whole round now, if there is time for it. Whether Drive answered to the end. */
async function ask({ store: { engine } }: Opened): Promise<boolean> {
  const asked = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const done = await Promise.race([
    engine.sync().then(() => true),
    new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), LAST_SEND_MS);
    }),
  ]);
  clearTimeout(timer);
  const { state, syncedAt } = engine.status;
  // The time too: a round that was stopped leaves the state as it was.
  return done && state === "idle" && syncedAt !== null && syncedAt >= asked;
}

/** The files in the browser's folder that Drive has exactly so, and how many it doesn't. */
async function sortOut(id: string, local: FileStore) {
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
async function tidy(id: string, local: FileStore): Promise<number> {
  const { index, sent, unsent } = await sortOut(id, local);
  for (const { file } of sent) await local.remove(file);
  await index.write({ drop: sent.map(({ key }) => key) });
  await index.rest();
  return unsent;
}

function tell(event: SyncEvent, service: ServiceId) {
  showNotice(
    event.type === "kept-both"
      ? t(
          "{name} was changed in two places. Both are in My files; the one from here is now {kept}.",
          { name: event.name, kept: event.kept },
        )
      : tn(
          event.count,
          "{count} file went from {cloud} at once. The copy here was kept.",
          "{count} files went from {cloud} at once. The copies here were kept.",
          { cloud: cloudName(service) },
        ),
  );
}

export const driveFiles = new DriveFiles();
