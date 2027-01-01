// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDirectory } from "../../storage/fake-directory";
import { changeOver } from "./change-over";
import { folderOwner } from "../folder-owner";
import { moving, pretend, type PretendCloud } from "./move-harness";
import type { CheckedCopy } from "./move-records";
import {
  device,
  diskFile,
  editOnDisk,
  find,
  listed,
  onDisk,
  random,
  text,
  type Device,
} from "../sync-harness";
import { DeviceIndex } from "../sync-index";
import { memoryLocks } from "../sync-locks";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const signal = new AbortController().signal;
let folders = 0;

/** A device of this musician, on this service. */
const on = (cloud: PretendCloud, root?: FakeDirectory, database?: string) =>
  device(cloud.service(), {
    connection: cloud.id,
    root: root ?? new FakeDirectory("Practice Lab"),
    database: database ?? `over-${++folders}`,
  });

/** Now, on the pretend folders' clock: when the musician pressed Use. */
async function choose(): Promise<number> {
  const root = new FakeDirectory("");
  const handle = await root.getFileHandle("now", { create: true });
  const writable = await handle.createWritable();
  await writable.write(text("now"));
  await writable.close();
  return (await handle.getFile()).lastModified;
}

interface Going {
  chosenAt?: number;
  copies?: ReadonlyMap<string, CheckedCopy>;
}

/** The device changes over, and goes on with the new service. */
async function goOver(
  was: Device,
  from: PretendCloud,
  to: PretendCloud,
  { chosenAt = Infinity, copies = new Map() }: Going = {},
): Promise<Device> {
  const next = on(to, was.root, was.database);
  await changeOver({
    local: was.local,
    owner: folderOwner(was.root),
    locks: memoryLocks(),
    from: {
      id: from.id,
      index: was.index,
      hash: (blob) => from.mine.hash(blob),
    },
    to: { id: to.id, index: next.index, service: to.service() },
    chosenAt,
    copies,
    signal,
    ready: () => was.engine.stop(),
  });
  return next;
}

/** Copies all, as the musician's computer does. */
async function copyAll(from: PretendCloud, to: PretendCloud) {
  const { move, records } = moving(from, to);
  await move.enter("copying");
  await move.run();
  expect(move.status.state).toBe("copied");
  return new Map(
    (await records.all()).flatMap(({ key, copy }) =>
      copy ? [[key, copy]] : [],
    ),
  );
}

const changes = ({ asked }: PretendCloud) =>
  asked.filter((call) =>
    /^(POST|PATCH) \/upload|files\/(upload|move|delete)|^PATCH/.test(call),
  );
const downloads = ({ asked }: PretendCloud, fake = asked) =>
  fake.filter((call) => /download/.test(call)).length;

describe.each([
  ["google-drive", "dropbox", true],
  ["google-drive", "dropbox", false],
  ["dropbox", "google-drive", true],
  ["dropbox", "google-drive", false],
] as const)(
  "changing over from %s to %s, on the device that copied: %s",
  (a, b, mine) => {
    let from: PretendCloud;
    let to: PretendCloud;
    let was: Device;
    let copies: ReadonlyMap<string, CheckedCopy>;
    const copy = async () => {
      copies = await copyAll(from, to);
      if (!mine) copies = new Map();
      from.asked.length = to.asked.length = 0;
    };
    const go = (more: Going = {}) => goOver(was, from, to, { copies, ...more });
    beforeEach(async () => {
      from = pretend(a);
      to = pretend(b);
      was = on(from);
      await was.engine.begin();
    });

    it("links the copies here without asking, sending or downloading anything", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.store.save(["Recordings", "Looper"], "B.txt", text("bb"));
      await was.engine.sync();
      await copy();
      const here = await onDisk(was);
      const now = await go();
      await now.engine.sync();
      expect(now.engine.status).toMatchObject({
        state: "idle",
        waiting: 0,
        kept: 0,
      });
      expect(await onDisk(now)).toEqual(here);
      expect(to.tree()).toEqual(here);
      expect(changes(to)).toEqual([]);
      expect(downloads(to)).toBe(0);
      expect((await now.index.all()).every(({ cloud }) => cloud)).toBe(true);
      expect(await was.index.all()).toEqual([]);
    });

    it("follows a copy that got another name", async () => {
      await to.put("Other/Take.txt", "theirs");
      await was.store.save(["Other"], "Take.txt", text("mine"));
      await was.engine.sync();
      await copy();
      const now = await go();
      await now.engine.sync();
      await now.engine.sync();
      expect(await onDisk(now)).toEqual([
        "Other/Take (2).txt=mine",
        "Other/Take.txt=theirs",
      ]);
      expect(to.tree()).toEqual(await onDisk(now));
    });

    it("sends what never went up, and leaves nothing waiting", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.engine.sync();
      await copy();
      from.fake.offline = true;
      await was.store.save(["Other"], "New.txt", text("new"));
      await was.engine.sync();
      const now = await go();
      await now.engine.sync();
      expect(to.tree()).toEqual(["Other/A.txt=a", "Other/New.txt=new"]);
      expect(now.engine.status).toMatchObject({ state: "idle", waiting: 0 });
      expect(from.tree()).toEqual(["Other/A.txt=a"]);
    });

    it("sends an edit as the new version of the same file", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.engine.sync();
      await copy();
      const { id } = await to.file("Other/A.txt");
      from.fake.offline = true;
      await editOnDisk(was, ["Other"], "A.txt", "edited here");
      const now = await go();
      await now.engine.sync();
      expect(to.tree()).toEqual(["Other/A.txt=edited here"]);
      expect((await to.file("Other/A.txt")).id).toBe(id);
    });

    it("keeps both when the file was edited here and at the new service", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.engine.sync();
      await copy();
      from.fake.offline = true;
      await editOnDisk(was, ["Other"], "A.txt", "edited here");
      await to.edit("Other/A.txt", "edited there");
      const now = await go();
      for (let n = 0; n < 3; n++) await now.engine.sync();
      const bytes = to.tree().map((line) => line.split("=")[1]);
      expect(bytes.sort()).toEqual(["edited here", "edited there"]);
      expect(await onDisk(now)).toEqual(to.tree());
    });

    it("brings what is newer at the new service, over a copy that is in step", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.engine.sync();
      await copy();
      await to.edit("Other/A.txt", "newer");
      const now = await go();
      await now.engine.sync();
      expect(await onDisk(now)).toEqual(["Other/A.txt=newer"]);
      expect(to.tree()).toEqual(["Other/A.txt=newer"]);
    });

    it("doesn't put the older copy over an edit that only the old service heard of", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.engine.sync();
      await copy();
      const { id } = await to.file("Other/A.txt");
      const chosenAt = await choose();
      // This page hadn't heard of the move.
      await editOnDisk(was, ["Other"], "A.txt", "edited since");
      await was.engine.sync();
      expect(from.tree()).toEqual(["Other/A.txt=edited since"]);
      const now = await go({ chosenAt });
      for (let n = 0; n < 3; n++) await now.engine.sync();
      expect((await onDisk(now)).join()).toContain("=edited since");
      expect(to.tree().join()).toContain("=edited since");
      // The device that copied knows that it is the same file.
      if (mine) {
        expect(to.tree()).toEqual(["Other/A.txt=edited since"]);
        expect((await to.file("Other/A.txt")).id).toBe(id);
      }
    });

    it("sends a new name and a delete that waited", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.store.save(["Other"], "B.txt", text("b"));
      await was.engine.sync();
      await copy();
      from.fake.offline = true;
      await was.store.rename(await find(was, "A.txt"), "A2.txt");
      await was.store.remove(await find(was, "B.txt"));
      const now = await go();
      await now.engine.sync();
      expect(to.tree()).toEqual(["Other/A2.txt=a"]);
      expect(await listed(now)).toEqual(["Other/A2.txt"]);
      expect(from.tree()).toEqual(["Other/A.txt=a", "Other/B.txt=b"]);
    });

    it("doesn't send a delete for a file that changed since", async () => {
      await was.store.save(["Other"], "B.txt", text("b"));
      await was.engine.sync();
      await copy();
      from.fake.offline = true;
      await was.store.remove(await find(was, "B.txt"));
      await to.edit("Other/B.txt", "c");
      const now = await go();
      await now.engine.sync();
      expect(to.tree()).toEqual(["Other/B.txt=c"]);
      expect(await onDisk(now)).toEqual(["Other/B.txt=c"]);
    });

    it("keeps a file that isn't there, unsent, unless it was saved after the move", async () => {
      await was.store.save(["Other"], "Before.txt", text("before"));
      await was.store.save(["Other"], "Copied.txt", text("copied"));
      await was.engine.sync();
      await copy();
      await to.remove("Other/Before.txt");
      const chosenAt = await choose();
      // This page hadn't heard of the move, and saved to the old service.
      await was.store.save(["Other"], "Later.txt", text("later"));
      await was.engine.sync();
      const now = await go({ chosenAt });
      await now.engine.sync();
      expect(now.engine.status).toMatchObject({ kept: 1, waiting: 0 });
      expect(to.tree()).toEqual([
        "Other/Copied.txt=copied",
        "Other/Later.txt=later",
      ]);
      expect(await onDisk(now)).toHaveLength(3);
    });

    it("still doesn't download what was taken out of the folder", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.engine.sync();
      const { dir } = await diskFile(was, ["Other"], "A.txt");
      await dir.removeEntry("A.txt");
      await was.engine.sync();
      await copy();
      const now = await go();
      await now.engine.sync();
      expect(await onDisk(now)).toEqual([]);
      expect(await listed(now)).toEqual(["Other/A.txt"]);
    });

    it("leaves everything as it was when the new service can't be read, and is done once", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.engine.sync();
      await copy();
      const before = await was.index.all();
      to.fake.offline = true;
      await expect(go()).rejects.toMatchObject({ reason: "offline" });
      expect(await was.index.all()).toEqual(before);
      expect(await folderOwner(was.root).read()).toBe(from.id);
      await was.store.save(["Other"], "B.txt", text("b"));
      await was.engine.sync();
      expect(from.tree()).toHaveLength(2);

      to.fake.offline = false;
      const now = await go();
      const after = await now.index.all();
      // Another tab, a moment later.
      await go();
      expect(await now.index.all()).toEqual(after);
    });

    it("can be cut off before its last step", async () => {
      await was.store.save(["Other"], "A.txt", text("a"));
      await was.engine.sync();
      await copy();
      const write = vi
        .spyOn(DeviceIndex.prototype, "agree")
        .mockRejectedValueOnce(new Error("Page closed"));
      await expect(go()).rejects.toThrow("Page closed");
      write.mockRestore();
      expect(await folderOwner(was.root).read()).toBe(from.id);
      const now = await go();
      await now.engine.sync();
      expect(to.tree()).toEqual(["Other/A.txt=a"]);
      expect(changes(to)).toEqual([]);
    });
  },
);

describe.each([
  ["google-drive", "dropbox"],
  ["dropbox", "google-drive"],
] as const)("two devices, one long offline, from %s to %s", (a, b) => {
  it.each(Array.from({ length: 20 }, (_, n) => n + 1))(
    "lose nothing and end the same (%i)",
    async (seed) => {
      const pick = random(seed * 6_151);
      const from = pretend(a);
      const to = pretend(b);
      const devices = [on(from), on(from)];
      for (const one of devices) await one.engine.begin();
      let count = 0;
      const alive = new Set<string>();
      const names = ["A.txt", "B.txt", "C.txt"];
      const places = [["Other"], ["Recordings", "Looper"]];
      const act = async (one: Device) => {
        const value = `bytes ${++count}${"x".repeat(pick(4))}`;
        const files = await one.local.all();
        const file = files[pick(Math.max(1, files.length))];
        const action = pick(6);
        if (action <= 2 || !file) {
          await one.store.save(places[pick(2)]!, names[pick(3)]!, text(value));
          alive.add(value);
        } else if (action === 3) {
          const before = await (await one.local.read(file)).text();
          await editOnDisk(one, [...file.path], file.name, value);
          alive.delete(before);
          alive.add(value);
        } else if (action === 4)
          await one.store.rename(file, names[pick(3)]!).catch(() => {});
        else await one.store.move(file, places[pick(2)]!).catch(() => {});
      };
      const settle = async (all: Device[]) => {
        for (let round = 0; round < 4; round++)
          for (const one of all) {
            one.wait(3_600_000);
            await one.engine.sync();
          }
      };
      for (let n = 0; n < 6; n++) await act(devices[pick(2)]!);
      await settle(devices);
      // Then the network of one of them goes, with things still to send.
      from.fake.offline = true;
      for (let n = pick(4); n > 0; n--) await act(devices[1]!);
      await devices[1]!.engine.sync();
      from.fake.offline = false;

      const copies = await copyAll(from, to);
      const chosenAt = await choose();
      const first = await goOver(devices[0]!, from, to, { chosenAt, copies });
      for (let n = pick(4); n > 0; n--) {
        await act(first);
        if (pick(2)) await first.engine.sync();
      }
      await settle([first]);
      // The other one is back, on a page that hasn't heard yet, or has.
      if (pick(2)) {
        await act(devices[1]!);
        await devices[1]!.engine.sync();
      }
      for (let n = pick(3); n > 0; n--) await act(devices[1]!);
      const second = await goOver(devices[1]!, from, to, { chosenAt });
      await settle([first, second]);

      const there = to.tree();
      const everything = [
        ...there,
        // What reached the old service after the copy is late: the device that copied offers it.
        ...from.tree(),
        ...(await onDisk(first)),
        ...(await onDisk(second)),
      ].join("\n");
      for (const value of alive) expect(everything).toContain(`=${value}`);
      for (const one of [first, second]) {
        expect(one.engine.status).toMatchObject({ state: "idle", waiting: 0 });
        if (!one.engine.status.kept) expect(await onDisk(one)).toEqual(there);
      }
      // Nothing twice.
      const bytes = there.map((line) => line.slice(line.indexOf("=")));
      expect(new Set(bytes).size).toBe(bytes.length);
    },
  );
});
