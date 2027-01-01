import type { Firestore } from "firebase/firestore";
import { describe, expect, it, vi } from "vitest";
import type {
  CommunityRepository,
  PublishedTool,
} from "../../community/community";
import { publishedId } from "../../community/community";
import type { ToolRepository } from "../../tools/tools";
import { newDrill, type RoutineRecord } from "./routines";
import {
  importShared,
  NothingToAddError,
  listRecaps,
  recapFrom,
  sharesOfRoutine,
  copyOf,
  olderPublished,
  sharingStopped,
  stopSharing,
  toRecap,
  toSharedDrills,
  unshareAll,
  unshareRoutine,
  UnpublishedToolsError,
  type SharedRoutine,
  type ShareStore,
} from "./shared-routines";

const getDoc = vi.hoisted(() => vi.fn());
const getDocs = vi.hoisted(() => vi.fn());
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<typeof import("firebase/firestore")>()),
  collection: () => ({}),
  doc: () => ({}),
  getDoc,
  getDocs,
  query: () => ({}),
}));

it("no links on this device and no answer from the account isn't the same as never shared", async () => {
  const answer = (fromCache: boolean) => ({
    empty: true,
    docs: [],
    metadata: { fromCache },
  });
  getDocs.mockResolvedValueOnce(answer(false));
  expect(await sharesOfRoutine({} as never, "me", { id: "r1" })).toEqual([]);
  getDocs.mockResolvedValueOnce(answer(true));
  await expect(
    sharesOfRoutine({} as never, "me", { id: "r1" }),
  ).rejects.toMatchObject({ code: "unavailable" });
});

it("adding a teacher's routine again after a failure doesn't copy its tools twice", async () => {
  const shared = {
    id: "s1",
    ownerName: "Ana",
    title: "Warm-up",
    drills: ["a", "b"].map((id) => ({
      source: { kind: "community", publishedId: id },
      title: id,
      minutes: 5,
      settings: null,
      goal: "",
    })),
  } as unknown as SharedRoutine;
  let connected = false;
  const addVersion = vi.fn(async () => ({
    record: { id: `copy-${addVersion.mock.calls.length}` },
  }));
  const deps = {
    userId: "me",
    tools: { addVersion } as never,
    community: {
      get: async (id: string) => {
        if (id === "b" && !connected) throw new Error("no connection");
        return { id, tool: { manifest: { id, title: id } } };
      },
    } as unknown as CommunityRepository,
    routines: { save: async (r: never) => r },
    copies: new Map<string, string>(),
  };
  await expect(importShared(shared, deps)).rejects.toThrow("no connection");
  connected = true;
  const routine = await importShared(shared, deps);
  expect(addVersion).toHaveBeenCalledTimes(2);
  expect(routine.drills.map((d) => d.source)).toEqual([
    { kind: "tool", id: "copy-1" },
    { kind: "tool", id: "copy-2" },
  ]);
});

it("a routine whose tools are all unpublished isn't added empty", async () => {
  const save = vi.fn(async (r: RoutineRecord) => r);
  const leftOut = vi.fn();
  const community = (tool: string) => ({
    title: tool,
    minutes: 5,
    source: { kind: "community", publishedId: tool },
  });
  const add = (drills: unknown[]) =>
    importShared(
      { id: "s", title: "Warm-up", ownerName: "Ana", drills } as never,
      {
        userId: "me",
        tools: {} as never,
        community: { get: async () => null } as never,
        routines: { save },
        leftOut,
      },
    );
  await expect(add([community("One"), community("Two")])).rejects.toThrow(
    NothingToAddError,
  );
  expect(leftOut.mock.calls).toEqual([["One"], ["Two"]]);
  expect(save).not.toHaveBeenCalled();
  const template = { kind: "template", file: "looper" };
  await add([
    community("One"),
    { title: "Loop", minutes: 5, source: template },
  ]);
  expect(save.mock.calls[0]![0].drills).toHaveLength(1);
});

it("only an answer that the share is gone means the teacher stopped sharing", async () => {
  getDoc.mockResolvedValueOnce({ exists: () => false });
  expect(await sharingStopped({} as never, "s")).toBe(true);
  getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({}) });
  expect(await sharingStopped({} as never, "s")).toBe(false);
  getDoc.mockRejectedValueOnce(new Error("client is offline"));
  expect(await sharingStopped({} as never, "s")).toBe(false);
});

/** A ShareStore in memory; `denied` recaps are ones the rules don't let the teacher delete. */
function fakeShares(
  shares: {
    id: string;
    ownerId: string;
    routineId: string;
    recaps: string[];
  }[],
  denied: string[] = [],
) {
  const log: string[] = [];
  const store: ShareStore = {
    async sharesOf(ownerId) {
      return shares
        .filter((s) => s.ownerId === ownerId)
        .map(({ id, routineId }) => ({ id, routineId }));
    },
    async recapIds(shareId) {
      return [...(shares.find((s) => s.id === shareId)?.recaps ?? [])];
    },
    async deleteRecaps(shareId, recapIds) {
      if (recapIds.some((id) => denied.includes(id)))
        throw Object.assign(new Error("Missing or insufficient permissions."), {
          code: "permission-denied",
        });
      const share = shares.find((s) => s.id === shareId)!;
      share.recaps = share.recaps.filter((r) => !recapIds.includes(r));
      log.push(`recaps ${shareId}/${recapIds.join(",")}`);
    },
    async deleteShare(shareId) {
      shares.splice(
        shares.findIndex((s) => s.id === shareId),
        1,
      );
      log.push(`share ${shareId}`);
    },
  };
  return { store, shares, log };
}

it("says a failed lookup failed, not that a published tool needs publishing", async () => {
  const community = {
    get: () => Promise.reject(new Error("no connection")),
  } as unknown as CommunityRepository;
  await expect(
    toSharedDrills(
      [newDrill({ kind: "tool", id: "t1" }, "Mine", 5)],
      "teacher",
      community,
      noTools,
    ),
  ).rejects.toThrow("no connection");
});

describe("unsharing", () => {
  const sample = () => [
    { id: "a", ownerId: "teacher", routineId: "r1", recaps: ["s1_x", "s2_y"] },
    { id: "b", ownerId: "teacher", routineId: "r1--drill-1", recaps: [] },
    { id: "c", ownerId: "teacher", routineId: "r10", recaps: ["s1_z"] },
    { id: "d", ownerId: "other", routineId: "r1", recaps: ["s3_w"] },
  ];

  it("unshareRoutine deletes the routine's recaps, then its share and single-drill shares, and nothing else", async () => {
    const { store, shares, log } = fakeShares(sample());
    await unshareRoutine(store, "teacher", "r1");
    expect(log).toEqual(["recaps a/s1_x,s2_y", "share a", "share b"]);
    expect(shares.map((s) => s.id)).toEqual(["c", "d"]);
  });

  it("unshareAll removes every share the owner made, with its recaps", async () => {
    const { store, shares } = fakeShares(sample());
    await unshareAll(store, "teacher");
    expect(shares.map((s) => s.id)).toEqual(["d"]);
  });

  it("stopSharing still takes the link down when the rules keep the recaps", async () => {
    const { store, shares, log } = fakeShares(sample(), ["s2_y"]);
    expect(await stopSharing(store, "a")).toBe(1);
    // The one it did let go is gone.
    expect(log).toEqual(["recaps a/s1_x", "share a"]);
    expect(shares.map((s) => s.id)).toEqual(["b", "c", "d"]);
  });

  it("deletes many recaps in a few writes, the share after them", async () => {
    const recaps = Array.from({ length: 1000 }, (_, i) => `s_${i}`);
    const { store, log } = fakeShares([
      { id: "a", ownerId: "teacher", routineId: "r1", recaps },
    ]);
    const write = vi.spyOn(store, "deleteRecaps");
    expect(await stopSharing(store, "a")).toBe(0);
    expect(write.mock.calls.map(([, ids]) => ids.length)).toEqual([
      450, 450, 100,
    ]);
    expect(log.at(-1)).toBe("share a");
  });

  it("keeps the share when deleting a recap fails for another reason", async () => {
    const { store, shares } = fakeShares(sample());
    store.deleteRecaps = async () => {
      throw new Error("offline");
    };
    await expect(stopSharing(store, "a")).rejects.toThrow("offline");
    expect(shares.map((s) => s.id)).toContain("a");
  });
});

const communityWith = (ids: string[]) =>
  ({
    get: async (id: string) =>
      ids.includes(id) ? ({ id } as PublishedTool) : null,
  }) as unknown as CommunityRepository;

const noTools = { get: async () => null, current: async () => null };
const toolsWith = (record: object, kind = "copied") =>
  ({
    current: async () => ({ id: "v3", number: 3, kind }),
    get: async () => ({ id: "tool-1", title: "Mine", ...record }),
    versions: async () => [{ id: "v3", number: 3 }],
  }) as unknown as ToolRepository;

describe("toSharedDrills", () => {
  const template = newDrill(
    { kind: "template", file: "interval-ear" },
    "Intervals",
    5,
    { direction: "down" },
    "minor 6ths",
  );
  const mine = newDrill(
    { kind: "tool", id: "tool-1" },
    "My comping drill",
    10,
    null,
    "",
  );

  it("keeps template drills with their settings and goal, and maps published tools to the community", async () => {
    const drills = await toSharedDrills(
      [template, mine],
      "teacher",
      communityWith([publishedId("teacher", "tool-1")]),
      noTools,
    );
    expect(drills[0]).toMatchObject({
      source: { kind: "template", file: "interval-ear" },
      settings: { direction: "down" },
      goal: "minor 6ths",
      minutes: 5,
    });
    expect(drills[1]!.source).toEqual({
      kind: "community",
      publishedId: publishedId("teacher", "tool-1"),
    });
  });

  it("shares an unchanged copy of someone's published tool as that tool", async () => {
    const copy = { fromCommunity: true, basedOn: "other_x", versionCount: 1 };
    const share = (record: object, published = ["other_x"], kind = "copied") =>
      toSharedDrills(
        [mine],
        "teacher",
        communityWith(published),
        toolsWith(record, kind),
      );
    expect((await share(copy))[0]!.source).toEqual({
      kind: "community",
      publishedId: "other_x",
    });
    // Changed since, or gone from the Community: it has to be published.
    // One moved to an account or imported counts from 1 again.
    await expect(share(copy, ["other_x"], "edited")).rejects.toThrow(
      UnpublishedToolsError,
    );
    // Changed and put back with Undo: the copy as it came.
    expect(
      (await share({ ...copy, versionCount: 2 }))[0]!.source,
    ).toMatchObject({ publishedId: "other_x" });
    await expect(share(copy, [])).rejects.toThrow(UnpublishedToolsError);
  });

  it("finds the tools whose published version is older than the teacher's", async () => {
    const older = (version: number) =>
      olderPublished(
        [template, mine, mine],
        "teacher",
        { get: async () => ({ version }) } as unknown as CommunityRepository,
        toolsWith({ currentVersionId: "v3" }),
      );
    expect(await older(2)).toEqual([
      { toolId: "tool-1", title: "Mine", published: 2, current: 3 },
    ]);
    expect(await older(3)).toEqual([]);
  });

  it("finds the copy a student already has, the newest first", () => {
    const routine = (id: string, from: string | null, createdAt: number) =>
      ({
        id,
        createdAt,
        ...(from ? { sharedFrom: { id: from, ownerName: "Ana" } } : {}),
      }) as RoutineRecord;
    const mineNow = [
      routine("a", "s1", 1),
      routine("b", "s1", 2),
      routine("c", "s2", 3),
      routine("d", null, 4),
    ];
    expect(copyOf("s1", mineNow)?.id).toBe("b");
    expect(copyOf("s9", mineNow)).toBeUndefined();
  });

  it("names the personal tools that need publishing first", async () => {
    await expect(
      toSharedDrills([template, mine], "teacher", communityWith([]), noTools),
    ).rejects.toBeInstanceOf(UnpublishedToolsError);
    await expect(
      toSharedDrills([mine], "teacher", communityWith([]), noTools),
    ).rejects.toThrow(/My comping drill/);
  });
});

describe("recapFrom", () => {
  it("sends titles, time, summaries and the note, nothing else", () => {
    const recap = recapFrom(
      {
        id: "s1",
        ownerId: "student",
        routineId: "r",
        routineTitle: "Warm-up",
        startedAt: 0,
        endedAt: 600_000,
        updatedAt: 0,
        pickUp: "6ths shaky",
        drills: [
          {
            drillId: "d",
            title: "Intervals",
            source: { kind: "template", file: "x" },
            plannedMinutes: 5,
            seconds: 290,
            skipped: false,
            result: { summary: "8/10" } as never,
          },
        ],
      },
      { id: "student", name: "Sam", isGuest: false },
      "",
    );
    expect(recap).toEqual({
      id: "student_s1",
      uid: "student",
      name: "Sam",
      routineTitle: "Warm-up",
      endedAt: 600_000,
      seconds: 290,
      drills: [
        { title: "Intervals", seconds: 290, skipped: false, summary: "8/10" },
      ],
      pickUp: "6ths shaky",
    });
  });

  it("reads a recap as it was sent, and any other shape without a gap", () => {
    const sent = {
      id: "student_s1",
      uid: "student",
      name: "Sam",
      routineTitle: "Warm-up",
      endedAt: 600_000,
      seconds: 290,
      drills: [
        { title: "Intervals", seconds: 290, skipped: false, summary: "8/10" },
      ],
      pickUp: "6ths shaky",
      proof: "signed",
    };
    expect(toRecap("student_s1", sent)).toEqual(sent);
    expect(
      toRecap("x", {
        uid: "student",
        name: "Sam",
        drills: [null, "Scales", { title: "Scales", summary: {} }],
        endedAt: "today",
        pickUp: 5,
      }),
    ).toEqual({
      id: "x",
      uid: "student",
      name: "Sam",
      routineTitle: "",
      endedAt: 0,
      seconds: 0,
      drills: [{ title: "Scales", seconds: 0, skipped: false, summary: "" }],
      pickUp: "",
    });
    expect(toRecap("y", {}).drills).toEqual([]);
  });

  it("lists every recap that way, newest first", async () => {
    getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "a_1",
          data: () => ({ name: "Ann", endedAt: 1, drills: [null] }),
        },
        { id: "b_1", data: () => ({ name: "Bo", endedAt: 2 }) },
      ],
    });
    const listed = await listRecaps({} as Firestore, "share-1");
    expect(listed).toEqual([
      toRecap("b_1", { name: "Bo", endedAt: 2 }),
      toRecap("a_1", { name: "Ann", endedAt: 1 }),
    ]);
  });
});
