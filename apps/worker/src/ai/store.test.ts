import { describe, expect, it } from "vitest";
import { FreeStore, RUN_TIMEOUT_MS } from "./store";
import { d1 } from "../test-d1";

const limits = { builds: 5, repairsPerBuild: 2, assists: 5, failures: 6 };
const begin = (store: FreeStore, id: string, now: number) =>
  store.begin({
    id,
    uid: "u",
    kind: "build",
    period: "p",
    capMicro: 10_000_000,
    reserveMicro: 1_000_000,
    limits,
    now,
  });

describe("free runs are counted once", () => {
  it("a second finish of the same run changes nothing", async () => {
    const store = new FreeStore(d1());
    expect(await begin(store, "r1", 1)).toEqual({ ok: true });
    const done = {
      id: "r1",
      uid: "u",
      kind: "build" as const,
      period: "p",
      reserveMicro: 1_000_000,
      costMicro: 300_000,
      ok: true,
      now: 2,
    };
    await store.finish(done);
    await store.finish({ ...done, costMicro: 900_000 });
    expect(await store.budget("p")).toEqual({
      spentMicro: 300_000,
      reservedMicro: 0,
    });
    expect((await store.usage("u")).builds).toBe(1);
  });

  it("a late finish after the reclaimer closed the run records what really happened, once", async () => {
    const store = new FreeStore(d1());
    await begin(store, "r1", 1);
    await store.reclaimStale(2 + RUN_TIMEOUT_MS);
    expect(await store.budget("p")).toEqual({
      spentMicro: 1_000_000,
      reservedMicro: 0,
    });
    expect(await store.usage("u")).toMatchObject({ builds: 0, failures: 1 });
    const late = {
      id: "r1",
      uid: "u",
      kind: "build" as const,
      period: "p",
      reserveMicro: 1_000_000,
      costMicro: 200_000,
      ok: true,
      model: "m",
      outputHash: "h1",
      now: 3 + RUN_TIMEOUT_MS,
    };
    await store.finish(late);
    expect(await store.budget("p")).toEqual({
      spentMicro: 200_000,
      reservedMicro: 0,
    });
    expect(await store.usage("u")).toMatchObject({ builds: 1, failures: 0 });
    expect(await store.madeBy("u", "h1")).toBe("m");
    expect(await store.owns("u", "r1")).toBe(false);
    // A second late finish (or the reclaimer again) changes nothing.
    await store.finish({ ...late, costMicro: 900_000 });
    await store.reclaimStale(10 + 2 * RUN_TIMEOUT_MS);
    expect(await store.budget("p")).toEqual({
      spentMicro: 200_000,
      reservedMicro: 0,
    });
    expect(await store.usage("u")).toMatchObject({ builds: 1, failures: 0 });
  });

  it("a late failed finish keeps the failure, charges the real cost, and leaves a newer run's slot alone", async () => {
    const store = new FreeStore(d1());
    await begin(store, "r1", 1);
    await store.reclaimStale(2 + RUN_TIMEOUT_MS);
    expect(await begin(store, "r2", 3 + RUN_TIMEOUT_MS)).toEqual({ ok: true });
    await store.finish({
      id: "r1",
      uid: "u",
      kind: "build",
      period: "p",
      reserveMicro: 1_000_000,
      costMicro: 300_000,
      ok: false,
      error: "Generation failed",
      now: 4 + RUN_TIMEOUT_MS,
    });
    expect(await store.budget("p")).toEqual({
      spentMicro: 300_000,
      reservedMicro: 1_000_000,
    });
    expect(await store.usage("u")).toMatchObject({ builds: 0, failures: 1 });
    expect(await store.owns("u", "r2")).toBe(true);
  });

  it("refuses a run past the budget without leaving a reservation", async () => {
    const store = new FreeStore(d1());
    const result = await store.begin({
      id: "big",
      uid: "u",
      kind: "build",
      period: "p",
      capMicro: 500_000,
      reserveMicro: 1_000_000,
      limits,
      now: 1,
    });
    expect(result).toEqual({ ok: false, reason: "budget" });
    expect(await store.budget("p")).toEqual({
      spentMicro: 0,
      reservedMicro: 0,
    });
    expect(await store.owns("u", "big")).toBe(false);
  });

  it("a newer run keeps the slot when the one it replaced finishes", async () => {
    const store = new FreeStore(d1());
    expect(await begin(store, "r1", 1)).toEqual({ ok: true });
    expect(await begin(store, "r2", 2)).toEqual({ ok: false, reason: "busy" });
    expect(
      await store.begin({
        id: "r2",
        uid: "u",
        kind: "build",
        period: "p",
        capMicro: 10_000_000,
        reserveMicro: 1_000_000,
        limits,
        now: 2,
        replace: true,
      }),
    ).toEqual({ ok: true });
    expect(await store.owns("u", "r2")).toBe(true);
    await store.finish({
      id: "r1",
      uid: "u",
      kind: "build",
      period: "p",
      reserveMicro: 1_000_000,
      costMicro: 200_000,
      ok: false,
      error: "Cancelled",
      now: 3,
    });
    expect(await store.owns("u", "r2")).toBe(true);
    expect(await begin(store, "r3", 4)).toEqual({ ok: false, reason: "busy" });
    expect((await store.usage("u")).builds).toBe(0);
    expect((await store.usage("u")).failures).toBe(1);
  });
});

describe("cancelling a request by its run id", () => {
  it("keeps a cancel that arrives before the run has started", async () => {
    const store = new FreeStore(d1());
    expect(await store.cancelRunResult("u", "run-1", 1)).toBe(true);
    await store.startRunResult("u", "run-1", true, 2);
    expect(await store.runResult("u", "run-1")).toMatchObject({
      status: "running",
      startedAt: 2,
      paid: 1,
      cancel: 1,
    });
  });

  it("changes nothing on a run that has ended, and a new start of it isn't cancelled", async () => {
    const store = new FreeStore(d1());
    await store.startRunResult("u", "run-1", false, 1);
    await store.finishRunResult("u", "run-1", { ok: true, result: "{}" }, 2);
    expect(await store.cancelRunResult("u", "run-1", 3)).toBe(false);
    await store.startRunResult("u", "run-1", false, 4);
    expect(await store.runResult("u", "run-1")).toMatchObject({
      status: "running",
      result: null,
      cancel: 0,
    });
  });

  it("keeps only so many cancels for runs that never start, and still cancels a running one", async () => {
    const store = new FreeStore(d1());
    await store.startRunResult("u", "real", false, 1);
    let kept = 0;
    for (let i = 0; i < 60; i++)
      if (await store.cancelRunResult("u", `early-${i}`, 2)) kept++;
    expect(kept).toBe(50);
    expect(await store.cancelRunResult("u", "real", 3)).toBe(true);
    expect(await store.cancelRunResult("someone-else", "x", 3)).toBe(true);
  });
});
