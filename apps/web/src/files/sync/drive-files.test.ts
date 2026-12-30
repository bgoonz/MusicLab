import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onAnnouncement, type Announcement } from "../announce";
import { DirectoryStore } from "../directory-store";
import { FakeDirectory } from "../fake-directory";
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
  forgetFolder,
  resetFilesForTest,
  storeForSave,
} from "../location";
import type { FileStore } from "../store";
import { deviceName, DriveFiles, type DriveDeps } from "./drive-files";
import { FakeDrive } from "./fake-drive";
import { GoogleDrive } from "./google-drive";
import { memoryLocks } from "./sync-locks";

/** The Worker as the website sees it: who is connected, and whether it is switched on. */
class FakeWorker {
  on = true;
  offline = false;
  googleAccount = true;
  /** Google takes the key back when asked. */
  cancels = true;
  /** By account. */
  readonly drives = new Map<string, { id: string; ended: boolean }>();
  readonly calls: string[] = [];

  ask: DriveDeps["ask"] = async (path, uid) => {
    this.calls.push(path);
    if (this.offline) throw new TypeError("Failed to fetch");
    const drive = this.drives.get(uid!);
    const answer = (body: object, status = 200) =>
      Response.json(body, { status });
    switch (path) {
      case "/cloud/connections":
        return answer({
          available: this.on ? ["google-drive"] : [],
          googleAccount: this.googleAccount,
          connections: drive ? [{ service: "google-drive", ...drive }] : [],
        });
      case "/cloud/start":
        return answer({ url: "https://accounts.google.com/allow" });
      case "/cloud/finish":
        this.drives.set(uid!, { id: `connection-${uid}`, ended: false });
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
    service: (tokens) => new GoogleDrive(tokens, { fetch: drive.fetch }),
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
    await filesState().connect!("/t/looper?x=1");
    expect(went).toEqual(["https://accounts.google.com/allow"]);

    const back = reload();
    await back.follow(ana);
    expect(await back.finish("state", "code")).toBe("connected");
    expect(back.takeReturn()).toBe("/t/looper?x=1");
    expect(back.takeReturn()).toBe("/files");
    expect(filesState()).toMatchObject({ status: "cloud", connect: null });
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
    expect(filesState().connect).toBeTruthy();
    // Not where leaving the page could lose work, and not to someone who was signed in already.
    worker.googleAccount = true;
    vi.stubGlobal("location", { pathname: "/t/looper/edit" });
    await newBrowser().follow(ana, true);
    vi.stubGlobal("location", { pathname: "/" });
    await newBrowser().follow(ana);
    expect(heard).toHaveLength(1);
  });
});

describe("a connected account", () => {
  beforeEach(() => {
    worker.drives.set("ana", { id: "connection-ana", ended: false });
  });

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
    worker.offline = drive.offline = true;
    files = reload();
    await files.follow(ana);
    expect(await save("Take.m4a")).toBe(true);
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    worker.offline = drive.offline = false;
    files.look(true);
    await settled();
    expect(drive.tree()).toEqual(["Other/Take.m4a=Take.m4a"]);
  });

  it("leaves nothing behind when signing out with everything in Drive", async () => {
    const files = newBrowser();
    await files.follow(ana);
    await save("Take.m4a");
    expect(await files.unsent()).toBe(0);
    await files.send();
    await files.follow(null);
    expect(await inBrowser("ana")).toEqual([]);
    expect(drive.tree()).toHaveLength(1);
    reload().sayWhatStayed();
    expect(sessionStorage.getItem("practice-lab:files-drive-left")).toBeNull();
  });

  it("keeps everything when signing out while Drive can't be asked", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await save("Sent.m4a");
    await settled();
    worker.offline = drive.offline = true;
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
    worker.offline = drive.offline = false;
    await files.follow(ben);
    expect(await shown()).toBe("unavailable");
    await files.follow(ana);
    await settled();
    expect(await shown()).toEqual(["Other/Sent.m4a", "Other/Unsent.m4a"]);
    expect(drive.tree()).toHaveLength(2);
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
      worker.offline = drive.offline = is;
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
      expect(drive.tree()).toEqual(["Other/Sent.m4a=Sent.m4a"]);
      // Signing in again brings back what Drive has, and deletes nothing there.
      await reload().follow(ana);
      await settled();
      expect(await shown()).toEqual(["Other/Sent.m4a"]);
      expect(drive.tree()).toEqual(["Other/Sent.m4a=Sent.m4a"]);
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
      drive.deleteForGood(drive.named("Gone.m4a").id);
      await signOut(files);
      expect(await inBrowser("ana")).toEqual(["Other/Gone.m4a"]);
      const { note } = await offer();
      expect(note).toMatchObject({ title: "1 file stays in this browser" });
      expect(note!.detail).toContain("isn't in your Google Drive");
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
      expect(drive.tree()).toHaveLength(1);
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
    drive.deleteForGood(drive.named("Take.m4a").id);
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
    drive.deleteForGood(drive.named("Take.m4a").id);
    worker.offline = drive.offline = true;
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
    worker.offline = drive.offline = true;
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
    worker.offline = drive.offline = true;
    await expect(files.unsent()).rejects.toThrow();
  });

  it("shows and sends what an earlier Google account hadn't got yet", async () => {
    let files = newBrowser();
    await files.follow(ana);
    await settled();
    drive.offline = true;
    await save("Unsent.m4a");
    await filesState().sync!.disconnect();
    worker.drives.set("ana", { id: "connection-other", ended: false });
    // Not there yet, as when the page closes at that moment: counted, and moved the next time.
    files = reload();
    await files.follow(ana);
    expect(await shown()).toEqual(["Other/Unsent.m4a"]);
    drive.offline = false;
    files.look(true);
    await settled();
    expect(drive.tree()).toEqual(["Other/Unsent.m4a=Unsent.m4a"]);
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
    worker.drives.set("ana", { id: "connection-other", ended: false });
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
    expect(drive.tree()).toHaveLength(2);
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
    worker.offline = drive.offline = true;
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
    expect(filesState().connect).toBeTruthy();
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(drive.tree()).toHaveLength(1);
    // Saves are downloads again.
    expect(await save("Next.m4a")).toBe(false);
    expect(savesToMyFiles()).toBe(false);

    worker.drives.set("ana", { id: "connection-ana", ended: false });
    files = reload();
    await files.follow(ana);
    await settled();
    expect(await shown()).toEqual(["Other/Take.m4a"]);
    expect(drive.tree()).toHaveLength(1);
    worker.drives.delete("ana");
    drive.tokens.clear();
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
    drive.tokens.clear();
    files.look(true);
    await vi.waitFor(() => expect(filesState().connect).toBeTruthy());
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
      expect(filesState()).toMatchObject({ status: "cloud", connect: null });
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

it("names the device a second version came from", () => {
  const on = (agent: string) => deviceName(agent);
  expect(on("Macintosh Version/26 Safari/605")).toBe("Safari on Mac");
  expect(on("Windows NT Chrome/143 Safari/537 Edg/143")).toBe(
    "Edge on Windows",
  );
  expect(on("Linux; Android 16 Chrome/143 Mobile Safari")).toBe(
    "Chrome on Android",
  );
});
