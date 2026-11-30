import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { ChatModel, CompletionRequest } from "@practice-lab/generator";
import type { FreeStatus, GenerateEvent } from "@practice-lab/protocol";
import { createFreeApp } from "./app";
import { budgetPeriod, readConfig, type FreeConfig } from "./config";
import { FreeStore, RUN_TIMEOUT_MS, type D1Database, type D1PreparedStatement } from "./store";

/** Cloudflare D1's API on Node's built-in SQLite, so the tests run the real SQL. */
function d1(): D1Database {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/0001_free_builds.sql", import.meta.url), "utf8"));
  const statement = (sql: string, values: unknown[] = []): D1PreparedStatement => ({
    bind: (...next) => statement(sql, next),
    first: async <T,>() => (db.prepare(sql).get(...(values as never[])) as T | undefined) ?? null,
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(values as never[])).changes) } }),
  });
  return {
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      db.exec("BEGIN");
      try {
        const results = [];
        for (const s of statements) results.push(await s.run());
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

const TOOL_REPLY = `Done.\n\`\`\`html\n<script type="application/lab-manifest">{"id":"x","version":1,"sdkVersion":"0","title":"Drone Lab","category":"Technique","description":"A drone.","instructions":"Play long tones against it."}</script>\n<script>lab.sound.drone("A3")</script>\n\`\`\``;
const APP = "https://practice-lab.example";
const BASE_TOOL = { manifest: { id: "drone-lab", version: 1, sdkVersion: "0", title: "Drone Lab", category: "Technique", description: "A drone.", permissions: [] }, html: "<p>x</p>" };

function setup(options: { config?: Partial<FreeConfig>; reply?: string; cost?: number; now?: Date } = {}) {
  const config: FreeConfig = {
    ...readConfig({ FIREBASE_PROJECT_ID: "p", APP_ORIGINS: APP, LAUNCH_ENDS: "2026-12-31" }),
    ...options.config,
  };
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = {
    complete: async (request) => {
      calls.push(request);
      return { text: options.reply ?? TOOL_REPLY, finishReason: "stop", usage: { model: request.model, promptTokens: 10, completionTokens: 20, cachedTokens: 0, cost: options.cost ?? 0.1 } };
    },
  };
  const db = d1();
  const store = new FreeStore(db);
  let clock = options.now ?? new Date("2026-12-05T12:00:00Z");
  const app = createFreeApp({
    config,
    store,
    verify: async (token) => (token.startsWith("good-") ? { uid: token.slice(5) } : null),
    chat,
    sources: { reference: "ref", conventions: "conv", templates: [] },
    now: () => clock,
  });
  const request = (path: string, init: { user?: string; body?: unknown; origin?: string } = {}) =>
    app.request(path, {
      method: init.body ? "POST" : "GET",
      headers: {
        Origin: init.origin ?? APP,
        ...(init.user ? { Authorization: `Bearer good-${init.user}` } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  const status = async (user: string) => (await (await request("/free/status", { user })).json()) as FreeStatus;
  const build = async (user: string, body: unknown = { mode: "create", prompt: "a drone", model: "openai/gpt-6.2-sol", effort: "high" }) => {
    const response = await request("/free/generate", { user, body });
    if (!response.headers.get("content-type")?.includes("ndjson")) return { status: response.status, json: (await response.json()) as { error: string; code: string } };
    const events = (await response.text()).trim().split("\n").map((line) => JSON.parse(line) as GenerateEvent);
    return { status: response.status, events };
  };
  return { request, status, build, calls, store, setClock: (next: Date) => { clock = next; } };
}

describe("free builds", () => {
  it("gives a signed-in user two builds with the free model, whatever they asked for", async () => {
    const t = setup();
    expect(await t.status("ann")).toMatchObject({ limit: 2, used: 0, remaining: 2, budgetOpen: true, model: "anthropic/claude-opus-5.5", effort: "low" });

    const first = await t.build("ann");
    expect(first.events?.at(-1)).toMatchObject({ type: "tool", tool: { manifest: { title: "Drone Lab" } } });
    expect(t.calls[0]).toMatchObject({ model: "anthropic/claude-opus-5.5", effort: "low" });
    expect(await t.status("ann")).toMatchObject({ used: 1, remaining: 1 });

    await t.build("ann");
    const third = await t.build("ann");
    expect(third.status).toBe(403);
    expect(third.json).toMatchObject({ code: "used_up", error: expect.stringContaining("2 free tool builds") });
    expect(await t.status("ann")).toMatchObject({ used: 2, remaining: 0 });
    // Each account has its own.
    expect(await t.status("bob")).toMatchObject({ remaining: 2 });
  });

  it("refuses requests that aren't signed in or don't come from the app", async () => {
    const t = setup();
    expect((await t.request("/free/status")).status).toBe(401);
    expect((await t.request("/free/status", { user: "ann", origin: "https://evil.example" })).status).toBe(403);
    const preflight = await t.request("/free/status", { origin: APP });
    expect(preflight.status).toBe(401);
  });

  it("doesn't count a build that fails, but charges what it cost", async () => {
    const t = setup({ reply: "No tool here, sorry.", cost: 0.2 });
    const failed = await t.build("ann");
    expect(failed.events?.at(-1)).toMatchObject({ type: "error" });
    expect(await t.status("ann")).toMatchObject({ used: 0, remaining: 2 });
    // Two attempts at $0.20 each.
    expect(await t.store.budget("launch")).toEqual({ spentMicro: 400_000, reservedMicro: 0 });
  });

  it("allows a couple of repairs per build without using up a build", async () => {
    const t = setup();
    const repair = { mode: "repair", base: BASE_TOOL, errors: ["Oops"] };
    expect((await t.build("ann", repair)).json).toMatchObject({ code: "used_up" });
    await t.build("ann");
    expect((await t.build("ann", repair)).events?.at(-1)).toMatchObject({ type: "tool" });
    expect((await t.build("ann", repair)).events?.at(-1)).toMatchObject({ type: "tool" });
    expect((await t.build("ann", repair)).json).toMatchObject({ code: "used_up" });
    expect(await t.status("ann")).toMatchObject({ used: 1, remaining: 1 });
  });

  it("stops when everyone's builds have spent the budget, and says why", async () => {
    // $1 cap, $0.50 held per build, each build really costing $0.40.
    const t = setup({ config: { launchCapUsd: 1, reserveUsd: 0.5 }, cost: 0.4 });
    await t.build("a");
    await t.build("b");
    expect(await t.status("c")).toMatchObject({ budgetOpen: false });
    const refused = await t.build("c");
    expect(refused.status).toBe(503);
    expect(refused.json).toMatchObject({ code: "budget", error: expect.stringContaining("Other new users have used up this month's free AI budget") });
    expect(refused.json?.error).toContain("January 1");
    // A refused build doesn't use one of theirs.
    expect(await t.status("c")).toMatchObject({ remaining: 2 });
  });

  it("runs one free build at a time per user", async () => {
    const t = setup();
    const store = t.store;
    await store.begin({ id: "r1", uid: "ann", kind: "build", period: "launch", capMicro: 50_000_000, reserveMicro: 500_000, limits: { builds: 2, repairsPerBuild: 2 }, now: Date.parse("2026-12-05T12:00:00Z") });
    expect((await t.build("ann")).json).toMatchObject({ code: "busy" });
  });

  it("releases a run that never finished after the timeout, charging its reservation", async () => {
    const t = setup();
    const start = Date.parse("2026-12-05T12:00:00Z");
    await t.store.begin({ id: "r1", uid: "ann", kind: "build", period: "launch", capMicro: 50_000_000, reserveMicro: 500_000, limits: { builds: 2, repairsPerBuild: 2 }, now: start });
    t.setClock(new Date(start + RUN_TIMEOUT_MS + 1000));
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({ type: "tool" });
    const budget = await t.store.budget("launch");
    expect(budget.reservedMicro).toBe(0);
    expect(budget.spentMicro).toBe(500_000 + 100_000);
    expect(await t.status("ann")).toMatchObject({ used: 1 });
  });
});

describe("budget periods", () => {
  const config = readConfig({ FIREBASE_PROJECT_ID: "p", LAUNCH_ENDS: "2026-12-31", LAUNCH_CAP_USD: "50", MONTHLY_CAP_USD: "10" });
  it("uses the launch cap until the end of the launch day, then one budget per calendar month", () => {
    expect(budgetPeriod(config, new Date("2026-11-30T09:00:00Z"))).toEqual({ period: "launch", capMicro: 50_000_000, resetsAt: "2027-01-01T00:00:00.000Z" });
    expect(budgetPeriod(config, new Date("2026-12-31T23:59:00Z"))).toMatchObject({ period: "launch" });
    expect(budgetPeriod(config, new Date("2027-01-01T00:00:00Z"))).toEqual({ period: "2027-01", capMicro: 10_000_000, resetsAt: "2027-02-01T00:00:00.000Z" });
  });
});
