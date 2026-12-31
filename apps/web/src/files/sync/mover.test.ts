// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CloudSide, CloudSides } from "../storage/location";
import type { ServiceId } from "../connect/cloud-name";
import { expectNoGoodbye, pretend, type PretendCloud } from "./move-harness";
import { MoveRecords, moveDatabase, moveId } from "./move-records";
import { Mover } from "./mover";
import { memoryLocks } from "./sync-locks";

let databases = 0;
let clouds: Record<ServiceId, PretendCloud>;
let ids: Record<ServiceId, string | null>;
let used: ServiceId;
let database: ReturnType<typeof moveDatabase>;
let locks: ReturnType<typeof memoryLocks>;
/** What our server does with "use". */
let useFails: "no" | "before" | "after";
let named: number;
let awake: boolean[];

const other = (service: ServiceId): ServiceId =>
  service === "dropbox" ? "google-drive" : "dropbox";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  clouds = {
    "google-drive": pretend("google-drive"),
    dropbox: pretend("dropbox"),
  };
  ids = { "google-drive": "google-1", dropbox: "dropbox-1" };
  used = "google-drive";
  database = moveDatabase(`mover-${++databases}`);
  locks = memoryLocks();
  useFails = "no";
  named = 0;
  awake = [];
});
afterEach(() => {
  expectNoGoodbye(clouds["google-drive"], clouds.dropbox);
  vi.restoreAllMocks();
});

/** As drive-files.ts hands them over. */
function sides(): CloudSides {
  const service = other(used);
  return {
    account: "ana",
    inUse: { service: used, id: ids[used]! },
    other: { service, id: ids[service] },
    connect: { service, start: async () => {} },
    storage: (side: CloudSide) => clouds[side.service].service(),
    async use(chosen) {
      if (useFails === "before") throw new Error("503");
      used = chosen;
      if (useFails === "after") throw new TypeError("Failed to fetch");
    },
    recheck: async () => {},
    async disconnectOther() {
      ids[service] = null;
      return { cancelled: true };
    },
    named: () => void named++,
    onLeave() {},
  };
}
/** The page is opened, or opened again. */
async function opened(): Promise<Mover> {
  const mover = new Mover(sides(), {
    locks,
    database,
    wait: async () => {},
    awake: { set: (on) => void awake.push(on) },
  });
  await mover.open();
  return mover;
}
const records = (from: ServiceId) =>
  new MoveRecords(moveId(ids[from]!, ids[other(from)]!), database);

describe.each(["google-drive", "dropbox"] as const)("from %s", (first) => {
  const second = other(first);
  let from: PretendCloud;
  let to: PretendCloud;
  beforeEach(async () => {
    used = first;
    from = clouds[first];
    to = clouds[second];
    for (const name of ["A", "B", "C"]) await from.put(`Other/${name}`, name);
  });

  it("asks nobody anything until the button is pressed", async () => {
    const mover = await opened();
    expect(from.asked).toEqual([]);
    expect(to.asked).toEqual([]);
    expect(mover).toMatchObject({ going: null, behind: null, late: 0 });
    mover.ask();
    await vi.waitFor(() =>
      expect(mover.amount).toEqual({ files: 3, bytes: 3 }),
    );
    expect(to.asked).toEqual([]);
  });

  it("copies, keeps the screen on for it, and takes along what was saved before Use", async () => {
    const mover = await opened();
    await mover.start();
    expect(mover.going?.phase).toBe("copied");
    expect(awake).toEqual([true, false]);
    expect(named).toBeGreaterThan(0);
    await from.put("Other/D", "D");
    await from.edit("Other/A", "A2");
    expect(await mover.use()).toBe(true);
    expect(used).toBe(second);
    expect(to.tree()).toEqual([
      "Other/A=A2",
      "Other/B=B",
      "Other/C=C",
      "Other/D=D",
    ]);
    const after = await opened();
    expect(after.behind?.phase).toBe("used");
    expect(after.late).toBe(0);
  });

  it("stays where it was when our server says no", async () => {
    const mover = await opened();
    await mover.start();
    useFails = "before";
    expect(await mover.use()).toBe(false);
    expect(mover.failed).toBe(true);
    expect((await opened()).going?.phase).toBe("copied");
  });

  it("finds out that it is in use when only the answer was lost", async () => {
    const mover = await opened();
    await mover.start();
    useFails = "after";
    await mover.use();
    const after = await opened();
    expect(after.going).toBeNull();
    expect(after.behind?.phase).toBe("used");
  });

  it("goes on after the page was closed, and stops for good when asked", async () => {
    const mover = await opened();
    let copies = 0;
    mover.onChange(() => {
      const { done } = mover.going?.status ?? { done: 0 };
      if (done === 1 && copies++ === 0) void mover.leave();
    });
    await mover.start();
    const again = await opened();
    expect(again.going?.phase).toBe("copying");
    expect(again.running).toBe(false);
    expect(again.going?.status.done).toBeLessThan(3);
    await again.goOn();
    expect(again.going?.phase).toBe("copied");
    await again.stop();
    expect(again.going).toBeNull();
    expect((await opened()).going).toBeNull();
    expect(to.tree()).toHaveLength(3);
  });

  it("offers late files, and copies only those", async () => {
    const mover = await opened();
    await mover.start();
    await mover.use();
    await from.put("Other/Late", "late");
    await to.remove("Other/B");
    const after = await opened();
    expect(after.late).toBe(1);
    expect(await after.copyLate()).toBe(true);
    expect(after.late).toBe(0);
    expect(to.tree()).toEqual(["Other/A=A", "Other/C=C", "Other/Late=late"]);
  });

  it("moves back, and what was moved the first time is behind it", async () => {
    await (await opened()).start();
    const mover = await opened();
    await mover.use();
    await to.put("Other/New", "new");
    const back = await opened();
    await back.start();
    expect(back.going?.phase).toBe("copied");
    expect(await back.use()).toBe(true);
    expect(used).toBe(first);
    expect(from.tree()).toEqual([
      "Other/A=A",
      "Other/B=B",
      "Other/C=C",
      "Other/New=new",
    ]);
    expect(await records(first).all()).toEqual([]);
    // And once more.
    const third = await opened();
    expect(third.going).toBeNull();
    await third.start();
    expect(third.going?.phase).toBe("copied");
    expect(to.tree()).toHaveLength(4);
  });

  it("says that the other one was disconnected half way, and starts afresh with another account", async () => {
    const mover = await opened();
    await mover.start();
    ids[second] = null;
    const cut = await opened();
    expect(cut).toMatchObject({ lost: true });
    expect(cut.going?.status.done).toBe(3);
    ids[second] = "another-1";
    clouds[second] = pretend(second);
    const fresh = await opened();
    expect(fresh.going).toBeNull();
    await fresh.start();
    expect(clouds[second].tree()).toHaveLength(3);
    expect(await MoveRecords.of("ana", database)).toHaveLength(1);
  });

  it("says that another tab is copying, and leaves it to that one", async () => {
    const mover = await opened();
    await mover.start();
    await records(first).write({
      info: { ...(await records(first).info())!, phase: "copying" },
    });
    let end = () => {};
    void locks.hold(
      "practice-lab-files-move",
      () => new Promise<void>((resolve) => (end = resolve)),
    );
    const tab = await opened();
    expect(tab.elsewhere).toBe(true);
    await tab.leave();
    end();
    expect((await opened()).elsewhere).toBe(false);
  });

  it("does nothing more once they signed out", async () => {
    const mover = await opened();
    await mover.leave();
    await mover.start();
    await mover.retry();
    expect(to.tree()).toEqual([]);
    expect(mover.over).toBe(true);
  });
});
