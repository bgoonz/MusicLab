// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BIGGEST_BYTES, CloudMove } from "./cloud-move";
import type { CloudFile } from "../clouds/cloud-service";
import { FakeDrive } from "../fakes/fake-drive";
import {
  expectNoGoodbye,
  expectOnlyTrash,
  expectSafe,
  moving,
  pretend,
  type PretendCloud,
} from "./move-harness";
import { isCopied } from "./move-records";
import { random } from "../sync-harness";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const uploads = ({ asked }: PretendCloud) =>
  asked.filter((call) => /\/upload/.test(call)).length;

describe.each([
  ["google-drive", "dropbox"],
  ["dropbox", "google-drive"],
] as const)("moving from %s to %s", (a, b) => {
  let from: PretendCloud;
  let to: PretendCloud;
  let trip: ReturnType<typeof moving>;
  beforeEach(() => {
    from = pretend(a);
    to = pretend(b);
    trip = moving(from, to);
  });
  const start = async (move: CloudMove = trip.move) => {
    await move.enter("copying");
    await move.run();
    return move.status;
  };

  it("copies every file with its folder and date, checks each, and takes nothing away", async () => {
    await from.put("Recordings/Looper/Take.m4a", "take", 1_700_000_000_000);
    await from.put("Sheet music/Étude.pdf", "score");
    await from.put("Other/Empty.txt", "");
    const before = from.tree();
    await trip.move.look();
    expect(trip.move.status).toMatchObject({ files: 3, bytes: 9, done: 0 });
    expect(await start()).toMatchObject({
      state: "copied",
      files: 3,
      done: 3,
      doneBytes: 9,
      renamed: 0,
      failed: [],
    });
    expect(to.tree()).toEqual(before);
    expect(from.tree()).toEqual(before);
    expect((await to.file("Recordings/Looper/Take.m4a")).modified).toBe(
      1_700_000_000_000,
    );
    expect(trip.move.phase).toBe("copied");
    expectSafe(from, to);
  });

  it("sends nothing for the same bytes at the same place, and gives other bytes a new name", async () => {
    await from.put("Other/Same.txt", "same");
    await from.put("Other/Take.txt", "mine");
    await to.put("Other/Same.txt", "same");
    await to.put("Other/Take.txt", "theirs");
    expect(await start()).toMatchObject({ done: 2, renamed: 1 });
    expect(to.tree()).toEqual([
      "Other/Same.txt=same",
      "Other/Take (2).txt=mine",
      "Other/Take.txt=theirs",
    ]);
    expect(uploads(to)).toBe(1);
  });

  it("makes no doubles when it starts afresh, also of the ones with a new name", async () => {
    await from.put("Other/A.txt", "a");
    await from.put("Other/Take.txt", "mine");
    await to.put("Other/Take.txt", "theirs");
    await start();
    const once = to.tree();
    const second = moving(from, to);
    expect(await start(second.move)).toMatchObject({ done: 2, renamed: 1 });
    expect(to.tree()).toEqual(once);
    expect(uploads(to)).toBe(2);
  });

  it("copies the new version of a file that changed, over a copy nobody touched", async () => {
    await from.put("Other/A.txt", "one");
    await start();
    await from.edit("Other/A.txt", "two!");
    expect(await start()).toMatchObject({ state: "copied", done: 1 });
    expect(to.tree()).toEqual(["Other/A.txt=two!"]);
  });

  it("leaves a copy they changed alone, and puts the new version beside it", async () => {
    await from.put("Other/A.txt", "one");
    await start();
    await to.edit("Other/A.txt", "theirs");
    await from.edit("Other/A.txt", "two!");
    await start();
    expect(to.tree()).toEqual(["Other/A (2).txt=two!", "Other/A.txt=theirs"]);
  });

  it("takes along what is new, changed, renamed and deleted while it copies", async () => {
    for (const name of ["A", "B", "C", "D"])
      await from.put(`Other/${name}.txt`, name.toLowerCase().repeat(3));
    let calls = 0;
    to.fake.meanwhile = async (call) => {
      if (!/upload/.test(call) || ++calls !== 4) return;
      to.fake.meanwhile = null;
      await from.put("Other/New.txt", "new");
      await from.edit("Other/A.txt", "edited");
      await from.rename("Other/B.txt", "Recordings/B2.txt");
      await from.remove("Other/C.txt");
    };
    expect(await start()).toMatchObject({ state: "copied", done: 4 });
    expect(to.tree()).toEqual([
      "Other/A.txt=edited",
      "Other/D.txt=ddd",
      "Other/New.txt=new",
      "Recordings/B2.txt=bbb",
    ]);
    expectSafe(from, to);
  });

  it("follows no rename or delete for a file that was there already, or that they moved", async () => {
    await from.put("Other/There.txt", "there");
    await from.put("Other/Moved.txt", "moved");
    await to.put("Other/There.txt", "there");
    await start();
    await to.rename("Other/Moved.txt", "Notes/Mine.txt");
    await from.remove("Other/There.txt");
    await from.rename("Other/Moved.txt", "Other/Elsewhere.txt");
    await start();
    expect(to.tree()).toEqual([
      "Notes/Mine.txt=moved",
      "Other/There.txt=there",
    ]);
    await from.remove("Other/Elsewhere.txt");
    await start();
    expect(to.tree()).toContain("Notes/Mine.txt=moved");
  });

  it("doesn't follow many deletes at once", async () => {
    for (let n = 0; n < 4; n++) await from.put(`Other/${n}.txt`, `file ${n}`);
    await start();
    for (let n = 0; n < 3; n++) await from.remove(`Other/${n}.txt`);
    expect(await start()).toMatchObject({ files: 1, done: 1 });
    expect(to.tree()).toHaveLength(4);
  });

  it("copies a file again whose copy was deleted before the change-over, and not after it", async () => {
    await from.put("Other/A.txt", "a");
    await start();
    await to.remove("Other/A.txt");
    await start();
    expect(to.tree()).toEqual(["Other/A.txt=a"]);
    await trip.move.enter("used");
    await to.remove("Other/A.txt");
    await trip.move.run();
    expect(to.tree()).toEqual([]);
  });

  it("goes on where it was after the page was closed", async () => {
    for (let n = 0; n < 6; n++) await from.put(`Other/${n}.txt`, `file ${n}`);
    let sent = 0;
    to.fake.meanwhile = (call) => {
      if (/upload/.test(call) && ++sent === 4) void trip.move.pause();
    };
    expect(await start()).toMatchObject({ state: "paused", files: 6, done: 3 });
    to.fake.meanwhile = null;
    const next = trip.again();
    await next.open();
    expect(next.phase).toBe("copying");
    expect(next.status).toMatchObject({ state: "idle", files: 6, done: 3 });
    const before = uploads(to);
    await next.run();
    expect(next.status).toMatchObject({ state: "copied", done: 6 });
    expect(uploads(to) - before).toBe(3);
    expect(to.tree()).toEqual(from.tree());
  });

  it("goes on by itself after being offline, and waits as long as the service says", async () => {
    await from.put("Other/A.txt", "a");
    const states: string[] = [];
    trip.move.onStatus(() => states.push(trip.move.status.state));
    to.fake.offline = true;
    trip.state.waiting = () => {
      if (trip.waits.length > 2) to.fake.offline = false;
    };
    expect(await start()).toMatchObject({ state: "copied", done: 1 });
    expect(states).toContain("offline");
    expect(trip.waits).toEqual([2_000, 4_000, 8_000]);

    trip.waits.length = 0;
    await from.put("Other/B.txt", "b");
    const service = to.fake.fetch;
    let limited = false;
    Object.assign(to.fake, {
      fetch: (input: string, init: RequestInit) => {
        if (limited || !/upload/.test(input)) return service(input, init);
        limited = true;
        return Promise.resolve(
          new Response("{}", { status: 429, headers: { "Retry-After": "90" } }),
        );
      },
    });
    expect(await start()).toMatchObject({ state: "copied", done: 2 });
    expect(trip.waits).toEqual([90_000]);
  });

  it("stops when there is no room, with the small files across, and goes on when there is", async () => {
    await from.put("Other/Big.txt", "b".repeat(50));
    await from.put("Other/Small.txt", "s");
    to.fake.capacity = 20;
    expect(await start()).toMatchObject({
      state: "full",
      side: "to",
      files: 2,
      done: 1,
      failed: [],
    });
    expect(to.tree()).toEqual(["Other/Small.txt=s"]);
    expect(trip.move.phase).toBe("copying");
    to.fake.capacity = Infinity;
    await trip.move.run();
    expect(trip.move.status).toMatchObject({ state: "copied", done: 2 });
  });

  it("says which permission ended", async () => {
    await from.put("Other/A.txt", "a");
    to.fake.tokens = new Set();
    expect(await start()).toMatchObject({ state: "signed-out", side: "to" });
    to.fake.tokens = new Set(["token"]);
    from.fake.tokens = new Set();
    expect(await start()).toMatchObject({ state: "signed-out", side: "from" });
  });

  it("lists a file the second service keeps refusing, copies the rest, and tries it again when asked", async () => {
    await from.put("Other/A.txt", "a");
    await from.put("Other/Longer.txt", "longer");
    to.trouble(
      { call: "create", status: 500, reason: "other" },
      { call: "create", status: 500, reason: "other" },
    );
    // Both refusals are for the first file only if the other isn't sent in between, so one of each.
    expect(await start()).toMatchObject({ state: "copied" });
    expect(trip.move.status.done).toBe(2);

    await from.put("Other/Bad.txt", "bad");
    to.trouble(
      { call: "create", status: 500, reason: "other" },
      { call: "create", status: 500, reason: "other" },
    );
    expect(await start()).toMatchObject({
      state: "copied",
      files: 3,
      done: 2,
      failed: [
        { name: "Bad.txt", path: ["Other"], size: 3, problem: "refused" },
      ],
    });
    await trip.move.forgive();
    expect(await start()).toMatchObject({ done: 3, failed: [] });
  });

  it("finds an upload whose answer got lost instead of making a second file", async () => {
    await from.put("Other/A.txt", "a");
    to.trouble({ call: "create", after: true });
    expect(await start()).toMatchObject({ state: "copied", done: 1 });
    expect(to.tree()).toEqual(["Other/A.txt=a"]);
    expect(uploads(to)).toBe(1);
    // The same for new bytes.
    await from.edit("Other/A.txt", "two");
    to.trouble({ call: "update", after: true });
    await start();
    expect(to.tree()).toEqual(["Other/A.txt=two"]);
    expect(uploads(to)).toBe(2);
  });

  it("puts a copy with other bytes in the trash, and tries once more", async () => {
    await from.put("Other/A.txt", "a");
    let bad = 1;
    const { again } = trip;
    const real = to.service;
    to.service = () => {
      const service = real();
      const create = service.create.bind(service);
      service.create = async (token, upload) => {
        const made = await create(token, upload);
        if (bad-- <= 0) return made;
        const file = await to.edit("Other/A.txt", "broken");
        return { ...made, file };
      };
      return service;
    };
    expect(await start(again())).toMatchObject({ state: "copied", done: 1 });
    expect(to.tree()).toEqual(["Other/A.txt=a"]);

    bad = 9;
    const other = moving(from, to);
    await to.remove("Other/A.txt");
    expect(await start(other.move)).toMatchObject({
      state: "copied",
      done: 0,
      failed: [{ name: "A.txt", problem: "unverified" }],
    });
    expect(to.tree()).toEqual([]);
    expect(from.tree()).toEqual(["Other/A.txt=a"]);
    expectNoGoodbye(from, to);
  });

  it("leaves what they wrote over a new copy while its checksum was waited for", async () => {
    await from.put("Other/A.txt", "a");
    const real = to.service;
    to.service = () => {
      const service = real();
      const create = service.create.bind(service);
      service.create = async (token, upload) => {
        const made = await create(token, upload);
        return { ...made, file: { ...made.file, hash: null } };
      };
      return service;
    };
    trip.state.waiting = async () => {
      trip.state.waiting = null;
      await to.edit("Other/A.txt", "theirs");
    };
    expect(await start(trip.again())).toMatchObject({
      state: "copied",
      done: 1,
    });
    expect(to.tree()).toEqual(["Other/A (2).txt=a", "Other/A.txt=theirs"]);
  });

  it("doesn't count a download that isn't the original's bytes, or has no checksum", async () => {
    await from.put("Other/A.txt", "aaaa");
    const real = from.service;
    let hash: string | null | undefined;
    from.service = () => {
      const service = real();
      const { read, look } = service;
      service.read = async (file, signal) =>
        hash === null ? read.call(service, file, signal) : new Blob(["bbbb"]);
      service.look = async (id, signal) => {
        const file = (await look.call(service, id, signal)) as CloudFile;
        return hash === null ? { ...file, hash } : file;
      };
      return service;
    };
    for (hash of [undefined, null])
      expect(await start(moving(from, to).move)).toMatchObject({
        done: 0,
        failed: [{ problem: "unverified" }],
      });
    expect(to.tree()).toEqual([]);
  });

  it("leaves out files too big for a browser, and lists them", async () => {
    await from.put("Other/A.txt", "a");
    await from.put("Other/Big.wav", "big");
    const real = from.service;
    from.service = () => {
      const service = real();
      const changes = service.changes.bind(service);
      service.changes = async (cursor, signal) => {
        const page = await changes(cursor, signal);
        for (const change of page.changes)
          if (change.type === "file" && change.file.name === "Big.wav")
            change.file.size = BIGGEST_BYTES + 1;
        return page;
      };
      return service;
    };
    const move = trip.again();
    expect(await start(move)).toMatchObject({
      state: "copied",
      files: 2,
      done: 1,
      failed: [{ name: "Big.wav", problem: "large" }],
    });
    await move.forgive();
    expect(move.status.failed).toHaveLength(1);
  });

  it("lets one tab copy at a time", async () => {
    await from.put("Other/A.txt", "a");
    await trip.move.enter("copying");
    let free = () => {};
    const held = new Promise<void>((resolve) => (free = resolve));
    from.fake.meanwhile = () => held;
    const first = trip.move.run();
    const second = trip.again();
    await second.run();
    expect(second.status.state).toBe("elsewhere");
    free();
    await first;
    expect(trip.move.status.state).toBe("copied");
  });

  it("keeps no names after signing out, and goes on after signing in", async () => {
    await from.put("Other/Secret.txt", "one");
    await from.put("Other/Hidden longer.txt", "longer");
    to.fake.capacity = 4;
    await start();
    await trip.records.rest();
    expect(JSON.stringify(await trip.records.all())).not.toMatch(
      /Secret|Hidden/,
    );
    expect(JSON.stringify(await trip.records.info())).not.toMatch(
      /Secret|Hidden/,
    );
    to.fake.capacity = Infinity;
    const next = trip.again();
    await next.open();
    expect(next.status).toMatchObject({ files: 2, done: 1 });
    const before = uploads(to);
    await next.run();
    expect(next.status).toMatchObject({ state: "copied", done: 2 });
    expect(uploads(to) - before).toBe(1);
    expect(to.tree()).toEqual(from.tree());
    await trip.records.clear();
    expect(await trip.records.all()).toEqual([]);
    expect(await trip.records.info()).toBeUndefined();
  });

  it("counts and copies files that came late, but not what the second one has already", async () => {
    await from.put("Other/A.txt", "a");
    await start();
    await trip.move.enter("used");
    expect(await trip.move.late()).toBe(0);
    await from.put("Other/Late.txt", "late");
    await from.put("Other/Both.txt", "both");
    await to.put("Other/Both.txt", "both");
    expect(await trip.move.late()).toBe(1);
    expect(trip.move.status).toMatchObject({ files: 1, done: 0 });
    await trip.move.run();
    expect(trip.move.status).toMatchObject({
      state: "copied",
      files: 1,
      done: 1,
    });
    expect(trip.move.phase).toBe("used");
    expect(await trip.move.late()).toBe(0);
    expect(to.tree()).toEqual([
      "Other/A.txt=a",
      "Other/Both.txt=both",
      "Other/Late.txt=late",
    ]);
  });

  it.each(Array.from({ length: 25 }, (_, n) => n + 1))(
    "loses nothing when it stops anywhere and both ends change (%i)",
    async (seed) => {
      const pick = random(seed * 7_919);
      let count = 0;
      /** What the musician wrote at each end and didn't replace or delete there. */
      const alive = { from: new Set<string>(), to: new Set<string>() };
      /** Copies the musician wrote over: those are theirs now, and the original stays. */
      const replaced = new Set<string>();
      const names = ["A", "B", "C"].map((name) => `${name}.txt`);
      const folders = ["Other", "Recordings/Looper"];
      const textOf = (line: string) => line.slice(line.indexOf("=") + 1);
      const act = async (side: "from" | "to") => {
        const cloud = side === "from" ? from : to;
        const place = `${folders[pick(2)]}/${names[pick(3)]}`;
        const lines = cloud.tree();
        const line = lines[pick(Math.max(1, lines.length))];
        const value = `bytes ${++count}${"x".repeat(pick(5))}`;
        const there = line?.slice(0, line.indexOf("="));
        const action = pick(6);
        // A file they saved and a copy may get one name in Drive at the same moment: which of the two is meant isn't clear.
        if (lines.filter((item) => item.startsWith(`${there}=`)).length > 1)
          return;
        // What goes wrong is for the move, not for the musician.
        const { faults } = cloud.fake;
        cloud.fake.faults = [];
        try {
          if (action <= 1 || !there) {
            // My files gives a new file a free name.
            if (lines.some((item) => item.startsWith(`${place}=`))) return;
            await cloud.put(place, value);
            alive[side].add(value);
          } else if (action <= 3) {
            await cloud.edit(there, value);
            alive[side].delete(textOf(line!));
            alive[side].add(value);
            if (side === "to") replaced.add(textOf(line!));
          } else if (action === 4) {
            // Two of one name in Drive have a test of their own: here it must be clear which is which.
            if (lines.some((item) => item.startsWith(`${place}=`))) return;
            await cloud.rename(there, place);
          } else {
            await cloud.remove(there);
            alive[side].delete(textOf(line!));
          }
        } catch {
          // That name is taken.
        } finally {
          (cloud.fake as { faults: unknown[] }).faults = faults;
        }
      };
      for (let n = 0; n < 5; n++) await act("from");
      await act("to");
      let move = trip.move;
      await move.enter("copying");
      for (let go = 0; go < 6; go++) {
        let until = 3 + pick(60);
        let busy = false;
        const meanwhile = async () => {
          if (busy) return;
          busy = true;
          if (pick(12) === 0) await act(pick(3) ? "from" : "to");
          if (pick(25) === 0)
            (pick(2) ? from : to).trouble({
              call: (["create", "read", "look", "update"] as const)[pick(4)]!,
              after: pick(2) === 0,
              ...(pick(2) ? { status: 500, reason: "other" } : {}),
            });
          if (--until === 0) void move.pause();
          busy = false;
        };
        from.fake.meanwhile = to.fake.meanwhile = meanwhile;
        await move.run();
        // Closed and opened again.
        if (pick(2)) move = trip.again();
      }
      from.fake.meanwhile = to.fake.meanwhile = null;
      from.trouble();
      to.trouble();
      await move.enter("copying");
      await move.forgive();
      await move.run();
      expect(move.status).toMatchObject({ state: "copied", failed: [] });
      expect(move.status.done).toBe(move.status.files);
      const here = from.tree().map(textOf);
      const there = to.tree().map(textOf);
      for (const value of alive.from) {
        expect(here).toContain(value);
        if (!replaced.has(value)) expect(there).toContain(value);
      }
      for (const value of alive.to) expect(there).toContain(value);
      expect((await trip.records.all()).every(isCopied)).toBe(true);
      expectSafe(from, to);
    },
  );
});

describe.each([
  ["google-drive", "dropbox"],
  ["dropbox", "google-drive"],
] as const)("removing from %s after moving to %s", (a, b) => {
  it.each(Array.from({ length: 25 }, (_, n) => n + 1))(
    "never takes the last copy of anything, whatever happens meanwhile (%i)",
    async (seed) => {
      const pick = random(seed * 9_973);
      const from = pretend(a);
      const to = pretend(b);
      const trip = moving(from, to);
      const alive = new Set<string>();
      let count = 0;
      /** One thing at a time by the musician: never an edit in the middle of another. */
      let busy = false;
      const textOf = (line: string) => line.slice(line.indexOf("=") + 1);
      for (let n = 0; n < 6; n++) {
        const value = `bytes ${++count}`;
        await from.put(`Other/${n}.txt`, value);
        alive.add(value);
      }
      let move = trip.move;
      await move.enter("copying");
      await move.run();
      await move.enter("used");
      const act = async (during = false) => {
        const cloud = pick(2) ? from : to;
        /** Written over or deleted by them: gone by their own hand, unless the original has it still. */
        const lose = (value: string) => {
          // In the very moment between the last check and the trash nobody can tell.
          if (during || !from.tree().map(textOf).includes(value))
            alive.delete(value);
        };
        const { faults } = cloud.fake;
        cloud.fake.faults = [];
        const lines = cloud.tree();
        const line = lines[pick(Math.max(1, lines.length))];
        const place = line?.slice(0, line.indexOf("="));
        const value = `bytes ${++count}`;
        try {
          if (!place || pick(4) === 0) {
            await cloud.put(`Other/new ${count}.txt`, value);
            alive.add(value);
          } else if (pick(3)) {
            await cloud.edit(place, value);
            alive.add(value);
            lose(textOf(line!));
          } else {
            await cloud.remove(place);
            lose(textOf(line!));
          }
        } catch {
          // It went to the trash in that moment.
        } finally {
          (cloud.fake as { faults: unknown[] }).faults = faults;
        }
      };
      for (let n = pick(3); n > 0; n--) await act();
      for (let go = 0; go < 5; go++) {
        let until = 2 + pick(25);
        from.fake.meanwhile = to.fake.meanwhile = async () => {
          if (busy) return;
          busy = true;
          if (pick(10) === 0) await act(true);
          if (pick(12) === 0)
            (pick(3) ? from : to).trouble({
              call: (["look", "trash"] as const)[pick(2)]!,
              after: pick(2) === 0,
              ...(pick(2) ? { status: 500, reason: "other" } : {}),
            });
          if (--until === 0) void move.pause();
          busy = false;
        };
        busy = true;
        if (pick(3) === 0) await act();
        busy = false;
        if (pick(3) === 0) await move.late();
        await move.remove(async () => true);
        if (pick(2)) move = trip.again();
      }
      from.fake.meanwhile = to.fake.meanwhile = null;
      from.trouble();
      to.trouble();
      await move.remove(async () => true);
      expect(move.status).toMatchObject({ state: "removed", originals: 0 });
      const everywhere = [...from.tree(), ...to.tree()].map(textOf);
      for (const value of alive) expect(everywhere).toContain(value);
      expectOnlyTrash(from);
      expectNoGoodbye(from, to);
    },
  );
});

describe("names one of the two doesn't take", () => {
  it("gives names that differ only in case, twins and unsafe names a place of their own in Dropbox", async () => {
    const from = pretend("google-drive");
    const to = pretend("dropbox");
    await from.put("Other/Take.txt", "one");
    await from.put("Other/take.txt", "two");
    const twin = await from.put("Other/Twin.txt", "three");
    const other = await from.put("Other/Twin b.txt", "four");
    (from.fake as FakeDrive).change(other.id, { name: twin.name });
    const odd = await from.put("Other/x.mid", "five");
    (from.fake as FakeDrive).change(odd.id, { name: "a/b?.mid" });
    const { move } = moving(from, to);
    await move.enter("copying");
    await move.run();
    expect(move.status).toMatchObject({ done: 5, renamed: 2, failed: [] });
    expect(
      to
        .tree()
        .map((line) => line.split("=")[0]!.toLowerCase())
        .sort(),
    ).toEqual([
      "other/a b.mid",
      "other/take (2).txt",
      "other/take.txt",
      "other/twin (2).txt",
      "other/twin.txt",
    ]);
    expect(
      to
        .tree()
        .map((line) => line.split("=")[1])
        .sort(),
    ).toEqual(["five", "four", "one", "three", "two"]);
  });

  it("goes on with a big upload that was cut off", async () => {
    const from = pretend("dropbox");
    const to = pretend("google-drive");
    const size = 6 * 1024 * 1024;
    await from.put("Recordings/Long.m4a", new Blob(["l".repeat(size)]));
    (to.fake as FakeDrive).faults = [
      { method: "PUT", at: "upload_id", bytes: 5_000_000 },
    ];
    const { move } = moving(from, to);
    await move.enter("copying");
    await move.run();
    expect(move.status).toMatchObject({ state: "copied", done: 1 });
    expect(to.asked.filter((call) => /^POST \/upload/.test(call))).toHaveLength(
      1,
    );
  });
});
