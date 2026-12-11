import { describe, expect, it } from "vitest";
import {
  BuildCallStore,
  BUILD_CALLS_KEEP_MS,
  type BuildCall,
} from "./build-calls";
import { d1 } from "./test-d1";

const NOW = Date.parse("2026-12-10T12:00:00Z");
const MIN = 60_000;

const call = (
  seq: number,
  over: Partial<BuildCall["usage"]> = {},
): BuildCall => ({
  seq,
  role: "create",
  outcome: "valid",
  configuredModel: "anthropic/claude-sonnet-5.5",
  durationMs: 30_000,
  usage: {
    resolvedModel: "anthropic/claude-sonnet-5.5",
    provider: "Anthropic",
    promptTokens: 100_000,
    completionTokens: 8_000,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: null,
    cost: 0.1,
    ...over,
  },
});

const build = (id: string, at: number, variant = "curated-v1") => ({
  buildId: id,
  at,
  mode: "create",
  paid: false,
  variant,
});

describe("BuildCallStore", () => {
  it("sums builds by variant, the gaps between them and what caching cost", async () => {
    const store = new BuildCallStore(d1());
    await store.record(build("b1", NOW - 30 * MIN), [
      call(1, { cacheWriteTokens: 100_000 }),
    ]);
    await store.record(build("b2", NOW - 27 * MIN), [
      call(1, { cacheReadTokens: 100_000 }),
      call(2, { cacheReadTokens: 100_000, cost: null }),
    ]);
    await store.record(build("b3", NOW - 10 * MIN, "full"), [call(1)]);
    const summary = await store.summary(NOW, 7);
    expect(summary).toMatchObject({
      builds: 3,
      calls: 4,
      costMicro: 300_000,
      medianGapMinutes: 17,
      within5m: 0.5,
      within1h: 1,
    });
    expect(summary.byVariant[0]).toMatchObject({
      variant: "curated-v1",
      builds: 2,
      calls: 3,
      unknownCost: 1,
      cacheReadTokens: 200_000,
      cacheWriteTokens: 100_000,
      writes: 1,
    });
    // One write (1.25×, the 5-minute cache since 11 December) and two 0.1× reads, against three
    // uncached sends.
    expect(summary.cacheCostRatio).toBeCloseTo((1.25 + 0.2) / 3);
  });

  it("keeps 90 days, ignores a build with no calls and never throws", async () => {
    const db = d1();
    const store = new BuildCallStore(db);
    await store.record(build("old", NOW - BUILD_CALLS_KEEP_MS - MIN), [
      call(1),
    ]);
    await store.record(build("none", NOW), []);
    await store.record(build("new", NOW), [call(1)]);
    const { results } = await db
      .prepare("SELECT build_id FROM build_calls")
      .all<{ build_id: string }>();
    expect(results.map((r) => r.build_id)).toEqual(["new"]);
    const broken = new BuildCallStore({
      prepare: () => {
        throw new Error("no table");
      },
      batch: async () => [],
    });
    await expect(
      broken.record(build("x", NOW), [call(1)]),
    ).resolves.toBeUndefined();
    expect((await store.summary(NOW, 1)).cacheCostRatio).toBeNull();
  });
});
