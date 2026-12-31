import type { Firestore } from "firebase/firestore";
import { describe, expect, it, vi } from "vitest";
import type { CommunityRepository, PublishedTool } from "../community/community";
import { publishedId } from "../community/community";
import { newDrill } from "./routines";
import {
  listRecaps,
  recapFrom,
  stopSharing,
  toRecap,
  toSharedDrills,
  unshareAll,
  unshareRoutine,
  UnpublishedToolsError,
  type ShareStore,
} from "./shared-routines";

/** The recap documents listRecaps finds. */
const sent = vi.hoisted(() => ({
  recaps: [] as { id: string; data: () => Record<string, unknown> }[],
}));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<object>()),
  collection: () => ({}),
  getDocs: async () => ({ docs: sent.recaps }),
}));

/** A ShareStore in memory; `denyRecaps` acts like rules that don't let the teacher delete recaps. */
function fakeShares(
  shares: {
    id: string;
    ownerId: string;
    routineId: string;
    recaps: string[];
  }[],
  denyRecaps = false,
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
    async deleteRecap(shareId, recapId) {
      if (denyRecaps)
        throw Object.assign(new Error("Missing or insufficient permissions."), {
          code: "permission-denied",
        });
      const share = shares.find((s) => s.id === shareId)!;
      share.recaps = share.recaps.filter((r) => r !== recapId);
      log.push(`recap ${shareId}/${recapId}`);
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
    expect(log).toEqual(["recap a/s1_x", "recap a/s2_y", "share a", "share b"]);
    expect(shares.map((s) => s.id)).toEqual(["c", "d"]);
  });

  it("unshareAll removes every share the owner made, with its recaps", async () => {
    const { store, shares } = fakeShares(sample());
    await unshareAll(store, "teacher");
    expect(shares.map((s) => s.id)).toEqual(["d"]);
  });

  it("stopSharing still takes the link down when the rules keep the recaps", async () => {
    const { store, shares } = fakeShares(sample(), true);
    expect(await stopSharing(store, "a")).toBe(2);
    expect(shares.map((s) => s.id)).toEqual(["b", "c", "d"]);
  });

  it("keeps the share when deleting a recap fails for another reason", async () => {
    const { store, shares } = fakeShares(sample());
    store.deleteRecap = async () => {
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

  it("names the personal tools that need publishing first", async () => {
    await expect(
      toSharedDrills([template, mine], "teacher", communityWith([])),
    ).rejects.toBeInstanceOf(UnpublishedToolsError);
    await expect(
      toSharedDrills([mine], "teacher", communityWith([])),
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
    sent.recaps = [
      { id: "a_1", data: () => ({ name: "Ann", endedAt: 1, drills: [null] }) },
      { id: "b_1", data: () => ({ name: "Bo", endedAt: 2 }) },
    ];
    const listed = await listRecaps({} as Firestore, "share-1");
    expect(listed).toEqual([
      toRecap("b_1", { name: "Bo", endedAt: 2 }),
      toRecap("a_1", { name: "Ann", endedAt: 1 }),
    ]);
  });
});
