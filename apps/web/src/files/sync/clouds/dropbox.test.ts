import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CloudError, type Upload } from "./cloud-service";
import { Dropbox } from "./dropbox";
import { FakeDropbox, type DropboxFault } from "../fakes/fake-dropbox";
import type { AccessTokens } from "./google-drive";
import {
  REC,
  device,
  editOnDisk,
  find,
  listed,
  onDisk,
  pair,
  randomRun,
  text,
} from "../sync-harness";

const signal = new AbortController().signal;
const MB = 1024 * 1024;

function tokens(): AccessTokens & { asked: number } {
  let refused = false;
  return {
    asked: 0,
    async get() {
      if (this.asked === 0 || refused) this.asked++;
      refused = false;
      return this.asked === 1 ? "token" : `token-${this.asked}`;
    },
    refuse() {
      refused = true;
    },
  };
}
const connect = (cloud: FakeDropbox, keys = tokens()) =>
  new Dropbox(keys, { fetch: cloud.fetch });

function upload(
  path: string[],
  name: string,
  blob: Blob,
  more: Partial<Upload> = {},
): Upload & { sessions: string[] } {
  const sessions: string[] = [];
  return {
    path,
    name,
    blob,
    modified: 1_700,
    session: null,
    onSession: async (session) => void sessions.push(session),
    signal,
    sessions,
    ...more,
  };
}

async function two(cloud = new FakeDropbox()) {
  return { cloud, ...(await pair(() => connect(cloud))) };
}
/** One file in Dropbox, and the class that sent it. */
async function one(name = "A.txt", value = "a") {
  const cloud = new FakeDropbox();
  const service = connect(cloud);
  const up = upload(["Other"], name, text(value));
  const { file } = await service.create(await service.reserve(signal, up), up);
  return { cloud, service, file, up };
}
const big = (letter: string) => new Blob([letter.repeat(20 * MB)]);

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

/** The path of the one file in Dropbox. */
const theOnly = (cloud: FakeDropbox) => {
  expect(cloud.files.size).toBe(1);
  return [...cloud.files.values()][0]!.path;
};

describe("Dropbox, through the sync engine", () => {
  it("carries files, names and deletes between two devices", async () => {
    const { cloud, mac, pc, both } = await two();
    await mac.store.save(REC, "Åse's 🎵 take.m4a", text("one"));
    await mac.store.save(["Tools"], "Tool.html", text("<b>é</b>"));
    await both();
    expect(await onDisk(pc)).toEqual([
      "Recordings/Looper/Åse's 🎵 take.m4a=one",
      "Tools/Tool.html=<b>é</b>",
    ]);
    await pc.store.rename(await find(pc, "Tool.html"), "Mine.html");
    await pc.store.move(await find(pc, "Åse's 🎵 take.m4a"), ["Other"]);
    await both();
    expect(cloud.tree()).toEqual([
      "Other/Åse's 🎵 take.m4a=one",
      "Tools/Mine.html=<b>é</b>",
    ]);
    expect(await onDisk(mac)).toEqual(cloud.tree());
    await mac.store.remove(await find(mac, "Mine.html"));
    await both();
    expect(await listed(pc)).toEqual(["Other/Åse's 🎵 take.m4a"]);
    // Among Dropbox's deleted files, not gone.
    expect(cloud.versions.some((v) => v.path.endsWith("Mine.html"))).toBe(true);
  });

  it("brings what the musician puts in the folder in Dropbox, but no Google Docs", async () => {
    const { cloud, mac, both } = await two();
    cloud.putThere("/Recordings/Band.mp3", "band");
    cloud.putThere("/Notes.gdoc", "", true);
    await both();
    expect(await onDisk(mac)).toEqual(["Recordings/Band.mp3=band"]);
  });

  it("follows a rename there as one move, with nothing downloaded again", async () => {
    const { cloud, mac, pc, both } = await two();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    cloud.calls.length = 0;
    cloud.moveThere("/Recordings/Looper/Take.m4a", "/Other/Best.m4a");
    await both();
    cloud.moveThere("/Other", "/Mine");
    await both();
    expect(await onDisk(mac)).toEqual(["Mine/Best.m4a=one"]);
    expect(await onDisk(pc)).toEqual(["Mine/Best.m4a=one"]);
    expect(cloud.calls).not.toContain("files/download");
    expect(cloud.calls).not.toContain("files/upload");
  });

  it("keeps here what went with a folder there, though its files aren't named", async () => {
    const { cloud, mac, pc, both } = await two();
    for (const name of ["A", "B", "C"])
      await mac.store.save(["Other"], `${name}.txt`, text(name));
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    cloud.deleteThere("/Recordings");
    await both();
    // It may have been moved out of our folder: Dropbox says the same of both.
    for (const on of [mac, pc]) {
      expect(await onDisk(on)).toHaveLength(4);
      expect(on.engine.status).toMatchObject({ state: "idle", kept: 1 });
    }
  });

  it("lists no folder that was emptied there", async () => {
    const { cloud, mac, pc, both } = await two();
    const folders = async (on: typeof mac) =>
      (await on.local.list([])).map(({ name }) => name).sort();
    await mac.store.save(["Gigs", "May"], "A.txt", text("a"));
    await mac.store.save(["Calendar"], "B.ics", text("b"));
    await both();
    // A Mac leaves this in every folder it shows.
    const gigs = await pc.root.getDirectoryHandle("Gigs");
    await gigs.getFileHandle(".DS_Store", { create: true });
    cloud.moveThere("/Gigs", "/Shows");
    cloud.moveThere("/Calendar/B.ics", "/Shows/B.ics");
    await both();
    for (const on of [mac, pc])
      // Our own folders stay.
      expect(await folders(on)).toEqual(["Calendar", "Shows"]);
    for (const name of ["A.txt", "B.ics"])
      await mac.store.remove(await find(mac, name));
    await both();
    expect(await folders(pc)).toEqual(["Calendar"]);
  });

  it("leaves a folder with anything else in it alone", async () => {
    const { cloud, mac, both } = await two();
    await mac.store.save(["Gigs"], "A.txt", text("a"));
    await both();
    const gigs = await mac.root.getDirectoryHandle("Gigs");
    await gigs.getFileHandle(".notes", { create: true });
    cloud.moveThere("/Gigs/A.txt", "/Other/A.txt");
    await both();
    expect(await onDisk(mac)).toEqual(["Other/A.txt=a"]);
    expect(mac.root.tree()).toContain("Gigs/.notes");
  });

  it("deletes a kept copy here in one go, and it stays away", async () => {
    const { cloud, mac, both } = await two();
    await mac.store.save(["Other"], "A.txt", text("a"));
    await both();
    cloud.moveOut("/Other/A.txt");
    await both();
    expect(mac.engine.status.kept).toBe(1);
    const file = await find(mac, "A.txt");
    expect(file.kept).toBe(true);
    const putBack = await mac.store.removeKept(file);
    expect(await onDisk(mac)).toEqual([]);
    await both();
    expect(mac.engine.status.kept).toBe(0);
    // Undo: here again, and still not sent.
    await putBack();
    await both();
    expect(await onDisk(mac)).toEqual(["Other/A.txt=a"]);
    expect(mac.engine.status).toMatchObject({ kept: 1, waiting: 0 });
    expect(cloud.tree()).toEqual([]);
    await mac.store.remove(await find(mac, "A.txt"));
    await both();
    expect(await listed(mac)).toEqual([]);
    expect(mac.engine.status).toMatchObject({ kept: 0, waiting: 0 });
    expect(cloud.tree()).toEqual([]);
  });

  describe("a folder deleted in Dropbox", () => {
    const start = async (...names: string[]) => {
      const all = await two();
      for (const name of names)
        await all.mac.store.save(["Gigs", "May"], name, text("a"));
      await all.both();
      all.cloud.deleteThere("/Gigs");
      await all.both();
      const folders = async () =>
        (await all.mac.store.list([])).map(({ name }) => name);
      expect(await folders()).toEqual(["Gigs"]);
      return { ...all, folders };
    };

    it("goes here with the last of its kept files, and comes back with Undo", async () => {
      const { mac, folders } = await start("A.txt", "B.txt");
      await mac.store.removeKept(await find(mac, "A.txt"));
      expect(await folders()).toEqual(["Gigs"]);
      const putBack = await mac.store.removeKept(await find(mac, "B.txt"));
      expect(await folders()).toEqual([]);
      await putBack();
      expect(await onDisk(mac)).toEqual(["Gigs/May/B.txt=a"]);
      // A big file is deleted without Undo.
      await mac.store.remove(await find(mac, "B.txt"));
      expect(await folders()).toEqual([]);
    });

    it("stays while anything else is in it", async () => {
      const { mac } = await start("A.txt");
      const gigs = await mac.root.getDirectoryHandle("Gigs");
      await gigs.getFileHandle(".notes", { create: true });
      await mac.store.removeKept(await find(mac, "A.txt"));
      expect(await onDisk(mac)).toEqual([]);
      expect(mac.root.tree()).toContain("Gigs/.notes");
    });
  });

  it("leaves the folder of a file deleted here that is still in Dropbox", async () => {
    const { mac, both } = await two();
    await mac.store.save(["Gigs"], "A.txt", text("a"));
    await both();
    await mac.store.remove(await find(mac, "A.txt"));
    await both();
    expect((await mac.store.list([])).map(({ name }) => name)).toEqual([
      "Gigs",
    ]);
  });

  describe("a file deleted in My files goes from the other device", () => {
    const start = async (name = "A.txt") => {
      const all = await two();
      await all.mac.store.save(["Other"], name, text("a"));
      await all.both();
      expect(await onDisk(all.pc)).toHaveLength(1);
      return all;
    };
    const gone = async ({
      cloud,
      mac,
      pc,
    }: Awaited<ReturnType<typeof two>>) => {
      expect(cloud.tree()).toEqual([]);
      for (const on of [mac, pc]) {
        expect(await onDisk(on)).toEqual([]);
        expect(on.engine.status).toMatchObject({ kept: 0, waiting: 0 });
      }
    };

    it.each(["A.txt", "No ending", "Dots. In it", `${"å".repeat(230)}.m4a`])(
      "called %s",
      async (name) => {
        const all = await start(name);
        const [file] = await all.mac.store.all();
        await all.mac.store.remove(file!);
        await all.both();
        await gone(all);
        for (const { path } of all.cloud.versions)
          expect(path.split("/").at(-1)!.length).toBeLessThanOrEqual(255);
      },
    );

    it("when it was renamed there since that device looked", async () => {
      const all = await start();
      all.cloud.moveThere("/Other/A.txt", "/Mine/B.txt");
      await all.mac.engine.sync();
      await all.mac.store.remove(await find(all.mac, "B.txt"));
      await all.mac.engine.sync();
      await all.both();
      await gone(all);
    });

    it("when the other device looks between the two steps", async () => {
      const all = await start();
      all.cloud.meanwhile = (call) => {
        if (call === "files/delete_v2") all.cloud.offline = true;
      };
      await all.mac.store.remove(await find(all.mac, "A.txt"));
      await all.mac.engine.sync();
      expect(all.cloud.tree()).toEqual([
        expect.stringMatching(
          /^Other\/A \(deleted in My files \w{6}\)\.txt=a$/,
        ),
      ]);
      all.cloud.meanwhile = null;
      all.cloud.offline = false;
      await all.pc.engine.sync();
      expect(await onDisk(all.pc)).toHaveLength(1);
      all.mac.wait(3_600_000);
      await all.both();
      await gone(all);
    });

    it("when only the answer to the first step got lost", async () => {
      const all = await start();
      all.cloud.faults = [{ at: "move_v2", after: true }];
      await all.mac.store.remove(await find(all.mac, "A.txt"));
      await all.mac.engine.sync();
      all.mac.wait(3_600_000);
      await all.both();
      await gone(all);
    });

    it("when another has its name by then", async () => {
      const all = await start();
      await all.mac.store.remove(await find(all.mac, "A.txt"));
      await all.mac.engine.sync();
      all.cloud.putThere("/Other/A.txt", "other");
      await all.both();
      expect(await onDisk(all.pc)).toEqual(["Other/A.txt=other"]);
      expect(all.pc.engine.status.kept).toBe(0);
    });

    it("twice in a row under the same name", async () => {
      const all = await start();
      for (const value of ["b", "c"]) {
        await all.mac.store.remove(await find(all.mac, "A.txt"));
        await all.both();
        await gone(all);
        await all.mac.store.save(["Other"], "A.txt", text(value));
        await all.both();
        expect(await onDisk(all.pc)).toEqual([`Other/A.txt=${value}`]);
      }
    });
  });

  it("gives a file its name back when its bytes changed just as it was deleted", async () => {
    const { cloud, service, file } = await one();
    const rev = await service.hash(text("a"));
    cloud.meanwhile = (call) => {
      if (call !== "files/delete_v2") return;
      cloud.meanwhile = null;
      cloud.editThere(theOnly(cloud), "newer");
    };
    await expect(service.trash(file.id, rev, signal)).rejects.toMatchObject({
      reason: "changed",
    });
    expect(cloud.tree()).toEqual(["Other/A.txt=newer"]);
  });

  it("gives a file its name back when its bytes changed after a delete was cut off halfway", async () => {
    const { cloud, service, file } = await one();
    const rev = await service.hash(text("a"));
    cloud.faults = [{ at: "files/delete_v2" }];
    await expect(service.trash(file.id, rev, signal)).rejects.toMatchObject({
      reason: "offline",
    });
    expect(theOnly(cloud)).toContain("deleted in My files");
    cloud.editThere(theOnly(cloud), "newer");
    await expect(service.trash(file.id, rev, signal)).rejects.toMatchObject({
      reason: "changed",
    });
    expect(cloud.tree()).toEqual(["Other/A.txt=newer"]);
  });

  describe("a file that outlived a delete in My files, and is moved out later, stays here", () => {
    /** On both devices, and in Dropbox. */
    const start = async () => {
      const all = await two();
      await all.mac.store.save(["Other"], "A.txt", text("a"));
      await all.both();
      return all;
    };
    /** Before the delete's second step. */
    const midway = (
      { cloud }: Awaited<ReturnType<typeof two>>,
      work: () => void,
    ) => {
      cloud.meanwhile = (call) => {
        if (call !== "files/delete_v2") return;
        cloud.meanwhile = null;
        work();
      };
    };
    const press = async ({ mac }: Awaited<ReturnType<typeof two>>) => {
      const [file] = await mac.store.all();
      await mac.store.remove(file!);
      await mac.engine.sync();
    };

    it.each(["looks in between", "sees only the end"])(
      "after it lost to an edit, when the other device %s",
      async (when) => {
        const all = await start();
        midway(all, () => all.cloud.editThere(theOnly(all.cloud), "newer"));
        await press(all);
        expect(all.cloud.tree()).toEqual(["Other/A.txt=newer"]);
        if (when === "looks in between") {
          await all.both();
          expect(await onDisk(all.pc)).toEqual(["Other/A.txt=newer"]);
        }
        all.cloud.moveOut("/Other/A.txt");
        await all.both();
        expect(await onDisk(all.pc)).toHaveLength(1);
        expect(all.pc.engine.status.kept).toBe(1);
      },
    );

    it("after it lost to an edit from just before the first step", async () => {
      const all = await start();
      all.cloud.meanwhile = (call) => {
        if (call !== "files/move_v2") return;
        all.cloud.meanwhile = null;
        all.cloud.editThere("/Other/A.txt", "newer");
      };
      await press(all);
      expect(all.cloud.tree()).toEqual(["Other/A.txt=newer"]);
      all.cloud.moveOut("/Other/A.txt");
      await all.both();
      expect(await onDisk(all.pc)).toHaveLength(1);
    });

    it.each([true, false])(
      "after it was restored in Dropbox (its name back: %s)",
      async (named) => {
        const all = await start();
        await press(all);
        await all.both();
        expect(await onDisk(all.pc)).toEqual([]);
        const gone = all.cloud.versions.at(-1)!.path;
        all.cloud.restoreThere(gone);
        if (named) all.cloud.moveThere(gone, "/Other/A.txt");
        await all.both();
        expect(await onDisk(all.pc)).toHaveLength(1);
        all.cloud.moveOut(theOnly(all.cloud));
        await all.both();
        expect(await onDisk(all.pc)).toHaveLength(1);
        expect(await onDisk(all.mac)).toHaveLength(1);
      },
    );

    it("but a second delete, of the restored one, reaches the other device", async () => {
      const all = await start();
      await press(all);
      await all.both();
      all.cloud.restoreThere(all.cloud.versions.at(-1)!.path);
      await all.both();
      await press(all);
      await all.both();
      expect(all.cloud.tree()).toEqual([]);
      expect(await onDisk(all.pc)).toEqual([]);
      expect(await onDisk(all.mac)).toEqual([]);
    });
  });

  it("keeps every copy here when the whole app folder goes, and makes it again for the next save", async () => {
    const { cloud, mac, both } = await two();
    for (const name of ["A", "B", "C"])
      await mac.store.save(["Other"], `${name}.txt`, text(name));
    await both();
    cloud.deleteFolder();
    await both();
    expect(await onDisk(mac)).toHaveLength(3);
    expect(mac.engine.status).toMatchObject({ state: "idle", kept: 3 });
    await mac.store.save(["Other"], "New.txt", text("new"));
    await both();
    expect(cloud.tree()).toEqual(["Other/New.txt=new"]);
    await mac.engine.uploadKept();
    await both();
    expect(cloud.tree()).toHaveLength(4);
  });

  it("keeps the copies when every file goes one by one", async () => {
    const { cloud, mac, both } = await two();
    for (const name of ["A", "B", "C"])
      await mac.store.save(["Other"], `${name}.txt`, text(name));
    await both();
    for (const name of ["A", "B", "C"]) cloud.deleteThere(`/Other/${name}.txt`);
    await both();
    expect(await onDisk(mac)).toHaveLength(3);
    expect(mac.engine.status.kept).toBe(3);
  });

  it("keeps the copy here of a file moved out of the folder, or deleted for good", async () => {
    const { cloud, mac, both } = await two();
    await mac.store.save(["Other"], "A.txt", text("a"));
    await mac.store.save(["Other"], "B.txt", text("b"));
    await both();
    cloud.moveOut("/Other/A.txt");
    cloud.deleteForGood("/Other/B.txt");
    await both();
    expect(await onDisk(mac)).toHaveLength(2);
    expect(mac.engine.status.kept).toBe(2);
  });

  it("keeps the copy here of a file moved out of the folder when another takes its place", async () => {
    const { cloud, mac, both } = await two();
    await mac.store.save(["Other"], "A.txt", text("mine"));
    await both();
    cloud.moveOut("/Other/A.txt");
    cloud.putThere("/Other/A.txt", "other");
    await both();
    const files = (await onDisk(mac)).map((line) => line.split("=")[1]);
    expect(files.sort()).toEqual(["mine", "other"]);
    expect(mac.engine.status.kept).toBe(1);
  });

  it("lists everything again when its place in the changes is no longer good", async () => {
    const { cloud, mac, both } = await two();
    await mac.store.save(["Other"], "A.txt", text("a"));
    await both();
    cloud.expireCursors();
    cloud.putThere("/Other/B.txt", "b");
    await both();
    expect(await onDisk(mac)).toEqual(["Other/A.txt=a", "Other/B.txt=b"]);
    expect(mac.engine.status).toMatchObject({ kept: 0, state: "idle" });
  });

  it("sends one file, not two, when an answer got lost and the file was edited since", async () => {
    const { cloud, mac, both } = await two();
    cloud.faults = [{ at: "files/upload", after: true }];
    cloud.meanwhile = () => {
      // Nothing gets through after it.
      cloud.offline = cloud.faults.length === 0;
    };
    await mac.store.save(["Other"], "Take.txt", text("first"));
    await mac.engine.sync();
    expect(cloud.tree()).toEqual(["Other/Take.txt=first"]);
    cloud.meanwhile = null;
    cloud.offline = false;
    await editOnDisk(mac, ["Other"], "Take.txt", "second");
    await both();
    // Its name may have a number: the first try was heard of as someone else's file.
    expect(cloud.tree()).toEqual([
      expect.stringMatching(/^Other\/Take.*=second$/),
    ]);
  });

  it("changes only the case of a name, which Dropbox can't do in one step", async () => {
    const { cloud, mac, both } = await two();
    await mac.store.save(["Other"], "take.m4a", text("a"));
    await both();
    await mac.store.rename(await find(mac, "take.m4a"), "Take.m4a");
    await both();
    expect(cloud.tree()).toEqual(["Other/Take.m4a=a"]);
    expect(await listed(mac)).toEqual(["Other/Take.m4a"]);
    // Cut off between the two steps, the next try finishes it.
    const { service, file, cloud: other } = await one("take.m4a");
    let moves = 0;
    other.meanwhile = (call) => {
      if (call === "files/move_v2" && ++moves === 2)
        other.faults = [{ at: "move_v2" }];
    };
    const to = { path: ["Other"], name: "Take.m4a" };
    await expect(service.relocate(file.id, to, signal)).rejects.toThrow();
    expect(other.tree()).toEqual(["Other/Take (renaming).m4a=a"]);
    expect((await service.relocate(file.id, to, signal)).name).toBe(to.name);
    expect(other.tree()).toEqual(["Other/Take.m4a=a"]);
  });

  it("gives a folder its own case, whatever a file's path says", async () => {
    const { cloud, mac, both } = await two();
    cloud.putThere("/Recordings/Looper/A.m4a", "a");
    await both();
    cloud.putThere("/Recordings/Looper/B.m4a", "b");
    await both();
    expect(await listed(mac)).toEqual([
      "Recordings/Looper/A.m4a",
      "Recordings/Looper/B.m4a",
    ]);
  });

  it("has nothing left to send after the first file in a new folder", async () => {
    const mac = device(connect(new FakeDropbox()));
    await mac.engine.begin();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await mac.engine.sync();
    expect(mac.engine.status.waiting).toBe(0);
  });

  it("isn't stuck on a file that was only saved again", async () => {
    const { cloud, mac, both } = await two();
    await mac.store.save(["Other"], "A.txt", text("a"));
    await both();
    await editOnDisk(mac, ["Other"], "A.txt", "a");
    await both();
    expect(mac.engine.status).toMatchObject({ waiting: 0, state: "idle" });
    expect(cloud.tree()).toEqual(["Other/A.txt=a"]);
  });

  it("gets a new token when the old one runs out, and stops when there is none", async () => {
    const cloud = new FakeDropbox();
    const keys = tokens();
    const service = connect(cloud, keys);
    await service.changes(null, signal);
    cloud.tokens = new Set(["token-2"]);
    await service.changes(null, signal);
    expect(keys.asked).toBe(2);
    cloud.tokens.clear();
    await expect(service.changes(null, signal)).rejects.toMatchObject({
      reason: "signed-out",
    });
  });
});

describe("what changed", () => {
  it("tells of a file sent and deleted before anyone heard of it, after a new start too", async () => {
    const cloud = new FakeDropbox();
    const service = connect(cloud);
    const { cursor } = await service.changes(null, signal);
    const up = upload(["Other"], "A.txt", text("a"));
    const { file } = await service.create(
      await service.reserve(signal, up),
      up,
    );
    await service.trash(file.id, await service.hash(text("a")), signal);
    const gone = [{ type: "gone", id: file.id, trashed: true }];
    expect((await connect(cloud).changes(cursor, signal)).changes).toEqual(
      gone,
    );
    expect((await service.changes(cursor, signal)).changes).toEqual(gone);
  });

  it("tells of a file whose place was taken by one sent from here", async () => {
    const { cloud, service, file: old } = await one();
    cloud.putThere("/Other/B.txt", "b");
    const { cursor } = await service.changes(null, signal);
    cloud.deleteThere("/Other/A.txt");
    cloud.moveThere("/Other/B.txt", "/Other/A.txt");
    const moved = cloud.named("A.txt");
    const rev = await service.hash(text("b"));
    const up = upload(["Other"], "A.txt", text("new"));
    await service.update(moved.id, rev, up);
    const { changes } = await service.changes(cursor, signal);
    // Not deleted by My files, so it may have been moved out.
    expect(changes).toContainEqual({
      type: "gone",
      id: old.id,
      trashed: false,
    });
  });

  it("tells a file from another that took its place", async () => {
    const { cloud, service, file } = await one();
    const { cursor } = await service.changes(null, signal);
    cloud.deleteThere("/Other/A.txt");
    cloud.putThere("/Other/A.txt", "other");
    const { changes } = await service.changes(cursor, signal);
    expect(changes).toHaveLength(2);
    expect(changes).toContainEqual({
      type: "gone",
      id: file.id,
      trashed: false,
    });
  });
});

describe("one upload", () => {
  it.each([
    ["before it arrived", false],
    ["after it arrived", true],
  ])("makes one file when cut off %s and tried again", async (_, after) => {
    const cloud = new FakeDropbox();
    const service = connect(cloud);
    const up = upload(REC, "Take.m4a", text("one"));
    const token = await service.reserve(signal, up);
    cloud.faults = [{ at: "files/upload", after }];
    await expect(service.create(token, up)).rejects.toMatchObject({
      reason: "offline",
    });
    // Even when it was renamed meanwhile, and the page has started again.
    if (after)
      cloud.moveThere("/Recordings/Looper/Take.m4a", "/Other/Mine.m4a");
    const { existed, file } = await connect(cloud).create(token, up);
    expect(existed).toBe(after);
    expect(file.modified).toBe(1_000);
    expect(cloud.tree()).toEqual([
      after ? "Other/Mine.m4a=one" : "Recordings/Looper/Take.m4a=one",
    ]);
    expect(await service.created(token, signal)).toMatchObject({
      id: file.id,
    });
  });

  it("isn't made again when its file was deleted there", async () => {
    const { cloud, service, up } = await one();
    const token = await service.reserve(signal, up);
    cloud.deleteThere("/Other/A.txt");
    await expect(connect(cloud).create(token, up)).rejects.toMatchObject({
      reason: "missing",
    });
    expect(await service.created(token, signal)).toBeNull();
  });

  it("of a big file carries on from where it stopped", async () => {
    const cloud = new FakeDropbox();
    const service = connect(cloud);
    const up = upload(["Other"], "Long.wav", big("x"));
    const token = await service.reserve(signal, up);
    let pieces = 0;
    cloud.meanwhile = (call) => {
      // The second piece arrives, though its answer doesn't.
      if (call.includes("append") && ++pieces === 2)
        cloud.faults = [{ after: true }];
    };
    await expect(service.create(token, up)).rejects.toBeInstanceOf(CloudError);
    cloud.meanwhile = null;
    const sent = vi.spyOn(cloud, "fetch");
    const again = new Dropbox(tokens(), { fetch: sent });
    const { file } = await again.create(token, {
      ...up,
      session: up.sessions[0]!,
    });
    expect(up.sessions).toHaveLength(1);
    expect(file).toMatchObject({ size: 20 * MB, name: "Long.wav" });
    expect(file.hash).toBe(await service.hash(up.blob));
    const bytes = sent.mock.calls.map(([url, init]) =>
      String(url).includes("append") ? (init!.body as Blob).size : 0,
    );
    expect(bytes.reduce((a, b) => a + b)).toBe(4 * MB);
  });

  it("of a big file starts again when Dropbox forgot it, and knows when it had finished", async () => {
    const cloud = new FakeDropbox();
    const service = connect(cloud);
    const up = upload(["Other"], "Long.wav", big("x"));
    const token = await service.reserve(signal, up);
    cloud.faults = [{ at: "append" }];
    await expect(service.create(token, up)).rejects.toThrow();
    cloud.expireUploads();
    cloud.faults = [{ at: "finish", after: true }];
    const second = { ...up, session: up.sessions[0]! };
    await expect(service.create(token, second)).rejects.toThrow();
    expect(up.sessions).toHaveLength(2);
    const third = { ...up, session: up.sessions[1]! };
    expect(await service.create(token, third)).toMatchObject({ existed: true });
    expect(cloud.tree()).toHaveLength(1);
  });

  it("finishes under another name when its own was taken meanwhile, without sending it again", async () => {
    const cloud = new FakeDropbox();
    const service = connect(cloud);
    const up = upload(["Other"], "Long.wav", big("x"));
    const token = await service.reserve(signal, up);
    cloud.putThere("/Other/Long.wav", "theirs");
    await expect(service.create(token, up)).rejects.toMatchObject({
      reason: "taken",
    });
    const other = { ...up, name: "Long (2).wav", session: up.sessions[0]! };
    await service.create(token, other);
    expect(up.sessions).toHaveLength(1);
    expect([...cloud.files.keys()]).toEqual([
      "/other/long.wav",
      "/other/long (2).wav",
    ]);
  });

  it("of new bytes is refused when the file changed or went", async () => {
    const { cloud, service, file } = await one();
    cloud.editThere("/Other/A.txt", "theirs");
    const mine = upload(["Other"], "A.txt", text("mine"));
    const call = () => service.update(file.id, file.rev, mine);
    await expect(call()).rejects.toMatchObject({ reason: "changed" });
    await expect(
      service.trash(file.id, file.rev, signal),
    ).rejects.toMatchObject({ reason: "changed" });
    cloud.deleteThere("/Other/A.txt");
    await expect(call()).rejects.toMatchObject({ reason: "missing" });
  });
});

describe("the new way of sending a file", () => {
  it("says how far it is, piece by piece, also when it carries on from where it stopped", async () => {
    const cloud = new FakeDropbox();
    const heard: (number | null)[] = [];
    const more = { onProgress: (at: number | null) => void heard.push(at) };
    const service = new Dropbox(tokens(), {
      fetch: cloud.fetch,
      // The browser says it is half way, then done.
      sender: (onProgress) => (url, init) => {
        onProgress(0.5);
        onProgress(1);
        return cloud.fetch(url, init);
      },
    });
    const small = upload(["Other"], "A.txt", text("four"), more);
    await service.create(await service.reserve(signal, small), small);
    expect(heard.splice(0)).toEqual([2, 4]);

    const up = upload(["Other"], "Long.wav", big("x"), more);
    const token = await service.reserve(signal, up);
    let pieces = 0;
    cloud.meanwhile = (call) => {
      if (call.includes("append") && ++pieces === 2) cloud.faults = [{}];
    };
    // Cut off in the old way after one piece of 8 MB, and carried on in the new one.
    await expect(connect(cloud).create(token, up)).rejects.toBeInstanceOf(
      CloudError,
    );
    cloud.meanwhile = null;
    expect(heard).toEqual([]);
    await service.create(token, { ...up, session: up.sessions[0]! });
    expect(heard.map((bytes) => bytes! / MB)).toEqual([12, 16, 18, 20]);
  });

  it.each([
    ["Dropbox refuses a small file", text("one"), { status: 400 }],
    ["Dropbox has a fault with a small file", text("one"), { status: 500 }],
    ["a small file's answer is lost", text("one"), { after: true }],
    ["a small file never gets there", text("one"), {}],
    ["a big file's piece never gets there", big("x"), {}],
    ["the answer to a big file's piece is lost", big("x"), { after: true }],
  ] as [string, Blob, DropboxFault][])(
    "falls back to the old way when %s, and makes one file",
    async (_, blob, fault) => {
      const cloud = new FakeDropbox();
      const ways: string[] = [];
      const { mac } = await pair(
        () =>
          new Dropbox(tokens(), {
            fetch: (url, init) => {
              if (init?.body instanceof Blob && init.body.size)
                ways.push("fetch");
              return cloud.fetch(url, init);
            },
            sender: () => (url, init) => {
              ways.push("new");
              cloud.faults = [{ ...fault }];
              return cloud.fetch(url, init);
            },
          }),
      );
      const sync = async () => {
        await mac.engine.sync();
        expect(mac.engine.status).toMatchObject({
          state: "idle",
          waiting: 0,
          uploading: null,
        });
      };
      await mac.local.save(["Other"], "One.bin", blob);
      await sync();
      const tree = cloud.tree();
      expect(tree).toHaveLength(1);
      // Compared as a yes or no: a big file would fill the screen.
      expect(tree[0] === `Other/One.bin=${await blob.text()}`).toBe(true);
      expect(ways[0]).toBe("new");

      // And the old way is used for the next file at once.
      ways.length = 0;
      await mac.local.save(["Other"], "Two.bin", text("two"));
      await sync();
      expect(ways).toEqual(["fetch"]);
      expect(cloud.tree()).toHaveLength(2);
    },
  );
});

describe("another device in the moment between looking and writing", () => {
  const between = (cloud: FakeDropbox, work: () => void) => {
    let looked = false;
    cloud.meanwhile = (call) => {
      if (call === "files/get_metadata") looked = true;
      else if (looked) {
        cloud.meanwhile = null;
        work();
      }
    };
  };

  it("never loses its edit or brings back what it deleted", async () => {
    const { cloud, service, file } = await one();
    const mine = upload(["Other"], "A.txt", text("mine"));
    between(cloud, () => cloud.editThere("/Other/A.txt", "theirs"));
    await expect(service.update(file.id, file.rev, mine)).rejects.toMatchObject(
      { reason: "changed" },
    );
    const rev = await service.hash(text("theirs"));
    between(cloud, () => cloud.editThere("/Other/A.txt", "newer"));
    await expect(service.trash(file.id, rev, signal)).rejects.toMatchObject({
      reason: "changed",
    });
    expect(cloud.tree()).toEqual(["Other/A.txt=newer"]);
    between(cloud, () => cloud.deleteThere("/Other/A.txt"));
    await expect(
      service.update(file.id, await service.hash(text("newer")), mine),
    ).rejects.toMatchObject({ reason: "changed" });
    expect(cloud.tree()).toEqual([]);
  });

  it("doesn't keep newer bytes as the older ones", async () => {
    const { cloud, service, file } = await one();
    cloud.editThere("/Other/A.txt", "b");
    await expect(service.read(file, signal)).rejects.toMatchObject({
      reason: "failed",
    });
  });
});

it("makes Dropbox's checksum: a block of 4 MB at a time", async () => {
  const service = connect(new FakeDropbox());
  // No blocks: SHA-256 of nothing, as in Dropbox's documentation.
  expect(await service.hash(new Blob())).toBe(
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  // The three sums and the result Dropbox's page gives for its own example.
  const sums = [
    "2a846fa617c3361fc117e1c5c1e1838c336b6a5cef982c1a2d9bdf68f2f1992a",
    "c68469027410ea393eba6551b9fa1e26db775f00eae70a0c3c129a0011a39cf9",
    "7376192de020925ce6c5ef5a8a0405e931b0a9a8c75517aacd9ca24a8a56818b",
  ].map((hex) => Uint8Array.from(hex.match(/../g)!, (b) => parseInt(b, 16)));
  const real = crypto.subtle.digest.bind(crypto.subtle);
  const sizes: number[] = [];
  const digest = vi
    .spyOn(crypto.subtle, "digest")
    .mockImplementation(async (how, bytes) => {
      const size = (bytes as ArrayBuffer).byteLength;
      if (size === 96) return real(how, bytes);
      sizes.push(size);
      return sums[sizes.length - 1]!.buffer;
    });
  const picture = new Blob([new Uint8Array(9_711_423)]);
  expect(await service.hash(picture)).toBe(
    "485291fa0ee50c016982abbfa943957bcd231aae0492ccbaa22c58e3997b35e0",
  );
  expect(sizes).toEqual([4_194_304, 4_194_304, 1_322_815]);
  digest.mockRestore();
});

describe("Dropbox's errors", () => {
  it.each([
    [409, "path/insufficient_space", "full"],
    [409, "path/conflict/file", "taken"],
    [409, "path/conflict/folder", "failed"],
    [409, "too_many_write_operations", "busy"],
    [429, "too_many_requests", "busy"],
    [503, "", "busy"],
    [500, "", "failed"],
    [401, "missing_scope", "signed-out"],
    [undefined, undefined, "offline"],
  ])("%s %s means %s", async (status, summary, means) => {
    const cloud = new FakeDropbox();
    const fault = { at: "files/upload", status, summary };
    cloud.faults = [fault, { ...fault }];
    const service = connect(cloud);
    cloud.tokens.add("token-2");
    const up = upload(["Other"], "A.txt", text("a"));
    await expect(
      service.create(await service.reserve(signal, up), up),
    ).rejects.toMatchObject({ reason: means });
  });

  it("a cursor from another version lists everything again", async () => {
    await expect(
      connect(new FakeDropbox()).changes("{}", signal),
    ).rejects.toMatchObject({ reason: "reset" });
  });
});

describe("two devices doing anything on one Dropbox, with a bad connection", () => {
  // In the old way of sending files, and in the new one with its fallback.
  it.each(
    Array.from({ length: 80 }, (_, i) => [(i % 40) + 1, i >= 40] as const),
  )(
    "end the same with nothing lost (run %i, the new way: %s)",
    async (seed, newWay) => {
      const cloud = new FakeDropbox();
      const at = {
        create: "files/upload",
        relocate: "move_v2",
        update: "files/upload",
        read: "download",
      };
      await randomRun(seed, {
        service: () =>
          new Dropbox(tokens(), {
            fetch: cloud.fetch,
            ...(newWay ? { sender: () => cloud.fetch } : {}),
          }),
        offline: (on) => (cloud.offline = on),
        fault: (call, reason, after) =>
          (cloud.faults = [
            {
              at: at[call],
              after,
              ...(reason === "offline" ? {} : { status: 500 }),
            },
          ]),
        calm: () => (cloud.faults = []),
        tree: () => cloud.tree(),
        textOf: async (hash) => {
          for (const { bytes } of cloud.versions)
            if ((await connect(cloud).hash(new Blob([bytes]))) === hash)
              return new TextDecoder().decode(bytes);
          return "";
        },
      });
    },
  );
});
