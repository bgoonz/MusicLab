import { beforeEach, expect, it, vi } from "vitest";
import type { Firestore } from "firebase/firestore";
import type { CommunityRepository } from "../../community/community";
import { newDrill, newRoutine } from "./routines";

/** Just enough of Firestore for the shares: documents by path, and "==" and "in" queries. */
const store = vi.hoisted(() => new Map<string, Record<string, unknown>>());
vi.mock("firebase/firestore", () => {
  type Where = [field: string, op: "==" | "in", value: unknown];
  return {
    collection: (_: unknown, path: string) => ({ path }),
    doc: (from: { path: string }, id: string) => `${from.path}/${id}`,
    setDoc: async (path: string, data: Record<string, unknown>) =>
      void store.set(path, data),
    where: (...filter: Where) => filter,
    query: (_: unknown, ...filters: Where[]) => filters,
    getDocs: async (filters: Where[]) => {
      if (filters.some(([, op, v]) => op === "in" && (v as []).length > 30))
        throw new Error("At most 30 values in one query.");
      return {
        metadata: { fromCache: false },
        docs: [...store.values()]
          .filter((data) =>
            filters.every(([field, op, value]) =>
              op === "in"
                ? (value as unknown[]).includes(data[field])
                : data[field] === value,
            ),
          )
          .map((data) => ({ data: () => data })),
      };
    },
  };
});

import { shareRoutine, sharesOfRoutine } from "./shared-routines";

const db = {} as Firestore;
const from = {
  community: {} as CommunityRepository,
  tools: { get: async () => null, current: async () => null },
};
const teacher = { id: "teacher", name: "Ana", isGuest: false };
const drills = Array.from({ length: 30 }, (_, i) =>
  newDrill({ kind: "template", file: `t${i}` }, `Drill ${i}`),
);
const routine = newRoutine(teacher.id, "Warm-up", drills);
const share = (note: string | undefined, drillId?: string) =>
  shareRoutine(db, from, teacher, routine, note, drillId);
const opens = (id: string) =>
  store.get(`sharedRoutines/${id}`) as { title: string; drills: unknown[] };

beforeEach(() => store.clear());

it("sharing the whole routine after one drill leaves the drill's link as it was", async () => {
  const one = await share("", drills[0]!.id);
  const whole = await share("");
  expect(whole.id).not.toBe(one.id);
  expect(opens(one.id)).toMatchObject({ title: "Drill 0" });
  expect(opens(one.id).drills).toHaveLength(1);
  expect(opens(whole.id).drills).toHaveLength(30);
});

it("sharing the same thing again keeps its link", async () => {
  const one = await share("", drills[0]!.id);
  const whole = await share("");
  expect((await share("Slowly", drills[0]!.id)).id).toBe(one.id);
  expect((await share("Twice")).id).toBe(whole.id);
  expect(store.size).toBe(2);
});

it("a note not given keeps the link's own; an emptied one is taken off", async () => {
  await share("Twice");
  expect((await share(undefined)).note).toBe("Twice");
  expect((await share("")).note).toBe("");
});

it("still finds a drill's link once the drill is out of the routine", async () => {
  const last = await share("", drills.at(-1)!.id);
  const found = await sharesOfRoutine(db, teacher.id, { id: routine.id });
  expect(found.map((s) => s.id)).toEqual([last.id]);
});

it("finds every link made from a full routine, and nobody else's", async () => {
  const last = await share("", drills.at(-1)!.id);
  const whole = await share("");
  store.set("sharedRoutines/x", { ...whole, id: "x", ownerId: "other" });
  const found = await sharesOfRoutine(db, teacher.id, routine);
  expect(found.map((s) => s.id).sort()).toEqual([last.id, whole.id].sort());
});
