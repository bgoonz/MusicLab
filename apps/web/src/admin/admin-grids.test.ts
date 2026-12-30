import { describe, expect, it } from "vitest";
import { COUNTERS, type Counter } from "../services/analytics/analytics";
import {
  analyticsTotals,
  benchTotals,
  clip,
  dayRows,
  share,
  sumDays,
} from "./admin-grids";
import type { BenchResult } from "./models/bench-config";

const ALL = Object.keys(COUNTERS) as Counter[];

describe("analytics rows", () => {
  const days = [
    {
      day: "2026-12-01",
      visits: 10,
      visits_search: 4,
      tool_opened: 5,
      routine_started: 4,
      session_completed: 1,
      gen_started: 2,
      gen_completed: 2,
      gen_ms: 60_000,
      gen_cost_micro_usd: 1_500_000,
    },
    { day: "2026-12-03", visits: 30, visits_search: 6 },
    { day: "2026-12-02" },
  ];

  it("sums every counter and turns the totals into one grid's rows", () => {
    const rows = analyticsTotals(sumDays(days, ALL));
    const find = (measure: string) => rows.find((r) => r.measure === measure)!;
    expect(find("Visits")).toMatchObject({
      group: "Visits",
      count: 40,
      share: "",
    });
    expect(find("Search")).toMatchObject({ count: 10, share: "25%" });
    expect(find("Sessions finished").share).toBe("25% of started");
    expect(find("Average time").count).toBe("30 s");
    expect(find("Reported cost").count).toBe("$1.50");
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  });

  it("shows the failures and how many first practices came back", () => {
    const rows = analyticsTotals(
      sumDays(
        [
          {
            day: "2026-12-12",
            practice_first: 8,
            practice_return_d2_7: 2,
            practice_return_w2_4: 1,
            tool_error: 3,
            sound_not_started: 1,
            mic_failed: 4,
            mic_denied: 2,
          },
        ],
        ALL,
      ),
    );
    const find = (measure: string) => rows.find((r) => r.measure === measure)!;
    expect(find("First practice").count).toBe(8);
    expect(find("Practiced again on days 2 to 7").share).toBe("25%");
    expect(find("Practiced again on days 8 to 28").share).toBe("13%");
    expect(find("Tool errors").count).toBe(3);
    expect(find("Sound didn't start").count).toBe(1);
    expect(find("Microphone couldn't open").count).toBe(4);
    expect(find("Microphone refused (not a failure)").count).toBe(2);
  });

  it("lists every day newest first, with missing counters as 0", () => {
    const rows = dayRows(days, ALL);
    expect(rows.map((r) => r.day)).toEqual([
      "2026-12-03",
      "2026-12-02",
      "2026-12-01",
    ]);
    expect(rows[1]!.visits).toBe(0);
    expect(rows[0]!.visits).toBe(30);
  });

  it("shows a dash for a share of nothing", () => {
    expect(share(3, 0)).toBe("–");
  });
});

describe("bench totals", () => {
  it("averages time, tokens and your score per setup", () => {
    const result = (
      setupId: string,
      ok: boolean,
      extra: Partial<BenchResult> = {},
    ): BenchResult =>
      ({
        promptId: `p${Math.random()}`,
        setupId,
        ok,
        seconds: 10,
        attempts: 1,
        usage: {
          model: "m",
          promptTokens: 0,
          completionTokens: 1000,
          cachedTokens: 0,
          cost: 0.02,
        },
        ...extra,
      }) as BenchResult;
    const [fast, slow] = benchTotals({
      setups: [
        { id: "fast", label: "Fast", model: "a/fast", effort: "medium" },
        { id: "slow", label: "Slow", model: "a/slow", effort: "high" },
      ],
      results: [
        result("fast", true, { score: 8 }),
        result("fast", true, { seconds: 20, attempts: 2, score: 6 }),
        result("slow", false, { usage: undefined }),
      ],
    });
    expect(fast).toMatchObject({
      ok: 2,
      total: 2,
      seconds: 15,
      out: 1000,
      fixed: 1,
      score: 7,
    });
    expect(fast!.cost).toBeCloseTo(0.04);
    expect(slow).toMatchObject({
      ok: 0,
      total: 1,
      seconds: null,
      out: null,
      score: null,
      cost: 0,
    });
  });
});

it("clips long feedback for a cell", () => {
  expect(clip("short")).toBe("short");
  expect(clip("x".repeat(100))).toHaveLength(90);
});
