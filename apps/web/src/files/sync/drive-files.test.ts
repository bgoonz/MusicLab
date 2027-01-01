import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentUndo } from "../../app/interaction/undo-and-retry/undo";
import { onAnnouncement, type Announcement } from "../saving/announce";
import { DirectoryStore } from "../storage/directory-store";
import { FakeDirectory } from "../storage/fake-directory";
import { FakeLibrary } from "../storage/fake-library";
import { NativeStore } from "../storage/native-store";
import {
  CLOUD_FLAG,
  FOLDER_FLAG,
  cloudFlag,
  KEEP_OPEN_BYTES,
  mayHoldDriveFiles,
  savesToMyFiles,
} from "../flags";
import {
  chooseFolder,
  driveKnown,
  filesState,
  forgetFolder,
  loadFiles,
  resetFilesForTest,
  storeForSave,
} from "../storage/location";
import type { FileStore } from "../store";
import { cloudName, type ServiceId } from "../connect/cloud-name";
import { watchTool } from "../../services/tools/tool-busy";
import { takeAside } from "../connect/drive-return";
import { TRIES_NEW } from "../flags";
import { offerAfterDownload, TabBlocked } from "../saving/offer";
import {
  answerText,
  deviceName,
  DriveFiles,
  type DriveDeps,
} from "./drive-files";
import { FakeDrive } from "./fakes/fake-drive";
import { Dropbox } from "./clouds/dropbox";
import { FakeDropbox } from "./fakes/fake-dropbox";
import { GoogleDrive } from "./clouds/google-drive";
import { MoveRecords } from "./moving/move-records";
import { Mover } from "./moving/mover";
import { fakeNetwork } from "./sync-harness";
import { DeviceIndex } from "./sync-index";
import { memoryLocks } from "./sync-locks";

/** The app's My files, over the pretend folder. */
const phone = vi.hoisted(() => ({ store: null as unknown }));
vi.mock("../storage/native-store", async (original) => {
  const real = await original<typeof import("../storage/native-store")>();
  return {
    ...real,
    hasFileLibrary: () => true,
    NativeStore: new Proxy(real.NativeStore, {
      construct: (Real, args: []) =>
        args.length ? new Real(...args) : (phone.store as object),
    }),
  };
});

interface FakeConnection {
  id: string;
  ended: boolean;
  service?: string;
  chosenAt?: number;
}

/** The Worker as the website sees it: who is connected, and whether it is switched on. */
class FakeWorker {
  on = true;
  offline = false;
  googleAccount = true;
  /** Google takes the key back when asked. */
  cancels = true;
  /** By account: its first connection. */
  readonly drives = new Map<string, FakeConnection>();
  /** The other service's, connected later. */
  readonly seconds = new Map<string, FakeConnection>();
  /** From before it knew which one is in use. */
  old = false;
  available = ["google-drive"];
  canMove = false;
  /** What the last start was for. */
  #started = "";
  /** The services named when disconnecting. */
  readonly dropped: unknown[] = [];
  readonly calls: string[] = [];

  ask: DriveDeps["ask"] = async (path, uid, body) => {
    const { service } = (body ?? {}) as { service?: string };
    this.calls.push(path);
    if (this.offline) throw new TypeError("Failed to fetch");
    const places = [this.drives, this.seconds];
    const serviceOf = (each?: FakeConnection) =>
      each && (each.service ?? "google-drive");
    const all = places.flatMap((place) => place.get(uid!) ?? []);
    const drive = all.find((each) => serviceOf(each) === service) ?? all[0];
    const used = all.toSorted(
      (a, b) => (b.chosenAt ?? 0) - (a.chosenAt ?? 0),
    )[0];
    const answer = (body: object, status = 200) =>
      Response.json(body, { status });
    switch (path) {
      case "/cloud/connections":
        return answer({
          available: this.on ? this.available : [],
          googleAccount: this.googleAccount,
          canMove: this.canMove,
          connections: all.map(({ chosenAt = null, ...each }) => ({
            service: "google-drive",
            ...each,
            ...(this.old ? {} : { inUse: used?.id === each.id, chosenAt }),
          })),
        });
      case "/cloud/start":
        this.#started = service!;
        return answer({
          url:
            service === "dropbox"
              ? "https://www.dropbox.com/allow?state=one-time"
              : "https://accounts.google.com/allow?state=one-time",
        });
      case "/cloud/finish":
        (all[0] && serviceOf(all[0]) !== this.#started
          ? this.seconds
          : this.drives
        ).set(uid!, {
          id: `connection-${this.#started === "dropbox" ? "box-" : ""}${uid}`,
          ended: false,
          service: this.#started,
        });
        return answer({});
      case "/cloud/use":
        all.find((each) => serviceOf(each) === service)!.chosenAt = Date.now();
        return answer({ status: "ok" });
      case "/cloud/token":
        if (!this.on) return answer({ status: "off" }, 503);
        if (!drive) return answer({}, 404);
        if (drive.ended) return answer({}, 409);
        return answer({
          accessToken: "token",
          expiresInMs: 3_600_000,
          connection: drive.id,
        });
      default:
        this.dropped.push(service);
        for (const place of places)
          if (!service || serviceOf(place.get(uid!)) === service)
            place.delete(uid!);
        return answer({ removed: 1, cancelled: this.cancels });
    }
  };
}

const storage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
};

let worker: FakeWorker;
let drive: FakeDrive;
let box: FakeDropbox;
let root: FakeDirectory;
/** False: the browser's storage can't be opened just now. */
let storageOpens: boolean;
let went: string[];
/** Addresses opened in a tab of their own; null: the browser blocks them. */
let tabs: string[] | null;
let heard: Announcement[];
let stopHearing: () => void;
let switchedOn: boolean | null;
const text = (value: string) => new Blob([value]);
const ana = { id: "ana", idToken: async () => "ana" };
const ben = { id: "ben", idToken: async () => "ben" };

/** Another browser: nothing of its own. */
function newBrowser() {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
  root = new FakeDirectory("");
  return reload();
}
let page = 0;
/** The same browser, with the page opened again. The page before is closed: it hears nothing more. */
function reload() {
  resetFilesForTest();
  const mine = ++page;
  const ask: DriveDeps["ask"] = async (path, ...rest) => {
    const answer =
      mine === page ? await worker.ask!(path, ...rest).catch(() => null) : null;
    if (mine === page) {
      if (answer) return answer;
      throw new TypeError("Failed to fetch");
    }
    // A round it was in ends, and lets go of its lock; it never learns how things stand.
    if (path === "/cloud/token") throw new TypeError("Page closed");
    return new Promise(() => {});
  };
  return new DriveFiles({
    ask,
    on: () => switchedOn,
    root: async () => (storageOpens ? root : null),
    service: (service, tokens) =>
      service === "dropbox"
        ? new Dropbox(tokens, { fetch: box.fetch })
        : new GoogleDrive(tokens, { fetch: drive.fetch }),
    go: (url) => went.push(url),
    tab: () =>
      tabs && {
        go: (url) => tabs!.push(url),
        close: () => tabs!.push("closed"),
      },
  });
}
/** A folder on this computer, the next one picked. */
function pickable(folder: FakeDirectory) {
  vi.stubGlobal("showDirectoryPicker", async () => folder);
}
const names = async (store: FileStore) =>
  (await store.all()).map((file) => [...file.path, file.name].join("/")).sort();
const shown = async () => {
  const state = filesState();
  return "store" in state ? names(state.store) : state.status;
};
const settled = () =>
  vi.waitFor(() => {
    const status = filesState().sync?.status();
    expect(status).toMatchObject({ state: "idle", waiting: 0 });
    expect(status?.syncedAt).not.toBeNull();
  });
const save = async (name: string) => {
  const store = await storeForSave(false);
  await store?.save(["Other"], name, text(name));
  return store !== null;
};
/** What the browser's own folder holds for `ana`, or for another connection of theirs. */
const inBrowser = async (name: string) => {
  const all = (await root.getDirectoryHandle("my-files")) as FakeDirectory;
  const dir = await all.getDirectoryHandle(`connection-${name}`);
  return names(new DirectoryStore(dir));
};

beforeEach(() => {
  page++;
  worker = new FakeWorker();
  drive = new FakeDrive();
  box = new FakeDropbox();
  went = [];
  tabs = [];
  heard = [];
  switchedOn = true;
  storageOpens = true;
  const locks = memoryLocks();
  vi.stubGlobal("navigator", {
    userAgent: "Chrome Mac",
    locks: {
      request: (name: string, _: object, work: () => Promise<unknown>) =>
        locks.hold(name, work),
    },
  });
  vi.stubGlobal("location", { pathname: "/" });
  if (typeof document === "undefined")
    vi.stubGlobal("document", new EventTarget());
  vi.spyOn(console, "warn").mockImplementation(() => {});
  stopHearing = onAnnouncement((note) => heard.push(note));
});
afterEach(() => {
  stopHearing();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("connecting", () => {
  it("is offered in My files, goes to Google and comes back to the same page", async () => {
    const files = newBrowser();
    await files.follow(ana);
    expect(filesState()).toMatchObject({ status: "unavailable" });
    expect(cloudFlag()).toBe("here");
    expect(savesToMyFiles()).toBe(false);
    await filesState().connect![0]!.start("/t/looper?x=1");
    expect(went).toEqual(["https://accounts.google.com/allow?state=one-time"]);

    const back = reload();
    await back.follow(ana);
    expect(await back.finish("state", "code")).toBe("connected");
    expect(back.takeReturn()).toBe("/t/looper?x=1");
    expect(back.takeReturn()).toBe("/files");
    expect(filesState()).toMatchObject({ status: "cloud", connect: [] });
    expect(savesToMyFiles()).toBe(true);
    expect(await save("Take.m4a")).toBe(true);
    await settled();
    expect(drive.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
  });

  it("never returns to another site", () => {
    const files = newBrowser();
    for (const bad of ["//evil.example", "https://evil.example", "/\\evil"]) {
      sessionStorage.setItem("practice-lab:files-drive-return", bad);
      expect(files.takeReturn()).toBe("/files");
    }
  });

  it("is offered by itself once, right after signing in with Google", async () => {
    let files = newBrowser();
    await files.follow(null);
    expect(files.signedIn).toBe(false);
    await files.follow(ana, true);
    expect(heard).toMatchObject([{ type: "drive" }]);
    files = reload();
    await files.follow(ana, true);
    expect(heard).toHaveLength(1);

    worker.googleAccount = false;
    await newBrowser().follow(ben, true);
    expect(heard).toHaveLength(1);
    expect(filesState().connect).toHaveLength(1);
    // Not where leaving the page could lose work, and not to someone who was signed in already.
    worker.googleAccount = true;
    vi.stubGlobal("location", { pathname: "/t/looper/edit" });
    await newBrowser().follow(ana, true);
    vi.stubGlobal("location", { pathname: "/" });
    await newBrowser().follow(ana);
    expect(heard).toHaveLength(1);
  });
});

describe("the offer after a download", () => {
  const take = { name: "Take.m4a", blob: text("take") };
  const offers = () =>
    heard.filter((note) => note.type === "offer") as Extract<
      Announcement,
      { type: "offer" }
    >[];
  let now: number;
  let stop: () => void;
  beforeEach(() => {
    now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    vi.stubGlobal("window", new EventTarget());
    Object.assign(window, { setInterval: () => 0, clearInterval: () => {} });
    vi.stubGlobal("document", new EventTarget());
    vi.stubGlobal("location", { pathname: "/practice/online-looper-pedal" });
    stop = () => {};
  });
  afterEach(() => stop());
  const here = async (
    files = newBrowser(),
    account: typeof ana | null = ana,
  ) => {
    stop();
    localStorage.setItem(TRIES_NEW, "1");
    stop = files.watch();
    await files.follow(account);
    return files;
  };
  /** Another page's note reaches this one. */
  const noted = () =>
    window.dispatchEvent(
      Object.assign(new Event("storage"), { key: "practice-lab:files-drive" }),
    );

  it("connects in a tab of its own, and the files downloaded meanwhile go along", async () => {
    await here();
    expect(offerAfterDownload(take)).toBe(true);
    expect(offers()).toMatchObject([{ name: "Take.m4a" }]);
    // One more while it stands: no second offer, and it goes along too.
    expect(offerAfterDownload({ name: "Riff.txt", blob: text("riff") })).toBe(
      true,
    );
    expect(offers()).toHaveLength(1);
    await offers()[0]!.places[0]!.start("/practice/online-looper-pedal");
    offers()[0]!.closed();
    expect(tabs).toEqual(["https://accounts.google.com/allow?state=one-time"]);
    expect(went).toEqual([]);
    expect(takeAside("another")).toBeNull();
    expect(takeAside("one-time")).toBe("google-drive");
    expect(takeAside("one-time")).toBeNull();

    // Something else changed: not connected yet, so it goes on waiting.
    noted();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(filesState().status).toBe("unavailable");
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    noted();
    await vi.waitFor(() =>
      expect(drive.tree()).toEqual([
        "Notes & data/Riff.txt=riff",
        "Recordings/Take.m4a=take",
      ]),
    );
    expect(heard.filter((note) => note.type === "saved")).toHaveLength(2);
    // Connected: saves go there, and nothing is offered any more.
    expect(savesToMyFiles()).toBe(true);
    expect(offerAfterDownload(take)).toBe(false);
  });

  it("has a button for each service, and the files go to the one pressed", async () => {
    worker.available = ["google-drive", "dropbox"];
    await here();
    offerAfterDownload(take);
    const { places, closed } = offers()[0]!;
    expect(places.map(({ service }) => service)).toEqual([
      "google-drive",
      "dropbox",
    ]);
    await places[1]!.start("/practice/online-looper-pedal");
    closed();
    expect(tabs).toEqual(["https://www.dropbox.com/allow?state=one-time"]);
    expect(takeAside("one-time")).toBe("dropbox");
    worker.drives.set("ana", {
      id: "connection-box-ana",
      ended: false,
      service: "dropbox",
    });
    noted();
    await vi.waitFor(() =>
      expect(box.tree()).toEqual(["Recordings/Take.m4a=take"]),
    );
    expect(drive.tree()).toEqual([]);
  });

  it("takes along what is downloaded while that tab is at Google, and offers again when they come back without connecting", async () => {
    await here();
    offerAfterDownload(take);
    await offers()[0]!.places[0]!.start("/practice/online-looper-pedal");
    offers()[0]!.closed();
    // At Google now: no other offer.
    expect(offerAfterDownload({ name: "Riff.txt", blob: text("riff") })).toBe(
      true,
    );
    expect(offers()).toHaveLength(1);

    // The tab was closed there.
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(offers()).toHaveLength(2));
    expect(offers()[1]).toMatchObject({ name: "Take.m4a" });
    await offers()[1]!.places[0]!.start("/practice/online-looper-pedal");
    offers()[1]!.closed();
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    noted();
    await vi.waitFor(() =>
      expect(drive.tree()).toEqual([
        "Notes & data/Riff.txt=riff",
        "Recordings/Take.m4a=take",
      ]),
    );
  });

  /** They come back to this page. */
  const back = async () => {
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    await new Promise((resolve) => setTimeout(resolve, 20));
  };

  it("ends with Not now after coming back, counts it once, and connecting in that tab still works", async () => {
    await here();
    offerAfterDownload(take);
    await offers()[0]!.places[0]!.start("/practice/online-looper-pedal");
    offers()[0]!.closed();
    await back();
    expect(offers()).toHaveLength(2);
    offers()[1]!.notNow();
    offers()[1]!.closed();
    await back();
    await back();
    expect(offers()).toHaveLength(2);
    expect(offerAfterDownload(take)).toBe(false);
    const known = JSON.parse(localStorage.getItem("practice-lab:files-drive")!);
    expect(known.ana.notNow).toBe(1);

    // The tab was still open, and they allow it there after all.
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    noted();
    await vi.waitFor(() => expect(savesToMyFiles()).toBe(true));
    expect(drive.tree()).toEqual([]);
  });

  it("comes only once more when they come back and let it pass", async () => {
    await here();
    offerAfterDownload(take);
    await offers()[0]!.places[0]!.start("/practice/online-looper-pedal");
    offers()[0]!.closed();
    await back();
    offers()[1]!.closed();
    await back();
    expect(offers()).toHaveLength(2);
  });

  it("is only made where the new things are tried, for now", async () => {
    await here();
    localStorage.removeItem(TRIES_NEW);
    expect(offerAfterDownload(take)).toBe(false);
  });

  it("rests a day, a month after Not now, and for good after the second", async () => {
    const day = 24 * 60 * 60_000;
    let files = await here();
    const again = async () => {
      files = await here(reload());
      return offerAfterDownload(take);
    };
    expect(offerAfterDownload(take)).toBe(true);
    expect(await again()).toBe(false);
    now += day;
    expect(await again()).toBe(true);
    offers().at(-1)!.notNow();
    now += 29 * day;
    expect(await again()).toBe(false);
    now += day;
    expect(await again()).toBe(true);
    offers().at(-1)!.notNow();
    now += 1_000 * day;
    expect(await again()).toBe(false);
    expect(files.signedIn).toBe(true);
  });

  it("waits until the tool is quiet", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      await here();
      let playing = true;
      const gone = watchTool(() => playing);
      expect(offerAfterDownload(take)).toBe(true);
      vi.advanceTimersByTime(5_000);
      expect(offers()).toHaveLength(0);
      playing = false;
      vi.advanceTimersByTime(1_000);
      expect(offers()).toHaveLength(1);
      gone();
    } finally {
      vi.useRealTimers();
    }
  });

  it("isn't made to a visitor, offline, in My files or a lesson, or once they connected or picked a folder", async () => {
    await here(newBrowser(), null);
    expect(offerAfterDownload(take)).toBe(false);

    await here();
    Object.assign(navigator, { onLine: false });
    expect(offerAfterDownload(take)).toBe(false);
    Object.assign(navigator, { onLine: true });
    for (const pathname of ["/files", "/live/abc"]) {
      vi.stubGlobal("location", { pathname });
      expect(offerAfterDownload(take)).toBe(false);
    }
    vi.stubGlobal("location", { pathname: "/" });

    // Connected before, and disconnected since: they decided.
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    const files = await here();
    await files.disconnect();
    expect(filesState().connect).toBeTruthy();
    expect(offerAfterDownload(take)).toBe(false);

    worker.on = false;
    await here();
    expect(offerAfterDownload(take)).toBe(false);
    worker.on = true;

    stop();
    pickable(new FakeDirectory("Documents"));
    await here();
    await chooseFolder();
    expect(offerAfterDownload(take)).toBe(false);
    expect(heard.filter((note) => note.type === "offer")).toHaveLength(0);
  });

  it("never leaves the page where a new tab is blocked, and says when Google can't be asked", async () => {
    // Making a tool: leaving the page would lose it.
    vi.stubGlobal("location", { pathname: "/new" });
    tabs = null;
    await here();
    offerAfterDownload(take);
    const connect = offers()[0]!.places[0]!.start;
    await expect(connect("/new")).rejects.toBeInstanceOf(TabBlocked);
    expect(went).toEqual([]);
    // The tab allowed: the same button works.
    tabs = [];
    await connect("/new");
    expect(tabs).toHaveLength(1);

    tabs = [];
    await here();
    offerAfterDownload(take);
    worker.offline = true;
    await expect(offers()[1]!.places[0]!.start("/")).rejects.toThrow();
    expect(tabs).toEqual(["closed"]);
  });
});

describe("before Connect is offered, the browser's storage", () => {
  it("has to take a file, and isn't offered Connect when it doesn't", async () => {
    const files = newBrowser();
    root.getDirectoryHandle = async () => {
      throw new DOMException("Unknown transient reason", "UnknownError");
    };
    await files.follow(ana);
    expect(filesState()).toMatchObject({
      status: "unavailable",
      connect: [],
      refused: true,
    });
  });

  it("is left as it was", async () => {
    await newBrowser().follow(ana);
    expect(filesState().connect).toHaveLength(1);
    expect(filesState().refused).toBe(false);
    expect([...root.entries.keys()]).toEqual([]);
  });
});

describe.each(["google-drive", "dropbox"])("an account with %s", (service) => {
  let cloud: FakeDrive | FakeDropbox;
  beforeEach(() => {
    cloud = service === "dropbox" ? box : drive;
    worker.available = [service];
    connect("ana");
  });
  /** Gone there for good, which no other device may take for a delete. */
  const lose = (name: string) =>
    service === "dropbox"
      ? box.deleteForGood(`/Other/${name}`)
      : drive.deleteForGood(drive.named(name).id);
  const connect = (id: string) =>
    worker.drives.set("ana", { id: `connection-${id}`, ended: false, service });

  it("has its files on every device by itself, with no folder to pick", async () => {
    await newBrowser().follow(ana);
    await save("Take.m4a");
    await settled();
    await newBrowser().follow(ana);
    await settled();
    expect(filesState().status).toBe("cloud");
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(await inBrowser("ana")).toEqual(["Other/Take.m4a"]);
  });

  it("opens offline, and sends when it is back", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await settled();
    worker.offline = cloud.offline = true;
    files = reload();
    await files.follow(ana);
    expect(await save("Take.m4a")).toBe(true);
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    worker.offline = cloud.offline = false;
    files.look(true);
    await settled();
    expect(cloud.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
  });

  it("leaves nothing behind when signing out with everything in Drive", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    expect(await files.unsent()).toBe(0);
    await files.send();
    await files.follow(null);
    expect(await inBrowser("ana")).toEqual([]);
    expect(cloud.tree()).toHaveLength(1);
    reload().sayWhatStayed();
    expect(sessionStorage.getItem("practice-lab:files-drive-left")).toBeNull();
  });

  it("keeps everything when signing out while Drive can't be asked", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await save("Sent.m4a");
    await settled();
    worker.offline = cloud.offline = true;
    await save("Unsent.m4a");
    expect(await files.unsent()).toBe(1);
    await files.send();
    await files.follow(null);
    expect(await inBrowser("ana")).toEqual([
      "Other/Sent.m4a",
      "Other/Unsent.m4a",
    ]);
    expect(filesState()).toEqual({ status: "unavailable", why: "browser" });
    expect(cloudFlag()).toBeNull();
    files = reload();
    await files.follow(null);
    files.sayWhatStayed();
    expect(heard).toMatchObject([
      { type: "left", title: "2 files stay in this browser" },
    ]);

    // The next person at this computer sees none of it, connected or not.
    worker.offline = cloud.offline = false;
    await files.follow(ben);
    expect(await shown()).toBe("unavailable");
    await files.follow(ana);
    await settled();
    expect(await shown()).toEqual(["Other/Sent.m4a", "Other/Unsent.m4a"]);
    expect(cloud.tree()).toHaveLength(2);
  });

  describe("what stays when signing out", () => {
    type Offer = Extract<Announcement, { type: "left" }>;
    /** The page starts again with nobody signed in, and says it. */
    const offer = async () => {
      const files = reload();
      await files.follow(null);
      files.sayWhatStayed();
      return { files, note: heard.at(-1) as Offer | undefined };
    };
    const signOut = async (files: DriveFiles) => {
      await files.send();
      await files.follow(null);
    };
    const offline = (is: boolean) => {
      worker.offline = cloud.offline = is;
    };
    /** One file in Drive and one that isn't, signed out without a connection. */
    const twoLeft = async () => {
      const files = newBrowser();
      await files.follow(ana);
      await save("Sent.m4a");
      await settled();
      offline(true);
      await save("Unsent.m4a");
      await signOut(files);
      offline(false);
    };

    it("goes only when they press Remove, and Drive keeps what it has", async () => {
      await twoLeft();
      const { note } = await offer();
      expect(note!.detail).toContain("can't be undone");
      expect(await inBrowser("ana")).toHaveLength(2);
      expect(await note!.remove()).toBe(2);
      expect(await inBrowser("ana")).toEqual([]);
      expect(cloud.tree()).toEqual(["Other/Sent.m4a=Sent.m4a"]);
      // Signing in again brings back what Drive has, and deletes nothing there.
      await reload().follow(ana);
      await settled();
      expect(await shown()).toEqual(["Other/Sent.m4a"]);
      expect(cloud.tree()).toEqual(["Other/Sent.m4a=Sent.m4a"]);
    });

    it("is said once", async () => {
      await twoLeft();
      await offer();
      await offer();
      expect(heard).toHaveLength(1);
    });

    it("names only what Drive hasn't got, when Drive could be asked", async () => {
      const files = newBrowser();
      await files.follow(ana);
      await save("Sent.m4a");
      await save("Gone.m4a");
      await settled();
      lose("Gone.m4a");
      await signOut(files);
      expect(await inBrowser("ana")).toEqual(["Other/Gone.m4a"]);
      const { note } = await offer();
      expect(note).toMatchObject({ title: "1 file stays in this browser" });
      expect(note!.detail).toContain(
        "isn't in " + cloudName(service as ServiceId),
      );
      expect(await note!.remove()).toBe(1);
      expect(await inBrowser("ana")).toEqual([]);
    });

    it("is offered after disconnecting too", async () => {
      const files = newBrowser();
      await files.follow(ana);
      await save("Take.m4a");
      await settled();
      await filesState().sync!.disconnect();
      await signOut(files);
      const { note } = await offer();
      expect(note!.detail).toContain("isn't connected");
      expect(await note!.remove()).toBe(1);
      expect(await inBrowser("ana")).toEqual([]);
      expect(cloud.tree()).toHaveLength(1);
    });

    it("can't be removed any more once somebody is signed in", async () => {
      await twoLeft();
      const { files, note } = await offer();
      const close = vi.fn();
      note!.untilSignedIn(close);
      offline(true);
      await files.follow(ben);
      expect(close).toHaveBeenCalled();
      expect(await note!.remove()).toBe(0);
      expect(await inBrowser("ana")).toHaveLength(2);
    });

    it("isn't said to the next person who signs in and out", async () => {
      await twoLeft();
      const files = reload();
      await files.follow(ben);
      await signOut(files);
      await offer();
      expect(heard.filter(({ type }) => type === "left")).toEqual([]);
      expect(await inBrowser("ana")).toHaveLength(2);
    });

    it("leaves a file that changed after it was named", async () => {
      await twoLeft();
      const { note } = await offer();
      const all = (await root.getDirectoryHandle("my-files")) as FakeDirectory;
      const store = new DirectoryStore(
        await all.getDirectoryHandle("connection-ana"),
      );
      const file = (await store.all()).find((f) => f.name === "Unsent.m4a")!;
      await store.remove(file);
      await store.save(["Other"], "Unsent.m4a", text("a longer, newer take"));
      expect(await note!.remove()).toBe(1);
      expect(await inBrowser("ana")).toEqual(["Other/Unsent.m4a"]);
    });

    it("says nothing when everything is in Drive", async () => {
      const files = newBrowser();
      await files.follow(ana);
      await save("Take.m4a");
      await signOut(files);
      await offer();
      expect(heard).toEqual([]);
    });
  });

  it("keeps the copies when a sign-out was cut short, since Drive wasn't asked", async () => {
    await newBrowser().follow(ana);
    await save("Take.m4a");
    await settled();
    // The tab closed; the page opens again with nobody signed in.
    await reload().follow(null);
    expect(await inBrowser("ana")).toEqual(["Other/Take.m4a"]);
    expect(cloudFlag()).toBeNull();
  });

  it("keeps the last copy of a file gone from Drive when signing out after disconnecting", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    await filesState().sync!.disconnect();
    expect(await files.unsent()).toBe(1);
    lose("Take.m4a");
    await files.send();
    await files.follow(null);
    expect(await inBrowser("ana")).toEqual(["Other/Take.m4a"]);
    // Nor later, by the old records, when somebody else has been here.
    const later = reload();
    await later.follow(ben);
    await later.send();
    await later.follow(null);
    expect(await inBrowser("ana")).toEqual(["Other/Take.m4a"]);
  });

  it("keeps the last copy when the file went from Drive unheard", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    lose("Take.m4a");
    worker.offline = cloud.offline = true;
    await files.send();
    await files.follow(null);
    expect(await inBrowser("ana")).toEqual(["Other/Take.m4a"]);
  });

  it("doesn't use an answer from before: each sign-out asks again", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await files.send();
    // They stayed after all, and signed out later without a connection.
    worker.offline = cloud.offline = true;
    await files.send();
    await files.follow(null);
    expect(await inBrowser("ana")).toEqual(["Other/Take.m4a"]);
  });

  it("won't say that nothing is only here while that can't be known", async () => {
    const files = newBrowser();
    await expect(files.unsent()).rejects.toThrow();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    worker.offline = cloud.offline = true;
    await expect(files.unsent()).rejects.toThrow();
  });

  describe("another account", () => {
    /** One file with the first account and one that isn't; then the second account's own, empty one. */
    const second = async () => {
      const files = newBrowser();
      await files.follow(ana);
      await save("Sent.m4a");
      await settled();
      cloud.offline = true;
      await save("Unsent.m4a");
      await filesState().sync!.disconnect();
      connect("other");
      if (service === "dropbox") cloud = box = new FakeDropbox();
      else cloud = drive = new FakeDrive();
      await files.recheck();
      await settled();
      return files;
    };
    const both = ["Other/Sent.m4a", "Other/Unsent.m4a"];

    it("gets nothing of the first one's until the musician says yes", async () => {
      await second();
      expect(filesState().earlier).toMatchObject({ count: 2 });
      expect(await shown()).toEqual([]);
      // Nor by starting again, looking again, or disconnecting and connecting.
      let files = reload();
      await files.follow(ana);
      files.look(true);
      await settled();
      await filesState().sync!.disconnect();
      expect(filesState().earlier).toMatchObject({ count: 2 });
      expect(cloudFlag()).toBe("here");
      connect("other");
      files = reload();
      await files.follow(ana);
      await settled();
      expect(cloud.tree()).toEqual([]);
      expect(await inBrowser("ana")).toEqual(both);

      await filesState().earlier!.add();
      await settled();
      await vi.waitFor(() => expect(cloud.tree()).toHaveLength(2));
      expect(await shown()).toEqual(both);
      expect(await inBrowser("ana")).toEqual([]);
      expect(filesState().earlier).toBeNull();
      expect(await files.unsent()).toBe(0);
    });

    it("isn't asked about when nothing of the first one is here", async () => {
      const files = newBrowser();
      await files.follow(ana);
      await settled();
      await filesState().sync!.disconnect();
      connect("other");
      await files.recheck();
      expect(filesState().earlier).toBeNull();
      expect(localStorage.getItem("practice-lab:files-drive")).toContain(
        '"before":[]',
      );
    });

    it("leaves them where they were when the first one is connected again", async () => {
      const files = await second();
      await save("New.m4a");
      await settled();
      await filesState().sync!.disconnect();
      connect("ana");
      await files.recheck();
      expect(await shown()).toEqual(both);
      // Now the other one's file is the one apart.
      expect(filesState().earlier).toMatchObject({ count: 1 });
      expect(await inBrowser("other")).toEqual(["Other/New.m4a"]);
    });

    it("can have them added while nothing is connected", async () => {
      await second();
      await filesState().sync!.disconnect();
      await filesState().earlier!.add();
      expect(filesState()).toMatchObject({
        status: "cloud",
        sync: null,
        earlier: null,
      });
      expect(await shown()).toEqual(both);
      expect(cloud.tree()).toEqual([]);
    });

    it("counts them before the account is deleted, and names them when signing out", async () => {
      const files = await second();
      expect(await files.unsent()).toBe(2);
      await files.send();
      await files.follow(null);
      expect(filesState().earlier ?? null).toBeNull();
      const next = reload();
      await next.follow(null);
      next.sayWhatStayed();
      const note = heard.at(-1) as Extract<Announcement, { type: "left" }>;
      expect(note.title).toBe("2 files stay in this browser");
      expect(note.detail).toContain("another account");
      expect(await note.remove()).toBe(2);
      expect(await inBrowser("ana")).toEqual([]);
    });

    it("keeps a file where it is, and still asks, when it can't be moved", async () => {
      const files = await second();
      const full = vi
        .spyOn(DirectoryStore.prototype, "save")
        .mockRejectedValue(new DOMException("full", "QuotaExceededError"));
      await filesState().earlier!.add();
      expect(await inBrowser("ana")).toEqual(both);
      expect(filesState().earlier).toMatchObject({ count: 2 });
      expect(await files.unsent()).toBe(2);
      full.mockRestore();
      await filesState().earlier!.add();
      await settled();
      expect(await shown()).toEqual(both);
    });
  });

  it("stays connected while it isn't known yet whether the feature is on", async () => {
    await newBrowser().follow(ana);
    await save("Take.m4a");
    await settled();
    switchedOn = null;
    const files = reload();
    await files.follow(ana);
    expect(filesState()).toMatchObject({ status: "cloud" });
    expect(savesToMyFiles()).toBe(true);
    expect(await save("Next.m4a")).toBe(true);
    await settled();
    expect(cloud.tree()).toHaveLength(2);
    // Then it comes, and it is off.
    switchedOn = false;
    await files.recheck();
    expect(filesState().sync).toBeNull();
    expect(await shown()).toEqual(["Other/Next.m4a", "Other/Take.m4a"]);
    expect(savesToMyFiles()).toBe(false);
  });

  it("is still looked for when the feature went off while signed out", async () => {
    expect((newBrowser(), mayHoldDriveFiles())).toBe(false);
    const files = reload();
    await files.follow(ana);
    await settled();
    worker.offline = cloud.offline = true;
    await save("Unsent.m4a");
    await files.send();
    await files.follow(null);
    expect(cloudFlag()).toBeNull();
    expect(mayHoldDriveFiles()).toBe(true);
    switchedOn = false;
    await reload().follow(ana);
    expect(await shown()).toEqual(["Other/Unsent.m4a"]);
  });

  it("keeps the files in reach after disconnecting, here or on another device", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    await filesState().sync!.disconnect();
    expect(filesState()).toMatchObject({ status: "cloud", sync: null });
    expect(filesState().connect).toHaveLength(1);
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(cloud.tree()).toHaveLength(1);
    // Saves are downloads again.
    expect(await save("Next.m4a")).toBe(false);
    expect(savesToMyFiles()).toBe(false);

    connect("ana");
    files = reload();
    await files.follow(ana);
    await settled();
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(cloud.tree()).toHaveLength(1);
    worker.drives.delete("ana");
    cloud.tokens.clear();
    files.look(true);
    await vi.waitFor(() => expect(filesState().sync).toBeNull());
    expect(await shown()).toEqual(["Other/Take.m4a"]);
  });

  it("asks to connect again when Google ended it, with the files still there", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    worker.drives.get("ana")!.ended = true;
    cloud.tokens.clear();
    files.look(true);
    await vi.waitFor(() => expect(filesState().connect).toHaveLength(1));
    expect(filesState().sync!.status().state).toBe("signed-out");
    expect(await save("Next.m4a")).toBe(true);
    expect(await shown()).toHaveLength(2);
  });

  it("asks to connect again when only the service says it has ended, after a new start too", async () => {
    await newBrowser().follow(ana);
    await save("Take.m4a");
    await settled();
    // As when our folder is deleted in Dropbox: the Worker still thinks it is connected.
    cloud.tokens.clear();
    let files = reload();
    await files.follow(ana);
    for (const start of ["the first", "a second"]) {
      await vi.waitFor(() =>
        expect(filesState().connect, start).toHaveLength(1),
      );
      expect(filesState().sync!.status().state).toBe("signed-out");
      expect(filesState().connect![0]!.service).toBe(
        filesState().sync!.service,
      );
      expect(await shown()).toEqual(["Other/Take.m4a"]);
      files.look(true);
      await files.recheck();
      expect(filesState().connect).toHaveLength(1);
      files = reload();
      await files.follow(ana);
    }
    // Connected again.
    cloud.tokens.add("token");
    files.look(true);
    await settled();
    expect(filesState().connect).toEqual([]);
  });

  it.each(["the feature", "the Worker"])(
    "keeps the files in reach when %s is switched off",
    async (what) => {
      await newBrowser().follow(ana);
      await save("Take.m4a");
      await settled();
      if (what === "the feature") switchedOn = false;
      else worker.on = false;
      await reload().follow(ana);
      expect(filesState()).toMatchObject({ status: "cloud", connect: [] });
      expect(filesState().sync).toBeNull();
      expect(await shown()).toEqual(["Other/Take.m4a"]);
      expect(await save("Next.m4a")).toBe(false);
    },
  );

  it("keeps them in a page that is open when the Worker is switched off", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    worker.on = false;
    cloud.tokens.clear();
    files.look(true);
    await vi.waitFor(() => expect(filesState().sync).toBeNull());
    expect(filesState()).toMatchObject({ status: "cloud", connect: [] });
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(cloud.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
    expect(worker.drives.size).toBe(1);
    // Switched on again: the same connection, and nothing twice.
    worker.on = true;
    cloud.tokens.add("token");
    await reload().follow(ana);
    await settled();
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(cloud.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
  });

  it("says whether Google cancelled the key too", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await settled();
    worker.cancels = false;
    expect(await filesState().sync!.disconnect()).toEqual({ cancelled: false });
  });

  it("drops the key before the account goes, or says that it couldn't", async () => {
    const files = newBrowser();
    await expect(files.endKey()).rejects.toThrow();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    worker.offline = true;
    await expect(files.endKey()).rejects.toThrow();
    expect(worker.drives.size).toBe(1);
    worker.offline = false;
    await files.endKey();
    // Tried again: nothing left to drop is fine.
    await files.endKey();
    expect(worker.drives.size).toBe(0);
    // Every key of the account, not only this service's.
    expect(worker.dropped).toEqual([undefined, undefined]);
    expect(await inBrowser("ana")).toEqual(["Other/Take.m4a"]);
  });

  it("forgets everything here when the account is deleted", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    localStorage.setItem(
      "practice-lab:files-drive",
      '{"ana":{"id":"connection-ana","before":["connection-old"]}}',
    );
    const all = (await root.getDirectoryHandle("my-files")) as FakeDirectory;
    await all.getDirectoryHandle("connection-old", { create: true });
    await files.forget("ana");
    await expect(inBrowser("ana")).rejects.toThrow();
    await expect(inBrowser("old")).rejects.toThrow();
    expect(localStorage.getItem("practice-lab:files-drive")).toBe("{}");
    expect(localStorage.getItem(CLOUD_FLAG)).toBeNull();
  });
});

describe("coming back to the page", () => {
  it("looks at most every 30 seconds, also while files wait for a full Drive", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    const files = newBrowser();
    await files.follow(ana);
    await settled();
    drive.capacity = 0;
    await save("Take.m4a");
    files.look(true);
    await vi.waitFor(() =>
      expect(filesState().sync!.status()).toMatchObject({
        state: "idle",
        waiting: 1,
        full: true,
      }),
    );
    const asked = drive.calls.length;
    files.look();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(drive.calls).toHaveLength(asked);
  });

  it("says when it couldn't be asked what is connected, and asks again", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    worker.offline = true;
    const files = newBrowser();
    await files.follow(ana);
    const { unsure } = filesState();
    expect(unsure).toBeTypeOf("function");
    worker.offline = false;
    unsure!();
    await settled();
    expect(filesState().unsure ?? null).toBeNull();
  });

  it("looks at once when the last round found no connection", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    const files = newBrowser();
    await files.follow(ana);
    await settled();
    drive.offline = true;
    await save("Take.m4a");
    files.look(true);
    await vi.waitFor(() =>
      expect(filesState().sync!.status().state).toBe("offline"),
    );
    drive.offline = false;
    files.look();
    await settled();
    expect(drive.tree()).toHaveLength(1);
  });
});

describe("a browser that used Google Drive before Dropbox came", () => {
  it("opens its files, sent and unsent, its earlier ones and its sign-out note", async () => {
    // What the version before wrote: no service anywhere.
    const asBefore = () => {
      const known = JSON.parse(
        localStorage.getItem("practice-lab:files-drive")!,
      ) as Record<string, { service?: string }>;
      expect(known.ana!.service).toBe("google-drive");
      delete known.ana!.service;
      localStorage.setItem("practice-lab:files-drive", JSON.stringify(known));
    };
    worker.drives.set("ana", { id: "connection-old", ended: false });
    await newBrowser().follow(ana);
    await save("Earlier.m4a");
    await settled();
    // Another Google account since.
    drive = new FakeDrive();
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    let files = reload();
    await files.follow(ana);
    await save("Sent.m4a");
    await settled();
    drive.offline = true;
    await save("Unsent.m4a");
    asBefore();

    // Opened without a connection first, then with one.
    worker.offline = true;
    files = reload();
    await files.follow(ana);
    expect(filesState().sync!.service).toBe("google-drive");
    expect(await shown()).toEqual(["Other/Sent.m4a", "Other/Unsent.m4a"]);
    expect(filesState().earlier).toMatchObject({ count: 1 });
    worker.offline = drive.offline = false;
    files = reload();
    await files.follow(ana);
    await settled();
    expect(filesState().sync!.service).toBe("google-drive");
    expect(await shown()).toEqual(["Other/Sent.m4a", "Other/Unsent.m4a"]);
    expect(drive.tree()).toEqual([
      "Other/Sent.m4a=Sent.m4a",
      "Other/Unsent.m4a=Unsent.m4a",
    ]);

    // A sign-out in the version before left its note for this one.
    await files.send();
    await files.follow(null);
    const note = JSON.parse(
      sessionStorage.getItem("practice-lab:files-drive-left")!,
    ) as { service?: string };
    delete note.service;
    sessionStorage.setItem(
      "practice-lab:files-drive-left",
      JSON.stringify(note),
    );
    files = reload();
    await files.follow(null);
    files.sayWhatStayed();
    expect(heard.at(-1)).toMatchObject({ type: "left" });
    expect(await inBrowser("old")).toEqual(["Other/Earlier.m4a"]);
  });
});

describe("waiting for Drive's first list", () => {
  /** Signed in on another browser, with two files in Drive already; `gate` holds back what matches. */
  const elsewhere = async (holds: (call: string) => boolean) => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    await newBrowser().follow(ana);
    await save("One.m4a");
    await save("Two.m4a");
    await settled();
    let open = () => {};
    const opened = new Promise<void>((resolve) => (open = resolve));
    drive.meanwhile = (call) => (holds(call) ? opened : undefined);
    return { files: newBrowser(), open };
  };
  const store = () => (filesState() as { store: FileStore }).store;

  it("ends with the list, before the files themselves have come", async () => {
    let part = "list";
    const { files, open } = await elsewhere((call) =>
      part === "list" ? call.startsWith("GET") : false,
    );
    await files.follow(ana);
    expect(store().waiting).toBe(true);
    expect(await store().all()).toEqual([]);
    const told = vi.fn(async () => {
      seen.push([store().waiting, (await store().all()).length]);
    });
    const seen: unknown[] = [];
    store().onChange!(() => void told());
    // The list may come now; a download still can't.
    part = "media";
    const read = vi
      .spyOn(GoogleDrive.prototype, "read")
      .mockImplementation(() => new Promise(() => {}));
    open();
    await vi.waitFor(() => expect(seen).toEqual([[false, 2]]));
    expect(filesState().sync!.status().state).toBe("syncing");
    expect((await store().all()).every((file) => file.away)).toBe(true);
    read.mockRestore();
  });

  it.each([
    ["an empty Drive", "idle", () => {}],
    ["no connection", "offline", () => (drive.offline = true)],
    ["a refusal", "signed-out", () => drive.tokens.clear()],
    ["a full Drive", "idle", () => (drive.capacity = 0)],
  ])("ends with %s", async (_what, state, make) => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    const files = newBrowser();
    make();
    await files.follow(ana);
    await vi.waitFor(() => {
      expect(store().waiting).toBe(false);
      expect(filesState().sync!.status().state).toBe(state);
    });
    expect(await store().all()).toEqual([]);
  });

  it("isn't started again by a later round", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    const files = newBrowser();
    drive.offline = true;
    await files.follow(ana);
    await vi.waitFor(() => expect(store().waiting).toBe(false));
    const waits: unknown[] = [];
    filesState().sync!.onStatus(() => waits.push(store().waiting));
    files.look(true);
    await vi.waitFor(() => expect(waits.length).toBeGreaterThan(1));
    expect(waits).not.toContain(true);
  });

  it("knows whether Drive has been asked about at all", async () => {
    const files = newBrowser();
    await loadFiles();
    expect(driveKnown(filesState())).toBe(false);
    worker.offline = true;
    await files.follow(ana);
    expect(driveKnown(filesState())).toBe(true);
  });
});

describe("a folder picked on this computer", () => {
  beforeEach(() => {
    // Only a real folder can be cloned into the browser's database.
    const clone = structuredClone;
    vi.stubGlobal("structuredClone", (value: unknown) => {
      const saved = [value].flat()[0] as { handle?: unknown } | undefined;
      return saved?.handle ? value : clone(value);
    });
    vi.stubGlobal(
      "window",
      Object.assign(new EventTarget(), { setInterval, clearInterval }),
    );
    vi.stubGlobal("document", new EventTarget());
  });
  const withFile = async () => {
    const folder = new FakeDirectory("Practice Lab");
    await new DirectoryStore(folder).save(["Other"], "Old.m4a", text("old"));
    return folder;
  };

  it("stays the place for files, and asks before what is in it goes up", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    pickable(await withFile());
    const files = newBrowser();
    await chooseFolder();
    expect(localStorage.getItem(FOLDER_FLAG)).toBe("1");
    await files.follow(ana);
    await vi.waitFor(() =>
      expect(filesState().sync!.status().state).toBe("not-started"),
    );
    expect(filesState().status).toBe("ready");
    expect(drive.tree()).toEqual([]);
    await filesState().sync!.begin();
    await settled();
    expect(drive.tree()).toEqual(["Other/Old.m4a=old"]);

    // Stop using: the files stay on the computer, and My files goes on in the browser's own folder.
    const off = files.watch();
    await forgetFolder();
    await vi.waitFor(() => expect(filesState().status).toBe("cloud"));
    await settled();
    expect(await shown()).toEqual(["Other/Old.m4a"]);
    off();
  });

  describe("and then another", () => {
    const line = async (folder: FakeDirectory, name: string) => {
      const dir = await folder.getDirectoryHandle("Other");
      return (await (await dir.getFileHandle(name)).getFile()).text();
    };
    const write = async (folder: FakeDirectory, value: string) => {
      const dir = await folder.getDirectoryHandle("Other", { create: true });
      const to = await dir.getFileHandle("Song.txt", { create: true });
      const writable = await to.createWritable();
      await writable.write(text(value));
      await writable.close();
    };
    const state = () => filesState().sync!.status().state;
    /** Picks it, and waits until My files is in it with sync. */
    const change = async (folder: FakeDirectory) => {
      const before = filesState().sync;
      pickable(folder);
      await chooseFolder();
      await vi.waitFor(() => {
        expect(filesState()).toMatchObject({ status: "ready" });
        expect(filesState().sync).toBeTruthy();
        expect(filesState().sync).not.toBe(before);
      });
    };

    it("never puts an older copy in it over the newer file in Drive", async () => {
      worker.drives.set("ana", { id: "connection-ana", ended: false });
      const first = new FakeDirectory("Practice Lab");
      const backup = new FakeDirectory("Practice Lab");
      await write(backup, "older");
      const files = newBrowser();
      await files.follow(ana);
      const off = files.watch();
      await change(first);
      await settled();
      await filesState().sync!.begin();
      await write(first, "newest");
      files.look(true);
      await vi.waitFor(() =>
        expect(drive.tree()).toEqual(["Other/Song.txt=newest"]),
      );
      await settled();

      await change(backup);
      // It has files, so they wait for a yes, though the folder before had one.
      await vi.waitFor(() => expect(state()).toBe("not-started"));
      expect(drive.tree()).toEqual(["Other/Song.txt=newest"]);
      await filesState().sync!.begin();
      await settled();
      // Both are kept, here and there.
      const bytes = () => drive.tree().map((file) => file.split("=")[1]);
      expect(bytes().sort()).toEqual(["newest", "older"]);
      expect(await line(first, "Song.txt")).toBe("newest");

      // Back to the first one: known, so nothing is asked, and it catches up.
      await change(first);
      await settled();
      expect(await shown()).toHaveLength(2);
      expect(await line(first, "Song.txt")).toBe("newest");
      expect(bytes().sort()).toEqual(["newest", "older"]);
      off();
    });

    describe("keeps the newest version, also in this computer's folder,", () => {
      /** The first folder has "one"; since then the browser got "newest" from Drive. */
      const start = async () => {
        worker.drives.set("ana", { id: "connection-ana", ended: false });
        const first = new FakeDirectory("Practice Lab");
        await write(first, "one");
        const files = newBrowser();
        pickable(first);
        await chooseFolder();
        await files.follow(ana);
        const off = files.watch();
        await vi.waitFor(() => expect(state()).toBe("not-started"));
        await filesState().sync!.begin();
        await settled();
        await forgetFolder();
        await vi.waitFor(() => expect(filesState().status).toBe("cloud"));
        await settled();
        drive.editThere(drive.named("Song.txt").id, "newest");
        const song = drive.named("Song.txt");
        song.modifiedTime = new Date(
          Date.parse(song.modifiedTime) + 1e12,
        ).toISOString();
        files.look(true);
        await vi.waitFor(async () =>
          expect(await inStore()).toEqual(["newest"]),
        );
        await settled();
        expect(await inBrowser("ana")).toEqual(["Other/Song.txt"]);
        return { files, first, off };
      };
      const inStore = async () => {
        const { store } = filesState() as { store: FileStore };
        const all = await store.all();
        return Promise.all(
          all.map(async (file) => (await store.read(file)).text()),
        );
      };
      const end = async (files: DriveFiles, how: string) => {
        if (how === "disconnected") await filesState().sync!.disconnect();
        if (how === "ended") {
          worker.drives.get("ana")!.ended = true;
          drive.tokens.clear();
          await files.recheck();
        }
        if (how === "offline") worker.offline = drive.offline = true;
      };
      const pick = async (files: DriveFiles, folder: FakeDirectory) => {
        pickable(folder);
        await chooseFolder();
        await vi.waitFor(() => expect(filesState().status).toBe("ready"));
        await files.recheck();
      };
      const ways = ["connected", "disconnected", "ended", "offline"];

      it.each(ways)("when picked again while %s", async (how) => {
        const { files, first, off } = await start();
        await end(files, how);
        await pick(files, first);
        expect(await inStore()).toEqual(["newest"]);
        expect(await line(first, "Song.txt")).toBe("newest");
        expect(await inBrowser("ana").catch(() => [])).toEqual([]);
        if (how === "connected") {
          await settled();
          expect(drive.tree()).toEqual(["Other/Song.txt=newest"]);
          expect(await inStore()).toEqual(["newest"]);
        }
        off();
      });

      it.each(ways)(
        "beside an edit made in it meanwhile, while %s",
        async (how) => {
          const { files, first, off } = await start();
          await end(files, how);
          await write(first, "mine");
          await pick(files, first);
          expect(await line(first, "Song.txt")).toBe("mine");
          expect((await inStore()).sort()).toEqual(["mine", "newest"]);
          off();
        },
      );

      it.each(ways)("in another folder, while %s", async (how) => {
        const { files, first, off } = await start();
        await end(files, how);
        const second = new FakeDirectory("Practice Lab");
        await pick(files, second);
        expect(await inStore()).toEqual(["newest"]);
        expect(await line(second, "Song.txt")).toBe("newest");
        expect(await line(first, "Song.txt")).toBe("one");
        off();
      });

      it("and never puts an older copy of the browser's over it", async () => {
        const { files, first, off } = await start();
        // The browser's is older by Drive's own time.
        const index = new DeviceIndex("connection-ana:browser");
        const [record] = await index.all();
        await filesState().sync!.disconnect();
        await index.write({
          put: [{ ...record!, cloud: { ...record!.cloud!, modified: 1 } }],
        });
        await pick(files, first);
        expect((await inStore()).sort()).toEqual(["newest", "one"]);
        expect(await line(first, "Song.txt")).toBe("one");
        off();
      });

      it.each(["can't be written", "is cut off before it is noted"])(
        "when it %s",
        async (what) => {
          const { files, first, off } = await start();
          await filesState().sync!.disconnect();
          if (what === "can't be written")
            vi.spyOn(DirectoryStore.prototype, "replace").mockRejectedValue(
              new Error("Disk full"),
            );
          else
            vi.spyOn(DeviceIndex.prototype, "write").mockRejectedValueOnce(
              new Error("Page closed"),
            );
          await pick(files, first);
          expect(await inStore()).toContain("newest");
          off();
        },
      );
    });

    it("brings what is newer in Drive to a folder used before", async () => {
      worker.drives.set("ana", { id: "connection-ana", ended: false });
      const first = new FakeDirectory("Practice Lab");
      await write(first, "one");
      const files = newBrowser();
      pickable(first);
      await chooseFolder();
      await files.follow(ana);
      const off = files.watch();
      await vi.waitFor(() => expect(state()).toBe("not-started"));
      await filesState().sync!.begin();
      await settled();

      const second = new FakeDirectory("Practice Lab");
      await change(second);
      // Empty, so it starts by itself, and downloads what is opened.
      await settled();
      const store = () => (filesState() as { store: FileStore }).store;
      await store().read((await store().all())[0]!);
      expect(await line(second, "Song.txt")).toBe("one");
      await write(second, "two");
      files.look(true);
      await vi.waitFor(() =>
        expect(drive.tree()).toEqual(["Other/Song.txt=two"]),
      );
      await settled();

      // Also after it was given up in between.
      await forgetFolder();
      await vi.waitFor(() => expect(filesState().status).toBe("cloud"));
      await change(first);
      await settled();
      expect(await (await store().read((await store().all())[0]!)).text()).toBe(
        "two",
      );
      expect(drive.tree()).toEqual(["Other/Song.txt=two"]);

      // Deleting the account clears what was noted of each folder.
      expect(
        (await DeviceIndex.placesOf("connection-ana")).length,
      ).toBeGreaterThan(1);
      await files.forget("ana");
      expect(await DeviceIndex.placesOf("connection-ana")).toEqual([]);
      off();
    });
  });

  it("doesn't say nothing is only here while the browser's storage can't be opened", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    let files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    await filesState().sync!.disconnect();
    storageOpens = false;
    files = reload();
    await files.follow(ana);
    expect(mayHoldDriveFiles()).toBe(true);
    await expect(files.unsent()).rejects.toThrow();
    storageOpens = true;
    expect(await files.unsent()).toBe(1);
  });

  describe("with files of an earlier account it can't get at", () => {
    /** A folder on this computer is open with the second account; the first one's file is still in the browser. */
    const withFolder = async () => {
      worker.drives.set("ana", { id: "connection-ana", ended: false });
      let files = newBrowser();
      await files.follow(ana);
      await save("Take.m4a");
      await settled();
      await filesState().sync!.disconnect();
      worker.drives.set("ana", { id: "connection-other", ended: false });
      await files.recheck();
      pickable(new FakeDirectory("Practice Lab"));
      await chooseFolder();
      files = reload();
      await files.follow(ana);
      expect(filesState()).toMatchObject({
        status: "ready",
        earlier: { count: 1 },
      });
      return files;
    };
    /** Reading the first account's folder fails, and nothing else does. */
    const breakFirst = async () => {
      const all = (await root.getDirectoryHandle("my-files")) as FakeDirectory;
      const first = (await all.getDirectoryHandle(
        "connection-ana",
      )) as FakeDirectory;
      return vi.spyOn(first, "values").mockImplementation(() => {
        throw new DOMException("broken", "NotReadableError");
      });
    };

    it("still knows them after the browser's storage couldn't be opened", async () => {
      const cleared = vi.spyOn(DeviceIndex.prototype, "clear");
      await withFolder();
      cleared.mockClear();
      storageOpens = false;
      let files = reload();
      await files.follow(ana);
      expect(filesState().status).toBe("ready");
      expect(filesState().earlier ?? null).toBeNull();
      await expect(files.unsent()).rejects.toThrow();
      expect(cleared).not.toHaveBeenCalled();

      storageOpens = true;
      files = reload();
      await files.follow(ana);
      expect(filesState().earlier).toMatchObject({ count: 1 });
      expect(await files.unsent()).toBe(1);
    });

    it("still has them checked before the account is deleted, with nothing connected", async () => {
      await withFolder();
      await forgetFolder();
      await filesState().sync?.disconnect();
      worker.drives.delete("ana");
      worker.on = false;
      storageOpens = false;
      const files = reload();
      await files.follow(ana);
      expect(filesState().earlier ?? null).toBeNull();
      expect(mayHoldDriveFiles()).toBe(true);
      await expect(files.unsent()).rejects.toThrow();
    });

    it("opens today's Drive all the same when their folder can't be read", async () => {
      await withFolder();
      const broken = await breakFirst();
      let files = reload();
      await files.follow(ana);
      expect(filesState().sync).toBeTruthy();
      expect(filesState().earlier ?? null).toBeNull();
      await expect(files.unsent()).rejects.toThrow("broken");
      // And without a connection, and when signing out.
      await filesState().sync!.disconnect();
      expect(filesState().status).toBe("ready");
      expect(filesState().sync ?? null).toBeNull();
      await files.send();
      await files.follow(null);
      expect(filesState().connect ?? null).toBeNull();

      broken.mockRestore();
      worker.drives.set("ana", { id: "connection-other", ended: false });
      files = reload();
      await files.follow(ana);
      expect(filesState().earlier).toMatchObject({ count: 1 });
      expect(await files.unsent()).toBe(1);
    });

    it("counts those of another earlier account that it can read", async () => {
      await withFolder();
      const all = await root.getDirectoryHandle("my-files");
      const third = await all.getDirectoryHandle("connection-third", {
        create: true,
      });
      await new DirectoryStore(third).save([], "Third.m4a", text("3"));
      const known = JSON.parse(
        localStorage.getItem("practice-lab:files-drive")!,
      ) as Record<string, { before: string[] }>;
      known.ana!.before.push("connection-third");
      localStorage.setItem("practice-lab:files-drive", JSON.stringify(known));
      const broken = await breakFirst();
      const files = reload();
      await files.follow(ana);
      expect(filesState().earlier).toMatchObject({ count: 1 });
      await expect(files.unsent()).rejects.toThrow("broken");
      broken.mockRestore();
      expect(await files.unsent()).toBe(2);
    });
  });

  it("doesn't take in another account's files without a yes", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    await filesState().sync!.disconnect();
    worker.drives.set("ana", { id: "connection-other", ended: false });
    await files.recheck();
    pickable(await withFile());
    const off = files.watch();
    await chooseFolder();
    await vi.waitFor(() =>
      expect(filesState()).toMatchObject({
        status: "ready",
        earlier: { count: 1 },
      }),
    );
    expect(await shown()).toEqual(["Other/Old.m4a"]);
    await filesState().earlier!.add();
    expect(await shown()).toEqual(["Other/Old.m4a", "Other/Take.m4a"]);
    // The folder itself still waits for its own yes, and nothing of it is in Drive.
    await vi.waitFor(() =>
      expect(filesState().sync!.status().state).toBe("not-started"),
    );
    expect(drive.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
    off();
  });

  describe("with the same file in the browser and in the folder", () => {
    const tree = () => drive.tree().sort();
    /** Drive is connected with `Set.m4a` in Other; then a folder is picked that has these files. */
    const pickWith = async (mine: Record<string, [string[], string]>) => {
      worker.drives.set("ana", { id: "connection-ana", ended: false });
      const files = newBrowser();
      await files.follow(ana);
      await save("Set.m4a");
      await settled();
      const folder = new FakeDirectory("Practice Lab");
      for (const [name, [path, bytes]] of Object.entries(mine))
        await new DirectoryStore(folder).save(path, name, text(bytes));
      pickable(folder);
      const off = files.watch();
      await chooseFolder();
      await vi.waitFor(() => {
        expect(filesState().status).toBe("ready");
        expect(filesState().sync?.status().state).toBe("not-started");
      });
      return { off, folder };
    };
    const begin = async () => {
      await filesState().sync!.begin();
      await settled();
    };

    it("has one, here and in Drive", async () => {
      const { off } = await pickWith({ "Set.m4a": [["Other"], "Set.m4a"] });
      expect(await shown()).toEqual(["Other/Set.m4a"]);
      expect(await inBrowser("ana")).toEqual([]);
      await begin();
      expect(await shown()).toEqual(["Other/Set.m4a"]);
      expect(tree()).toEqual(["Other/Set.m4a=Set.m4a"]);
      off();
    });

    it("has one where the folder keeps it, and moves Drive's there only after the yes", async () => {
      const { off } = await pickWith({
        "Set.m4a": [["Other", "Song Studio"], "Set.m4a"],
      });
      expect(tree()).toEqual(["Other/Set.m4a=Set.m4a"]);
      await begin();
      expect(await shown()).toEqual(["Other/Song Studio/Set.m4a"]);
      expect(tree()).toEqual(["Other/Song Studio/Set.m4a=Set.m4a"]);
      // One file still: deleting it reaches Drive.
      const { store } = filesState() as { store: FileStore };
      await store.remove((await store.all())[0]!);
      await vi.waitFor(() => expect(tree()).toEqual([]));
      off();
    });

    it.each([
      ["has the same new bytes", { "Set.m4a": [["Other"], "changed!"] }],
      ["is empty", {}],
    ] as [string, Record<string, [string[], string]>][])(
      "sends a change no round had seen, when the folder %s",
      async (_what, mine) => {
        worker.drives.set("ana", { id: "connection-ana", ended: false });
        const files = newBrowser();
        await files.follow(ana);
        await save("Set.m4a");
        await settled();
        // Changed in the browser's own folder, with no round after it.
        const all = (await root.getDirectoryHandle(
          "my-files",
        )) as FakeDirectory;
        const dir = await all.getDirectoryHandle("connection-ana");
        const other = await dir.getDirectoryHandle("Other");
        const handle = await other.getFileHandle("Set.m4a");
        const writable = await handle.createWritable();
        await writable.write(text("changed!"));
        await writable.close();
        const folder = new FakeDirectory("Practice Lab");
        for (const [name, [path, bytes]] of Object.entries(mine))
          await new DirectoryStore(folder).save(path, name, text(bytes));
        pickable(folder);
        const off = files.watch();
        await chooseFolder();
        await vi.waitFor(() =>
          expect(filesState().sync?.status().state).toBe("not-started"),
        );
        await begin();
        expect(tree()).toEqual(["Other/Set.m4a=changed!"]);
        expect(await shown()).toEqual(["Other/Set.m4a"]);
        off();
      },
    );

    it.each([
      ["somewhere else", ["Mine"], ["A", "B", "Mine"]],
      ["where the first one is", ["A"], ["A", "B"]],
      ["where the second one is", ["B"], ["A", "B"]],
    ])(
      "keeps the same recording in two places, when the folder has it %s",
      async (_where, place, places) => {
        worker.drives.set("ana", { id: "connection-ana", ended: false });
        const files = newBrowser();
        await files.follow(ana);
        const store = (await storeForSave(false))!;
        for (const path of ["A", "B"])
          await store.save([path], "Take.m4a", text("take"));
        await settled();
        const folder = new FakeDirectory("Practice Lab");
        await new DirectoryStore(folder).save(place, "Take.m4a", text("take"));
        pickable(folder);
        const off = files.watch();
        await chooseFolder();
        await vi.waitFor(() =>
          expect(filesState().sync?.status().state).toBe("not-started"),
        );
        const kept = await shown();
        expect(kept).toHaveLength(2);
        for (const at of kept)
          expect(places.map((name) => `${name}/Take.m4a`)).toContain(at);
        await begin();
        expect(await shown()).toEqual(kept);
        expect(tree()).toEqual((kept as string[]).map((at) => `${at}=take`));
        off();
      },
    );

    it("keeps both when only the name is the same", async () => {
      // As many bytes, too.
      const { off } = await pickWith({ "Set.m4a": [["Other"], "Sat.m4a"] });
      await begin();
      expect(await shown()).toEqual(["Other/Set (2).m4a", "Other/Set.m4a"]);
      expect(
        tree()
          .map((file) => file.split("=")[1])
          .sort(),
      ).toEqual(["Sat.m4a", "Set.m4a"]);
      off();
    });

    it("keeps the browser's copy when the folder's can't be read", async () => {
      const read = DirectoryStore.prototype.read;
      vi.spyOn(DirectoryStore.prototype, "read").mockImplementation(function (
        this: DirectoryStore,
        file,
      ) {
        return this.label === "Practice Lab" && file.name === "Set.m4a"
          ? Promise.reject(new DOMException("broken", "NotReadableError"))
          : read.call(this, file);
      });
      const { off } = await pickWith({ "Set.m4a": [["Other"], "Set.m4a"] });
      expect(await shown()).toEqual(["Other/Set (2).m4a", "Other/Set.m4a"]);
      off();
    });
  });

  it("takes in what the browser kept, so nothing is out of sight", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    const files = newBrowser();
    pickable(await withFile());
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    await filesState().sync!.disconnect();
    const off = files.watch();
    await chooseFolder();
    await vi.waitFor(async () =>
      expect(await shown()).toEqual(["Other/Old.m4a", "Other/Take.m4a"]),
    );
    expect(await inBrowser("ana")).toEqual([]);
    off();
  });
});

describe("Google Drive or Dropbox", () => {
  const offered = () => filesState().connect!.map((connect) => connect.service);
  beforeEach(() => {
    worker.available = ["google-drive", "dropbox"];
  });

  it("offers both, and connects the one chosen", async () => {
    const files = newBrowser();
    await files.follow(ana);
    expect(offered()).toEqual(["google-drive", "dropbox"]);
    await filesState().connect![1]!.start("/files");
    expect(went).toEqual(["https://www.dropbox.com/allow?state=one-time"]);
    const back = reload();
    expect(back.wentTo).toBe("dropbox");
    await back.follow(ana);
    expect(await back.finish("state", "code")).toBe("connected");
    // One at a time: the other one only after Disconnect.
    expect(offered()).toEqual([]);
    expect(filesState().sync!.service).toBe("dropbox");
    await save("Take.m4a");
    await settled();
    expect(box.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
    expect(drive.tree()).toEqual([]);
    expect((await storeForSave(false))!.cloud).toBe("dropbox");
  });

  it("goes from one to the other, takes the files along after a yes, and leaves them in the first", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    let files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    await filesState().sync!.disconnect();
    expect(worker.dropped).toEqual(["google-drive"]);
    expect(offered()).toEqual(["google-drive", "dropbox"]);
    await filesState().connect![1]!.start("/files");
    files = reload();
    await files.follow(ana);
    await files.finish("state", "code");
    await settled();
    expect(await shown()).toEqual([]);
    expect(box.tree()).toEqual([]);
    expect(filesState().earlier).toMatchObject({ count: 1 });
    await filesState().earlier!.add();
    await vi.waitFor(() => expect(box.tree()).toHaveLength(1));
    await settled();
    expect(filesState().earlier).toBeNull();
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(box.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
    expect(drive.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
    expect(await inBrowser("box-ana")).toEqual(["Other/Take.m4a"]);
    expect(await files.unsent()).toBe(0);
  });

  describe("when both are connected", () => {
    const using = () => filesState().sync?.service;
    beforeEach(() => {
      worker.drives.set("ana", { id: "connection-ana", ended: false });
      worker.seconds.set("ana", {
        id: "connection-box-ana",
        ended: false,
        service: "dropbox",
      });
    });

    it("opens the one in use on a new device, wherever it is in the answer", async () => {
      await newBrowser().follow(ana);
      expect(using()).toBe("google-drive");
      worker.seconds.get("ana")!.chosenAt = 1;
      await newBrowser().follow(ana);
      expect(using()).toBe("dropbox");
      expect(offered()).toEqual([]);
      await save("Take.m4a");
      await settled();
      expect(box.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
      expect(drive.tree()).toEqual([]);
    });

    it("asks to connect the one in use again rather than quietly open the other", async () => {
      worker.drives.get("ana")!.ended = true;
      await newBrowser().follow(ana);
      expect(using()).toBe("google-drive");
      expect(offered()).toEqual(["google-drive"]);
      // Switched off for everyone, it can't be used at all.
      worker.available = ["dropbox"];
      await newBrowser().follow(ana);
      expect(using()).toBe("dropbox");
    });

    it("goes on with the one it knows until the musician chooses", async () => {
      const first = worker.drives.get("ana")!;
      worker.drives.delete("ana");
      await newBrowser().follow(ana);
      expect(using()).toBe("dropbox");
      worker.drives.set("ana", first);
      const files = reload();
      await files.follow(ana);
      expect(using()).toBe("dropbox");
      first.chosenAt = 1;
      await files.recheck();
      expect(using()).toBe("google-drive");
    });

    it("works as before with a Worker that doesn't say", async () => {
      worker.old = true;
      worker.drives.get("ana")!.ended = true;
      await newBrowser().follow(ana);
      expect(using()).toBe("dropbox");
    });

    it("disconnects the one in use by its name, and never the other with it", async () => {
      await newBrowser().follow(ana);
      await filesState().sync!.disconnect();
      expect(worker.dropped).toEqual(["google-drive"]);
      expect(using()).toBe("dropbox");
      // Without an open folder it still says which.
      const files = reload();
      worker.offline = true;
      await files.follow({ ...ana });
      worker.offline = false;
      await files.disconnect();
      expect(worker.dropped).toEqual(["google-drive", "dropbox"]);
      expect(filesState().sync).toBeFalsy();
    });

    it("says so when a second one is connected, and doesn't change over", async () => {
      worker.seconds.delete("ana");
      worker.drives.delete("ana");
      const files = newBrowser();
      await files.follow(ana);
      const [, dropbox] = filesState().connect!;
      // Another device is first.
      worker.drives.set("ana", { id: "connection-ana", ended: false });
      await dropbox!.start("/files");
      const back = reload();
      await back.follow(ana);
      const result = await back.finish("state", "code");
      expect(result).toBe("beside");
      expect(answerText("dropbox", result)).toBe(
        "Dropbox is connected too. My files goes on with Google Drive, and what you save still goes there.",
      );
      expect(using()).toBe("google-drive");
    });
  });

  it("opens the one it knows offline", async () => {
    worker.drives.set("ana", {
      id: "connection-ana",
      ended: false,
      service: "dropbox",
    });
    await newBrowser().follow(ana);
    await settled();
    worker.offline = box.offline = true;
    await reload().follow(ana);
    expect(filesState().sync!.service).toBe("dropbox");
  });

  it("offers only the ended one again", async () => {
    worker.drives.set("ana", {
      id: "connection-ana",
      ended: true,
      service: "dropbox",
    });
    const files = newBrowser();
    await files.follow(ana);
    expect(offered()).toEqual(["dropbox"]);
    await vi.waitFor(() =>
      expect(filesState().sync!.status().state).toBe("signed-out"),
    );
    await files.recheck();
  });
});

describe("after the musician moved to the other service", () => {
  const using = () => filesState().sync?.service;
  /** Every copy is there, and Dropbox was chosen, on another device. */
  const moved = () => {
    for (const line of drive.tree()) {
      const [path, bytes] = line.split("=");
      box.putThere(`/${path}`, bytes!);
    }
    worker.seconds.set("ana", {
      id: "connection-box",
      ended: false,
      service: "dropbox",
      chosenAt: Date.now() + 1_000,
    });
  };
  /** So many files are in this one, and nothing is on its way. */
  const has = async (cloud: { tree(): string[] }, count: number) => {
    await vi.waitFor(() => expect(cloud.tree()).toHaveLength(count));
    await settled();
  };
  const sent = () =>
    box.calls.filter((call) => /upload|move|delete|download/.test(call));
  beforeEach(() => {
    worker.available = ["google-drive", "dropbox"];
    worker.drives.set("ana", { id: "connection-ana", ended: false });
  });

  it("goes along by itself, without a question, and nothing is sent or downloaded twice", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    moved();
    await files.recheck();
    await settled();
    expect(using()).toBe("dropbox");
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(filesState()).toMatchObject({ earlier: null, connect: [] });
    expect(sent()).toEqual([]);
    expect(await files.unsent()).toBe(0);
    await save("New.m4a");
    await has(box, 2);
    expect(drive.tree()).toHaveLength(1);

    // An old page, still open in another tab, saves to the same folder.
    const all = (await root.getDirectoryHandle("my-files")) as FakeDirectory;
    const dir = await all.getDirectoryHandle("connection-ana");
    await new DirectoryStore(dir).save(["Other"], "Late.m4a", text("late"));
    files = reload();
    await files.follow(ana);
    await has(box, 3);
    expect(using()).toBe("dropbox");
    // Signing out leaves nothing, as before.
    await files.send();
    await files.follow(null);
    files.sayWhatStayed();
    expect(heard).toEqual([]);
    expect(await names(new DirectoryStore(dir))).toEqual([]);
    await files.follow(ana);
    await settled();
    await vi.waitFor(async () => expect(await shown()).toHaveLength(3));
  });

  it("takes along what never went up", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    moved();
    drive.offline = true;
    await save("Waiting.m4a");
    await files.recheck();
    await settled();
    expect(box.tree()).toEqual([
      "Other/Take.m4a=Take.m4a",
      "Other/Waiting.m4a=Waiting.m4a",
    ]);
    expect(filesState().earlier).toBeNull();
  });

  it("stays with the old one while the new one can't be read, and tries again", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    moved();
    box.offline = true;
    await files.recheck();
    expect(using()).toBe("google-drive");
    await save("More.m4a");
    await has(drive, 2);
    expect(await shown()).toHaveLength(2);
    expect(filesState().earlier).toBeNull();
    // Also after opening the page again, with nothing to be reached.
    worker.offline = true;
    files = reload();
    await files.follow(ana);
    expect(using()).toBe("google-drive");
    expect(await shown()).toHaveLength(2);
    worker.offline = box.offline = false;
    files.look(true);
    await vi.waitFor(() => expect(using()).toBe("dropbox"));
    await settled();
    expect(await shown()).toHaveLength(2);
    // Saved after the copying and before the choice: kept here, or late.
    expect(filesState().sync!.status().waiting).toBe(0);
  });

  it("loses nothing when they sign out while it goes on", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    moved();
    drive.offline = true;
    await save("Waiting.m4a");
    let going = () => {};
    const held = new Promise<void>((resolve) => (going = resolve));
    box.meanwhile = () => held;
    const checking = files.recheck();
    const leaving = files.send().then(() => files.follow(null));
    going();
    box.meanwhile = null;
    await Promise.all([checking, leaving]);
    files = reload();
    await files.follow(ana);
    await settled();
    expect(using()).toBe("dropbox");
    expect(box.tree()).toEqual([
      "Other/Take.m4a=Take.m4a",
      "Other/Waiting.m4a=Waiting.m4a",
    ]);
    await vi.waitFor(async () => expect(await shown()).toHaveLength(2));
  });

  it("goes back the same way", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    moved();
    await files.recheck();
    await settled();
    await save("New.m4a");
    await has(box, 2);
    // Moved back: everything is in Google Drive, which was chosen last.
    const mine = new GoogleDrive(
      { get: async () => "token", refuse() {} },
      { fetch: drive.fetch },
    );
    const { signal } = new AbortController();
    await mine.create(await mine.reserve(signal), {
      path: ["Other"],
      name: "New.m4a",
      blob: text("New.m4a"),
      modified: 5_000,
      session: null,
      onSession: async () => {},
      signal,
    });
    worker.drives.get("ana")!.chosenAt = Date.now() + 5_000;
    await files.recheck();
    await settled();
    expect(using()).toBe("google-drive");
    expect(await shown()).toEqual(["Other/New.m4a", "Other/Take.m4a"]);
    expect(drive.tree()).toHaveLength(2);
    expect(filesState()).toMatchObject({ earlier: null });
    await save("Last.m4a");
    await has(drive, 3);
    expect(box.tree()).toHaveLength(2);
    expect(filesState().sync!.status().kept).toBe(0);
  });

  it("still asks about another account of the same service", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    drive = new FakeDrive();
    worker.drives.set("ana", {
      id: "connection-other",
      ended: false,
      chosenAt: Date.now(),
    });
    await files.recheck();
    await settled();
    expect(await shown()).toEqual([]);
    expect(filesState().earlier).toMatchObject({ count: 1 });
  });

  it("leaves nothing behind when the account is deleted", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    moved();
    await files.recheck();
    await settled();
    await files.forget("ana");
    const all = (await root.getDirectoryHandle("my-files")) as FakeDirectory;
    expect([...all.entries.keys()]).toEqual([]);
    for (const id of ["connection-ana", "connection-box"])
      expect(await DeviceIndex.placesOf(id)).toEqual([]);
  });

  it("hands over both sides for moving only where that is on, and no names stay after signing out", async () => {
    worker.seconds.set("ana", {
      id: "connection-box",
      ended: false,
      service: "dropbox",
    });
    let files = newBrowser();
    await files.follow(ana);
    expect(filesState().move).toBeNull();
    worker.canMove = true;
    await files.recheck();
    let sides = filesState().move!;
    expect(sides).toMatchObject({
      account: "ana",
      inUse: { service: "google-drive", id: "connection-ana" },
      other: { service: "dropbox", id: "connection-box" },
    });
    // Switched off meanwhile: what was going on stops.
    const cut = new Mover(sides);
    worker.canMove = false;
    await files.recheck();
    expect(filesState().move).toBeNull();
    expect(cut.over).toBe(true);
    worker.canMove = true;
    await files.recheck();
    // The same one while nothing changed: a look every few minutes mustn't end the copying.
    sides = filesState().move!;
    await files.recheck();
    expect(filesState().move).toBe(sides);

    await save("Take.m4a");
    await has(drive, 1);
    const mover = new Mover(sides);
    await mover.open();
    await mover.start();
    expect(box.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
    const copies = new MoveRecords("connection-ana>connection-box");
    const kept = async () => JSON.stringify(await copies.all());
    expect(await kept()).toContain("Take.m4a");
    await files.follow(null);
    expect(mover.over).toBe(true);
    expect(filesState().move).toBeFalsy();
    expect(await copies.all()).toHaveLength(1);
    expect(await kept()).not.toContain("Take.m4a");

    // They can still go on, and use it: nothing is sent again.
    files = reload();
    await files.follow(ana);
    const uploads = () => box.calls.filter((call) => /upload/.test(call));
    const before = uploads().length;
    const again = new Mover(filesState().move!);
    await again.open();
    expect(await again.use()).toBe(true);
    await settled();
    expect(using()).toBe("dropbox");
    expect(uploads()).toHaveLength(before);
    await files.forget("ana");
    expect(await MoveRecords.of("ana")).toEqual([]);
  });

  describe("with a folder picked on this computer", () => {
    beforeEach(() => {
      const clone = structuredClone;
      vi.stubGlobal("structuredClone", (value: unknown) => {
        const saved = [value].flat()[0] as { handle?: unknown } | undefined;
        return saved?.handle ? value : clone(value);
      });
      vi.stubGlobal(
        "window",
        Object.assign(new EventTarget(), { setInterval, clearInterval }),
      );
      vi.stubGlobal("document", new EventTarget());
    });

    it("leaves its files where they are, and asks only if they never said yes", async () => {
      const files = newBrowser();
      const stop = files.watch();
      await files.follow(ana);
      const folder = new FakeDirectory("Practice Lab");
      const inIt = new DirectoryStore(folder);
      await inIt.save(["Other"], "Old.m4a", text("old"));
      pickable(folder);
      await chooseFolder();
      await vi.waitFor(() =>
        expect(filesState().sync?.status().state).toBe("not-started"),
      );
      await filesState().sync!.begin();
      await settled();
      moved();
      await files.recheck();
      await settled();
      expect(using()).toBe("dropbox");
      expect(filesState().sync!.status().state).toBe("idle");
      expect(sent()).toEqual([]);
      expect(await names(inIt)).toEqual(["Other/Old.m4a"]);
      expect(await shown()).toEqual(["Other/Old.m4a"]);

      const other = new FakeDirectory("Practice Lab");
      await new DirectoryStore(other).save(["Other"], "Mine.m4a", text("m"));
      pickable(other);
      await chooseFolder();
      await vi.waitFor(() =>
        expect(filesState().sync?.status().state).toBe("not-started"),
      );
      expect(box.tree()).toHaveLength(1);
      stop();
    });
  });
});

describe("the iPhone app", () => {
  let library: FakeLibrary;
  let network: ReturnType<typeof fakeNetwork>;
  let opened: string[];
  let awake: boolean[];
  let answer: { state: string; code: string | null } | null;
  let inApp: DriveFiles;
  /** The app opened again. */
  const launch = async () => {
    resetFilesForTest();
    inApp = new DriveFiles({
      ask: worker.ask,
      on: () => true,
      root: async () => null,
      service: (service, tokens) =>
        service === "dropbox"
          ? new Dropbox(tokens, { fetch: box.fetch })
          : new GoogleDrive(tokens, { fetch: drive.fetch }),
      go: () => expect.fail("The app's page never leaves"),
      tab: () => expect.fail("The app opens no tab"),
      app: async () => ({
        signIn: async (url) => {
          opened.push(url);
          return answer;
        },
        network,
        awake: (on) => void awake.push(on),
      }),
    });
    await loadFiles(true);
    return inApp;
  };
  const put = (name: string, blob = text(name)) =>
    new NativeStore(library, (url) => url).save(["Other"], name, blob);
  const said = () => currentUndo()?.message;

  beforeEach(async () => {
    // Node has none, and the app sends a file's pieces with it.
    vi.stubGlobal(
      "FileReader",
      class {
        result = "";
        onload = () => {};
        readAsDataURL(blob: Blob) {
          void blob.arrayBuffer().then((bytes) => {
            this.result = `data:;base64,${Buffer.from(bytes).toString("base64")}`;
            this.onload();
          });
        }
      },
    );
    newBrowser();
    worker.available = ["google-drive", "dropbox"];
    library = new FakeLibrary();
    phone.store = new NativeStore(library, (url) => url);
    network = fakeNetwork();
    opened = [];
    awake = [];
    answer = { state: "ios.state", code: "code" };
    await launch();
  });

  it.each([
    [
      "google-drive",
      "https://accounts.google.com/allow?state=one-time",
      "Google Drive",
    ],
    ["dropbox", "https://www.dropbox.com/allow?state=one-time", "Dropbox"],
  ])("connects %s in the system's window", async (service, url, name) => {
    await inApp.follow(ana);
    expect(filesState().status).toBe("app");
    await filesState()
      .connect!.find((each) => each.service === service)!
      .start("/files");
    expect(opened).toEqual([url]);
    expect(said()).toContain(`${name} is connected.`);
    const store = (await storeForSave(true))!;
    await store.save(["Other"], "Take.m4a", text("one"));
    await settled();
    const cloud = service === "dropbox" ? box : drive;
    expect(cloud.tree()).toEqual(["Other/Take.m4a=one"]);
    expect(store.backing).toBe("app");
  });

  it.each([null, { state: "ios.state", code: null }])(
    "changes nothing when the window is closed or Cancel pressed: %o",
    async (closed) => {
      answer = closed;
      await inApp.follow(ana);
      await filesState().connect![1]!.start("/files");
      expect(said()).toContain("Dropbox wasn't connected.");
      expect(worker.calls).not.toContain("/cloud/finish");
      expect(filesState().connect).toHaveLength(2);
    },
  );

  it("does nothing at all while the Worker says no", async () => {
    worker.on = false;
    await put("Take.m4a");
    await inApp.follow(ana);
    expect(filesState()).toMatchObject({
      status: "app",
      connect: [],
    });
    expect(filesState().sync).toBeFalsy();
    expect(cloudFlag()).toBeNull();
    expect((await storeForSave(true))!.cloud).toBeUndefined();
  });

  it("asks before what is already in the app goes up, and again for somebody else", async () => {
    await put("Old.m4a");
    await inApp.follow(ana);
    await filesState().connect![0]!.start("/files/x");
    const state = () => filesState().sync!.status().state;
    await vi.waitFor(() => expect(state()).toBe("not-started"));
    expect(await inApp.asks()).toBe(true);
    expect(drive.tree()).toEqual([]);
    await filesState().sync!.begin();
    await settled();
    expect(await inApp.asks()).toBe(false);
    expect(drive.tree()).toEqual(["Other/Old.m4a=Old.m4a"]);
    // When that can't be read, My files is where to look: the page that waits for this never stays waiting.
    vi.spyOn(DeviceIndex.prototype, "agreed").mockRejectedValueOnce(
      new Error("The database is closed"),
    );
    expect(await inApp.asks()).toBe(true);

    // Signing out leaves the app's folder alone; the next person isn't given it unasked.
    await inApp.send();
    await inApp.follow(null);
    expect(library.files).toHaveLength(1);
    worker.drives.set("ben", { id: "connection-ben", ended: false });
    await inApp.follow(ben);
    await vi.waitFor(() => expect(state()).toBe("other-connection"));

    // Back to the first one, with the app opened again: no question a second time.
    await launch();
    await inApp.follow(ana);
    await settled();
    expect(drive.tree()).toHaveLength(1);
  });

  it("deleting the account leaves the app's files, and counts none as lost", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    await inApp.follow(ana);
    await put("Take.m4a");
    worker.offline = drive.offline = true;
    expect(await inApp.unsent()).toBe(0);
    await inApp.forget("ana");
    expect(library.files).toHaveLength(1);
  });

  it("has no other place for an earlier account's files, so nothing stays apart or counts as lost", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    await inApp.follow(ana);
    await settled();
    await put("Take.m4a");
    inApp.look(true);
    await vi.waitFor(() => expect(drive.tree()).toHaveLength(1));
    await settled();
    await filesState().sync!.disconnect();
    worker.drives.set("ana", {
      id: "connection-box",
      ended: false,
      service: "dropbox",
    });
    await inApp.recheck();
    await vi.waitFor(() =>
      expect(filesState().sync!.status().state).toBe("other-connection"),
    );
    expect(filesState()).toMatchObject({ status: "app", earlier: null });
    expect(await inApp.unsent()).toBe(0);
    await inApp.send();
    await inApp.follow(null);
    inApp.sayWhatStayed();
    expect(heard.filter(({ type }) => type === "left")).toEqual([]);
    expect(library.files).toHaveLength(1);
    // Deleting the account clears what was noted of the first connection too.
    const first = () => new DeviceIndex("connection-ana:folder").all();
    expect(await first()).toHaveLength(1);
    await inApp.forget("ana");
    expect(await first()).toEqual([]);
  });

  it("sends a big take once Wi-Fi is back, with the screen on", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    await inApp.follow(ana);
    await settled();
    network.set(true);
    await put("Long.wav", new Blob([new Uint8Array(KEEP_OPEN_BYTES + 1)]));
    inApp.look(true);
    await vi.waitFor(
      () =>
        expect(filesState().sync!.status()).toMatchObject({
          state: "idle",
          held: 1,
        }),
      10_000,
    );
    expect(awake).toEqual([]);
    network.set(false);
    await vi.waitFor(() => expect(awake).toEqual([true, false]), 10_000);
    await settled();
    expect(said()).toContain("Keep Practice Lab open");
    expect(filesState().sync!.status().held).toBe(0);
  }, 25_000); // both waits at their longest, on a busy computer

  it("goes on by itself when the app is opened again after an upload was cut off", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    await inApp.follow(ana);
    await settled();
    // Looked a moment ago: coming back so soon asks nothing, unless something was cut off.
    inApp.look(true);
    await settled();
    const asked = drive.calls.length;
    inApp.look();
    expect(drive.calls).toHaveLength(asked);
    drive.offline = true;
    await put("Take.m4a");
    inApp.look(true);
    await vi.waitFor(() =>
      expect(filesState().sync!.status().state).toBe("offline"),
    );
    drive.offline = false;
    inApp.look();
    await settled();
    expect(drive.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
  });
});

it("names the device a second version came from", () => {
  const on = (agent: string) => deviceName(agent);
  expect(on("Macintosh Version/26 Safari/605")).toBe("Safari on Mac");
  expect(on("Windows NT Chrome/143 Safari/537 Edg/143")).toBe(
    "Edge on Windows",
  );
  expect(on("Linux; Android 16 Chrome/143 Mobile Safari")).toBe(
    "Chrome on Android",
  );
  const inApp = (agent: string) => deviceName(agent, true);
  expect(inApp("iPhone; CPU iPhone OS 27_2 AppleWebKit")).toBe("iPhone");
  expect(inApp("Macintosh; Intel Mac OS X AppleWebKit")).toBe("iPad");
});
