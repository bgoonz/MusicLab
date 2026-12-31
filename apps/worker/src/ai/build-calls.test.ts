import { describe, expect, it } from "vitest";
import {
  BuildCallStore,
  BUILD_CALLS_KEEP_MS,
  type BuildCall,
} from "./build-calls";
import { d1 } from "../test-d1";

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

  it("measures gaps by the model that wrote the tool, not the one that planned it", async () => {
    const store = new BuildCallStore(d1());
    const planned = (writer: string, role = "brief") => [
      { ...call(1), role },
      { ...call(2), role: "first", configuredModel: writer },
      { ...call(3), role: "retry", configuredModel: "z/backup" },
    ];
    await store.record(build("b1", NOW - 40 * MIN), planned("a/one"));
    await store.record(build("b2", NOW - 30 * MIN), planned("b/two", "picker"));
    await store.record(build("b3", NOW - 10 * MIN), planned("a/one"));
    // Stopped while planning: nothing was written.
    await store.record(build("b4", NOW - 5 * MIN), planned("").slice(0, 1));
    expect(await store.summary(NOW, 7)).toMatchObject({
      builds: 4,
      medianGapMinutes: 30,
      within5m: 0,
      within1h: 1,
    });
  });

  it("counts why answers needed a correction and what errors sent tools back, as labels only", async () => {
    const db = d1();
    const store = new BuildCallStore(db);
    await store.record(build("p1", NOW - MIN), [
      {
        ...call(1),
        outcome: "invalid",
        problems: ["unknown-sdk-name", "lint"],
      },
      call(2),
    ]);
    await store.record({ ...build("p2", NOW), mode: "repair" }, [
      {
        ...call(1),
        role: "repair",
        errorKinds: ["sdk-not-a-function", "not defined; DROP TABLE"],
        problems: ["unknown-sdk-name"],
      },
    ]);
    const summary = await store.summary(NOW, 1);
    expect(summary.problemKinds).toEqual({ "unknown-sdk-name": 2, lint: 1 });
    // Anything but a plain label is stripped to letters, digits and dashes.
    expect(summary.errorKinds).toEqual({
      "sdk-not-a-function": 1,
      notdefinedDROPTABLE: 1,
    });
    const row = await db
      .prepare(
        "SELECT problems, error_kinds FROM build_calls WHERE build_id = 'p1' AND seq = 2",
      )
      .first<{ problems: string | null; error_kinds: string | null }>();
    expect(row).toEqual({ problems: null, error_kinds: null });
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
