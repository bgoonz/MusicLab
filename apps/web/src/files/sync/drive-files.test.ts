import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentUndo } from "../../app/undo";
import { onAnnouncement, type Announcement } from "../announce";
import { DirectoryStore } from "../directory-store";
import { FakeDirectory } from "../fake-directory";
import { FakeLibrary } from "../fake-library";
import { NativeStore } from "../native-store";
import { KEEP_OPEN_BYTES } from "../sync-on";
import {
  CLOUD_FLAG,
  FOLDER_FLAG,
  cloudFlag,
  mayHoldDriveFiles,
  savesToMyFiles,
} from "../flags";
import {
  chooseFolder,
  filesState,
  loadFiles,
  forgetFolder,
  resetFilesForTest,
  storeForSave,
} from "../location";
import type { FileStore } from "../store";
import { deviceName, DriveFiles, type DriveDeps } from "./drive-files";
import { FakeDrive } from "./fake-drive";
import { Dropbox } from "./dropbox";
import { FakeDropbox } from "./fake-dropbox";
import { GoogleDrive } from "./google-drive";
import { fakeNetwork } from "./sync-harness";
import { memoryLocks } from "./sync-locks";

/** The app's My files, over the pretend folder. */
const phone = vi.hoisted(() => ({ store: null as unknown }));
vi.mock("../native-store", async (original) => {
  const real = await original<typeof import("../native-store")>();
  return {
    ...real,
    hasFileLibrary: () => true,
    NativeStore: new Proxy(real.NativeStore, {
      construct: (Real, args: []) =>
        args.length ? new Real(...args) : (phone.store as object),
    }),
  };
});

/** The Worker as the website sees it: who is connected, and whether it is switched on. */
class FakeWorker {
  on = true;
  offline = false;
  googleAccount = true;
  /** Google takes the key back when asked. */
  cancels = true;
  /** By account. */
  readonly drives = new Map<
    string,
    { id: string; ended: boolean; service?: string }
  >();
  available = ["google-drive"];
  /** What the last start was for. */
  #started = "";
  /** The services named when disconnecting. */
  readonly dropped: unknown[] = [];
  readonly calls: string[] = [];

  ask: DriveDeps["ask"] = async (path, uid, body) => {
    const { service } = (body ?? {}) as { service?: string };
    this.calls.push(path);
    if (this.offline) throw new TypeError("Failed to fetch");
    const drive = this.drives.get(uid!);
    const answer = (body: object, status = 200) =>
      Response.json(body, { status });
    switch (path) {
      case "/cloud/connections":
        return answer({
          available: this.on ? this.available : [],
          googleAccount: this.googleAccount,
          connections: drive ? [{ service: "google-drive", ...drive }] : [],
        });
      case "/cloud/start":
        this.#started = service!;
        return answer({
          url:
            service === "dropbox"
              ? "https://www.dropbox.com/allow"
              : "https://accounts.google.com/allow",
        });
      case "/cloud/finish":
        this.drives.set(uid!, {
          id: `connection-${this.#started === "dropbox" ? "box-" : ""}${uid}`,
          ended: false,
          service: this.#started,
        });
        return answer({});
      case "/cloud/token":
        if (!drive) return answer({}, 404);
        if (drive.ended) return answer({}, 409);
        return answer({
          accessToken: "token",
          expiresInMs: 3_600_000,
          connection: drive.id,
        });
      default:
        this.dropped.push(service);
        this.drives.delete(uid!);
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
let went: string[];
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
  localStorage.setItem("practice-lab:features", "filesSync");
  root = new FakeDirectory("");
  return reload();
}
/** The same browser, with the page opened again. */
function reload() {
  resetFilesForTest();
  return new DriveFiles({
    ask: worker.ask,
    on: () => switchedOn,
    root: async () => root,
    service: (service, tokens) =>
      service === "dropbox"
        ? new Dropbox(tokens, { fetch: box.fetch })
        : new GoogleDrive(tokens, { fetch: drive.fetch }),
    go: (url) => went.push(url),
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
  worker = new FakeWorker();
  drive = new FakeDrive();
  box = new FakeDropbox();
  went = [];
  heard = [];
  switchedOn = true;
  const locks = memoryLocks();
  vi.stubGlobal("navigator", {
    userAgent: "Chrome Mac",
    locks: {
      request: (name: string, _: object, work: () => Promise<unknown>) =>
        locks.hold(name, work),
    },
  });
  vi.stubGlobal("location", { pathname: "/" });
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
    expect(went).toEqual(["https://accounts.google.com/allow"]);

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

describe.each(["google-drive", "dropbox"])("an account with %s", (service) => {
  let cloud: FakeDrive | FakeDropbox;
  beforeEach(() => {
    cloud = service === "dropbox" ? box : drive;
    worker.available = [service];
    worker.drives.set("ana", { id: "connection-ana", ended: false, service });
  });
  /** Gone there for good, which no other device may take for a delete. */
  const loseTake = () =>
    service === "dropbox"
      ? box.deleteForGood("/Other/Take.m4a")
      : drive.deleteForGood(drive.named("Take.m4a").id);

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
    files.sayWhatStayed();
    expect(currentUndo()?.message).toContain("2 files stay in this browser");

    // The next person at this computer sees none of it, connected or not.
    worker.offline = cloud.offline = false;
    await files.follow(ben);
    expect(await shown()).toBe("unavailable");
    await files.follow(ana);
    await settled();
    expect(await shown()).toEqual(["Other/Sent.m4a", "Other/Unsent.m4a"]);
    expect(cloud.tree()).toHaveLength(2);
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
    loseTake();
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
    loseTake();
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

  it("shows and sends what an earlier Google account hadn't got yet", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await settled();
    cloud.offline = true;
    await save("Unsent.m4a");
    await filesState().sync!.disconnect();
    worker.drives.set("ana", { id: "connection-other", ended: false, service });
    // Not there yet, as when the page closes at that moment: counted, and moved the next time.
    files = reload();
    await files.follow(ana);
    expect(await shown()).toEqual(["Other/Unsent.m4a"]);
    cloud.offline = false;
    files.look(true);
    await settled();
    expect(cloud.tree()).toEqual(["Other/Unsent.m4a=Unsent.m4a"]);
    expect(await inBrowser("ana")).toEqual([]);
    expect(await inBrowser("other")).toEqual(["Other/Unsent.m4a"]);
    expect(await files.unsent()).toBe(0);
  });

  it("leaves an earlier account's file where it is, and counts it, when it can't be moved", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    await settled();
    await filesState().sync!.disconnect();
    worker.drives.set("ana", { id: "connection-other", ended: false, service });
    const full = vi
      .spyOn(DirectoryStore.prototype, "save")
      .mockRejectedValue(new DOMException("full", "QuotaExceededError"));
    await files.recheck();
    expect(await inBrowser("ana")).toEqual(["Other/Take.m4a"]);
    expect(await files.unsent()).toBe(1);
    full.mockRestore();
    await reload().follow(ana);
    // The pretend Drive is the same one, so the copy that came along is known there already.
    await settled();
    expect(await shown()).toEqual(["Other/Take.m4a"]);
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

    worker.drives.set("ana", { id: "connection-ana", ended: false, service });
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

describe("a folder picked on this computer", () => {
  beforeEach(() => {
    // Only a real folder can be cloned into the browser's database.
    const clone = structuredClone;
    vi.stubGlobal("structuredClone", (value: { handle?: unknown }) =>
      value?.handle ? value : clone(value),
    );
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
    expect(went).toEqual(["https://www.dropbox.com/allow"]);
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

  it("goes from one to the other with every file, and leaves them in the first", async () => {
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
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(box.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
    expect(drive.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
    expect(await inBrowser("box-ana")).toEqual(["Other/Take.m4a"]);
    expect(await files.unsent()).toBe(0);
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
    ["google-drive", "https://accounts.google.com/allow", "Google Drive"],
    ["dropbox", "https://www.dropbox.com/allow", "Dropbox"],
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

  it("sends a big take once Wi-Fi is back, with the screen on", async () => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
    await inApp.follow(ana);
    await settled();
    network.set(true);
    await put("Long.wav", new Blob([new Uint8Array(KEEP_OPEN_BYTES + 1)]));
    inApp.look(true);
    await vi.waitFor(() =>
      expect(filesState().sync!.status()).toMatchObject({
        state: "idle",
        held: 1,
      }),
    );
    expect(awake).toEqual([]);
    network.set(false);
    await vi.waitFor(() => expect(awake).toEqual([true, false]), 10_000);
    await settled();
    expect(said()).toContain("Keep Practice Lab open");
    expect(filesState().sync!.status().held).toBe(0);
  });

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
