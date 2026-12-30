import { showNotice } from "../../app/undo";
import { t, tn } from "../../i18n";
import { toolBusy } from "../../services/tool-busy";
import { announce } from "../announce";
import { DirectoryStore, type DirHandle } from "../directory-store";
import { noteAside } from "../drive-return";
import { browserRoot, hasParts, keepsFiles } from "../browser-storage";
import {
  DRIVE_RECORDS as KNOWN,
  driveHere,
  setCloudFlag,
  triesNew,
} from "../flags";
import {
  filesBase,
  loadFiles,
  onFilesBase,
  setCloudFiles,
  type Connect,
  type DriveSync,
} from "../location";
import { setDownloadOffer, TabBlocked, type Downloaded } from "../offer";
import { saveToMyFiles } from "../save";
import type { FileEntry, FileStore } from "../store";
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
import { webLocks } from "./sync-locks";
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
 * - Signed out: what is safely in Drive goes from the browser's folder. Safely means that Drive was asked during this
 *   very sign-out: after an old answer, or none, everything stays, for that account only. What stays is named once,
 *   with an offer to remove it (Bryan, 29 December 2026), for a computer that others use too.
 * - Another Google account connected: files of the one before stay apart until the musician says yes (`earlier`).
 * - Disconnected, or sync switched off: the files stay, and My files stays open for them.
 */

export interface DriveDeps {
  ask?: Ask;
  /** Whether the feature is on; null while that isn't known yet. */
  on(): boolean | null;
  /** The browser's private storage; null where a page can't write to it. */
  root(): Promise<DirHandle | null>;
  service(tokens: AccessTokens): CloudService;
  go(url: string): void;
  /** An empty tab, opened in the press; null where the browser blocks it. */
  tab(): { go(url: string): void; close(): void } | null;
}

/** An offer to connect after a download, with every file downloaded while it stood. */
interface Offering {
  files: Downloaded[];
}

interface Opened {
  id: string;
  local: DirectoryStore;
  /** Null: the browser's own folder. */
  folder: FileStore | null;
  store: CloudStore;
  sync: DriveSync;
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
  /** Connections before it (another Google account), while the browser holds files of theirs. */
  before?: string[];
  on?: boolean;
  offered?: boolean;
  /** How often they said "Not now", and until when nothing offers to connect by itself. */
  notNow?: number;
  quietUntil?: number;
}

/** What signing out left in the browser: which files exactly, and why. */
interface Left {
  /**
   * not-sent: Drive said it hasn't got them. not-asked: Drive couldn't be asked. not-connected: disconnected before.
   * earlier: they are all from an account connected before.
   */
  why: "not-sent" | "not-asked" | "not-connected" | "earlier";
  /** By connection. */
  places: Place[];
}
/** What a look at the browser's folders of some connections found. */
interface Look {
  places: Place[];
  /** Surely nothing there: the browser's storage opened, and the folder is missing or empty. */
  empty: string[];
  /** Why the rest couldn't be read. Those may still hold files. */
  problem: Error | null;
}
interface Place {
  id: string;
  files: Pick<FileEntry, "path" | "name" | "size" | "modified">[];
}

const RETURN = "practice-lab:files-drive-return";
const LEFT = "practice-lab:files-drive-left";
const FOLDER = "my-files";
/** How long signing out waits for the last files to go up. */
const LAST_SEND_MS = 5_000;
const ROUND_MS = 5 * 60_000;
/** Coming back to the page looks for changes, but not on every glance away. */
const GLANCE_MS = 30_000;
const DAY_MS = 24 * 60 * 60_000;
/** After "Not now" the offer rests this long, and after the second one it never comes again. */
const NOT_NOW_MS = 30 * DAY_MS;
const NOT_NOW_MOST = 2;
/** How long an offer waits for the tool to be quiet, and a downloaded file for the tab at Google. */
const OFFER_WAITS_MS = 10 * 60_000;
const QUIET_LOOK_MS = 1_000;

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
function connected(uid: string, id: string) {
  const { id: was, before = [] } = allKnown()[uid] ?? {};
  const others = new Set(was ? [...before, was] : before);
  others.delete(id);
  setKnown(uid, { id, before: [...others], on: true });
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
      // An iPad's Safari says it is a Mac; its touch screen tells.
      [/Mac/, navigator.maxTouchPoints > 1 ? "iPad" : "Mac"],
      [/Windows/, "Windows"],
    ],
    "computer",
  );
  return `${browser} on ${system}`;
}

const usual: DriveDeps = {
  on: () => driveHere(),
  root: browserRoot,
  service: (tokens) => new GoogleDrive(tokens),
  go: (url) => location.assign(url),
  tab: () => {
    const tab = window.open("", "_blank");
    // Google's page gets no hold on this one. The tab may still close itself, because a page opened it.
    if (tab) tab.opener = null;
    return (
      tab && {
        go: (url) => (tab.location.href = url),
        close: () => tab.close(),
      }
    );
  },
};

/** My files says it itself, and a live lesson isn't the moment. */
const elsewhere = () => /^\/(files|live)\b/.test(location.pathname);

export class DriveFiles {
  #account: DriveAccount | null = null;
  /** The account is known, even if it is nobody. */
  #followed = false;
  #open: Opened | null = null;
  #kept: Kept | null = null;
  /** Signing out: the store that was asked to send its last files, and whether Drive then had the last word. */
  #leaving: {
    open: Opened | null;
    asked: boolean;
    kept: Kept | null;
    before: string[];
  } | null = null;
  /** How many files of accounts connected before are still apart. */
  #earlier = 0;
  #canConnect = false;
  /** Because this browser doesn't keep files here. */
  #refused = false;
  #googleAccount = false;
  /** The Worker hasn't answered yet: ask again. */
  #unsure = false;
  #lastLook = 0;
  #offering: Offering | null = null;
  /** A tab is at Google, and these files go along once it is connected. */
  #aside: {
    account: DriveAccount;
    files: Downloaded[];
    until: number;
    /** They came back without connecting and were offered it once more, or said "Not now": no offer again. */
    offeredAgain?: boolean;
    /** "Not now" while the tab was open: connecting there still works, and the files stay in Downloads. */
    declined?: boolean;
  } | null = null;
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
      // Somebody is signed in again: what was left is theirs to see in My files, or not theirs to remove.
      if (mine) takeSession(LEFT);
      if (this.#account !== mine) return;
      this.#canConnect = this.#refused = false;
      this.#kept = null;
      this.#earlier = 0;
      if (!mine) {
        setCloudFlag(null);
        setCloudFiles(null);
        return;
      }
      await loadFiles();
      const known = allKnown()[mine.account.id];
      if (this.deps.on() !== false && known?.on && known.id)
        await this.#show(known.id);
      await this.#check();
      if (fresh) this.#offer();
    });
  }

  /** Watches for the page coming back, the connection coming back, and time passing. */
  watch(): () => void {
    const look = () => {
      if (document.visibilityState !== "visible") return;
      this.look();
      void this.#fromAside(true);
    };
    // The tab at Google noted the connection.
    const noted = ({ key }: StorageEvent) => {
      if (key === KNOWN) void this.#fromAside();
    };
    const online = () => this.look(true);
    const offBase = onFilesBase(() => void this.#next(() => this.#again()));
    const timer = window.setInterval(look, ROUND_MS);
    document.addEventListener("visibilitychange", look);
    window.addEventListener("online", online);
    window.addEventListener("storage", noted);
    setDownloadOffer(this.offerDownload);
    return () => {
      setDownloadOffer(null);
      window.removeEventListener("storage", noted);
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
    const on = this.deps.on();
    const known = allKnown()[uid];
    const root = on ? await this.deps.root() : null;
    if (!on || !root) {
      this.#canConnect = false;
      this.#refused = Boolean(on) && hasParts();
      // Not known yet isn't off: things stay as this browser last saw them.
      if (on === null && known?.on && known.id) return this.#show(known.id);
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
    const { drive, available, googleAccount } = answer;
    this.#googleAccount = googleAccount;
    const refused = available && !drive && !(await keepsFiles(root));
    if (this.#account !== account) return;
    this.#refused = refused;
    this.#canConnect = available && !refused && (!drive || drive.ended);
    if (drive && available) {
      connected(uid, drive.id);
      return this.#show(drive.id);
    }
    if (allKnown()[uid]) setKnown(uid, { on: false });
    return this.#rest();
  }

  /** After the folder was picked, allowed or given up. */
  async #again() {
    if (!this.#account) return;
    const known = allKnown()[this.#account.account.id];
    if (this.deps.on() !== false && known?.on && known.id)
      await this.#show(known.id);
    else await this.#rest();
  }

  /** Null when it isn't there, and also when the browser's storage can't be opened just now. */
  async #browserFolder(id: string, create: boolean) {
    const root = await this.deps.root();
    return root && this.#folderIn(root, id, create);
  }

  async #folderIn(root: DirHandle, id: string, create: boolean) {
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
    const local = folder
      ? (folder as DirectoryStore)
      : await this.#browserFolder(id, true);
    if (folder) await this.#gather(folder, [id], id);
    await this.#lookBefore(this.#account!.account.id);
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
    this.#kept = null;
    if (id && base.status === "ready") await this.#gather(base.store, [id], id);
    await this.#lookBefore(uid);
    const store = id ? await this.#browserFolder(id, false) : null;
    if (id && store && (await store.all()).length) this.#kept = { id, store };
    this.#publish();
  }

  /** They said yes: files of the accounts connected before go with the others, and up to the account connected now. */
  readonly #addEarlier = (): Promise<void> =>
    this.#next(async () => {
      const uid = this.#account?.account.id;
      const { id, before = [] } = (uid && allKnown()[uid]) || {};
      if (!uid || !id) return;
      const base = filesBase();
      const into =
        this.#open?.local ??
        (base.status === "ready"
          ? base.store
          : await this.#browserFolder(id, true));
      if (!into) return;
      await this.#gather(into, before);
      if (!this.#open) return this.#rest();
      await this.#lookBefore(uid);
      this.#publish();
      void this.#open.store.engine.sync();
    });

  /**
   * Brings the files the browser kept for these connections into one place: those of the same connection when a
   * folder was picked after all, and those of an earlier one only after a yes. A file leaves its old place only once
   * it is in the new one, and what can't be moved stays where it is until the next time.
   *
   * A file the new place already has, with the same name and bytes, isn't put there twice. The folder's own copy stays
   * where the musician keeps it; for files of the connection in use (`own`), the one in Drive then follows it.
   */
  async #gather(
    into: FileStore,
    connections: readonly string[],
    own: string | null = null,
  ) {
    const there = await into.all().catch((): FileEntry[] => []);
    for (const from of connections) {
      try {
        const root = await this.deps.root();
        if (!root) continue;
        const store = await this.#folderIn(root, from, false);
        const files = store ? await store.all() : [];
        const places = new Set(files.map(placeKey));
        for (const file of files)
          await holdChanges(async () => {
            const bytes = await store!.read(file);
            // Each of the folder's files stands for one of ours: a recording kept in two places stays in two.
            const same = await sameFileIn(into, there, file, places, bytes);
            if (same) there.splice(there.indexOf(same), 1);
            const to = same ?? (await into.save(file.path, file.name, bytes));
            if (from === own) await handOver(from, file, to);
            await store!.remove(file);
          });
        // Another tab may have saved one there meanwhile.
        if ((await store?.all())?.length) continue;
        await new DeviceIndex(`${from}:browser`).clear();
      } catch (error) {
        console.warn("My files couldn't bring all files together", error);
      }
    }
  }

  /** The files in the browser's folders of these connections. One that can't be read doesn't hide the others. */
  async #lookIn(ids: readonly string[]): Promise<Look> {
    const look: Look = { places: [], empty: [], problem: null };
    for (const id of ids) {
      try {
        const root = await this.deps.root();
        if (!root) throw new Error("The browser's storage couldn't be opened");
        const files = await (await this.#folderIn(root, id, false))?.all();
        if (files?.length) look.places.push({ id, files });
        else look.empty.push(id);
      } catch (error) {
        look.problem ??=
          error instanceof Error ? error : new Error(String(error));
      }
    }
    return look;
  }

  /**
   * Counts the files of accounts connected before, for the question in My files. Never throws: today's files must open
   * whatever an old folder does. An account is forgotten only when there is surely nothing of it left.
   */
  async #lookBefore(uid: string): Promise<void> {
    const look = await this.#lookIn(allKnown()[uid]?.before ?? []);
    this.#earlier = countOf(look.places);
    if (look.problem)
      console.warn("My files couldn't read all earlier files", look.problem);
    try {
      for (const id of look.empty)
        await new DeviceIndex(`${id}:browser`).clear();
      if (look.empty.length)
        setKnown(uid, {
          before: (allKnown()[uid]?.before ?? []).filter(
            (id) => !look.empty.includes(id),
          ),
        });
    } catch (error) {
      console.warn("My files couldn't forget an earlier account", error);
    }
  }

  #publish() {
    const open = this.#open;
    const inBrowser =
      open && !open.folder ? open.store : (this.#kept?.store ?? null);
    setCloudFlag(
      open && !open.folder
        ? "on"
        : open || inBrowser || this.#canConnect || this.#earlier
          ? "here"
          : null,
    );
    setCloudFiles({
      connect: this.#canConnect ? this.connect : null,
      refused: this.#refused,
      sync: open?.sync ?? null,
      inBrowser,
      over: open?.folder ? { folder: open.folder, store: open.store } : null,
      earlier: this.#earlier
        ? { count: this.#earlier, add: this.#addEarlier }
        : null,
    });
  }

  #close(): Opened | null {
    const open = this.#open;
    this.#open = null;
    open?.store.engine.stop();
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
    // Signed out in this tab. In another one, that tab says what stays.
    const here = leaving && leaving.open === open ? leaving : null;
    let why: Left["why"] = "earlier";
    const places: Place[] = [];
    if (open && !open.folder && here?.asked) {
      why = "not-sent";
      const files = await holdChanges(() => tidy(open.id, open.local));
      places.push({ id: open.id, files });
    } else if (open) {
      await holdChanges(() => new DeviceIndex(indexName(open)).rest());
      if (!open.folder && here) {
        why = "not-asked";
        places.push({ id: open.id, files: await open.local.all() });
      }
    } else if (here?.kept) {
      why = "not-connected";
      places.push({ id: here.kept.id, files: await here.kept.store.all() });
    }
    if (!countOf(places)) why = "earlier";
    if (!here) return;
    // What can't be read can't be named. It stays, and is there at the next sign-in.
    const before = await this.#lookIn(here.before);
    noteLeft(why, [...places, ...before.places]);
  }

  /** Before signing out: the last files get a moment to go up, and Drive to say what it has. */
  async send(): Promise<void> {
    const open = this.#open;
    const kept = this.#kept;
    const uid = this.#account?.account.id;
    const before = (uid && allKnown()[uid]?.before) || [];
    this.#leaving = null;
    if (open || kept || before.length)
      this.#leaving = {
        open,
        asked: !open || open.folder ? false : await ask(open),
        kept,
        before,
      };
  }

  /**
   * How many files are only in this browser: neither in Drive nor in a folder on the computer. Throws when that
   * can't be said now, because nobody is known to be signed in yet, a folder can't be read or Drive doesn't answer.
   */
  async unsent(): Promise<number> {
    await this.#work;
    if (!this.#account) throw new Error("My files isn't open yet");
    const { id, before: earlier = [] } =
      allKnown()[this.#account.account.id] ?? {};
    const open = this.#open;
    const inUse = open !== null && !open.folder;
    // Nothing in the browser's folders is in use then, so all that is there is only there.
    const look = await this.#lookIn(id && !inUse ? [id, ...earlier] : earlier);
    if (look.problem) throw look.problem;
    const before = countOf(look.places);
    if (!inUse) return before;
    const asked = await ask(open);
    const files = (await open.local.all()).length;
    if (!files) return before;
    const { unsent } = await sortOut(open.id, open.local);
    if (asked || unsent) return before + unsent;
    // Google ended the connection: Drive won't say, so all of them count.
    if (open.store.engine.status.state === "signed-out") return before + files;
    throw new Error("Google Drive didn't answer");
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

  /** What signing out left behind, said once, with the offer to remove it. Only while nobody is signed in. */
  sayWhatStayed() {
    const note = takeSession(LEFT);
    if (!note || this.#account) return;
    let left: Left;
    try {
      left = JSON.parse(note) as Left;
    } catch {
      return;
    }
    const count = countOf(left.places ?? []);
    if (!count) return;
    announce({
      type: "left",
      title: tn(
        count,
        "{count} file stays in this browser",
        "{count} files stay in this browser",
      ),
      detail:
        left.why === "not-sent"
          ? tn(
              count,
              "It isn't in your Google Drive yet, and goes up when you sign in here again. Removing it can't be undone.",
              "They aren't in your Google Drive yet, and go up when you sign in here again. Removing them can't be undone.",
            )
          : left.why === "not-asked"
            ? tn(
                count,
                "Google Drive couldn't be reached, so it may not be there yet. Sign in here again to bring it up to date. Removing it can't be undone.",
                "Google Drive couldn't be reached, so some may not be there yet. Sign in here again to bring them up to date. Removing them can't be undone.",
              )
            : left.why === "earlier"
              ? tn(
                  count,
                  "It's from another Google Drive you connected before, so this may be the only copy. It's in My files when you sign in here again. Removing it can't be undone.",
                  "They're from another Google Drive you connected before, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.",
                )
              : tn(
                  count,
                  "Google Drive isn't connected, so this may be the only copy. It's in My files when you sign in here again. Removing it can't be undone.",
                  "Google Drive isn't connected, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.",
                ),
      remove: () => this.#removeLeft(left),
      untilSignedIn: (close) =>
        this.subscribe(() => {
          if (this.#account) close();
        }),
    });
  }

  /**
   * They pressed Remove: exactly the files they were told about go, and only while nobody is signed in. One that has
   * changed since stays. Drive isn't touched: its records of these files go too, so none of this looks like a delete.
   */
  #removeLeft({ places }: Left): Promise<number> {
    return this.#next(async () => {
      let removed = 0;
      for (const place of places) removed += await this.#removeFrom(place);
      return removed;
    });
  }

  async #removeFrom({ id, files }: Place): Promise<number> {
    const store = await this.#browserFolder(id, false);
    if (!store || this.#account) return 0;
    return holdChanges(async () => {
      const index = new DeviceIndex(`${id}:browser`);
      const records = await index.all();
      const drop: string[] = [];
      let removed = 0;
      for (const file of await store.all()) {
        const told = files.some(
          (one) => placeKey(one) === placeKey(file) && sameBytes(one, file),
        );
        if (!told) continue;
        await store.remove(file);
        removed += 1;
        for (const { key, local } of records)
          if (local && placeKey(local) === placeKey(file)) drop.push(key);
      }
      await index.write({ drop });
      await index.rest();
      return removed;
    });
  }

  /** Offered once by itself, to someone whose sign-in already is their Google account. */
  #offer() {
    const uid = this.#account?.account.id;
    if (!uid || !this.#canConnect || !this.#googleAccount) return;
    if (this.#open || allKnown()[uid]?.offered) return;
    // My files says it itself; and never where leaving the page could lose work.
    if (/^\/(files|new|live)\b|\/edit$/.test(location.pathname)) return;
    setKnown(uid, { offered: true, quietUntil: Date.now() + DAY_MS });
    announce({
      type: "drive",
      connect: this.connect,
      notNow: () => this.#notNow(uid),
    });
  }

  #notNow(uid: string) {
    setKnown(uid, {
      notNow: (allKnown()[uid]?.notNow ?? 0) + 1,
      quietUntil: Date.now() + NOT_NOW_MS,
    });
    if (this.#aside)
      this.#aside = {
        ...this.#aside,
        files: [],
        offeredAgain: true,
        declined: true,
      };
  }

  /**
   * A file was downloaded because there is no My files here: offers to connect Google Drive, which the file then goes
   * to as well. Only to someone who can and never did, at most once a day, and once the tool is quiet.
   */
  readonly offerDownload = (file: Downloaded): boolean => {
    if (this.#offering) {
      this.#offering.files.push(file);
      return true;
    }
    const account = this.#account;
    const uid = account?.account.id;
    if (this.#atGoogle() && !this.#aside!.declined) {
      // The tab is still at Google: this one goes along too.
      this.#aside!.files.push(file);
      return true;
    }
    // Until it has been tried with the real Google (flags.ts).
    if (!triesNew()) return false;
    if (!uid || !this.#canConnect || this.#open) return false;
    if (navigator.onLine === false) return false;
    if (!["none", "unavailable"].includes(filesBase().status)) return false;
    const { id, notNow = 0, quietUntil = 0 } = allKnown()[uid] ?? {};
    if (elsewhere() || id || notNow >= NOT_NOW_MOST || Date.now() < quietUntil)
      return false;
    this.#offerFor(file.name, [file]);
    return true;
  };

  /** The offer itself, once the tool is quiet, for these files and those downloaded while it stands. */
  #offerFor(name: string, files: Downloaded[]) {
    const account = this.#account!;
    const uid = account.account.id;
    const mine: Offering = { files };
    this.#offering = mine;
    const closed = () => {
      if (this.#offering === mine) this.#offering = null;
    };
    const giveUp = Date.now() + OFFER_WAITS_MS;
    const show = () => {
      if (
        this.#account !== account ||
        this.#open ||
        elsewhere() ||
        Date.now() > giveUp
      )
        return closed();
      if (toolBusy()) return void setTimeout(show, QUIET_LOOK_MS);
      setKnown(uid, { quietUntil: Date.now() + DAY_MS });
      announce({
        type: "offer",
        name,
        places: [(from) => this.connect(from, { aside: files })],
        notNow: () => this.#notNow(uid),
        closed,
      });
    };
    show();
  }

  /** A tab went to Google for this account not long ago. */
  #atGoogle(): boolean {
    return (
      this.#aside !== null &&
      this.#aside.account === this.#account &&
      Date.now() <= this.#aside.until
    );
  }

  /** Connects in a tab of its own, so that a tool with its settings, and what is open in it, stays as it is. */
  async #connectAside(files: Downloaded[]): Promise<void> {
    // In the press itself, or the browser blocks it.
    const tab = this.deps.tab();
    // This page never leaves for it: a take or a tool being made may be open.
    if (!tab) throw new TabBlocked();
    const account = this.#account!;
    try {
      const url = await account.start();
      noteAside(url);
      this.#aside = { account, files, until: Date.now() + OFFER_WAITS_MS };
      void navigator.storage?.persist?.().catch(() => {});
      tab.go(url);
    } catch (error) {
      tab.close();
      throw error;
    }
  }

  /** Back from that tab, or a word from it: when it connected, the files that were downloaded go to My files too. */
  async #fromAside(back = false): Promise<void> {
    const aside = this.#aside;
    if (!aside) return;
    await this.recheck();
    if (this.#aside !== aside) return;
    const over = !this.#atGoogle();
    if (!this.#open && !over) {
      // They came back without connecting, or closed that tab: they can try again, with the same files.
      if (back && !aside.offeredAgain && !this.#offering && !elsewhere()) {
        aside.offeredAgain = true;
        this.#offerFor(aside.files[0]!.name, aside.files);
      }
      return;
    }
    this.#aside = null;
    if (over) return;
    for (const { name, blob, hint } of aside.files)
      // One that can't be kept is in Downloads all the same, and the note says so.
      await saveToMyFiles(name, blob, hint, false).catch((error: unknown) =>
        announce({
          type: "failed",
          name,
          reason: error instanceof Error ? error.message : "",
        }),
      );
  }

  readonly connect: Connect = async (from, { aside } = {}) => {
    if (aside) return this.#connectAside(aside);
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

  /** Before the account is deleted: the Worker drops its key while it can still be asked. The files stay as they are. */
  async endKey(): Promise<void> {
    await this.#work;
    if (!this.#account) throw new Error("My files isn't open yet");
    await this.#account.disconnect();
  }

  async disconnect(): Promise<{ cancelled: boolean }> {
    const account = this.#account!;
    const answer = await account.disconnect();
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

/**
 * The file in `store` with this one's name and bytes: at the same place, or else the only one elsewhere. Not one at
 * the place of another file that moves (`places`): that one is its match.
 */
async function sameFileIn(
  store: FileStore,
  files: readonly FileEntry[],
  file: FileEntry,
  places: ReadonlySet<string>,
  bytes: Blob,
): Promise<FileEntry | null> {
  const alike: FileEntry[] = [];
  for (const one of files) {
    if (one.name.toLowerCase() !== file.name.toLowerCase()) continue;
    if (one.size !== bytes.size) continue;
    const here = placeKey(one) === placeKey(file);
    if (!here && places.has(placeKey(one))) continue;
    // One that can't be read, or went meanwhile, counts as another file: then both stay.
    const other = await store.read(one).catch(() => null);
    if (!other || !(await equalBytes(other, bytes).catch(() => false)))
      continue;
    if (here) return one;
    alike.push(one);
  }
  return alike.length === 1 ? alike[0]! : null;
}

const PART = 4 * 1024 * 1024;
/** A part at a time: a recording can be large. */
async function equalBytes(a: Blob, b: Blob): Promise<boolean> {
  if (a.size !== b.size) return false;
  for (let at = 0; at < a.size; at += PART) {
    const [x, y] = await Promise.all(
      [a, b].map(
        async (blob) =>
          new Uint8Array(await blob.slice(at, at + PART).arrayBuffer()),
      ),
    );
    if (x!.length !== y!.length || x!.some((byte, i) => byte !== y![i]))
      return false;
  }
  return true;
}

/**
 * What is known of the browser's copy now goes for the one in the folder: the same file in Drive, which gets the
 * folder's place. Without this, one with another name or folder than in Drive would be there twice. Nothing is sent
 * before a yes.
 */
async function handOver(id: string, file: FileEntry, to: FileEntry) {
  const record = (await new DeviceIndex(`${id}:browser`).all()).find(
    ({ local }) => local && placeKey(local) === placeKey(file),
  );
  if (!record?.cloud || record.trash) return;
  const index = new DeviceIndex(`${id}:folder`);
  const known = await index.all();
  const taken = known.some(
    ({ local, cloud }) =>
      local &&
      (placeKey(local) === placeKey(to) || cloud?.id === record.cloud!.id),
  );
  if (taken) return;
  const place = { path: [...to.path], name: to.name };
  await index.write({
    put: [
      {
        ...record,
        local: { ...place, size: to.size, modified: to.modified },
        want: placeKey(to) === placeKey(record.cloud) ? null : place,
        session: null,
        // Changed since the last look at the browser's folder: Drive hasn't got that yet.
        edited: record.edited || !sameBytes(record.local!, file),
      },
    ],
    drop: known
      .filter(({ cloud }) => cloud?.id === record.cloud!.id)
      .map(({ key }) => key),
  });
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

/** Takes out what Drive has. The files that stay. */
async function tidy(id: string, local: DirectoryStore): Promise<FileEntry[]> {
  const { index, sent } = await sortOut(id, local);
  for (const { file } of sent) await local.remove(file);
  await index.write({ drop: sent.map(({ key }) => key) });
  await index.rest();
  return local.all();
}

const countOf = (places: readonly Place[]) =>
  places.reduce((sum, { files }) => sum + files.length, 0);

function noteLeft(why: Left["why"], places: readonly Place[]) {
  if (!countOf(places)) return;
  const left: Left = {
    why,
    places: places.map(({ id, files }) => ({
      id,
      files: files.map(({ path, name, size, modified }) => ({
        path,
        name,
        size,
        modified,
      })),
    })),
  };
  setSession(LEFT, JSON.stringify(left));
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
