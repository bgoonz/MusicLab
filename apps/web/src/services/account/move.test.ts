import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import {
  bestOfBoth,
  moveDeviceProgress,
  moveDeviceTools,
  otherProgressCount,
} from "./move";
import { OfflineFirstProgressRepository } from "../tools/offline-progress";
import type { ProgressRepository } from "../tools/progress";
import { IndexedDbRecords, moveRecords } from "../records";
import type { ScoreRecord } from "../lessons/scores";
import { IndexedDbToolRepository } from "../tools/tools";

const tool = (id: string, title: string, body = title) =>
  parseToolFile(
    `<script type="application/lab-manifest">{"id":"${id}","version":1,"sdkVersion":"0","title":"${title}","category":"Rhythm"}</script><p>${body}</p>`,
  );

class MemoryProgress implements ProgressRepository {
  data = new Map<string, unknown>();
  async load(id: string) {
    return this.data.get(id) ?? null;
  }
  async save(id: string, value: unknown) {
    this.data.set(id, value);
  }
  async clear(id: string) {
    this.data.delete(id);
  }
  async list() {
    return [...this.data.entries()].map(([toolId, data]) => ({ toolId, data }));
  }
  async clearAll() {
    this.data.clear();
  }
}

let n = 0;
const store = (owner: string) => ({
  tools: new IndexedDbToolRepository(owner, `move-${++n}`),
  progress: new MemoryProgress(),
});

describe("moveDeviceTools", () => {
  it("moves every version, the selected version and saved progress, then clears the device", async () => {
    const device = store("guest-1");
    const account = store("uid-1");
    await device.tools.addVersion({
      tool: tool("drill", "Drill", "v1"),
      label: "Built",
      kind: "created",
    });
    const v2 = await device.tools.addVersion({
      tool: tool("drill", "Drill", "v2"),
      label: "Changed",
      kind: "changed",
    });
    const versions = await device.tools.versions("drill");
    await device.tools.setCurrent("drill", versions[0]!.id); // the guest went back to v1
    await device.progress.save("drill", { best: 92 });
    expect(v2.version.number).toBe(2);

    const progress: number[] = [];
    expect(
      await moveDeviceTools(device, account, (done) => progress.push(done)),
    ).toBe(1);
    expect(progress).toEqual([1]);

    const moved = await account.tools.versions("drill");
    expect(moved.map((v) => [v.number, v.label])).toEqual([
      [1, "Built"],
      [2, "Changed"],
    ]);
    expect((await account.tools.current("drill"))?.tool.html).toContain("v1");
    expect(await account.progress.load("drill")).toEqual({ best: 92 });
    expect(await device.tools.list()).toEqual([]);
    expect(await device.progress.load("drill")).toBeNull();
  });

  it("keeps the tool's drawing and picture", async () => {
    const device = store("guest-art");
    const account = store("uid-art");
    for (const body of ["v1", "v2"])
      await device.tools.addVersion({
        tool: tool("drawn", "Drawn", body),
        label: body,
        kind: "created",
      });
    const shown = (await device.tools.get("drawn"))!.currentVersionId;
    await device.tools.setDrawing("drawn", "data:image/jpeg;base64,drawing");
    await device.tools.setThumbnail("drawn", {
      image: "data:image/jpeg;base64,picture",
      versionId: shown,
      takenAt: 5,
    });
    await moveDeviceTools(device, account);
    const moved = (await account.tools.get("drawn"))!;
    expect(moved.drawing).toBe("data:image/jpeg;base64,drawing");
    expect(moved.thumbnail).toEqual({
      image: "data:image/jpeg;base64,picture",
      versionId: moved.currentVersionId,
      takenAt: 5,
    });
  });

  it("moves a deleted tool into the account's Recently deleted, keeping the day it was deleted", async () => {
    const device = store("guest-del");
    const account = store("uid-del");
    await device.tools.addVersion({
      tool: tool("gone", "Gone"),
      label: "Built",
      kind: "created",
    });
    await device.progress.save("gone", { best: 5 });
    await device.tools.trash("gone", 4_000);
    // The account already has that id in its own Recently deleted: the guest's gets a new one.
    await account.tools.addVersion({
      tool: tool("gone", "Account Gone"),
      label: "Mine",
      kind: "created",
    });
    await account.tools.trash("gone", 1_000);

    expect(await moveDeviceTools(device, account)).toBe(1);
    expect(await account.tools.list()).toEqual([]);
    const deleted = await account.tools.listDeleted();
    expect(deleted.map((t) => [t.title, t.deletedAt])).toEqual([
      ["Gone", 4_000],
      ["Account Gone", 1_000],
    ]);
    expect(deleted[0]!.id).toMatch(/^gone-[0-9a-f]{6}$/);
    expect(await account.progress.load(deleted[0]!.id)).toEqual({ best: 5 });
    expect(await device.tools.listDeleted()).toEqual([]);
  });

  it("gives a tool a new id when the account already has that id", async () => {
    const device = store("guest-2");
    const account = store("uid-2");
    await account.tools.addVersion({
      tool: tool("drill", "Account Drill"),
      label: "Mine",
      kind: "created",
    });
    await device.tools.addVersion({
      tool: tool("drill", "Device Drill"),
      label: "Guest",
      kind: "created",
    });
    await moveDeviceTools(device, account);
    const titles = (await account.tools.list()).map((t) => t.title).sort();
    expect(titles).toEqual(["Account Drill", "Device Drill"]);
    const copy = (await account.tools.list()).find(
      (t) => t.title === "Device Drill",
    )!;
    expect(copy.id).toMatch(/^device-drill-[0-9a-f]{6}$/);
    expect(copy.basedOn).toBe("drill");
  });

  it("keeps a community copy marked as one in the account (E1)", async () => {
    const device = store("guest-copy");
    const account = store("uid-copy");
    await device.tools.addVersion({
      tool: tool("drone", "Drone"),
      label: "Added from the community (Drone)",
      kind: "copied",
      basedOn: "abcdefghij-drone",
      fromCommunity: true,
    });
    await moveDeviceTools(device, account);
    expect((await account.tools.get("drone"))?.fromCommunity).toBe(true);
  });

  it("resumes an interrupted move without copying a tool twice", async () => {
    const device = store("guest-3");
    const account = store("uid-3");
    await account.tools.addVersion({
      tool: tool("drill", "Account Drill"),
      label: "Mine",
      kind: "created",
    });
    await device.tools.addVersion({
      tool: tool("drill", "Device Drill"),
      label: "Guest",
      kind: "created",
    });
    // The first attempt copies the tool, then fails before removing it from the device.
    const renamed = new Map<string, string>();
    const originalRemove = device.tools.remove.bind(device.tools);
    device.tools.remove = async () => {
      throw new Error("network");
    };
    await expect(
      moveDeviceTools(device, account, undefined, renamed),
    ).rejects.toThrow("network");
    device.tools.remove = originalRemove;
    // The retry finds the earlier copy through the remembered rename.
    await moveDeviceTools(device, account, undefined, renamed);
    const titles = (await account.tools.list()).map((t) => t.title).sort();
    expect(titles).toEqual(["Account Drill", "Device Drill"]);
    expect(await device.tools.list()).toEqual([]);
  });

  it("keeps the selected version when resuming a move stopped before it was selected (bug hunt G)", async () => {
    const device = store("guest-5");
    const account = store("uid-5");
    await device.tools.addVersion({
      tool: tool("drill", "Drill", "v1"),
      label: "Built",
      kind: "created",
    });
    await device.tools.addVersion({
      tool: tool("drill", "Drill", "v2"),
      label: "Changed",
      kind: "changed",
    });
    await device.tools.setCurrent(
      "drill",
      (await device.tools.versions("drill"))[0]!.id,
    ); // the guest went back to v1
    // The first attempt copies both versions, then stops before selecting v1.
    const originalSetCurrent = account.tools.setCurrent.bind(account.tools);
    account.tools.setCurrent = async () => {
      throw new Error("network");
    };
    await expect(moveDeviceTools(device, account)).rejects.toThrow("network");
    account.tools.setCurrent = originalSetCurrent;
    await moveDeviceTools(device, account);
    expect((await account.tools.versions("drill")).length).toBe(2);
    expect((await account.tools.current("drill"))?.tool.html).toContain("v1");
  });

  it("resumes a move that stopped after a deleted tool reached the account's Recently deleted", async () => {
    const device = store("guest-6");
    const account = store("uid-6");
    for (const body of ["v1", "v2"])
      await device.tools.addVersion({
        tool: tool("drill", "Drill", body),
        label: body,
        kind: "created",
      });
    const [first] = await device.tools.versions("drill");
    await device.tools.setCurrent("drill", first!.id);
    await device.tools.trash("drill", 4_000);
    // The account's store (Firestore) refuses to change the version of a deleted tool.
    const setCurrent = account.tools.setCurrent.bind(account.tools);
    account.tools.setCurrent = async (id, versionId) => {
      if (!(await account.tools.get(id))) throw new Error("Version not found.");
      return setCurrent(id, versionId);
    };
    const remove = device.tools.remove.bind(device.tools);
    device.tools.remove = async () => {
      throw new Error("network");
    };
    await expect(moveDeviceTools(device, account)).rejects.toThrow("network");
    device.tools.remove = remove;
    expect(await moveDeviceTools(device, account)).toBe(1);
    expect(await device.tools.listDeleted()).toEqual([]);
    const [moved] = await account.tools.listDeleted();
    const versions = await account.tools.versions("drill");
    expect(versions).toHaveLength(2);
    expect(moved?.currentVersionId).toBe(versions[0]!.id);
  });

  it("goes on with a tool that was copied in part, under a new id too", async () => {
    for (const taken of [false, true]) {
      const device = store("guest-part");
      const account = store("uid-part");
      for (const body of ["v1", "v2", "v3"])
        await device.tools.addVersion({
          tool: tool("part", "Part", body),
          label: body,
          kind: "changed",
        });
      if (taken)
        await account.tools.addVersion({
          tool: tool("part", "Another one"),
          label: "Built",
          kind: "created",
        });
      const add = account.tools.addVersion.bind(account.tools);
      let copied = 0;
      account.tools.addVersion = async (input) => {
        if (copied === 2) throw new Error("offline");
        copied += 1;
        return add(input);
      };
      const renamed = new Map<string, string>();
      let kept: [string, string][] = [];
      const keep = () => (kept = [...renamed]);
      await expect(
        moveDeviceTools(device, account, undefined, renamed, keep),
      ).rejects.toThrow("offline");
      // The page was closed: only what was kept is known.
      account.tools.addVersion = add;
      await moveDeviceTools(device, account, undefined, new Map(kept));
      const tools = await account.tools.list();
      expect(tools).toHaveLength(taken ? 2 : 1);
      const id = taken ? kept[0]![1] : "part";
      expect((await account.tools.versions(id)).map((v) => v.label)).toEqual([
        "v1",
        "v2",
        "v3",
      ]);
      expect((await account.tools.current(id))?.label).toBe("v3");
      expect((await account.tools.get(id))?.basedOn).toBe(
        taken ? "part" : undefined,
      );
      expect(await device.tools.list()).toEqual([]);
    }
  });

  it("recognizes a copy under the same id from an earlier attempt", async () => {
    const device = store("guest-4");
    const account = store("uid-4");
    await device.tools.addVersion({
      tool: tool("solo", "Solo"),
      label: "Guest",
      kind: "created",
    });
    const originalRemove = device.tools.remove.bind(device.tools);
    device.tools.remove = async () => {
      throw new Error("network");
    };
    await expect(moveDeviceTools(device, account)).rejects.toThrow("network");
    device.tools.remove = originalRemove;
    await moveDeviceTools(device, account);
    expect((await account.tools.list()).map((t) => t.id)).toEqual(["solo"]);
    expect((await account.tools.versions("solo")).length).toBe(1);
  });
});

describe("moving the rest of a guest's progress and scores", () => {
  it("moves what templates and community tools saved, keeping what the account already has", async () => {
    const device = store("guest-p");
    const account = store("uid-p");
    await device.tools.addVersion({
      tool: tool("drill", "Drill"),
      label: "Built",
      kind: "created",
    });
    await device.progress.save("drill", { best: 1 });
    await device.progress.save("gap-click-ramp", { tempo: 90 });
    await device.progress.save("community:abc", { level: 3 });
    await device.progress.save("interval-ear", { device: true });
    await account.progress.save("interval-ear", { account: true });

    // The move offer counts progress that doesn't move with a guest tool.
    expect(
      await otherProgressCount(
        device.progress,
        (await device.tools.list()).map((t) => t.id),
      ),
    ).toBe(3);

    await moveDeviceTools(device, account);
    await account.progress.save("tabs", { bpm: 90, mine: [{ id: "a" }] });
    await device.progress.save("tabs", {
      bpm: 60,
      best: 3,
      mine: [{ id: "b" }],
    });
    expect(await moveDeviceProgress(device.progress, account.progress)).toBe(4);
    // What was made on either side stays, with the account's settings.
    expect(await account.progress.load("tabs")).toEqual({
      bpm: 90,
      best: 3,
      mine: [{ id: "b" }, { id: "a" }],
    });
    expect(await account.progress.load("drill")).toEqual({ best: 1 });
    expect(await account.progress.load("gap-click-ramp")).toEqual({
      tempo: 90,
    });
    expect(await account.progress.load("community:abc")).toEqual({ level: 3 });
    expect(await account.progress.load("interval-ear")).toEqual({
      account: true,
      device: true,
    });
    expect(await device.progress.list()).toEqual([]);
  });

  it("moves only the named progress entries when asked (keeping a public page's score)", async () => {
    const device = new MemoryProgress();
    const account = new MemoryProgress();
    await device.save("gap-click-ramp", { best: 96 });
    await device.save("community:abc", { level: 3 });
    expect(await moveDeviceProgress(device, account, ["gap-click-ramp"])).toBe(
      1,
    );
    expect(await account.load("gap-click-ramp")).toEqual({ best: 96 });
    expect(await account.load("community:abc")).toBeNull();
    // The rest stays on the device for the Library's "move to your account" offer.
    expect(await device.list()).toEqual([
      { toolId: "community:abc", data: { level: 3 } },
    ]);
  });

  it("keeps the best of both when the account already has progress for a public page's tool (C-1)", async () => {
    const device = new MemoryProgress();
    const account = new MemoryProgress();
    await device.save("gap-click-ramp", { best: 96, bpm: 70 });
    await account.save("gap-click-ramp", { best: 120, bpm: 90 });
    await device.save("interval-ear", { best: 9 });
    await account.save("interval-ear", { best: 4 });
    expect(
      await moveDeviceProgress(device, account, [
        "gap-click-ramp",
        "interval-ear",
      ]),
    ).toBe(2);
    // The account's higher best stays; the settings just played with come along.
    expect(await account.load("gap-click-ramp")).toEqual({
      best: 120,
      bpm: 70,
    });
    expect(await account.load("interval-ear")).toEqual({ best: 9 });
    expect(await device.list()).toEqual([]);
  });

  it("leaves the score on the device when the merged save fails", async () => {
    const device = new MemoryProgress();
    const account = new MemoryProgress();
    await device.save("gap-click-ramp", { best: 96 });
    await account.save("gap-click-ramp", { best: 80 });
    account.save = async () => {
      throw new Error("offline");
    };
    await expect(
      moveDeviceProgress(device, account, ["gap-click-ramp"]),
    ).rejects.toThrow("offline");
    expect(await device.load("gap-click-ramp")).toEqual({ best: 96 });
  });
  it("counts no answer twice when this browser refuses to change what it keeps", async () => {
    const device = new MemoryProgress();
    const account = new MemoryProgress();
    await device.save("interval-ear", { tally: { P5: "110" } });
    await account.save("interval-ear", { tally: { P5: "01" } });
    const { save, clear } = device;
    device.save = device.clear = async () => {
      throw new DOMException("no", "SecurityError");
    };
    await expect(moveDeviceProgress(device, account)).rejects.toThrow("no");
    Object.assign(device, { save, clear });
    await moveDeviceProgress(device, account);
    const { tally } = (await account.load("interval-ear")) as {
      tally: { P5: string };
    };
    expect(tally.P5).toHaveLength(5);
    expect(await device.list()).toEqual([]);
  });
  it("leaves the score on the device when neither its storage nor the account can take the copy", async () => {
    const device = new MemoryProgress();
    const account = new MemoryProgress();
    account.save = async () => {
      throw new Error("network");
    };
    const signedIn = new OfflineFirstProgressRepository(account, "uid-full", {
      store: {
        length: 0,
        key: () => null,
        getItem: () => null,
        removeItem: () => {},
        setItem: () => {
          throw new DOMException("full", "QuotaExceededError");
        },
      },
    });
    await device.save("gap-click-ramp", { best: 140 });
    await expect(moveDeviceProgress(device, signedIn)).rejects.toThrow();
    expect(await device.load("gap-click-ramp")).toEqual({ best: 140 });
  });

  it("re-owns a guest's lesson scores so they show on the moved lessons", async () => {
    const name = `move-scores-${++n}`;
    const guest = new IndexedDbRecords<ScoreRecord>("guest-s", "scores", name);
    const account = new IndexedDbRecords<ScoreRecord>("uid-s", "scores", name);
    await guest.save({
      id: "score-1",
      ownerId: "guest-s",
      updatedAt: 0,
      createdAt: 1,
      lessonId: "lesson-1",
      title: "Etude",
      fileName: "etude.musicxml",
      xml: "<score-partwise/>",
    });
    expect(await moveRecords(guest, account)).toBe(1);
    expect(await guest.list()).toEqual([]);
    expect(
      (await account.list()).map((s) => [s.id, s.lessonId, s.ownerId]),
    ).toEqual([["score-1", "lesson-1", "uid-s"]]);
  });
});

describe("bestOfBoth (C-1)", () => {
  it("keeps the account's copy of a record it already has (an interrupted move, edited since)", async () => {
    const records = (owner: string) =>
      new IndexedDbRecords<ScoreRecord>(
        owner,
        "scores",
        `move-twice-${owner}-${++n}`,
      );
    const device = records("guest");
    const account = records("uid-1");
    const score = (id: string, title: string): ScoreRecord => ({
      id,
      ownerId: "guest",
      updatedAt: 0,
      createdAt: 0,
      lessonId: "lesson-1",
      title,
      fileName: "etude.musicxml",
      xml: "<score-partwise/>",
    });
    await account.save(score("a", "Edited in the account"));
    await device.save(score("a", "Old copy"));
    await device.save(score("b", "Only here"));
    expect(await moveRecords(device, account)).toBe(2);
    expect((await account.get("a"))?.title).toBe("Edited in the account");
    expect((await account.get("b"))?.title).toBe("Only here");
    expect(await device.list()).toEqual([]);
  });

  it("keeps the higher best… numbers and the device's settings", () => {
    expect(
      bestOfBoth(
        { best: 30, bestBpm: 140, tempo: 90, mine: ["a"] },
        { best: 12, bestBpm: 150, tempo: 70, mine: ["b"] },
      ),
    ).toEqual({ best: 30, bestBpm: 150, tempo: 70, mine: ["b"] });
  });

  it("keeps the tabs written on both sides", () => {
    const tab = (id: string, text: string) => ({ id, name: id, tab: text });
    const account = { bpm: 80, mine: [tab("a", "0@6"), tab("b", "1@6")] };
    expect(bestOfBoth(account, { bpm: 60, mine: [] })).toEqual({
      ...account,
      bpm: 60,
    });
    expect(
      bestOfBoth(account, { mine: [tab("b", "2@6"), tab("c", "3@6")] }),
    ).toEqual({
      bpm: 80,
      mine: [tab("a", "0@6"), tab("b", "2@6"), tab("c", "3@6")],
    });
  });

  it("keeps the passages saved on both sides, each once", () => {
    const passage = (name: string) => ({ name, link: "x", start: 1, end: 2 });
    const slots = (passages: unknown) => ({ slots: { video: { passages } } });
    expect(
      bestOfBoth(
        slots([passage("a"), passage("b")]),
        slots([passage("b"), passage("c")]),
      ),
    ).toEqual(slots([passage("a"), passage("b"), passage("c")]));
    expect(bestOfBoth(slots([passage("a")]), slots([]))).toEqual(
      slots([passage("a")]),
    );
  });

  it("nothing never replaces a thing someone made", () => {
    const custom = { levels: [2, 0, 1, 0] };
    expect(bestOfBoth({ custom, bpm: 60 }, { custom: null, bpm: 90 })).toEqual({
      custom,
      bpm: 90,
    });
    expect(bestOfBoth({ custom: null }, { custom })).toEqual({ custom });
    // A setting switched off is the device's.
    expect(bestOfBoth({ drone: "C" }, { drone: null })).toEqual({
      drone: null,
    });
  });

  it("keeps the later copy of a tab written on both", () => {
    const tab = (text: string, editedAt?: number) => ({
      mine: [{ id: "a", tab: text, ...(editedAt && { editedAt }) }],
    });
    expect(bestOfBoth(tab("later", 9), tab("older", 5))).toEqual(
      tab("later", 9),
    );
    expect(bestOfBoth(tab("dated", 9), tab("not"))).toEqual(tab("dated", 9));
    expect(bestOfBoth(tab("older", 5), tab("later", 9))).toEqual(
      tab("later", 9),
    );
  });

  it("what one side took out stays out, unless the other changed it", () => {
    const base = { songs: { a: 1, b: { capo: 1 }, c: null } };
    expect(
      bestOfBoth(
        { songs: { a: 1, b: { capo: 2 }, c: null } },
        { songs: {} },
        "",
        true,
        base,
      ),
    ).toEqual({ songs: { b: { capo: 2 } } });
  });

  it("counts answers once when both went on from the same hundred", () => {
    const was = "01".repeat(50);
    const tally = (C: string) => ({ tally: { C } });
    expect(
      bestOfBoth(
        tally((was + "11").slice(-100)),
        tally((was + "000").slice(-100)),
        "",
        true,
        tally(was),
      ),
    ).toEqual(tally((was + "11" + "000").slice(-100)));
  });

  it("a Reset on this device stays when another one changed something else", () => {
    const base = { bpm: 80, tally: { fifth: "110", sixth: "01" } };
    expect(
      bestOfBoth(
        { bpm: 90, tally: { fifth: "110", sixth: "011" } },
        { bpm: 80, tally: { octave: "1" } },
        "",
        true,
        base,
      ),
    ).toEqual({ bpm: 90, tally: { octave: "1", sixth: "1" } });
    expect(
      bestOfBoth(
        { bpm: 90, tallies: { note: { C: "1" } } },
        { bpm: 80, tallies: {} },
        "",
        true,
        { bpm: 80, tallies: { note: { C: "1" } } },
      ),
    ).toEqual({ bpm: 90, tallies: { note: {} } });
  });

  it("takes whichever side has data", () => {
    expect(bestOfBoth(null, { best: 1 })).toEqual({ best: 1 });
    expect(bestOfBoth({ best: 1 }, null)).toEqual({ best: 1 });
    expect(bestOfBoth(3, 5)).toBe(5);
    expect(bestOfBoth(["old"], ["new"])).toEqual(["new"]);
  });

  it("keeps the lower Rhythm Reading best: it is milliseconds off the beat", () => {
    const tool = "rhythm-reading";
    expect(bestOfBoth({ best: 20 }, { best: 45 }, tool)).toEqual({ best: 20 });
    expect(bestOfBoth({ best: 40 }, { best: 18 }, tool)).toEqual({ best: 18 });
    expect(bestOfBoth({ best: 40 }, { best: null }, tool)).toEqual({
      best: 40,
    });
  });

  it("keeps the lower best of a copy that says the lowest is best", () => {
    const mine = { best: 18, bestIs: "lowest" };
    expect(bestOfBoth({ best: 40 }, mine, "my-copy-a1b2c3")).toEqual(mine);
    expect(bestOfBoth(mine, { best: 40 }, "community:abc")).toEqual(mine);
  });

  it("keeps the answers of both sides in each of several tallies", () => {
    expect(
      bestOfBoth(
        { tallies: { note: { C4: "110" }, interval: { "3": "1" } } },
        { tallies: { note: { C4: "0", D4: "1" } } },
      ),
    ).toEqual({
      tallies: { note: { C4: "1100", D4: "1" }, interval: { "3": "1" } },
    });
  });

  it("keeps the better record per key in bests, the way the reader compares them", () => {
    const account = {
      bests: {
        "20q": { right: 18, seconds: 40 },
        "race:treble": { perNote: 1.2, stars: 2 },
        shapes: 14,
        "only-account": { right: 3 },
      },
    };
    const device = {
      bests: {
        "20q": { right: 18, seconds: 35 },
        "race:treble": { perNote: 1.6, stars: 1 },
        shapes: 11,
        "only-device": { right: 5 },
      },
    };
    expect(bestOfBoth(account, device)).toEqual({
      bests: {
        "20q": { right: 18, seconds: 35 },
        "race:treble": { perNote: 1.2, stars: 2 },
        shapes: 14,
        "only-account": { right: 3 },
        "only-device": { right: 5 },
      },
    });
  });

  it("keeps both tally histories, the account's first", () => {
    expect(
      bestOfBoth(
        { tally: { "minor 3rd": "110", "perfect 5th": "1" } },
        { tally: { "minor 3rd": "01", "major 6th": "0" } },
      ),
    ).toEqual({
      tally: { "minor 3rd": "11001", "perfect 5th": "1", "major 6th": "0" },
    });
    const long = "1".repeat(100);
    expect(
      (
        bestOfBoth({ tally: { a: long } }, { tally: { a: "00" } }) as {
          tally: { a: string };
        }
      ).tally.a,
    ).toBe(`${"1".repeat(98)}00`);
  });

  it("merges per-mode slots and per-pair records one level at a time", () => {
    const account = {
      tool: "drone",
      slots: {
        tuner: { best: 21, reference: 442 },
        drone: { root: "D" },
      },
      records: { "G|C|60": { best: 40, last: [38, 40] } },
    };
    const device = {
      tool: "tuner",
      slots: { tuner: { best: 9, reference: 440 } },
      records: {
        "G|C|60": { best: 33, last: [33] },
        "D|A|60": { best: 20, last: [20] },
      },
    };
    expect(bestOfBoth(account, device)).toEqual({
      tool: "tuner",
      slots: {
        tuner: { best: 21, reference: 440 },
        drone: { root: "D" },
      },
      records: {
        "G|C|60": { best: 40, last: [33] },
        "D|A|60": { best: 20, last: [20] },
      },
    });
  });
});
