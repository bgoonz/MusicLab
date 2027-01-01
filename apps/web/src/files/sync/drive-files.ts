import { showNotice } from "../../app/interaction/undo-and-retry/undo";
import { t, tn } from "../../i18n";
import { IS_NATIVE } from "../../platform";
import { toolBusy } from "../../services/tools/tool-busy";
import { announce } from "../saving/announce";
import { cloudName, isService, type ServiceId } from "../connect/cloud-name";
import { DirectoryStore, type DirHandle } from "../storage/directory-store";
import { noteAside, type DriveReturn } from "../connect/drive-return";
import { browserRoot, hasParts, keepsFiles } from "../storage/browser-storage";
import {
  DRIVE_RECORDS as KNOWN,
  KEEP_OPEN_BYTES,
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
  type CloudSides,
} from "../storage/location";
import { setDownloadOffer, TabBlocked, type Downloaded } from "../saving/offer";
import { saveToMyFiles } from "../saving/save";
import { partKey, sameBytes, type FileEntry, type FileStore } from "../store";
import { CloudError, placeKey, type CloudService } from "./clouds/cloud-service";
import type { CloudStore } from "./cloud-store";
import {
  DriveAccount,
  type Account,
  type Ask,
  type Connection,
  type FinishResult,
} from "./clouds/drive-account";
import { changeOver } from "./moving/change-over";
import { Dropbox } from "./clouds/dropbox";
import { appOwner, folderOwner, type FolderOwner } from "./folder-owner";
import { GoogleDrive, type AccessTokens } from "./clouds/google-drive";
import { MoveRecords, moveId } from "./moving/move-records";
import { openCloudStore } from "./open-cloud-store";
import { DeviceIndex } from "./sync-index";
import { webLocks } from "./sync-locks";
import {
  CHANGE,
  entryOf,
  isWaiting,
  type Network,
  type SyncEvent,
} from "./sync-engine";

/**
 * Follows who is signed in, and gives My files their Google Drive or Dropbox, one at a time
 * (docs/plans/product/my-files-sync.md#automatic-and-no-folder-to-pick):
 *
 * - Connected on any device: My files is there on this one too, by itself, in a folder the browser keeps. Someone
 *   who picked a folder on this computer keeps that one, and is asked before what is already in it goes up.
 * - Signed out: what is safely in Drive goes from the browser's folder. Safely means that Drive was asked during this
 *   very sign-out: after an old answer, or none, everything stays, for that account only. What stays is named once,
 *   with an offer to remove it (Bryan, 29 December 2026), for a computer that others use too.
 * - The iPhone app has one folder of its own for everybody. It is treated like a picked one: asked about when it has
 *   files already, and left alone when signing out, with nothing offered to remove.
 * - Another account or service connected: files of the one before stay apart until the musician says yes (`earlier`).
 * - Moved to the other service, here or on another device: the files here go along by themselves (`change-over.ts`).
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
  /** An empty tab, opened in the press; null where the browser blocks it. */
  tab(): { go(url: string): void; close(): void } | null;
  /** In the phone app, instead of `root`, `go` and `tab`: its side, or null in a build that can't sync. */
  app?(): Promise<AppSide | null>;
}

/** An offer to connect after a download, with every file downloaded while it stood. */
interface Offering {
  files: Downloaded[];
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
  /** Which place on this device, for its records. */
  place: string;
  /** The service or the Worker said no: it has to be connected again. */
  refused: boolean;
  /** Nothing was in the folder, so its sync started without a question. */
  begun: boolean;
  stop(): void;
}

/** Files the browser kept, with no connection now. */
interface Kept {
  id: string;
  service: ServiceId;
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
  /** Of those, the ones the musician moved away from, and when: what is here goes along without a question. */
  moved?: Record<string, { service: ServiceId; at: number }>;
  /** The browser's folder of a connection, where that isn't called after it (`movedOn`). */
  folders?: Record<string, string>;
  on?: boolean;
  /** This browser notes files' names for a move, until they sign out. */
  named?: boolean;
  offered?: boolean;
  /** How often they said "Not now", and until when nothing offers to connect by itself. */
  notNow?: number;
  quietUntil?: number;
}

/** What signing out left in the browser: which files exactly, and why. */
interface Left {
  /**
   * not-sent: the service said it hasn't got them. not-asked: it couldn't be asked. not-connected: disconnected before.
   * earlier: they are all from an account connected before.
   */
  why: "not-sent" | "not-asked" | "not-connected" | "earlier";
  /** Which one that was. */
  service: ServiceId;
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
const RETURN_SERVICE = "practice-lab:files-return-service";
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
/** How long an offer waits for the tool to be quiet, and a downloaded file for the tab at the service. */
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
function connected(uid: string, { id, service }: Connection) {
  const { id: was, before = [] } = allKnown()[uid] ?? {};
  const others = new Set(was ? [...before, was] : before);
  others.delete(id);
  setKnown(uid, { id, service, before: [...others], on: true });
}

/**
 * The musician uses another service now, chosen on this device or another. The browser's folder stays where it is and
 * becomes the new connection's (`changeOver` settles what is in it), and the old one gets the other's name for a folder.
 */
function movedOn(uid: string, now: Connection) {
  const { id, service = "google-drive", moved = {} } = allKnown()[uid] ?? {};
  if (!id || id === now.id || service === now.service || !now.chosenAt) return;
  const { [now.id]: _back, ...others } = moved;
  setKnown(uid, {
    moved: { ...others, [id]: { service, at: now.chosenAt } },
    folders: {
      ...allKnown()[uid]?.folders,
      [now.id]: folderName(id),
      [id]: folderName(now.id),
    },
  });
}

/** Signed out: what is known of a move keeps no names. Also where the page was closed before that was done. */
async function forgetNames(here: string | undefined) {
  for (const [uid, { named }] of Object.entries(allKnown())) {
    if (!named || uid === here) continue;
    try {
      for (const { id } of await MoveRecords.of(uid))
        await new MoveRecords(id).rest();
      setKnown(uid, { named: false });
    } catch (error) {
      console.warn("My files couldn't forget the files' names yet", error);
    }
  }
}

const isMoved = (id: string) =>
  Object.values(allKnown()).some(({ moved }) => moved?.[id]);

/** What the browser's folder of this connection is called. */
const folderName = (id: string): string =>
  Object.values(allKnown()).find(({ folders }) => folders?.[id])?.folders?.[
    id
  ] ?? id;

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
      // An iPad's Safari says it is a Mac; its touch screen tells.
      [/Mac/, navigator.maxTouchPoints > 1 ? "iPad" : "Mac"],
      [/Windows/, "Windows"],
    ],
    "computer",
  );
  // An iPad's web view says it is a Mac.
  if (native) return system === "Mac" ? "iPad" : system;
  return `${browser} on ${system}`;
}

let app: Promise<AppSide | null> | null = null;
const loadApp = () =>
  (app ??= import("../../native/cloud-sync").then((module) =>
    module.cloudSyncApp(),
  ));

const usual: DriveDeps = {
  on: () => driveHere(),
  root: IS_NATIVE ? async () => null : browserRoot,
  service: (service, tokens) =>
    service === "dropbox" ? new Dropbox(tokens) : new GoogleDrive(tokens),
  go: (url) => location.assign(url),
  tab: () => {
    const tab = window.open("", "_blank");
    // The service's page gets no hold on this one. The tab may still close itself, because a page opened it.
    if (tab) tab.opener = null;
    return (
      tab && {
        go: (url) => (tab.location.href = url),
        close: () => tab.close(),
      }
    );
  },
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
    case "beside":
      return t(
        "{cloud} is connected too. My files goes on with {other}, and what you save still goes there.",
        {
          cloud,
          other: cloudName(service === "dropbox" ? "google-drive" : "dropbox"),
        },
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
  /** What Connect is offered for. */
  #offers: ServiceId[] = [];
  /** Because this browser doesn't keep files here. */
  #refused = false;
  #googleAccount = false;
  /** For moving the files to the other service; null where that isn't offered. */
  #sides: CloudSides | null = null;
  /** Ends the copying. */
  #stopMove: (() => Promise<void>) | null = null;
  /** The Worker hasn't answered yet: ask again. */
  #unsure = false;
  /** The files here couldn't go along to the service that is in use now, so the old one is still open: try again. */
  #behind = false;
  #lastLook = 0;
  #offering: Offering | null = null;
  /** A tab is at the service, and these files go along once it is connected. */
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
    const stopMove = this.#stopMove;
    this.#stopMove = null;
    this.#sides = null;
    return this.#next(async () => {
      await stopMove?.();
      await this.#leave();
      await forgetNames(mine?.account.id);
      // Somebody is signed in again: what was left is theirs to see in My files, or not theirs to remove.
      if (mine) takeSession(LEFT);
      if (this.#account !== mine) return;
      this.#offers = [];
      this.#refused = false;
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
        await this.#show(known.id, known.service);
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
    // The tab at the service noted the connection.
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
    const status = this.#open?.store.engine.status;
    // Something was cut off: that doesn't wait. An upload is when the phone app is left; on the website files wait for
    // other reasons, such as a full Drive, and those stay the same from one glance to the next.
    const cutOff =
      status &&
      (status.state === "offline" ||
        (this.deps.app && status.waiting > status.held));
    if (!now && !cutOff && Date.now() - this.#lastLook < GLANCE_MS) return;
    this.#lastLook = Date.now();
    if (this.#unsure || this.#behind) void this.#next(() => this.#check());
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
    // The phone app keeps files in its own folder, so what a browser may refuse doesn't matter there.
    const { app } = this.deps;
    const root = on && !app ? await this.deps.root() : null;
    if (!on || !(app ? await app() : root)) {
      this.#offers = [];
      if (on !== null) this.#sides = null;
      this.#refused = Boolean(on) && !app && hasParts();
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
    const { connections, available, googleAccount, canMove } = answer;
    this.#googleAccount = googleAccount;
    // One at a time. With two (connected on two devices, or for moving the files), it is the one the musician chose.
    // Before anyone chose, this browser goes on with the one it knows, and a new one opens what the others use.
    const live = connections.filter(({ service }) =>
      available.includes(service),
    );
    const now =
      live.find(({ inUse, chosenAt }) => inUse && chosenAt) ??
      live.find(({ id }) => id === allKnown()[uid]?.id) ??
      live.find(({ inUse }) => inUse) ??
      live.find(({ ended }) => !ended) ??
      live[0];
    const refused =
      available.length > 0 && !now && !app && !(await keepsFiles(root));
    if (this.#account !== account) return;
    this.#refused = refused;
    this.#offers = refused
      ? []
      : !now
        ? available
        : now.ended
          ? [now.service]
          : [];
    this.#sides =
      now && canMove && !app ? this.#sidesOf(account, now, connections) : null;
    // Switched off, or nothing is connected: what was being copied stops too, and can go on another time.
    if (!this.#sides) {
      void this.#stopMove?.();
      this.#stopMove = null;
    }
    if (now) {
      movedOn(uid, now);
      connected(uid, now);
      return this.#show(now.id, now.service);
    }
    if (allKnown()[uid]) setKnown(uid, { on: false });
    return this.#rest();
  }

  /** The one in use and the other one, for moving. The same object while nothing changed. */
  #sidesOf(
    account: DriveAccount,
    { service, id }: Connection,
    connections: readonly Connection[],
  ): CloudSides {
    const second: ServiceId =
      service === "dropbox" ? "google-drive" : "dropbox";
    const live = connections.find(
      (each) => each.service === second && !each.ended,
    );
    const other = { service: second, id: live?.id ?? null };
    const was = this.#sides;
    if (was?.inUse.id === id && was.other.id === other.id) return was;
    return {
      account: account.account.id,
      inUse: { service, id },
      other,
      connect: this.#connect(second),
      storage: (side) =>
        this.deps.service(side.service, account.tokens(side.service, side.id)),
      use: (chosen) => account.use(chosen),
      stillInUse: async () => {
        const { connections: now } = await account.connections().catch(() => {
          throw new CloudError("offline");
        });
        return now.some((each) => each.inUse && each.id === id);
      },
      recheck: () => this.recheck(),
      disconnectOther: async () => {
        const answer = await account.disconnect(second);
        await this.recheck();
        return answer;
      },
      named: () => setKnown(account.account.id, { named: true }),
      onLeave: (stop) => (this.#stopMove = stop),
    };
  }

  /** After the folder was picked, allowed or given up. */
  async #again() {
    if (!this.#account) return;
    const known = allKnown()[this.#account.account.id];
    if (this.deps.on() !== false && known?.on && known.id)
      await this.#show(known.id, known.service);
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
      const dir = await all.getDirectoryHandle(folderName(id), { create });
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
    const app = inApp ? await this.deps.app?.() : null;
    const place = folder ? folderPlace(base) : "browser";
    if (folder && this.#open?.folder !== folder) {
      this.#close();
      await this.#gather(folder, [id], { id, place, service });
    }
    const local = folder ?? (await this.#browserFolder(id, true));
    const owner = inApp
      ? appOwner()
      : local && folderOwner((local as DirectoryStore).root);
    if (local && owner) {
      const last = await this.#bring(id, service, { local, owner, place });
      this.#behind = last !== null;
      if (last) {
        // The old one stays open meanwhile, with everything in it.
        if (this.#open?.id === last.id && this.#open.folder === folder)
          return this.#publish();
        ({ id, service } = last);
      }
    }
    this.#close();
    await this.#lookBefore(this.#account!.account.id);
    const store =
      local &&
      owner &&
      openCloudStore(
        local,
        this.deps.service(service, this.#account!.tokens(service, id)),
        {
          connection: id,
          device: deviceName(navigator.userAgent, inApp),
          place,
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
      retryFailed: () => engine.retryFailed(),
      disconnect: () => this.disconnect(),
    };
    // Everything in the browser's own folder was saved with this connection. A picked one may hold anything.
    const begun = !folder || (await local.all()).length === 0;
    const stop = app ? this.#mind(app, engine) : () => {};
    const opened: Opened = {
      id,
      service,
      local,
      folder,
      store,
      sync,
      owner,
      place,
      refused: false,
      begun,
      stop,
    };
    this.#open = opened;
    this.#kept = null;
    engine.onEvent((event) => tell(event, service));
    let was = engine.status.state;
    engine.onStatus(({ state }) => {
      // Taken back, ended or disconnected elsewhere: the Worker knows which.
      if (state === "signed-out" && was !== state) {
        opened.refused = true;
        void this.recheck();
      }
      if (state === "idle" && opened.refused) {
        opened.refused = false;
        if (this.#open === opened) this.#publish();
      }
      // Another tab changed over to the service in use now.
      const uid = this.#account?.account.id;
      if (
        state === "other-connection" &&
        was !== state &&
        uid &&
        allKnown()[uid]?.moved?.[id]
      )
        void this.recheck();
      if (state !== "syncing") was = state;
    });
    this.#publish();
    void (begun ? engine.begin() : engine.sync()).catch((error: unknown) => {
      console.warn("My files couldn't start syncing", error);
    });
  }

  /**
   * After a move the files in this folder still belong to the service before: they go along to `id`. Null when that is
   * done, or there is nothing to do; else the connection they are still with.
   */
  async #bring(
    id: string,
    service: ServiceId,
    { local, owner, place }: Pick<Opened, "local" | "owner" | "place">,
  ): Promise<{ id: string; service: ServiceId } | null> {
    const account = this.#account!;
    const moved = allKnown()[account.account.id]?.moved ?? {};
    const last = await owner.read().catch(() => null);
    const was = last && last !== id ? moved[last] : undefined;
    if (!last || !was) return null;
    const index = new DeviceIndex(indexName({ id: last, place }));
    // They never said yes to that one either, so My files asks, as for any folder.
    if (!(await index.agreed())) return null;
    try {
      const connect = (to: ServiceId, connection: string) =>
        this.deps.service(to, account.tokens(to, connection));
      const old = connect(was.service, last);
      const records = await new MoveRecords(moveId(last, id)).all();
      await changeOver({
        local,
        owner,
        locks: webLocks,
        from: { id: last, index, hash: (blob) => old.hash(blob) },
        to: {
          id,
          index: new DeviceIndex(indexName({ id, place })),
          service: connect(service, id),
        },
        chosenAt: was.at,
        copies: new Map(
          records.flatMap(({ key, copy }) => (copy ? [[key, copy]] : [])),
        ),
        signal: new AbortController().signal,
        ready: () => void this.#close(),
      });
      return null;
    } catch (error) {
      console.warn("My files couldn't change over yet", error);
      return { id: last, service: was.service };
    }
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
    const { id, service = "google-drive" } = allKnown()[uid] ?? {};
    const base = filesBase();
    this.#kept = null;
    if (id && base.status === "ready")
      await this.#gather(base.store, [id], {
        id,
        place: folderPlace(base),
        service,
      });
    await this.#lookBefore(uid);
    const store = id ? await this.#browserFolder(id, false) : null;
    if (id && store && (await store.all()).length)
      this.#kept = { id, service, store };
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
   *
   * The folder may also have an older version, from when it was in use before. Nothing here counts on the service to bring
   * the newer one: it may be offline, ended or disconnected.
   */
  async #gather(
    into: FileStore,
    connections: readonly string[],
    own: { id: string; place: string; service: ServiceId } | null = null,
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
            const older =
              from === own?.id &&
              (await replaceOlder(into, there, own, file, bytes));
            if (older === "done") return store!.remove(file);
            // Each of the folder's files stands for one of ours: a recording kept in two places stays in two.
            const same = await sameFileIn(into, there, file, places, bytes);
            if (same) there.splice(there.indexOf(same), 1);
            const to = same ?? (await into.save(file.path, file.name, bytes));
            if (from === own?.id) await handOver(from, own.place, file, to);
            if (older === "unsure" && !same)
              tell(
                { type: "kept-both", name: file.name, kept: to.name },
                own!.service,
              );
            await store!.remove(file);
          });
        // Another tab may have saved one there meanwhile.
        if ((await store?.all())?.length) continue;
        // Its records may be of files that still have to go along (`#bring`).
        if (isMoved(from)) continue;
        await new DeviceIndex(`${from}:browser`).clear();
      } catch (error) {
        console.warn("My files couldn't bring all files together", error);
      }
    }
  }

  /** The files in the browser's folders of these connections. One that can't be read doesn't hide the others. */
  async #lookIn(ids: readonly string[]): Promise<Look> {
    const look: Look = { places: [], empty: [], problem: null };
    // The phone app has no such folders. The connections stay known, so that `forget` finds their records.
    if (this.deps.app) return look;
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
    // One they moved away from stays known: other folders on this computer may still be with it.
    const empty = look.empty.filter((id) => !isMoved(id));
    try {
      for (const id of empty) await new DeviceIndex(`${id}:browser`).clear();
      if (empty.length)
        setKnown(uid, {
          before: (allKnown()[uid]?.before ?? []).filter(
            (id) => !empty.includes(id),
          ),
        });
    } catch (error) {
      console.warn("My files couldn't forget an earlier account", error);
    }
  }

  #publish() {
    const open = this.#open;
    // The Worker may not know yet: when somebody deletes our folder in Dropbox, Dropbox ends the connection, and only
    // its own answers say so.
    const offers =
      open?.refused && !this.#offers.length ? [open.service] : this.#offers;
    const inBrowser =
      open && !open.folder ? open.store : (this.#kept?.store ?? null);
    setCloudFlag(
      open && !open.folder
        ? "on"
        : open || inBrowser || offers.length || this.#earlier
          ? "here"
          : null,
    );
    setCloudFiles({
      connect: offers.map((service) => this.#connect(service)),
      refused: this.#refused,
      unsure: this.#unsure ? () => void this.recheck() : null,
      sync: open?.sync ?? null,
      move: this.#sides,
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
    // Signed out in this tab. In another one, that tab says what stays.
    const here = leaving && leaving.open === open ? leaving : null;
    let why: Left["why"] = "earlier";
    const places: Place[] = [];
    if (open && !open.folder && here?.asked) {
      why = "not-sent";
      const files = await holdChanges(() => tidy(open.id, open.local));
      places.push({ id: open.id, files });
    } else if (open) {
      await holdChanges(() => restAll(open));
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
    const service = open?.service ?? here.kept?.service ?? "google-drive";
    noteLeft(why, service, [...places, ...before.places]);
  }

  /** Before signing out: the last files get a moment to go up, and the service to say what it has. */
  async send(): Promise<void> {
    // The files may just be going along to another service.
    await Promise.race([this.#work, after(LAST_SEND_MS)]);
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
    // The connection was ended: the service won't say, so all of them count.
    if (open.store.engine.status.state === "signed-out") return before + files;
    throw new Error(`${open.service} didn't answer`);
  }

  /** The account was deleted: nothing of it stays in the browser's storage. */
  async forget(uid: string): Promise<void> {
    await this.follow(null);
    const { id, before = [] } = allKnown()[uid] ?? {};
    const ids = id ? [id, ...before] : before;
    const folders = ids.map(folderName);
    setKnown(uid, null);
    for (const { id: move } of await MoveRecords.of(uid).catch(() => []))
      await new MoveRecords(move).clear();
    const root = await this.deps.root();
    const all = await root?.getDirectoryHandle(FOLDER).catch(() => null);
    for (const each of ids)
      for (const place of await DeviceIndex.placesOf(each))
        await new DeviceIndex(`${each}:${place}`).clear();
    for (const folder of folders)
      await all?.removeEntry(folder, { recursive: true }).catch(() => {});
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
    const cloud = cloudName(
      isService(left.service) ? left.service : "google-drive",
    );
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
              "It isn't in {cloud} yet. Sign in here again to add it. Removing it can't be undone.",
              "They aren't in {cloud} yet. Sign in here again to add them. Removing them can't be undone.",
              { cloud },
            )
          : left.why === "not-asked"
            ? tn(
                count,
                "{cloud} couldn't be reached, so it may not be there yet. Sign in here again to bring it up to date. Removing it can't be undone.",
                "{cloud} couldn't be reached, so some may not be there yet. Sign in here again to bring them up to date. Removing them can't be undone.",
                { cloud },
              )
            : left.why === "earlier"
              ? tn(
                  count,
                  "It's from another account you connected before, so this may be the only copy. It's in My files when you sign in here again. Removing it can't be undone.",
                  "They're from another account you connected before, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.",
                )
              : tn(
                  count,
                  "{cloud} isn't connected, so this may be the only copy. It's in My files when you sign in here again. Removing it can't be undone.",
                  "{cloud} isn't connected, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.",
                  { cloud },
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
    if (!uid || !this.#offers.includes("google-drive")) return;
    if (!this.#googleAccount) return;
    if (this.#open || allKnown()[uid]?.offered) return;
    // My files says it itself; and never where leaving the page could lose work.
    if (/^\/(files|new|live)\b|\/edit$/.test(location.pathname)) return;
    setKnown(uid, { offered: true, quietUntil: Date.now() + DAY_MS });
    announce({
      type: "drive",
      connect: this.#connect("google-drive"),
      notNow: () => this.#notNow(uid),
    });
  }

  #connect(service: ServiceId): Connect {
    return {
      service,
      start: async (from, { aside } = {}) => {
        if (aside) return this.#connectAside(service, aside);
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
    const result = await this.finish(back.state, back.code, service).catch(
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

  /**
   * Whether My files has a question before anything goes up: this folder had files, and nobody has said yes. Never
   * throws: when it can't be read, My files is where to look.
   */
  async asks(): Promise<boolean> {
    const open = this.#open;
    if (!open?.folder || open.begun) return false;
    try {
      return (
        (await open.owner.read()) !== open.id ||
        !(await new DeviceIndex(indexName(open)).agreed())
      );
    } catch {
      return true;
    }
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
   * A file was downloaded because there is no My files here: offers to connect Google Drive or Dropbox, which the file
   * then goes to as well. Only to someone who can and never did, at most once a day, and once the tool is quiet.
   */
  readonly offerDownload = (file: Downloaded): boolean => {
    if (this.#offering) {
      this.#offering.files.push(file);
      return true;
    }
    const account = this.#account;
    const uid = account?.account.id;
    if (this.#atService() && !this.#aside!.declined) {
      // The tab is still at the service: this one goes along too.
      this.#aside!.files.push(file);
      return true;
    }
    // The phone app's sign-in window has no tab to open aside; there a save goes to the app's folder anyway.
    if (this.deps.app) return false;
    // Until it has been tried with the real Google (flags.ts).
    if (!triesNew()) return false;
    if (!uid || !this.#offers.length || this.#open) return false;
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
        places: this.#offers.map((service) => {
          const { start } = this.#connect(service);
          return {
            service,
            start: (from) => start(from, { aside: files }),
          };
        }),
        notNow: () => this.#notNow(uid),
        closed,
      });
    };
    show();
  }

  /** A tab went to the service for this account not long ago. */
  #atService(): boolean {
    return (
      this.#aside !== null &&
      this.#aside.account === this.#account &&
      Date.now() <= this.#aside.until
    );
  }

  /** Connects in a tab of its own, so that a tool with its settings, and what is open in it, stays as it is. */
  async #connectAside(service: ServiceId, files: Downloaded[]): Promise<void> {
    // In the press itself, or the browser blocks it.
    const tab = this.deps.tab();
    // This page never leaves for it: a take or a tool being made may be open.
    if (!tab) throw new TabBlocked();
    const account = this.#account!;
    try {
      const url = await account.start(service);
      noteAside(url, service);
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
    const over = !this.#atService();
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

  /** Where Connect was pressed. */
  takeReturn(): string {
    const from = takeSession(RETURN) ?? "";
    return /^\/(?![/\\])/.test(from) ? from : "/files";
  }

  /** Back from the Allow screen of `service`. */
  async finish(
    state: string,
    code: string,
    service = this.wentTo,
  ): Promise<FinishResult> {
    const account = this.#account!;
    const result = await account.finish(state, code);
    if (result !== "connected") return result;
    await this.recheck();
    // Another device had connected the other one meanwhile.
    const used = allKnown()[account.account.id]?.service;
    return used && used !== service && !this.#unsure ? "beside" : result;
  }

  /** Before the account is deleted: the Worker drops its key while it can still be asked. The files stay as they are. */
  async endKey(): Promise<void> {
    await this.#work;
    if (!this.#account) throw new Error("My files isn't open yet");
    await this.#account.disconnect();
  }

  async disconnect(): Promise<{ cancelled: boolean }> {
    const account = this.#account!;
    // Always by its name: without one the Worker ends the other connection too.
    const answer = await account.disconnect(
      this.#open?.service ??
        allKnown()[account.account.id]?.service ??
        "google-drive",
    );
    if (allKnown()[account.account.id])
      setKnown(account.account.id, { on: false });
    await this.#next(async () => {
      const open = this.#close();
      if (open) await holdChanges(() => restAll(open));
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
    if (partKey(one.name) !== partKey(file.name)) continue;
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
async function handOver(
  id: string,
  place: string,
  file: FileEntry,
  to: FileEntry,
) {
  const record = (await new DeviceIndex(`${id}:browser`).all()).find(
    ({ local }) => local && placeKey(local) === placeKey(file),
  );
  if (!record?.cloud || record.trash) return;
  const index = new DeviceIndex(`${id}:${place}`);
  const known = await index.all();
  const taken = known.some(
    ({ local, cloud }) =>
      local &&
      (placeKey(local) === placeKey(to) || cloud?.id === record.cloud!.id),
  );
  if (taken) return;
  const there = { path: [...to.path], name: to.name };
  await index.write({
    put: [
      {
        ...record,
        local: { ...there, size: to.size, modified: to.modified },
        want: placeKey(to) === placeKey(record.cloud) ? null : there,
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

/**
 * The picked folder may have its own copy of this file of the browser's, from when it was in use before. An older one gets
 * the browser's bytes, and only then is it "done" and may the browser's copy go. It counts as older only when it is
 * exactly what the cloud had, and both the cloud's time and this computer's say that the browser's came later. Otherwise
 * the answer is "unsure", and both stay.
 */
async function replaceOlder(
  into: FileStore,
  there: FileEntry[],
  own: { id: string; place: string },
  file: FileEntry,
  bytes: Blob,
): Promise<"done" | "unsure" | null> {
  const mine = (await new DeviceIndex(`${own.id}:browser`).all()).find(
    ({ local }) => local && placeKey(local) === placeKey(file),
  );
  if (!mine?.cloud) return null;
  const index = new DeviceIndex(indexName(own));
  const theirs = (await index.all()).find(
    ({ local, cloud }) => local && cloud?.id === mine.cloud!.id,
  );
  const at = there.findIndex(
    (one) => theirs && placeKey(one) === placeKey(theirs.local!),
  );
  if (!theirs || at < 0) return null;
  const copy = there[at]!;
  const has = async (one: FileEntry) =>
    equalBytes(await into.read(one), bytes).catch(() => false);
  if (await has(copy).catch(() => false)) {
    there.splice(at, 1);
    return "done";
  }
  const settled =
    !mine.edited &&
    !mine.behind &&
    !mine.trash &&
    !mine.want &&
    sameBytes(mine.local!, file) &&
    !theirs.edited &&
    !theirs.trash &&
    sameBytes(theirs.local!, copy);
  const later =
    mine.cloud.rev === theirs.cloud!.rev
      ? theirs.behind
      : mine.cloud.modified > theirs.cloud!.modified &&
        file.modified >= copy.modified;
  if (!settled || !later || !into.replace) return "unsure";
  try {
    const now = await into.replace(copy, bytes);
    if (!(await has(now))) return "unsure";
    // Cut off before this is noted, the folder's file looks edited, and has the same bytes as the cloud's.
    const { path, name, size, modified } = now;
    await index.write({
      put: [
        {
          ...theirs,
          cloud: mine.cloud,
          local: { path: [...path], name, size, modified },
          behind: false,
          session: null,
        },
      ],
    });
    there.splice(at, 1);
    return "done";
  } catch (error) {
    console.warn("My files couldn't replace an older copy", error);
    return "unsure";
  }
}

const indexName = ({ id, place }: Pick<Opened, "id" | "place">) =>
  `${id}:${place}`;

/**
 * The records of the folder in use. Each picked folder has its own: with one set for all, an older copy in another
 * folder looked like an edit, and went over the newer file in the cloud.
 */
function folderPlace(base: ReturnType<typeof filesBase>): string {
  return base.status === "ready" && base.place
    ? `folder:${base.place}`
    : "folder";
}

/** Forgets the names of files that aren't here, for the place in use and for the folders picked before. */
async function restAll(open: Opened) {
  const places = await DeviceIndex.placesOf(open.id);
  for (const place of new Set([open.place, ...places]))
    if (place === open.place || place !== "browser")
      await new DeviceIndex(indexName({ id: open.id, place })).rest();
}

const after = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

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
  const index = new DeviceIndex(indexName({ id, place: "browser" }));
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

/** Takes out what the cloud has. The files that stay. */
async function tidy(id: string, local: FileStore): Promise<FileEntry[]> {
  const { index, sent } = await sortOut(id, local);
  for (const { file } of sent) await local.remove(file);
  await index.write({ drop: sent.map(({ key }) => key) });
  await index.rest();
  return local.all();
}

const countOf = (places: readonly Place[]) =>
  places.reduce((sum, { files }) => sum + files.length, 0);

function noteLeft(
  why: Left["why"],
  service: ServiceId,
  places: readonly Place[],
) {
  if (!countOf(places)) return;
  const left: Left = {
    why,
    service,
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
