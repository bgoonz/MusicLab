import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { ChatModel, CompletionRequest } from "@practice-lab/generator";
import type { FreeStatus, GenerateEvent } from "@practice-lab/protocol";
import { createFreeApp } from "./app";
import { budgetPeriod, parseTiers, readConfig, tierFor, type FreeConfig } from "./config";
import { FreeStore, RUN_TIMEOUT_MS, type D1Database, type D1PreparedStatement } from "./store";

/** Cloudflare D1's API on Node's built-in SQLite, so the tests run the real SQL. */
function d1(): D1Database {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(new URL("../migrations/", import.meta.url)).sort()) {
    db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
  }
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

/** A different tool each time (the service tells tools apart by their HTML). */
function numberedTools() {
  let n = 0;
  return () => TOOL_REPLY.replace('lab.sound.drone("A3")', `lab.sound.drone("A3"); // ${++n}`);
}
type ToolEvent = Extract<GenerateEvent, { type: "tool" }>;
const toolOf = (result: { events?: GenerateEvent[] }) => (result.events!.at(-1) as ToolEvent).tool;
const fix = (base: unknown) => ({ mode: "repair", base, errors: ["Oops"] });

const LESSON_REPLY = "```json\n" + JSON.stringify({ title: "Ear training", summary: "We worked on fifths.", topics: ["intervals"], notes: "## Fifths", plan: [] }) + "\n```";
const PLAN_REPLY = '```json\n{"reply":"Rest tomorrow.","actions":[]}\n```';

function setup(options: { config?: Partial<FreeConfig>; reply?: string | ((request: CompletionRequest) => string); cost?: number; now?: Date } = {}) {
  const config: FreeConfig = {
    ...readConfig({ FIREBASE_PROJECT_ID: "p", APP_ORIGINS: APP, LAUNCH_ENDS: "2026-12-31" }),
    ...options.config,
  };
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = {
    complete: async (request) => {
      calls.push(request);
      const text = typeof options.reply === "function" ? options.reply(request) : options.reply ?? TOOL_REPLY;
      return { text, finishReason: "stop", usage: { model: request.model, promptTokens: 10, completionTokens: 20, cachedTokens: 0, cost: options.cost ?? 0.1 } };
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
  const assist = async (user: string, path: "/free/lesson" | "/free/plan") => {
    const body = path === "/free/lesson"
      ? { transcript: "We worked on fifths.", model: "anthropic/claude-opus-5.5" }
      : { messages: [{ role: "user", text: "Plan my week" }], context: "{}", model: "anthropic/claude-opus-5.5", effort: "high" };
    const response = await request(path, { user, body });
    if (!response.headers.get("content-type")?.includes("ndjson")) return { status: response.status, json: (await response.json()) as { error: string; code: string } };
    return { status: response.status, events: (await response.text()).trim().split("\n").map((line) => JSON.parse(line) as { type: string }) };
  };
  return { request, status, build, assist, calls, store, setClock: (next: Date) => { clock = next; } };
}

describe("free builds", () => {
  it("gives a signed-in user 2 builds on Opus, then 10 on GPT, whatever model they asked for", async () => {
    const t = setup();
    expect(await t.status("ann")).toMatchObject({
      limit: 12, used: 0, remaining: 12, budgetOpen: true,
      tiers: [{ model: "anthropic/claude-opus-5.5", effort: "low", builds: 2 }, { model: "openai/gpt-6.2-sol", effort: "medium", builds: 10 }],
      model: "anthropic/claude-opus-5.5", effort: "low",
    });

    const first = await t.build("ann");
    expect(first.events?.at(-1)).toMatchObject({ type: "tool", tool: { manifest: { title: "Drone Lab" } } });
    await t.build("ann");
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([["anthropic/claude-opus-5.5", "low"], ["anthropic/claude-opus-5.5", "low"]]);
    expect(await t.status("ann")).toMatchObject({ used: 2, remaining: 10, model: "openai/gpt-6.2-sol", effort: "medium" });

    for (let i = 0; i < 10; i++) expect((await t.build("ann")).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(t.calls.slice(2).every((c) => c.model === "openai/gpt-6.2-sol" && c.effort === "medium")).toBe(true);
    expect(await t.status("ann")).toMatchObject({ used: 12, remaining: 0, model: "deepseek/deepseek-v4.1-flash" });

    // Then builds carry on with the 10 DeepSeek requests, and only after those are they used up.
    for (let i = 0; i < 10; i++) expect((await t.build("ann")).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(t.calls.slice(12).every((c) => c.model === "deepseek/deepseek-v4.1-flash")).toBe(true);
    const last = await t.build("ann");
    expect(last.status).toBe(403);
    expect(last.json).toMatchObject({ code: "used_up", error: expect.stringContaining("used all your free AI") });
    expect(last.json?.error).toContain("10 free requests on deepseek-v4.1-flash");
    expect(await t.status("ann")).toMatchObject({ used: 12, remaining: 0, assists: { remaining: 0 } });
    // Each account has its own.
    expect(await t.status("bob")).toMatchObject({ remaining: 12 });
  });

  it("fixes a tool with the model that built it, without using a build", async () => {
    const t = setup({ reply: numberedTools() });
    const first = toolOf(await t.build("ann"));
    await t.build("ann");
    const third = toolOf(await t.build("ann"));
    await t.build("ann", fix(first));
    expect(t.calls.at(-1)).toMatchObject({ model: "anthropic/claude-opus-5.5", effort: "low" });
    await t.build("ann", fix(third));
    expect(t.calls.at(-1)).toMatchObject({ model: "openai/gpt-6.2-sol", effort: "medium" });
    expect(await t.status("ann")).toMatchObject({ used: 3, assists: { used: 0 } });
  });

  it("allows 2 fixes per build, then fixes with a DeepSeek request instead of refusing", async () => {
    const t = setup({ reply: numberedTools() });
    let tool = toolOf(await t.build("ann"));
    for (let i = 0; i < 2; i++) tool = toolOf(await t.build("ann", fix(tool)));
    expect(t.calls.map((c) => c.model)).toEqual(Array(3).fill("anthropic/claude-opus-5.5"));
    // The fixes are used up: the next one uses a DeepSeek request, not a tool build.
    expect((await t.build("ann", fix(tool))).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(t.calls.at(-1)).toMatchObject({ model: "deepseek/deepseek-v4.1-flash" });
    expect(await t.status("ann")).toMatchObject({ used: 1, remaining: 11, assists: { used: 1, remaining: 9 } });
  });

  it("counts fixing a tool the free AI didn't make (a template, your edits) as a build", async () => {
    const t = setup({ reply: numberedTools() });
    const made = toolOf(await t.build("ann"));
    await t.build("ann", fix(BASE_TOOL));
    await t.build("ann", fix({ ...made, html: `${made.html}<!-- edited -->` }));
    expect(await t.status("ann")).toMatchObject({ used: 3 });
    // Fixes only count for the account whose free AI made the tool.
    await t.build("bob", fix(made));
    expect(await t.status("bob")).toMatchObject({ used: 1 });
  });

  it("pauses free AI for an account after several runs end without a result", async () => {
    const t = setup({ reply: "No tool here, sorry.", cost: 0.01 });
    for (let i = 0; i < 6; i++) expect((await t.build("ann")).events?.at(-1)).toMatchObject({ type: "error" });
    const refused = await t.build("ann");
    expect(refused.status).toBe(403);
    expect(refused.json).toMatchObject({ code: "failing", error: expect.stringContaining("paused") });
    expect((await t.assist("ann", "/free/plan")).json).toMatchObject({ code: "failing" });
    expect(await t.status("ann")).toMatchObject({ used: 0, remaining: 12, paused: true });
    expect(await t.status("bob")).toMatchObject({ paused: false });
    // Others are unaffected.
    expect((await t.build("bob")).events?.at(-1)).toMatchObject({ type: "error" });
  });

  it("gives 10 requests on DeepSeek for lesson notes and the planner, apart from tool builds", async () => {
    const t = setup({ reply: (request) => (JSON.stringify(request.messages[0]).includes("practice planner") ? PLAN_REPLY : LESSON_REPLY), cost: 0.01 });
    expect((await t.status("ann")).assists).toEqual({ limit: 10, used: 0, remaining: 10, model: "deepseek/deepseek-v4.1-flash", effort: "medium" });
    expect((await t.assist("ann", "/free/lesson")).events?.at(-1)).toMatchObject({ type: "lesson" });
    expect((await t.assist("ann", "/free/plan")).events?.at(-1)).toMatchObject({ type: "plan" });
    expect(t.calls.every((c) => c.model === "deepseek/deepseek-v4.1-flash" && c.effort === "medium")).toBe(true);
    for (let i = 0; i < 8; i++) await t.assist("ann", i % 2 ? "/free/plan" : "/free/lesson");
    const eleventh = await t.assist("ann", "/free/plan");
    expect(eleventh.status).toBe(403);
    expect(eleventh.json).toMatchObject({ code: "used_up", error: expect.stringContaining("10 free AI requests for lesson notes and the planner") });
    // Tool builds are untouched.
    expect(await t.status("ann")).toMatchObject({ used: 0, remaining: 12, assists: { used: 10, remaining: 0 } });
    expect(await t.store.budget("launch")).toEqual({ spentMicro: 100_000, reservedMicro: 0 });
  });

  it("tells anyone what an account gets, without signing in", async () => {
    const t = setup();
    const offer = await t.request("/free/offer");
    expect(offer.status).toBe(200);
    expect(await offer.json()).toMatchObject({ limit: 12, tiers: [{ builds: 2 }, { builds: 10 }], assists: { model: "deepseek/deepseek-v4.1-flash", builds: 10 } });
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
    expect(await t.status("ann")).toMatchObject({ used: 0, remaining: 12 });
    // Two attempts at $0.20 each.
    expect(await t.store.budget("launch")).toEqual({ spentMicro: 400_000, reservedMicro: 0 });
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
    expect(await t.status("c")).toMatchObject({ remaining: 12 });
  });

  it("runs one free build at a time per user", async () => {
    const t = setup();
    const store = t.store;
    await store.begin({ id: "r1", uid: "ann", kind: "build", period: "launch", capMicro: 50_000_000, reserveMicro: 500_000, limits: { builds: 12, repairsPerBuild: 2, assists: 10, failures: 6 }, now: Date.parse("2026-12-05T12:00:00Z") });
    expect((await t.build("ann")).json).toMatchObject({ code: "busy" });
  });

  it("releases a run that never finished after the timeout, charging its reservation", async () => {
    const t = setup();
    const start = Date.parse("2026-12-05T12:00:00Z");
    await t.store.begin({ id: "r1", uid: "ann", kind: "build", period: "launch", capMicro: 50_000_000, reserveMicro: 500_000, limits: { builds: 12, repairsPerBuild: 2, assists: 10, failures: 6 }, now: start });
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

describe("tiers", () => {
  it("reads model:effort:count lists, including model ids with a colon", () => {
    expect(parseTiers("anthropic/claude-opus-5.5:low:2, some/model:free:high:3")).toEqual([
      { model: "anthropic/claude-opus-5.5", effort: "low", builds: 2 },
      { model: "some/model:free", effort: "high", builds: 3 },
    ]);
    expect(() => parseTiers("anthropic/claude-opus-5.5:max:2")).toThrow(/effort/);
    expect(() => parseTiers("anthropic/claude-opus-5.5:low:0")).toThrow(/whole number/);
  });
  it("picks the tier for each build number", () => {
    const tiers = parseTiers("a/opus:low:2,b/gpt:medium:10");
    expect([0, 1, 2, 11, 12].map((i) => tierFor(tiers, i).model)).toEqual(["a/opus", "a/opus", "b/gpt", "b/gpt", "b/gpt"]);
  });
});
