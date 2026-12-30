import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { D1Database, D1PreparedStatement } from "./ai/store";

const roundTrip = () => new Promise<void>((resolve) => setImmediate(resolve));

/** Cloudflare D1's API on Node's built-in SQLite with every migration applied, so tests run the real SQL. */
export function d1(): D1Database {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(
    new URL("../migrations/", import.meta.url),
  ).sort()) {
    db.exec(
      readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"),
    );
  }
  // Every call waits a turn of the event loop first, like D1's round trip, so two requests at once
  // (Promise.all) really interleave between statements. A batch then runs all of its statements
  // without yielding: D1 runs a batch as one transaction.
  const runs = new WeakMap<
    D1PreparedStatement,
    () => { meta: { changes: number } }
  >();
  const statement = (
    sql: string,
    values: unknown[] = [],
  ): D1PreparedStatement => {
    const run = () => ({
      meta: {
        changes: Number(db.prepare(sql).run(...(values as never[])).changes),
      },
    });
    const made: D1PreparedStatement = {
      bind: (...next) => statement(sql, next),
      first: async <T>() => (
        await roundTrip(),
        (db.prepare(sql).get(...(values as never[])) as T | undefined) ?? null
      ),
      run: async () => (await roundTrip(), run()),
      all: async <T>() => (
        await roundTrip(),
        { results: db.prepare(sql).all(...(values as never[])) as T[] }
      ),
    };
    runs.set(made, run);
    return made;
  };
  return {
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      await roundTrip();
      db.exec("BEGIN");
      try {
        const results = [];
        for (const s of statements) results.push(runs.get(s)!());
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
