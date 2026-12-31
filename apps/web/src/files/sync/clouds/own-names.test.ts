import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  REC,
  device,
  diskFile,
  editOnDisk,
  fakePair,
  find,
  listed,
  onDisk,
  text,
} from "../sync-harness";
import { deviceName } from "../drive-files";
import { AUTO_DOWNLOAD_BYTES } from "../sync-engine";
import { FakeService } from "../fakes/fake-service";

/**
 * What sync does with the musician's own file names (a file's name on their disk is theirs), and what My files says
 * about files the cloud doesn't have.
 */

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

/** Names people's files have that `safeName` would change. */
const OWN = [
  `${"A long name ".repeat(9)}end.mov`,
  "Two  spaces.mov",
  "Screen Recording at 3.15.22\u202fPM.mov",
  "What's next?.m4a",
];

describe("a file's own name", () => {
  it.each(OWN)("stays on this device and in the cloud: %s", async (name) => {
    const { service, mac, pc, both } = await fakePair();
    await mac.local.save(["My  gigs"], name, text("mine"));
    await both();
    await both();
    const mine = [`My  gigs/${name}=mine`];
    expect(await onDisk(mac)).toEqual(mine);
    expect(await service.tree()).toEqual(mine);
    // Safe on the other one, and no second copy anywhere.
    const [there] = await onDisk(pc);
    expect(await onDisk(pc)).toHaveLength(1);
    expect(there).not.toBe(mine[0]);
    // An edit here still goes to the same file.
    await editOnDisk(mac, ["My  gigs"], name, "mine, edited");
    await both();
    expect(await service.tree()).toEqual([`My  gigs/${name}=mine, edited`]);
    expect(await onDisk(mac)).toEqual([`My  gigs/${name}=mine, edited`]);
    expect((await onDisk(pc))[0]).toContain("=mine, edited");
  });

  it("stays after a rename in My files", async () => {
    const { service, mac, both } = await fakePair();
    await mac.store.save(REC, "Take.m4a", text("one"));
    await both();
    await mac.store.rename(await find(mac, "Take.m4a"), "What's next?.m4a");
    await both();
    await both();
    const want = ["Recordings/Looper/What's next?.m4a=one"];
    expect(await onDisk(mac)).toEqual(want);
    expect(await service.tree()).toEqual(want);
  });

  it("stays with the accents as they were written", async () => {
    const { service, mac, both } = await fakePair();
    const name = "Cafe\u0301.gp5";
    await mac.local.save(["Other"], name, text("one"));
    await both();
    const { id } = service.live()[0]!;
    await service.relocate(
      id,
      { path: ["Gigs"], name },
      new AbortController().signal,
    );
    await both();
    expect(await onDisk(mac)).toEqual([`Gigs/${name}=one`]);
  });

  it("is still followed when the cloud's file gets another name, in its own folder", async () => {
    const { service, mac, both } = await fakePair();
    await mac.local.save(["My  gigs"], "Two  spaces.mov", text("one"));
    await both();
    const { id } = service.live()[0]!;
    const place = (name: string) =>
      service.relocate(
        id,
        { path: ["My  gigs"], name },
        new AbortController().signal,
      );
    await place("Best.mov");
    await both();
    expect(await onDisk(mac)).toEqual(["My  gigs/Best.mov=one"]);
    // One no disk allows, given in the cloud: safe here, as for a download.
    await place("a/b?.mov");
    await both();
    expect(await onDisk(mac)).toEqual(["My  gigs/a b.mov=one"]);
    expect(service.live()[0]!.name).toBe("a/b?.mov");
  });

  it("is known again after signing out and in, and when the file comes back", async () => {
    const { service, mac, both } = await fakePair();
    const name = "Two  spaces?.mov";
    await mac.local.save(["Other"], name, text("one"));
    await both();
    mac.engine.stop();
    await mac.index.rest();
    const again = device(service, { root: mac.root, database: mac.database });
    await again.engine.sync();
    await again.engine.sync();
    const want = [`Other/${name}=one`];
    expect(await service.tree()).toEqual(want);
    expect(await onDisk(again)).toEqual(want);
    // Taken out of the folder, seen, and put back.
    const { dir, file } = await diskFile(again, ["Other"], name);
    dir.entries.delete(name);
    await again.engine.sync();
    expect(await onDisk(again)).toEqual([]);
    dir.entries.set(name, file);
    await again.engine.sync();
    await again.engine.sync();
    expect(await service.tree()).toEqual(want);
    expect(await onDisk(again)).toEqual(want);
  });

  it("is one file when the folder is connected again from nothing", async () => {
    const service = new FakeService();
    const name = "Two  spaces?.mov";
    await service.putThere(["Other"], name, "one");
    const mac = device(service);
    await mac.local.save(["Other"], name, text("one"));
    await mac.engine.begin();
    await mac.engine.sync();
    expect(await service.tree()).toEqual([`Other/${name}=one`]);
    expect(await onDisk(mac)).toEqual([`Other/${name}=one`]);
  });

  it("never costs another file its place", async () => {
    const service = new FakeService();
    // Both would be "What.txt" on a disk.
    await service.putThere(["Other"], "What?.txt", "asked");
    await service.putThere(["Other"], "What.txt", "said");
    const { mac, pc, both } = await fakePair(service);
    await mac.local.save(["Other"], "Cafe\u0301.txt", text("mac's"));
    await pc.store.save(["Other"], "Caf\u00e9.txt", text("pc's"));
    await both();
    await both();
    for (const each of [mac, pc]) {
      const files = await onDisk(each);
      expect(files).toHaveLength(4);
      expect(files.map((line) => line.split("=")[1]).sort()).toEqual([
        "asked",
        "mac's",
        "pc's",
        "said",
      ]);
    }
    expect(service.live()).toHaveLength(4);
  });
});

describe("what My files says about the cloud", () => {
  it("marks the files the cloud doesn't have as they are here", async () => {
    const { service, mac, both } = await fakePair();
    const unsent = async () =>
      (await mac.store.all())
        .filter((file) => file.unsent)
        .map((file) => file.name)
        .sort();
    await mac.store.save(REC, "There.m4a", text("one"));
    await mac.store.save(REC, "Edited.m4a", text("two"));
    await mac.store.save(REC, "Kept.m4a", text("three"));
    await both();
    expect(await unsent()).toEqual([]);
    service.loseThere(service.named("Kept.m4a").id);
    await both();
    service.offline = true;
    // Before a round has seen it too.
    await editOnDisk(mac, REC, "Edited.m4a", "two, edited");
    expect(await unsent()).toEqual(["Edited.m4a", "Kept.m4a"]);
    await mac.store.save(REC, "New.m4a", text("four"));
    await mac.engine.sync();
    expect(await unsent()).toEqual(["Edited.m4a", "Kept.m4a", "New.m4a"]);
    service.offline = false;
    await both();
    expect(await unsent()).toEqual(["Kept.m4a"]);
  });

  it("tells the page what came from the cloud before a long upload ends", async () => {
    const { service, mac, pc } = await fakePair();
    await pc.store.save(REC, "Theirs.m4a", text("theirs"));
    await pc.engine.sync();
    let told = 0;
    mac.store.onChange(() => told++);
    const during: { told: number; listed: string[] }[] = [];
    service.meanwhile = async (call) => {
      if (call === "create") during.push({ told, listed: await listed(mac) });
    };
    await mac.local.save(
      REC,
      "Long.m4a",
      text("x".repeat(AUTO_DOWNLOAD_BYTES)),
    );
    await mac.engine.sync();
    expect(during).toHaveLength(1);
    expect(during[0]!.told).toBeGreaterThan(0);
    expect(during[0]!.listed).toContain("Recordings/Looper/Theirs.m4a");
    // Nothing new: only the end of the round is told.
    told = 0;
    await mac.engine.sync();
    await mac.engine.sync();
    expect(told).toBeLessThanOrEqual(3);
  });
});

it("names an iPad in a second version's name, though its Safari says it is a Mac", () => {
  const agent = "Macintosh Version/26 Safari/605";
  vi.stubGlobal("navigator", { userAgent: agent, maxTouchPoints: 5 });
  expect(deviceName()).toBe("Safari on iPad");
  vi.stubGlobal("navigator", { userAgent: agent, maxTouchPoints: 0 });
  expect(deviceName()).toBe("Safari on Mac");
  vi.unstubAllGlobals();
});
