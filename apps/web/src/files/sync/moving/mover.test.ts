// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CloudSide, CloudSides } from "../../storage/location";
import { CloudError } from "../clouds/cloud-service";
import type { FakeDrive } from "../fakes/fake-drive";
import type { ServiceId } from "../../connect/cloud-name";
import {
  expectNoGoodbye,
  expectOnlyTrash,
  pretend,
  type PretendCloud,
} from "./move-harness";
import { MoveRecords, moveDatabase, moveId } from "./move-records";
import { Mover } from "./mover";
import { memoryLocks } from "../sync-locks";

let databases = 0;
let clouds: Record<ServiceId, PretendCloud>;
let ids: Record<ServiceId, string | null>;
let used: ServiceId;
let database: ReturnType<typeof moveDatabase>;
let locks: ReturnType<typeof memoryLocks>;
/** What our server does with "use". */
let useFails: "no" | "before" | "after";
let named: number;
/** Whether the second service is still the one in use. */
let serverSays: "yes" | "no" | "nothing";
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
  serverSays = "yes";
  awake = [];
});
afterEach(() => {
  expectNoGoodbye(clouds["google-drive"], clouds.dropbox);
  vi.restoreAllMocks();
});

/** As drive-files.ts hands them over. */
function sides(): CloudSides {
  const service = other(used);
  const mine = used;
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
    stillInUse: async () => {
      if (serverSays === "nothing") throw new CloudError("offline");
      return serverSays === "yes" && used === mine;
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

  describe("removing the originals", () => {
    /** Copied, in use, and the page opened again. */
    const moved = async () => {
      await (await opened()).start();
      await (await opened()).use();
      from.asked.length = to.asked.length = 0;
      return opened();
    };
    afterEach(() => expectOnlyTrash(from));

    it("is never offered before the other one is in use", async () => {
      const mover = await opened();
      await mover.start();
      await mover.remove();
      expect(mover.going?.status.originals).toBe(0);
      expect(from.tree()).toHaveLength(3);
    });

    it("puts them all in the trash, and says so", async () => {
      const mover = await moved();
      expect(mover.behind?.status.originals).toBe(3);
      await mover.remove();
      expect(mover.cleared).toBe(true);
      expect(mover.behind?.status).toMatchObject({
        state: "removed",
        originals: 0,
        removed: 3,
        stayed: 0,
      });
      expect(from.tree()).toEqual([]);
      expect(to.tree()).toHaveLength(3);
      const after = await opened();
      expect(after.behind?.phase).toBe("done");
      expect(after.cleared).toBe(false);
    });

    it("keeps an original that changed, one whose copy changed or went, and every late file", async () => {
      for (const name of ["D", "E"]) await from.put(`Other/${name}`, name);
      await moved();
      await from.edit("Other/A", "A2");
      await to.edit("Other/B", "B2");
      await to.remove("Other/C");
      // This one has another file in its place with the same bytes: that will do.
      await to.remove("Other/D");
      await to.put("Other/D", "D");
      await from.put("Other/Late", "late");
      const mover = await opened();
      expect(mover.late).toBe(2);
      expect(await mover.copyLate()).toBe(true);
      await mover.remove();
      expect(mover.behind?.status).toMatchObject({ state: "removed" });
      expect(from.tree()).toEqual([
        "Other/A=A2",
        "Other/B=B",
        "Other/C=C",
        "Other/Late=late",
      ]);
      expect(mover.behind?.status).toMatchObject({ removed: 2, stayed: 2 });
    });

    it("stops half way, and the rest is still there to be removed", async () => {
      const mover = await moved();
      let stopped = false;
      mover.onChange(() => {
        if (stopped || mover.behind?.status.removed !== 1) return;
        stopped = true;
        void mover.leave();
      });
      await mover.remove();
      const again = await opened();
      const { originals } = again.behind!.status;
      expect(again.behind?.phase).toBe("removing");
      expect(originals).toBeGreaterThan(0);
      expect(from.tree()).toHaveLength(originals);
      await again.remove();
      expect(from.tree()).toEqual([]);
      expect(to.tree()).toHaveLength(3);
    });

    it.each(Array.from({ length: 12 }, (_, n) => n + 1))(
      "leaves no original half removed when stopped at question %i and then kept",
      async (question) => {
        const mover = await moved();
        let asked = 0;
        let stopping: Promise<void> | null = null;
        from.fake.meanwhile = () => {
          if (++asked === question) stopping = mover.pause();
        };
        await mover.remove();
        await stopping;
        from.fake.meanwhile = null;
        await mover.keepOriginals();
        expect(["A", "B", "C"].map((name) => `Other/${name}=${name}`)).toEqual(
          expect.arrayContaining(from.tree()),
        );
        expect(from.tree()).toHaveLength(3 - mover.behind!.status.removed);
      },
    );

    it("keeps everything when the second one isn't in use any more", async () => {
      const mover = await moved();
      serverSays = "no";
      await mover.remove();
      expect(mover.behind?.status.state).toBe("not-in-use");
      expect(from.tree()).toHaveLength(3);
    });

    it("waits while our server doesn't say which is in use", async () => {
      const mover = await moved();
      serverSays = "nothing";
      let waited = 0;
      mover.onChange(() => {
        if (mover.behind?.status.state === "offline" && ++waited === 3) {
          expect(from.tree()).toHaveLength(3);
          serverSays = "yes";
        }
      });
      await mover.remove();
      expect(waited).toBeGreaterThanOrEqual(3);
      expect(from.tree()).toEqual([]);
    });

    it("keeps what one of the two gives no clear answer about, and tries again when asked", async () => {
      const mover = await moved();
      const refused = Array.from({ length: 3 }, () => ({
        call: "look" as const,
        status: 403,
        reason: "other",
      }));
      to.trouble(...refused);
      await mover.remove();
      expect(from.tree()).toHaveLength(3);
      expect(mover.behind?.status).toMatchObject({
        state: "error",
        originals: 3,
      });
      to.trouble();
      await mover.remove();
      expect(from.tree()).toEqual([]);
    });

    it("counts one whose answer was lost only once", async () => {
      const mover = await moved();
      from.trouble({ call: "trash", after: true });
      await mover.remove();
      expect(mover.behind?.status).toMatchObject({ removed: 3, stayed: 0 });
      expect(from.tree()).toEqual([]);
    });

    it("brings back what changed in the moment it went, even when that answer was lost", async () => {
      const mover = await moved();
      let changed = false;
      from.fake.meanwhile = async () => {
        if (changed || !mover.removing) return;
        const last = from.asked.at(-1)!;
        if (!/^PATCH|delete_v2/.test(last)) return;
        changed = true;
        const place = from.tree()[0]!.split("=")[0]!;
        await from.edit(place, "just now");
      };
      from.trouble({ call: "trash", after: true });
      await mover.remove();
      from.fake.meanwhile = null;
      expect(changed).toBe(true);
      expect(from.tree().map((line) => line.split("=")[1])).toEqual([
        "just now",
      ]);
      expect(mover.behind?.status).toMatchObject({ removed: 2, stayed: 1 });
    });

    it("leaves one they took out of the trash again", async () => {
      const mover = await moved();
      await mover.behind!.enter("removing");
      from.trouble({ call: "look", status: 403, reason: "other" });
      await mover.remove();
      expect(mover.behind?.status).toMatchObject({ originals: 1, removed: 2 });
      from.trouble();
      const again = await opened();
      if (from.id === "google-drive") {
        const fake = from.fake as FakeDrive;
        const node = [...fake.nodes.values()].find((each) => each.trashed)!;
        fake.change(node.id, { trashed: false });
        await again.wake();
        await again.remove();
        expect(from.tree()).toHaveLength(1);
      } else {
        await again.remove();
        expect(from.tree()).toEqual([]);
      }
    });

    it("asks no more after Keep them", async () => {
      const mover = await moved();
      await mover.keepOriginals();
      expect((await opened()).behind?.phase).toBe("done");
      expect(from.tree()).toHaveLength(3);
    });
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
