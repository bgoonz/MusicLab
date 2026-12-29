import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DirectoryStore } from "../directory-store";
import { FakeDirectory, type FakeFile } from "../fake-directory";
import type { FileEntry } from "../store";
import { CloudStore } from "./cloud-store";
import {
  AUTO_DOWNLOAD_BYTES,
  SyncEngine,
  entryOf,
  type SyncEvent,
} from "./sync-engine";
import { FakeService } from "./fake-service";
import { OWNER_FILE, folderOwner } from "./folder-owner";
import { memoryLocks } from "./sync-locks";
import { openCloudStore } from "./open-cloud-store";
import { DeviceIndex } from "./sync-index";

const text = (value: string) => new Blob([value]);
const REC = ["Recordings", "Looper"];
let devices = 0;

function device(
  service: FakeService,
  {
    name = "Mac",
    root = new FakeDirectory("Practice Lab"),
    connection = "ana",
    database = `device-${++devices}`,
  } = {},
) {
  let now = 0;
  const local = new DirectoryStore(root);
  const index = new DeviceIndex(connection, database);
  const engine = new SyncEngine({
    local,
    service,
    index,
    owner: folderOwner(root),
    locks: memoryLocks(),
    connection,
    device: name,
    now: () => now,
  });
  const events: SyncEvent[] = [];
  engine.onEvent((event) => events.push(event));
  const store = new CloudStore(local, index, engine);
  const wait = (ms: number) => {
    now += ms;
  };
  return { root, local, index, engine, store, events, database, wait };
}
type Device = ReturnType<typeof device>;

/** Its folder, with bytes and without the hidden owner file. */
async function onDisk({ local }: Device): Promise<string[]> {
  const files = await local.all();
  const lines = files.map(
    async (file) => `${at(file)}=${await (await local.read(file)).text()}`,
  );
  return (await Promise.all(lines)).sort();
}
const at = (file: FileEntry) => [...file.path, file.name].join("/");
const listed = async ({ store }: Device) => (await store.all()).map(at).sort();

/** The file as My files lists it. */
async function find({ store }: Device, name: string): Promise<FileEntry> {
  const file = (await store.all()).find((item) => item.name === name);
  if (!file) throw new Error(`No ${name} in My files`);
  return file;
}

async function diskFile({ root }: Device, path: string[], name: string) {
  let dir = root;
  for (const part of path)
    dir = (await dir.getDirectoryHandle(part)) as FakeDirectory;
  return { dir, file: (await dir.getFileHandle(name)) as FakeFile };
}
/** An edit in another app. */
async function editOnDisk(
  from: Device,
  path: string[],
  name: string,
  value: string,
) {
  const { file } = await diskFile(from, path, name);
  const writable = await file.createWritable();
  await writable.write(text(value));
  await writable.close();
}

/** Two devices of one account, in step with whatever is in the cloud. */
async function pair(service = new FakeService()) {
  const mac = device(service, { name: "Mac" });
  const pc = device(service, { name: "PC" });
  await mac.engine.begin();
  await pc.engine.begin();
  const both = async () => {
    for (let round = 0; round < 3; round++) {
      await mac.engine.sync();
      await pc.engine.sync();
    }
  };
  return { service, mac, pc, both };
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("My files sync, one device to the other", () => {
  it("carries a save across, and lists a big take without downloading it", async () => {
    const { service, mac, pc, both } = await pair();
    await mac.store.save(REC, "Take.m4a", text("one"));
    const big = "x".repeat(AUTO_DOWNLOAD_BYTES + 1);
    await mac.store.save(REC, "Long.m4a", text(big));
    await both();
    expect(await onDisk(pc)).toEqual(["Recordings/Looper/Take.m4a=one"]);
    expect(await listed(pc)).toEqual(await listed(mac));
    expect(await pc.store.list(["Recordings"])).toMatchObject([
      { kind: "folder", name: "Looper" },
    ]);
    const long = await find(pc, "Long.m4a");
    expect(long.size).toBe(big.length);
    expect(await (await pc.store.read(long)).text()).toBe(big);
    // Opened once, it is kept here.
    expect(await onDisk(pc)).toHaveLength(2);
    service.offline = true;
    expect((await pc.store.read(long)).size).toBe(big.length);
  });

  it("dates a downloaded file by when it was saved", async () => {
    const { mac, pc, both } = await pair();
    const saved = await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    expect((await find(pc, "Take.m4a")).modified).toBe(saved.modified);
  });

  it("follows a rename, a move and a delete made in My files", async () => {
    const { service, mac, pc, both } = await pair();
    for (const name of ["A.m4a", "B.m4a", "C.m4a"])
      await mac.store.save(REC, name, text(name));
    await both();
    await pc.store.rename(await find(pc, "A.m4a"), "Best.m4a");
    await pc.store.move(await find(pc, "B.m4a"), ["Other"]);
    await pc.store.remove(await find(pc, "C.m4a"));
    await both();
    const want = ["Other/B.m4a=B.m4a", "Recordings/Looper/Best.m4a=A.m4a"];
    expect(await onDisk(mac)).toEqual(want);
    expect(await onDisk(pc)).toEqual(want);
    expect(await service.tree()).toEqual(want);
  });

  it("renames and deletes a file that is only in the cloud", async () => {
    const { service, mac, pc, both } = await pair();
    const big = "x".repeat(AUTO_DOWNLOAD_BYTES + 1);
    await mac.store.save(REC, "Long.m4a", text(big));
    await mac.store.save(REC, "Gone.m4a", text(`${big}y`));
    await both();
    await pc.store.rename(await find(pc, "Long.m4a"), "Longer.m4a");
    await pc.store.remove(await find(pc, "Gone.m4a"));
    expect(await listed(pc)).toEqual(["Recordings/Looper/Longer.m4a"]);
    await both();
    expect(await listed(mac)).toEqual(["Recordings/Looper/Longer.m4a"]);
    expect(service.live()).toHaveLength(1);
  });

  it("never gives a save the name of a file that is only in the cloud", async () => {
    const { mac, pc, both } = await pair();
    const big = "x".repeat(AUTO_DOWNLOAD_BYTES + 1);
    await mac.store.save(REC, "Take.m4a", text(big));
    await both();
    const saved = await pc.store.save(REC, "Take.m4a", text("mine"));
    expect(saved.name).toBe("Take (2).m4a");
  });

  it("deletes a folder everywhere, with what is only in the cloud", async () => {
    const { service, mac, pc, both } = await pair();
    const big = "x".repeat(AUTO_DOWNLOAD_BYTES + 1);
    await mac.store.save(REC, "Long.m4a", text(big));
    await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.store.save(["Tools"], "T.html", text("t"));
    await both();
    await pc.store.remove({
      kind: "folder",
      path: ["Recordings"],
      name: "Looper",
    });
    await both();
    expect(await service.tree()).toEqual(["Tools/T.html=t"]);
    // Two of three at once is under the "many" limit, so the Mac follows.
    expect(await onDisk(mac)).toEqual(["Tools/T.html=t"]);
  });
});

describe("conflicts", () => {
  it("keeps both when both sides changed a file, the same way on every device", async () => {
    const { service, mac, pc, both } = await pair();
    await mac.store.save(["Notes & data"], "Log.csv", text("start"));
    await both();
    await editOnDisk(mac, ["Notes & data"], "Log.csv", "from the mac");
    await editOnDisk(pc, ["Notes & data"], "Log.csv", "from the pc!");
    await both();
    const want = [
      "Notes & data/Log (from PC).csv=from the pc!",
      "Notes & data/Log.csv=from the mac",
    ];
    expect(await service.tree()).toEqual(want);
    expect(await onDisk(mac)).toEqual(want);
    expect(await onDisk(pc)).toEqual(want);
    expect(pc.events).toEqual([
      { type: "kept-both", name: "Log.csv", kept: "Log (from PC).csv" },
    ]);
  });

  it("brings an edit across without a second copy", async () => {
    const { service, mac, pc, both } = await pair();
    await mac.store.save(["Tools"], "T.html", text("v1"));
    await both();
    await editOnDisk(pc, ["Tools"], "T.html", "version 2");
    await both();
    expect(await onDisk(mac)).toEqual(["Tools/T.html=version 2"]);
    expect(await service.tree()).toEqual(["Tools/T.html=version 2"]);
  });

  it.each([
    ["Drive", false],
    ["Dropbox", true],
  ])(
    "settles one name saved on two devices at once (%s)",
    async (_n, unique) => {
      const { service, mac, pc, both } = await pair(new FakeService(unique));
      service.offline = true;
      await mac.store.save(REC, "Take.m4a", text("mac"));
      await pc.store.save(REC, "Take.m4a", text("pc"));
      await mac.engine.sync();
      await pc.engine.sync();
      service.offline = false;
      if (!unique) {
        // Both had looked, and seen nothing, before either uploaded.
        service.meanwhile = async (call) => {
          if (call !== "create") return;
          service.meanwhile = null;
          await pc.engine.sync();
        };
      }
      await both();
      expect(
        service
          .live()
          .map((file) => file.name)
          .sort(),
      ).toEqual(["Take (2).m4a", "Take.m4a"]);
      expect(await onDisk(mac)).toEqual(await service.tree());
      expect(await onDisk(pc)).toEqual(await service.tree());
    },
  );

  it("lets a change win over a delete, whichever side it is on", async () => {
    const { service, mac, pc, both } = await pair();
    await mac.store.save(["Tools"], "A.html", text("a"));
    await mac.store.save(["Tools"], "B.html", text("b"));
    await both();
    service.offline = true;
    await mac.store.remove(await find(mac, "A.html"));
    await mac.engine.sync();
    service.offline = false;
    await service.editThere(service.named("A.html").id, "a, changed");
    await editOnDisk(mac, ["Tools"], "B.html", "b, changed");
    service.trashThere(service.named("B.html").id);
    await both();
    const want = ["Tools/A.html=a, changed", "Tools/B.html=b, changed"];
    expect(await service.tree()).toEqual(want);
    expect(await onDisk(mac)).toEqual(want);
    expect(await onDisk(pc)).toEqual(want);
  });

  it("gives a name no disk allows a safe one here, and leaves the cloud's", async () => {
    const service = new FakeService();
    await service.putThere(["Other"], "a/b?.mid", "m");
    const { mac, both } = await pair(service);
    await both();
    expect(await onDisk(mac)).toEqual(["Other/a b.mid=m"]);
    expect(service.live()[0]!.name).toBe("a/b?.mid");
  });
});

describe("deletes nobody made in My files", () => {
  it("never deletes in the cloud what went missing from the folder", async () => {
    const { service, mac, both } = await pair();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    const { dir } = await diskFile(mac, REC, "Take.m4a");
    await dir.removeEntry("Take.m4a");
    await both();
    expect(service.live()).toHaveLength(1);
    // Listed, not put back in the folder until it is opened.
    expect(await onDisk(mac)).toEqual([]);
    expect(await listed(mac)).toEqual(["Recordings/Looper/Take.m4a"]);
    await (await mac.store.open(await find(mac, "Take.m4a"))).release();
    expect(await onDisk(mac)).toHaveLength(1);
  });

  it("knows a file renamed in Finder", async () => {
    const { service, mac, pc, both } = await pair();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    const { dir, file } = await diskFile(mac, REC, "Take.m4a");
    await file.move!(dir, "Renamed.m4a");
    const id = service.named("Take.m4a").id;
    await both();
    expect(service.named("Renamed.m4a").id).toBe(id);
    expect(await onDisk(pc)).toEqual(["Recordings/Looper/Renamed.m4a=one"]);
  });

  it("follows the service's trash for a few files, not for most of them at once", async () => {
    const { service, mac, both } = await pair();
    for (let n = 1; n <= 5; n++)
      await mac.store.save(REC, `${n}.m4a`, text(`take ${n}`));
    await both();
    service.trashThere(service.named("1.m4a").id);
    await both();
    expect(await onDisk(mac)).toHaveLength(4);
    for (const file of service.live()) service.trashThere(file.id);
    await both();
    expect(await onDisk(mac)).toHaveLength(4);
    expect(mac.events).toEqual([{ type: "kept-many", count: 4 }]);
    expect(mac.engine.status.kept).toBe(4);
    expect(service.live()).toEqual([]);
    await mac.engine.uploadKept();
    expect(service.live()).toHaveLength(4);
    expect(mac.engine.status.kept).toBe(0);
  });

  it("keeps the copy here when the cloud's is out of reach", async () => {
    const { service, mac, both } = await pair();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    service.loseThere(service.named("Take.m4a").id);
    await both();
    expect(await onDisk(mac)).toHaveLength(1);
    expect(service.live()).toEqual([]);
  });

  it("deletes nothing when the cursor ran out, and hears the rest", async () => {
    const { service, mac, both } = await pair();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    await service.putThere(["Other"], "New.txt", "new");
    service.expireCursors();
    await both();
    expect(await onDisk(mac)).toHaveLength(2);
    expect(service.live()).toHaveLength(2);
  });
});

describe("when something goes wrong", () => {
  it.each([
    "create",
    "reserve",
    "update",
    "relocate",
    "trash",
    "read",
  ] as const)(
    "makes no second copy when the answer to %s is lost",
    async (call) => {
      const { service, mac, pc, both } = await pair();
      await mac.store.save(["Tools"], "Old.html", text("old"));
      await mac.store.save(["Tools"], "Bin.html", text("bin"));
      await mac.store.save(["Tools"], "Edit.html", text("e"));
      await both();
      service.faults = [{ call, reason: "offline", after: true }];
      await mac.store.save(["Tools"], "New.html", text("new"));
      await mac.store.rename(await find(mac, "Old.html"), "Older.html");
      await mac.store.remove(await find(mac, "Bin.html"));
      await editOnDisk(mac, ["Tools"], "Edit.html", "edited");
      await both();
      const want = [
        "Tools/Edit.html=edited",
        "Tools/New.html=new",
        "Tools/Older.html=old",
      ];
      expect(service.faults).toEqual([]);
      expect(await service.tree()).toEqual(want);
      expect(await onDisk(mac)).toEqual(want);
      expect(await onDisk(pc)).toEqual(want);
    },
  );

  it.each([
    ["keeps the copy here", false],
    ["sends it as a new file when it was edited here since", true],
  ])(
    "when an upload's answer is lost and another device deletes the file: %s",
    async (_, edited) => {
      const { service, mac, pc, both } = await pair();
      service.faults = [{ call: "create", reason: "offline", after: true }];
      // The other device's delete, before this one hears that its upload had arrived.
      service.meanwhile = async (call) => {
        const [made] = service.live();
        if (call !== "changes" || !made) return;
        service.meanwhile = null;
        service.trashThere(made.id);
        if (edited) await editOnDisk(mac, ["Tools"], "A.html", "edited");
      };
      await mac.store.save(["Tools"], "A.html", text("a"));
      await both();
      mac.wait(60_000);
      await both();
      const here = [`Tools/A.html=${edited ? "edited" : "a"}`];
      expect(await onDisk(mac)).toEqual(here);
      expect(await onDisk(pc)).toEqual(edited ? here : []);
      expect(mac.engine.status).toMatchObject({
        waiting: 0,
        kept: edited ? 0 : 1,
      });
      await mac.engine.uploadKept();
      expect(await service.tree()).toEqual(here);
    },
  );

  it("keeps both when an outdated copy was edited elsewhere, then moved here", async () => {
    const { service, mac, pc, both } = await pair();
    await mac.store.save(["Tools"], "A.html", text("one"));
    await both();
    service.faults = [{ call: "read", reason: "failed" }];
    await service.editThere(service.named("A.html").id, "newer");
    await mac.engine.sync();
    expect((await mac.index.all())[0]).toMatchObject({ behind: true });
    await editOnDisk(mac, ["Tools"], "A.html", "mine");
    await mac.store.move(await find(mac, "A.html"), ["Other"]);
    await both();
    const want = ["Other/A (from Mac).html=mine", "Other/A.html=newer"];
    expect(await service.tree()).toEqual(want);
    expect(await onDisk(mac)).toEqual(want);
    expect(await onDisk(pc)).toEqual(want);
  });

  it("doesn't delete another device's edit of an upload whose answer was lost", async () => {
    const { service, mac, both } = await pair();
    service.faults = [{ call: "create", reason: "offline", after: true }];
    service.meanwhile = (call) => {
      const [made] = service.live();
      if (call !== "changes" || !made) return;
      service.meanwhile = null;
      service.offline = true;
    };
    await mac.store.save(["Tools"], "A.html", text("a"));
    await mac.engine.sync();
    expect(service.offline).toBe(true);
    await mac.store.remove(await find(mac, "A.html"));
    await mac.engine.sync();
    await service.editThere(service.named("A.html").id, "edited there");
    service.offline = false;
    await both();
    expect(await service.tree()).toEqual(["Tools/A.html=edited there"]);
    expect(await onDisk(mac)).toEqual(["Tools/A.html=edited there"]);
  });

  it("tells a file no round has seen from one of its name in the cloud", async () => {
    const { service, mac } = await pair();
    service.faults = [{ call: "read", reason: "failed" }];
    const there = await service.putThere(["Tools"], "A.html", "in the cloud");
    await mac.engine.sync();
    service.offline = true;
    const mine = await mac.local.save(["Tools"], "A.html", text("mine"));
    expect(await (await mac.store.read(mine)).text()).toBe("mine");
    const moved = await mac.store.rename(mine, "B.html");
    expect(await onDisk(mac)).toEqual(["Tools/B.html=mine"]);
    expect((await mac.index.all())[0]).toMatchObject({ want: null });
    await mac.store.remove(moved);
    service.offline = false;
    await mac.engine.sync();
    expect(service.live()).toEqual([there]);
  });

  it("doesn't delete another file that took the listed one's place", async () => {
    const { service, mac, both } = await pair();
    await mac.store.save(["Tools"], "A.html", text("first"));
    await both();
    const seen = await find(mac, "A.html");
    service.trashThere(service.named("A.html").id);
    await service.putThere(["Tools"], "A.html", "another");
    await both();
    await expect(mac.store.remove(seen)).rejects.toThrow("has changed");
    await both();
    expect(await service.tree()).toEqual(["Tools/A.html=another"]);
    await mac.store.remove(await find(mac, "A.html"));
    await both();
    expect(await service.tree()).toEqual([]);
  });

  it("doesn't bring back a file deleted while it was uploading", async () => {
    const { service, mac, both } = await pair();
    service.meanwhile = async (call) => {
      if (call !== "create") return;
      service.meanwhile = null;
      await mac.store.remove(await find(mac, "Take.m4a"));
    };
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    expect(service.live()).toEqual([]);
    expect(await listed(mac)).toEqual([]);
  });

  it("sends the new name of a file renamed while it was uploading", async () => {
    const { service, mac, both } = await pair();
    service.meanwhile = async (call) => {
      if (call !== "create") return;
      service.meanwhile = null;
      await mac.store.rename(await find(mac, "Take.m4a"), "Best.m4a");
    };
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    expect(await service.tree()).toEqual(["Recordings/Looper/Best.m4a=one"]);
  });

  it("saves, lists and renames offline, and says so", async () => {
    const { service, mac, both } = await pair();
    service.offline = true;
    const saved = await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.store.rename(saved, "Best.m4a");
    await mac.engine.sync();
    expect(mac.engine.status).toMatchObject({ state: "offline", waiting: 1 });
    service.offline = false;
    await both();
    expect(await service.tree()).toEqual(["Recordings/Looper/Best.m4a=one"]);
    expect(mac.engine.status).toMatchObject({ state: "idle", waiting: 0 });
  });

  it("keeps saving here when the cloud is full, and still sends deletes", async () => {
    const { service, mac, both } = await pair();
    await mac.store.save(REC, "Old.m4a", text("12345"));
    await both();
    service.capacity = 6;
    await mac.store.save(REC, "New.m4a", text("67890"));
    await mac.engine.sync();
    expect(mac.engine.status).toMatchObject({ full: true, waiting: 1 });
    expect(await onDisk(mac)).toHaveLength(2);
    await mac.store.remove(await find(mac, "Old.m4a"));
    await mac.engine.sync();
    expect(service.live()).toEqual([]);
    service.capacity = 100;
    await both();
    expect(await service.tree()).toEqual(["Recordings/Looper/New.m4a=67890"]);
    expect(mac.engine.status.full).toBe(false);
  });

  it("stops at a taken-back permission and keeps the files", async () => {
    const { service, mac } = await pair();
    service.signedOut = true;
    await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.engine.sync();
    expect(mac.engine.status.state).toBe("signed-out");
    expect(await onDisk(mac)).toHaveLength(1);
  });

  it("puts one failing file aside and carries on, then tries it later", async () => {
    const { service, mac } = await pair();
    service.faults = [{ call: "create", reason: "failed" }];
    service.offline = true;
    await mac.store.save(REC, "A.m4a", text("a"));
    await mac.store.save(REC, "Bigger.m4a", text("bigger"));
    await mac.engine.sync();
    service.offline = false;
    await mac.engine.sync();
    expect(service.live().map((file) => file.name)).toEqual(["Bigger.m4a"]);
    await mac.engine.sync();
    expect(service.live()).toHaveLength(1);
    mac.wait(30_000);
    await mac.engine.sync();
    expect(service.live()).toHaveLength(2);
  });

  it("opens a file from memory when this device has no room for it", async () => {
    const { service, mac, both } = await pair();
    await service.putThere(["Other"], "a.txt", "a");
    vi.spyOn(mac.local, "save").mockRejectedValue(
      Object.assign(new Error("full"), { name: "QuotaExceededError" }),
    );
    await both();
    const file = await find(mac, "a.txt");
    expect(await (await mac.store.read(file)).text()).toBe("a");
    expect(service.live()).toHaveLength(1);
  });

  it("still saves when the index can't be read", async () => {
    const { mac } = await pair();
    vi.spyOn(mac.index, "all").mockRejectedValue(new Error("broken"));
    await mac.store.save(REC, "Take.m4a", text("one"));
    expect(await listed(mac)).toEqual(["Recordings/Looper/Take.m4a"]);
    await mac.engine.sync();
    expect(mac.engine.status.state).toBe("error");
  });

  it("does nothing more once stopped", async () => {
    const { service, mac } = await pair();
    mac.engine.stop();
    const before = service.calls.length;
    await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.engine.sync();
    expect(service.calls.length).toBe(before);
    expect(await onDisk(mac)).toHaveLength(1);
  });
});

describe("whose files they are", () => {
  it("sends nothing before the musician says yes", async () => {
    const service = new FakeService();
    const mac = device(service);
    await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.engine.sync();
    expect(mac.engine.status.state).toBe("not-started");
    expect(service.calls).toEqual([]);
  });

  it("asks a second person before their Drive gets the first one's files, in any browser", async () => {
    const { mac, both } = await pair();
    await mac.store.save(REC, "Take.m4a", text("ana's"));
    await both();
    const bens = new FakeService();
    const ben = device(bens, { root: mac.root, connection: "ben" });
    // Even having agreed for another folder.
    await ben.index.agree();
    await ben.engine.sync();
    expect(ben.engine.status.state).toBe("other-connection");
    expect(bens.calls).toEqual([]);
    expect((await ben.store.all()).map((file) => file.name)).not.toContain(
      OWNER_FILE,
    );
    await ben.engine.begin();
    expect(bens.live()).toHaveLength(1);
  });

  it("links the same files on first connect, and keeps both where they differ", async () => {
    const service = new FakeService();
    await service.putThere(REC, "Same.m4a", "same");
    await service.putThere(REC, "Take.m4a", "theirs");
    const mac = device(service);
    await mac.local.save(REC, "Same.m4a", text("same"));
    await mac.local.save(REC, "Take.m4a", text("mine"));
    await mac.engine.begin();
    await mac.engine.sync();
    const want = [
      "Recordings/Looper/Same.m4a=same",
      "Recordings/Looper/Take (2).m4a=mine",
      "Recordings/Looper/Take.m4a=theirs",
    ];
    expect(await service.tree()).toEqual(want);
    expect(await onDisk(mac)).toEqual(want);
  });

  it("after signing out and in, doesn't bring back what changed elsewhere", async () => {
    const { service, mac, pc, both } = await pair();
    for (const name of ["A.txt", "B.txt", "C.txt", "D.txt"])
      await mac.store.save(["Other"], name, text(name));
    await both();
    mac.engine.stop();
    await mac.index.rest();
    await pc.store.remove(await find(pc, "A.txt"));
    await pc.store.rename(await find(pc, "B.txt"), "B2.txt");
    await editOnDisk(pc, ["Other"], "C.txt", "C, changed");
    await pc.engine.sync();
    const again = device(service, { root: mac.root, database: mac.database });
    await again.engine.sync();
    expect(await service.tree()).toEqual([
      "Other/B2.txt=B.txt",
      "Other/C.txt=C, changed",
      "Other/D.txt=D.txt",
    ]);
    // The deleted one stays here, unsynced: a full list can't say it was a delete.
    expect(await onDisk(again)).toEqual([
      "Other/A.txt=A.txt",
      ...(await service.tree()),
    ]);
  });

  it("makes one file of a folder two browsers sync at once", async () => {
    const service = new FakeService();
    const root = new FakeDirectory("Practice Lab");
    const chrome = device(service, { root });
    const edge = device(service, { root });
    await chrome.engine.begin();
    await edge.engine.begin();
    service.offline = true;
    await chrome.store.save(REC, "Take.m4a", text("one"));
    await chrome.engine.sync();
    await edge.engine.sync();
    service.offline = false;
    service.meanwhile = async (call) => {
      if (call !== "create") return;
      service.meanwhile = null;
      await edge.engine.sync();
    };
    for (let round = 0; round < 3; round++) {
      await chrome.engine.sync();
      await edge.engine.sync();
    }
    expect(await service.tree()).toEqual(["Recordings/Looper/Take.m4a=one"]);
    expect(await onDisk(chrome)).toEqual(await service.tree());
  });
});

describe("the switch", () => {
  it("gives no syncing store while the flag is off", () => {
    vi.stubGlobal("navigator", { locks: {} });
    const local = new DirectoryStore(new FakeDirectory("Practice Lab"));
    const who = { connection: "ana", device: "Mac" };
    expect(openCloudStore(local, new FakeService(), who)).toBeNull();
    vi.stubGlobal("localStorage", { getItem: () => "filesSync" });
    expect(openCloudStore(local, new FakeService(), who)).not.toBeNull();
    vi.unstubAllGlobals();
  });
});

/** A repeatable stream of numbers, so a failing run can be run again. */
function random(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return Math.floor((state / 2 ** 32) * below);
  };
}

describe("two devices doing anything, with a bad connection", () => {
  it.each(
    Array.from(
      { length: 60 },
      (_, seed) => [seed + 1, seed % 2 === 1] as const,
    ),
  )(
    "end the same with nothing lost (run %i, unique names %s)",
    async (seed, unique) => {
      const pick = random(seed);
      const { service, mac, pc, both } = await pair(new FakeService(unique));
      const folders = [["Other"], ["Tools"], REC];
      /** Bytes that must still be somewhere at the end: nobody deleted or replaced them. */
      const alive = new Set<string>();
      let count = 0;
      for (let step = 0; step < 40; step++) {
        const on = pick(2) ? mac : pc;
        const files = await on.local.all();
        const file = files[pick(Math.max(1, files.length))];
        service.offline = pick(3) === 0;
        if (pick(4) === 0)
          service.faults = [
            {
              call: (["create", "relocate", "update", "read"] as const)[
                pick(4)
              ]!,
              reason: pick(2) ? "offline" : "failed",
              after: pick(2) === 0,
            },
          ];
        const names = ["A.txt", "B.txt", "C.txt"];
        const name = names[pick(3)]!;
        const folder = folders[pick(3)]!;
        const action = pick(7);
        const bytesOf = async (entry: FileEntry) =>
          (await on.local.read(entry)).text();
        const value = `bytes ${++count}`;
        const act = async () => {
          if (action <= 2 || !file) {
            await on.store.save(folder, name, text(value));
            alive.add(value);
          } else if (action === 3) await on.store.rename(file, name);
          else if (action === 4) await on.store.move(file, folder);
          else if (action === 5)
            // In the lock only so that the test knows which bytes it replaced.
            await on.engine.change(async () => {
              const before = await bytesOf(file);
              await editOnDisk(
                on,
                [...file.path],
                file.name,
                `${value}, edited`,
              );
              alive.delete(before);
              alive.add(`${value}, edited`);
            });
          else {
            const real = on.local.remove.bind(on.local);
            on.local.remove = async (entry) => {
              // A round in the background may be removing one of its own.
              if (entry !== file) return real(entry);
              on.local.remove = real;
              alive.delete(await bytesOf(entry as FileEntry));
              // This device had heard of a newer version, so the delete is of that one too.
              const behind = (await on.index.all()).find(
                (record) =>
                  record.behind &&
                  record.local &&
                  at(entryOf(record.local)) === at(entry as FileEntry),
              );
              if (behind)
                alive.delete(behind.cloud!.hash!.replace("hash:", ""));
              await real(entry);
            };
            await on.store.remove(file).finally(() => {
              on.local.remove = real;
            });
          }
        };
        // A round in the background may have moved the file since it was listed.
        await act().catch((error: Error) => {
          if (error.name !== "NotFoundError") throw error;
        });
        if (pick(2)) await on.engine.sync();
      }
      service.offline = false;
      service.faults = [];
      for (let round = 0; round < 6; round++) {
        mac.wait(3_600_000);
        pc.wait(3_600_000);
        await both();
      }
      const cloud = await service.tree();
      const everything = [cloud, await onDisk(mac), await onDisk(pc)]
        .flat()
        .join("\n");
      for (const value of alive) expect(everything).toContain(`=${value}`);
      expect(mac.engine.status).toMatchObject({ state: "idle", waiting: 0 });
      expect(pc.engine.status).toMatchObject({ state: "idle", waiting: 0 });
      if (!mac.engine.status.kept && !pc.engine.status.kept) {
        expect(await onDisk(mac)).toEqual(cloud);
        expect(await onDisk(pc)).toEqual(cloud);
      }
    },
  );
});
