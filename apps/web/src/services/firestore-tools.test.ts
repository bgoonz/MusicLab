import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";

/**
 * FirestoreToolRepository against a small in-memory stand-in for the Firestore calls it makes (the
 * emulator needs Java and the Firebase CLI, which these tests don't have).
 */
const store = new Map<string, Record<string, unknown>>();
const DELETE = Symbol("deleteField");
let auto = 0;
const reads = vi.fn();
let beforeCommit = () => {};

type Ref = { path: string; id: string };
type Col = { col: string };
type Query = Col & { order?: { field: string; dir: "asc" | "desc" } };

vi.mock("firebase/firestore", () => {
  const snap = (ref: Ref) => ({
    id: ref.id,
    ref,
    exists: () => store.has(ref.path),
    data: () => structuredClone(store.get(ref.path)),
  });
  const apply = (path: string, fields: Record<string, unknown>) => {
    if (!store.has(path)) throw new Error(`No document to update: ${path}`);
    const next = { ...store.get(path)! };
    for (const [key, value] of Object.entries(fields)) {
      if (value === DELETE) delete next[key];
      else next[key] = value;
    }
    store.set(path, next);
  };
  return {
    collection: (_db: unknown, ...segments: string[]): Col => ({
      col: segments.join("/"),
    }),
    doc: (parent: Col | unknown, ...segments: string[]): Ref => {
      if (parent && typeof parent === "object" && "col" in parent) {
        const id = segments[0] ?? `auto${++auto}`;
        return { path: `${(parent as Col).col}/${id}`, id };
      }
      return { path: segments.join("/"), id: segments.at(-1)! };
    },
    orderBy: (field: string, dir: "asc" | "desc" = "asc") => ({ field, dir }),
    query: (col: Col, order?: Query["order"]): Query => ({ ...col, order }),
    getDoc: async (ref: Ref) => snap(ref),
    getDocs: async (q: Query) => {
      reads(q.col);
      const prefix = `${q.col}/`;
      let docs = [...store.keys()]
        .filter(
          (p) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/"),
        )
        .map((path) => snap({ path, id: path.slice(prefix.length) }));
      if (q.order) {
        const { field, dir } = q.order;
        docs = docs.sort(
          (a, b) =>
            ((a.data()![field] as number) - (b.data()![field] as number)) *
            (dir === "desc" ? -1 : 1),
        );
      }
      return { docs };
    },
    updateDoc: async (ref: Ref, fields: Record<string, unknown>) =>
      apply(ref.path, fields),
    deleteDoc: async (ref: Ref) => {
      store.delete(ref.path);
    },
    setDoc: async (ref: Ref, data: Record<string, unknown>) => {
      store.set(ref.path, structuredClone(data));
    },
    deleteField: () => DELETE,
    serverTimestamp: () => Date.now(),
    runTransaction: async () => {
      throw new Error("not used");
    },
    writeBatch: () => {
      const ops: (() => void)[] = [];
      const written: string[] = [];
      return {
        set: (ref: Ref, data: Record<string, unknown>) => {
          if (ref.path.includes("/versions/")) written.push(ref.path);
          ops.push(() => store.set(ref.path, structuredClone(data)));
        },
        update: (ref: Ref, fields: Record<string, unknown>) => {
          ops.push(() => apply(ref.path, fields));
        },
        delete: (ref: Ref) => {
          ops.push(() => store.delete(ref.path));
        },
        commit: async () => {
          beforeCommit();
          // firestore.rules: a version is written once, and a refused write refuses its whole batch.
          if (written.some((path) => store.has(path)))
            throw Object.assign(new Error("denied"), {
              code: "permission-denied",
            });
          for (const op of ops) op();
        },
      };
    },
  };
});

const { FirestoreToolRepository } = await import("./firestore");
const { listLibrary, remainingDeleted } = await import("./tools");

const tool = (id: string, title = "Drill") =>
  parseToolFile(
    `<script type="application/lab-manifest">{"id":"${id}","version":1,"sdkVersion":"0","title":"${title}","description":"A drill.","category":"Rhythm"}</script><p>${title}</p>`,
  );

const DAY = 86_400_000;

describe("Recently deleted (Firestore)", () => {
  beforeEach(() => store.clear());
  const repo = () => new FirestoreToolRepository({} as never, "uid-1");

  it("uses one collection read for the active tools, deleted count and expiry check", async () => {
    const tools = repo();
    for (const id of ["first", "second", "third"]) {
      await tools.addVersion({ tool: tool(id), label: "v1", kind: "created" });
    }
    await tools.trash("first", 2 * DAY);
    await tools.trash("third", DAY);
    reads.mockClear();
    const { active, deleted } = await listLibrary(tools);
    expect(active.map((t) => t.id)).toEqual(["second"]);
    expect(
      await remainingDeleted(tools, undefined, deleted, 3 * DAY),
    ).toMatchObject([{ id: "first" }, { id: "third" }]);
    expect(reads).toHaveBeenCalledTimes(1);
    expect(reads).toHaveBeenCalledWith("users/uid-1/tools");
  });

  it("rechecks what can be restored after a failed purge", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("expired"),
      label: "v1",
      kind: "created",
    });
    await tools.trash("expired", DAY);
    vi.spyOn(tools, "remove").mockRejectedValueOnce(new Error("offline"));
    expect(
      await remainingDeleted(tools, undefined, undefined, 32 * DAY),
    ).toMatchObject([{ id: "expired" }]);
  });

  it("soft deletes with deletedAt, leaves the version alone, and restores", async () => {
    const tools = repo();
    const { version } = await tools.addVersion({
      tool: tool("drill-1"),
      label: "v1",
      kind: "created",
    });
    await tools.addVersion({
      tool: tool("drill-2"),
      label: "v1",
      kind: "created",
    });
    await tools.trash("drill-1", 5_000);

    expect(store.get("users/uid-1/tools/drill-1")?.deletedAt).toBe(5_000);
    expect(store.has(`users/uid-1/tools/drill-1/versions/${version.id}`)).toBe(
      true,
    );
    expect((await tools.list()).map((t) => t.id)).toEqual(["drill-2"]);
    expect(await tools.get("drill-1")).toBeNull();
    expect(await tools.current("drill-1")).toBeNull();
    expect((await tools.listDeleted()).map((t) => t.id)).toEqual(["drill-1"]);

    await tools.restore("drill-1");
    expect("deletedAt" in store.get("users/uid-1/tools/drill-1")!).toBe(false);
    expect((await tools.list()).map((t) => t.id).sort()).toEqual([
      "drill-1",
      "drill-2",
    ]);
    expect((await tools.current("drill-1"))?.id).toBe(version.id);
  });

  it("keeps a deleted tool deleted when a version is saved to it", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("drill-1"),
      label: "v1",
      kind: "created",
    });
    await tools.trash("drill-1", 5_000);
    await tools.addVersion({
      tool: tool("drill-1", "Changed"),
      label: "v2",
      kind: "changed",
    });
    expect(await tools.get("drill-1", { includeDeleted: true })).toMatchObject({
      deletedAt: 5_000,
      versionCount: 2,
    });
    expect(await tools.list()).toEqual([]);
  });

  it("purges tools deleted 30 or more days ago, with their versions", async () => {
    const tools = repo();
    const now = 90 * DAY;
    await tools.addVersion({
      tool: tool("old-one"),
      label: "v1",
      kind: "created",
    });
    await tools.addVersion({
      tool: tool("new-one"),
      label: "v1",
      kind: "created",
    });
    await tools.trash("old-one", now - 31 * DAY);
    await tools.trash("new-one", now - DAY);
    expect(
      await remainingDeleted(tools, undefined, undefined, now),
    ).toMatchObject([{ id: "new-one" }]);
    expect([...store.keys()].some((p) => p.includes("old-one"))).toBe(false);
    expect((await tools.listDeleted()).map((t) => t.id)).toEqual(["new-one"]);
  });
});

describe("a version saved by more than one device (NewVersion.versionId)", () => {
  beforeEach(() => store.clear());
  const repo = () => new FirestoreToolRepository({} as never, "uid-1");
  const input = {
    versionId: "run-1",
    tool: tool("drone-1"),
    label: "Built: a drone",
    kind: "created",
  } as const;

  it("is there once, and the second save gets what the first one made", async () => {
    const first = await repo().addVersion(input);
    expect(first.version.id).toBe("run-1");
    expect(await repo().addVersion(input)).toEqual(first);
    expect(await repo().versions("drone-1")).toHaveLength(1);
  });

  it("also when the other device saves it in the same moment", async () => {
    beforeCommit = () => {
      beforeCommit = () => {};
      // Theirs lands first, whole; ours is then refused.
      store.set("users/uid-1/tools/drone-1/versions/run-1", {
        id: "run-1",
        toolId: "drone-1",
        number: 1,
        label: "theirs",
      });
      store.set("users/uid-1/tools/drone-1", {
        id: "drone-1",
        versionCount: 1,
      });
    };
    const saved = await repo().addVersion(input);
    expect(saved.version.label).toBe("theirs");
    expect(saved.record.versionCount).toBe(1);
  });

  it("a save refused for another reason still fails", async () => {
    beforeCommit = () => {
      beforeCommit = () => {};
      throw new Error("offline");
    };
    await expect(repo().addVersion(input)).rejects.toThrow("offline");
  });
});
