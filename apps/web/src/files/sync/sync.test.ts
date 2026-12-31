import { IDBFactory, forceCloseDatabase } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  REC,
  device,
  diskFile,
  editOnDisk,
  fakeNetwork,
  fakePair,
  find,
  listed,
  onDisk,
  randomRun,
  text,
} from "./sync-harness";
import { DirectoryStore } from "../storage/directory-store";
import { FakeDirectory } from "../storage/fake-directory";
import { AUTO_DOWNLOAD_BYTES, WIFI_ONLY_BYTES } from "./sync-engine";
import { FakeService } from "./fakes/fake-service";
import { OWNER_FILE, folderOwner } from "./folder-owner";
import { openCloudStore } from "./open-cloud-store";
import { DeviceIndex } from "./sync-index";

const platform = vi.hoisted(() => ({ native: false }));
vi.mock("../../platform", async (original) => ({
  ...(await original<typeof import("../../platform")>()),
  get IS_NATIVE() {
    return platform.native;
  },
}));

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("My files sync, one device to the other", () => {
  it("carries a save across, and lists a big take without downloading it", async () => {
    const { service, mac, pc, both } = await fakePair();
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

  it("says which file is going up and how far all of them are", async () => {
    const { mac } = await fakePair();
    // Straight into the folder, so that nothing goes up before both are there.
    await mac.local.save(REC, "A.m4a", text("x".repeat(1_000)));
    await mac.local.save(REC, "B.m4a", text("x".repeat(3_000)));
    const seen: string[] = [];
    mac.engine.onStatus(({ uploading }) => {
      const line = uploading
        ? `${uploading.file.name} ${uploading.percent} of ${uploading.files}: ${uploading.allPercent}`
        : "none";
      if (line !== seen.at(-1)) seen.push(line);
    });
    await mac.engine.sync();
    // 50.1% isn't news after 50%.
    expect(seen).toEqual([
      "none",
      "A.m4a 50 of 2: 12",
      "A.m4a 99 of 2: 25",
      "B.m4a 50 of 2: 62",
      "B.m4a 99 of 2: 99",
      "none",
    ]);
  });

  it("isn't uploading any more when the connection goes", async () => {
    const { service, mac } = await fakePair();
    await mac.store.save(REC, "Take.m4a", text("one"));
    service.offline = true;
    await mac.engine.sync();
    expect(mac.engine.status).toMatchObject({
      state: "offline",
      uploading: null,
    });
  });

  it("dates a downloaded file by when it was saved", async () => {
    const { mac, pc, both } = await fakePair();
    const saved = await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    expect((await find(pc, "Take.m4a")).modified).toBe(saved.modified);
  });

  it("follows a rename, a move and a delete made in My files", async () => {
    const { service, mac, pc, both } = await fakePair();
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

  it("says that a file waits while it is going up, and not any more once it is there", async () => {
    const { service, mac } = await fakePair();
    const during: number[] = [];
    service.meanwhile = (call) => {
      if (call === "create") during.push(mac.engine.status.waiting);
    };
    await mac.local.save(REC, "Take.m4a", text("one"));
    await mac.engine.sync();
    expect(during).toEqual([1]);
    expect(mac.engine.status).toMatchObject({ state: "idle", waiting: 0 });
  });

  it("renames and deletes a file that is only in the cloud", async () => {
    const { service, mac, pc, both } = await fakePair();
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
    const { mac, pc, both } = await fakePair();
    const big = "x".repeat(AUTO_DOWNLOAD_BYTES + 1);
    await mac.store.save(REC, "Take.m4a", text(big));
    await both();
    const saved = await pc.store.save(REC, "Take.m4a", text("mine"));
    expect(saved.name).toBe("Take (2).m4a");
  });

  it("deletes a folder everywhere, with what is only in the cloud", async () => {
    const { service, mac, pc, both } = await fakePair();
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

describe("two folders that differ only in capitals, in a browser that tells them apart", () => {
  const exact = () => new FakeDirectory("Practice Lab", true, true);
  const contents = async (service: FakeService) =>
    (await service.tree()).map((line) => line.split("=")[1]).sort();

  it("a file saved in one never replaces a file in the other", async () => {
    const service = new FakeService();
    const mac = device(service);
    const web = device(service, { name: "Web", root: exact() });
    for (const each of [mac, web]) await each.engine.begin();
    await mac.store.save(["My takes"], "x.mid", text("x"));
    await web.store.save(["my takes"], "y.mid", text("first"));
    for (let i = 0; i < 3; i++)
      for (const each of [web, mac]) await each.engine.sync();
    await web.store.save(["My takes"], "y.mid", text("second"));
    for (let i = 0; i < 3; i++)
      for (const each of [web, mac]) await each.engine.sync();
    expect(await contents(service)).toEqual(["first", "second", "x"]);
    expect((await onDisk(mac)).map((f) => f.split("=")[1]).sort()).toEqual([
      "first",
      "second",
      "x",
    ]);
    expect((await onDisk(web)).map((f) => f.split("=")[1]).sort()).toEqual([
      "first",
      "second",
      "x",
    ]);
  });

  it("nor where the two folders are there already", async () => {
    const service = new FakeService();
    const root = exact();
    for (const [name, value] of [
      ["my takes", "first"],
      ["My takes", "second"],
    ] as const) {
      const dir = await root.getDirectoryHandle(name, { create: true });
      const file = await dir.getFileHandle("y.mid", { create: true });
      const writable = await file.createWritable();
      await writable.write(text(value));
      await writable.close();
    }
    const web = device(service, { name: "Web", root });
    await web.engine.begin();
    for (let i = 0; i < 3; i++) await web.engine.sync();
    expect(await contents(service)).toEqual(["first", "second"]);
    expect((await onDisk(web)).map((f) => f.split("=")[1]).sort()).toEqual([
      "first",
      "second",
    ]);
  });
});

describe("conflicts", () => {
  it("keeps both when both sides changed a file, the same way on every device", async () => {
    const { service, mac, pc, both } = await fakePair();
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
    const { service, mac, pc, both } = await fakePair();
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
      const { service, mac, pc, both } = await fakePair(
        new FakeService(unique),
      );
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
    const { service, mac, pc, both } = await fakePair();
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
    const { mac, both } = await fakePair(service);
    await both();
    expect(await onDisk(mac)).toEqual(["Other/a b.mid=m"]);
    expect(service.live()[0]!.name).toBe("a/b?.mid");
  });
});

describe("deletes nobody made in My files", () => {
  it("never deletes in the cloud what went missing from the folder", async () => {
    const { service, mac, both } = await fakePair();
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
    const { service, mac, pc, both } = await fakePair();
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
    const { service, mac, both } = await fakePair();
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
    const { service, mac, both } = await fakePair();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    service.loseThere(service.named("Take.m4a").id);
    await both();
    expect(await onDisk(mac)).toHaveLength(1);
    expect(service.live()).toEqual([]);
  });

  it("deletes nothing when the cursor ran out, and hears the rest", async () => {
    const { service, mac, both } = await fakePair();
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
      const { service, mac, pc, both } = await fakePair();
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
      const { service, mac, pc, both } = await fakePair();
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

  it("sends a file again though its last try was made while the clock was a year ahead", async () => {
    const { service, mac } = await fakePair();
    const year = 365 * 24 * 60 * 60_000;
    mac.wait(year);
    service.faults = [{ call: "create", reason: "failed" }];
    await mac.store.save(["Tools"], "A.html", text("a"));
    await mac.engine.sync();
    expect(await service.tree()).toEqual([]);
    mac.wait(-year);
    await mac.engine.sync();
    expect(await service.tree()).toEqual(["Tools/A.html=a"]);
  });

  it("goes on after the browser closed the database, as Safari does in the background", async () => {
    const opened: IDBDatabase[] = [];
    const { open } = indexedDB;
    const watch = vi.spyOn(indexedDB, "open").mockImplementation((...args) => {
      const request = open.apply(indexedDB, args);
      request.addEventListener("success", () => opened.push(request.result));
      return request;
    });
    const index = new DeviceIndex("connection:browser", "closing");
    await index.write({ cursor: "here" });
    watch.mockRestore();
    forceCloseDatabase(
      opened[0] as unknown as Parameters<typeof forceCloseDatabase>[0],
    );
    await vi.waitFor(async () => expect(await index.cursor()).toBe("here"));
  });

  it("keeps both when an outdated copy was edited elsewhere, then moved here", async () => {
    const { service, mac, pc, both } = await fakePair();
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
    const { service, mac, both } = await fakePair();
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
    const { service, mac } = await fakePair();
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
    const { service, mac, both } = await fakePair();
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

  it("doesn't delete an edit made in another app that no round has seen", async () => {
    const { service, mac, both } = await fakePair();
    await mac.store.save(["Tools"], "A.html", text("first"));
    await both();
    const seen = await find(mac, "A.html");
    await editOnDisk(mac, ["Tools"], "A.html", "edited since");
    await expect(mac.store.remove(seen)).rejects.toThrow("has changed");
    expect(await onDisk(mac)).toEqual(["Tools/A.html=edited since"]);
    await both();
    expect(await service.tree()).toEqual(["Tools/A.html=edited since"]);
    // Seen as it is now, it goes.
    await mac.store.remove(await find(mac, "A.html"));
    await both();
    expect(await service.tree()).toEqual([]);
  });

  it("doesn't delete a new file edited in another app before its first round", async () => {
    const { service, mac } = await fakePair();
    service.offline = true;
    const seen = await mac.store.save(["Tools"], "A.html", text("first"));
    await editOnDisk(mac, ["Tools"], "A.html", "edited since");
    await expect(mac.store.remove(seen)).rejects.toThrow("has changed");
    expect(await onDisk(mac)).toEqual(["Tools/A.html=edited since"]);
  });

  it("starts an upload again when the file was edited in another app, then renamed", async () => {
    const { service, mac } = await fakePair();
    const session = async () => (await mac.index.all())[0]!.session;
    // Part way up when the connection goes.
    service.faults = [{ call: "create", reason: "offline", after: true }];
    await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.engine.sync();
    service.offline = true;
    const [record] = await mac.index.all();
    await mac.index.write({ put: [{ ...record!, session: "half" }] });
    await mac.store.rename(await find(mac, "Take.m4a"), "Best.m4a");
    expect(await session()).toBe("half");
    await editOnDisk(mac, REC, "Best.m4a", "one, longer");
    await mac.store.rename(await find(mac, "Best.m4a"), "Final.m4a");
    expect(await session()).toBeNull();
  });

  it.each(["create", "reserve"])(
    "doesn't bring back a file deleted while it was uploading (%s)",
    async (during) => {
      const { service, mac, both } = await fakePair();
      service.meanwhile = async (call) => {
        if (call !== during) return;
        service.meanwhile = null;
        await mac.store.remove(await find(mac, "Take.m4a"));
      };
      await mac.store.save(REC, "Take.m4a", text("one"));
      await both();
      expect(service.live()).toEqual([]);
      expect(await listed(mac)).toEqual([]);
    },
  );

  it("sends the new name of a file renamed while it was uploading", async () => {
    const { service, mac, both } = await fakePair();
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
    const { service, mac, both } = await fakePair();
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
    const { service, mac, both } = await fakePair();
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
    const { service, mac } = await fakePair();
    service.signedOut = true;
    await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.engine.sync();
    expect(mac.engine.status.state).toBe("signed-out");
    expect(await onDisk(mac)).toHaveLength(1);
  });

  it("puts one failing file aside and carries on, then tries it later", async () => {
    const { service, mac } = await fakePair();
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

  it("names a file the cloud wouldn't take, and sends it at once when asked", async () => {
    const { service, mac } = await fakePair();
    service.faults = [{ call: "create", reason: "failed" }];
    await mac.store.save(REC, "A.m4a", text("a"));
    await mac.engine.sync();
    expect(mac.engine.status).toMatchObject({
      state: "idle",
      waiting: 1,
      failed: ["A.m4a"],
    });
    // Another round leaves it until its wait is over, and it is still named.
    await mac.engine.sync();
    expect(mac.engine.status.failed).toEqual(["A.m4a"]);
    await mac.engine.retryFailed();
    expect(service.live()).toHaveLength(1);
    expect(mac.engine.status).toMatchObject({ waiting: 0, failed: [] });
  });

  it("opens a file from memory when this device has no room for it", async () => {
    const { service, mac, both } = await fakePair();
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
    const { mac } = await fakePair();
    vi.spyOn(mac.index, "all").mockRejectedValue(new Error("broken"));
    await mac.store.save(REC, "Take.m4a", text("one"));
    expect(await listed(mac)).toEqual(["Recordings/Looper/Take.m4a"]);
    await mac.engine.sync();
    expect(mac.engine.status.state).toBe("error");
  });

  it("does nothing more once stopped", async () => {
    const { service, mac } = await fakePair();
    mac.engine.stop();
    const before = service.calls.length;
    await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.engine.sync();
    expect(service.calls.length).toBe(before);
    expect(await onDisk(mac)).toHaveLength(1);
  });
});

describe("on mobile data", () => {
  const big = () => new Blob([new Uint8Array(WIFI_ONLY_BYTES)]);
  const phone = async (service = new FakeService()) => {
    const network = fakeNetwork();
    const iphone = device(service, { name: "iPhone", network });
    await iphone.engine.begin();
    const names = () => service.live().map((file) => file.name);
    return { service, network, iphone, names, ...iphone };
  };

  it("sends small files, and holds a big take until Wi-Fi", async () => {
    const { network, store, engine, names } = await phone();
    network.set(true);
    await store.save(REC, "Long.wav", big());
    await store.save(REC, "Short.wav", text("a"));
    await engine.sync();
    expect(names()).toEqual(["Short.wav"]);
    expect(engine.status).toMatchObject({ state: "idle", held: 1, waiting: 1 });
    network.set(false);
    await engine.sync();
    expect(names()).toEqual(["Short.wav", "Long.wav"]);
    expect(engine.status).toMatchObject({ held: 0, waiting: 0 });
  });

  it("sends a big take when the musician says so, and only that one", async () => {
    const { network, store, engine, names } = await phone();
    network.set(true);
    await store.save(REC, "Long.wav", big());
    await engine.sync();
    await engine.sendNow();
    expect(names()).toEqual(["Long.wav"]);
    await store.save(REC, "Later.wav", big());
    await engine.sync();
    expect(names()).toEqual(["Long.wav"]);
    expect(engine.status.held).toBe(1);
  });

  it("stops a big upload when Wi-Fi goes, and goes on from there", async () => {
    const { service, network, store, engine, index, names } = await phone();
    const sizes: (number | null)[] = [];
    engine.onStatus(({ sending }) => sizes.push(sending));
    service.meanwhile = (call) => {
      if (call === "create") network.set(true);
    };
    await store.save(REC, "Long.wav", big());
    await engine.sync();
    expect(names()).toEqual([]);
    expect(sizes).toContain(WIFI_ONLY_BYTES);
    // It isn't an error, nor counted as a try that failed.
    expect(engine.status).toMatchObject({
      state: "idle",
      held: 1,
      sending: null,
    });
    expect((await index.all())[0]).toMatchObject({ tries: 0, retryAt: 0 });
    expect(network.listeners.size).toBe(0);
    service.meanwhile = null;
    network.set(false);
    await engine.sync();
    expect(names()).toEqual(["Long.wav"]);
  });

  it("still sends renames and deletes of big files", async () => {
    const { network, iphone, store, engine, names } = await phone();
    await store.save(REC, "One.wav", big());
    await store.save(REC, "Two.wav", big());
    await engine.sync();
    network.set(true);
    await store.rename(await find(iphone, "One.wav"), "First.wav");
    await store.remove(await find(iphone, "Two.wav"));
    await engine.sync();
    expect(names()).toEqual(["First.wav"]);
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
    const { mac, both } = await fakePair();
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
    const { service, mac, pc, both } = await fakePair();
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

describe("where it can sync", () => {
  const open = () => {
    const local = new DirectoryStore(new FakeDirectory("Practice Lab"));
    return openCloudStore(local, new FakeService(), {
      connection: "ana",
      device: "Mac",
      place: "folder",
      owner: folderOwner(local.root),
      service: "dropbox",
    });
  };
  afterEach(() => {
    platform.native = false;
    vi.unstubAllGlobals();
  });

  it("is the website and the iPhone app, not Android", () => {
    vi.stubGlobal("navigator", { locks: {} });
    expect(open()).not.toBeNull();
    platform.native = true;
    vi.stubGlobal("Capacitor", { getPlatform: () => "ios" });
    expect(open()).not.toBeNull();
    vi.stubGlobal("Capacitor", { getPlatform: () => "android" });
    expect(open()).toBeNull();
  });

  it("needs Web Locks", () => {
    vi.stubGlobal("navigator", {});
    expect(open()).toBeNull();
  });
});

describe("two devices doing anything, with a bad connection", () => {
  it.each(
    Array.from(
      { length: 60 },
      (_, seed) => [seed + 1, seed % 2 === 1] as const,
    ),
  )(
    "end the same with nothing lost (run %i, unique names %s)",
    async (seed, unique) => {
      const service = new FakeService(unique);
      await randomRun(seed, {
        service: () => service,
        offline: (on) => (service.offline = on),
        fault: (call, reason, after) =>
          (service.faults = [{ call, reason, after }]),
        calm: () => (service.faults = []),
        tree: () => service.tree(),
        textOf: (hash) => hash.replace("hash:", ""),
      });
    },
  );
});
