import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
  A25_QUERIES,
  compare,
  daysBetween,
  filledQueries,
  sum,
  wilson,
  type A25Input,
} from "./a25-compare";

const ROOT = join(import.meta.dirname, "../..");

/** The Worker's schema, every migration applied, on Node's SQLite: a local D1 with made-up rows. */
function localD1() {
  const db = new DatabaseSync(":memory:");
  const dir = join(ROOT, "apps", "worker", "migrations");
  for (const file of readdirSync(dir).sort())
    db.exec(readFileSync(join(dir, file), "utf8"));
  return db;
}

const DAY = 86_400_000;
const SINCE = Date.parse("2026-12-08T00:00:00Z");
const NOW = Date.parse("2026-12-17T00:00:00Z");

describe("the three A25 queries", () => {
  it("are the investigation's queries, word for word", () => {
    const doc = readFileSync(
      join(ROOT, "docs", "investigations", "03-build-quality.md"),
      "utf8",
    );
    for (const sql of Object.values(A25_QUERIES)) expect(doc).toContain(sql);
  });

  it("run on the Worker's schema and return only aggregates", () => {
    const db = localD1();
    const run = db.prepare(
      "INSERT INTO free_runs (id, uid, period, kind, reserved_micro, started_at, finished_at, ok, cost_micro, model, title, error) VALUES (?, 'u', 'p', ?, 1, ?, ?, ?, ?, 'm/x', 'secret title', ?)",
    );
    run.run("a", "build", SINCE + DAY, SINCE + DAY + 60_000, 1, 50_000, null);
    run.run("b", "build", SINCE + DAY, SINCE + DAY + 90_000, 0, 20_000, "boom");
    // Stranded: never finished, started long before "now".
    run.run("c", "repair", SINCE + 2 * DAY, null, null, null, null);
    // Before the window: not counted.
    run.run("d", "build", SINCE - DAY, SINCE - DAY + 1, 1, 1, null);
    db.prepare(
      "INSERT INTO run_results (uid, run_id, status, started_at, result, error_code, paid) VALUES ('u', ?, ?, ?, ?, ?, ?)",
    ).run("r1", "running", SINCE + DAY, null, null, 0);
    db.prepare(
      "INSERT INTO run_results (uid, run_id, status, started_at, result, error_code, paid) VALUES ('u', ?, ?, ?, ?, ?, ?)",
    ).run("r2", "done", SINCE + DAY, "{}", null, 1);
    const hold = db.prepare(
      "INSERT INTO credit_holds (id, uid, amount_micro, created_at, settled_at, outcome, failure_reason) VALUES (?, 'u', 1, ?, ?, ?, ?)",
    );
    hold.run("h1", SINCE + DAY, SINCE + DAY + 1, "ok", null);
    hold.run("h2", SINCE + DAY, null, null, null);
    hold.run("h3", SINCE + DAY, SINCE + DAY + 5, "failed", "provider");

    const filled = filledQueries(SINCE, NOW);
    const all = (sql: string) =>
      db.prepare(sql).all() as Record<string, unknown>[];
    const freeRuns = all(filled.freeRuns);
    const runResults = all(filled.runResults);
    const creditHolds = all(filled.creditHolds);
    // No ids, titles or error text come back.
    for (const row of [...freeRuns, ...runResults, ...creditHolds])
      for (const key of Object.keys(row))
        expect(["id", "uid", "run_id", "title", "error"]).not.toContain(key);
    expect(freeRuns.reduce((s, r) => s + Number(r.n), 0)).toBe(3);
    expect(freeRuns.reduce((s, r) => s + Number(r.stranded), 0)).toBe(1);
    expect(runResults.reduce((s, r) => s + Number(r.unresolved), 0)).toBe(1);
    expect(creditHolds.reduce((s, r) => s + Number(r.unsettled), 0)).toBe(1);

    // And they feed the comparison as they come back.
    const text = compare({
      since: "2026-12-08",
      until: "2026-12-16",
      timezone: "UTC",
      d1: {
        window: "8 Dec 00:00 UTC to 17 Dec",
        freeRuns: freeRuns as never,
        runResults: runResults as never,
        creditHolds: creditHolds as never,
      },
    });
    // 3 free runs + 3 holds; stranded 1 + unsettled 1.
    expect(text).toContain("| Server runs (free runs + paid holds) | 37 | 6 |");
    expect(text).toContain("2 of 6 = 33.3%");
  });
});

/** Made-up numbers: nine full days, one missing, one "<5" cell. */
const MADE_UP: A25Input = {
  timezone: "America/New_York",
  since: "2026-12-08",
  until: "2026-12-16",
  deliverySince: "2026-12-11",
  counters: daysBetween("2026-12-08", "2026-12-16")
    .filter((d) => d !== "2026-12-12")
    .map((day, i) => ({
      day,
      gen_started: 10,
      gen_completed: 9,
      gen_failed: i === 0 ? "<5" : 0,
      ...(day >= "2026-12-11"
        ? { gen_delivered: 8, gen_delivery_failed: 1 }
        : {}),
    })),
  ga4: {
    builds: [
      { event: "build_start", mode: "create", source: "free", count: 60 },
      { event: "build_failed", mode: "create", source: "free", count: "<5" },
    ],
    failedByReason: [{ reason: "busy", count: "<5" }],
    delivered: [
      {
        mode: "create",
        source: "free",
        path: "direct",
        step: "first_pass",
        count: 30,
      },
      {
        mode: "create",
        source: "free",
        path: "reconnect",
        step: "auto_repair",
        count: 5,
      },
    ],
  },
};

describe("the comparison", () => {
  const text = compare(MADE_UP);

  it("keeps the browser and server denominators apart", () => {
    expect(text).toContain("## Browser");
    expect(text).toContain(
      "## Server (D1: hosted runs only, a separate denominator)",
    );
    expect(text).toContain("| Started | 48 | 80 |");
    // The "<5" cell makes failures a range: 1–4 of 80.
    expect(text).toContain("1–4 of 80");
  });

  it("flags missing days, missing sources and ranges", () => {
    expect(text).toContain("Days missing from the counters: 2026-12-12.");
    expect(text).toContain("D1 results missing");
    expect(text).toContain('a "<5" cell makes the count a range');
    expect(text).toContain("GA4 build_delivery_failed by stage missing.");
  });

  it("splits delivery by step and path, from the delivery date", () => {
    // 5 delivery days × 10 started, 40 delivered.
    expect(text).toContain("40 of 50 = 80.0%");
    expect(text).toContain("first_pass 30, auto_repair 5");
    expect(text).toContain("direct 30, reconnect 5");
  });

  it("flags a small sample", () => {
    const small = compare({
      ...MADE_UP,
      counters: [
        { day: "2026-12-08", gen_started: 6, gen_completed: 6, gen_failed: 0 },
      ],
    });
    expect(small).toContain("Browser failure rate: small sample (6 < 30).");
  });

  it("says so when nothing at all was given", () => {
    const none = compare({});
    expect(none).toContain("The reporting timezone isn't given");
    expect(none).toContain("Daily counters missing");
    expect(none).toContain("GA4 tables missing");
  });
});

describe("helpers", () => {
  it("Wilson interval matches the textbook value for 14 of 48", () => {
    const [lo, hi] = wilson(14, 48);
    expect(lo).toBeCloseTo(0.1823, 3);
    expect(hi).toBeCloseTo(0.4316, 3);
  });

  it("sums '<5' cells as a range", () => {
    expect(sum([3, "<5", undefined])).toEqual({ low: 4, high: 7 });
  });
});
