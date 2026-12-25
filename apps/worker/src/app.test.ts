import { BuildCallStore, type BuildCallSummary } from "./build-calls";
import { ModerationUses } from "./moderation-uses";
import { NotesUses, notesKey, type NotesLimits } from "./notes";
import { StemsUses, stemsToken, type StemsLimits } from "./stems";
import { PictureUses, type DrawOutcome, type PictureRequest } from "./picture";
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { ChatModel, CompletionRequest } from "@practice-lab/generator";
import type {
  FreeOffer,
  FreeStatus,
  GenerateEvent,
  RunStatus,
} from "@practice-lab/protocol";
import { OpenRouterError } from "@practice-lab/generator";
import {
  RUN_DEADLINE_MS,
  SMALL_BODY_BYTES,
  WEBHOOK_BODY_BYTES,
  createFreeApp,
  validIceServers,
} from "./app";
import {
  budgetPeriod,
  parseTiers,
  readConfig,
  tierFor,
  type FreeConfig,
} from "./config";
import { FreeStore, RUN_TIMEOUT_MS } from "./store";
import { CreditLedger, HOLD_TIMEOUT_MS } from "./ledger";
import type { LessonRoom, ReadLessonRoom } from "./lesson-room";
import { PaymentRecords } from "./payments";
import { stripeSignature } from "./stripe";
import { d1 } from "./test-d1";
import type { UpstreamCredit } from "./upstream";
import { AdminReports } from "./admin-reports";
import { sign, type CompletionCode } from "./codes";
import {
  createDocsLibrary,
  docsLibrary,
  linkTargets,
  titleOf,
} from "./docs-library";

const TOOL_REPLY = `Done.\n\`\`\`html\n<script type="application/lab-manifest">{"id":"x","version":1,"sdkVersion":"0","title":"Drone Lab","category":"Technique","description":"A drone.","instructions":"Play long tones against it."}</script>\n<script>lab.sound.drone("A3")</script>\n\`\`\``;
const APP = "https://practice-lab.example";
const BASE_TOOL = {
  manifest: {
    id: "drone-lab",
    version: 1,
    sdkVersion: "0",
    title: "Drone Lab",
    category: "Technique",
    description: "A drone.",
    permissions: [],
  },
  html: "<p>x</p>",
};

/** A different tool each time (the service tells tools apart by their HTML). */
function numberedTools() {
  let n = 0;
  return () =>
    TOOL_REPLY.replace(
      'lab.sound.drone("A3")',
      `lab.sound.drone("A3"); // ${++n}`,
    );
}
type ToolEvent = Extract<GenerateEvent, { type: "tool" }>;
const toolOf = (result: { events?: GenerateEvent[] }) =>
  (result.events!.at(-1) as ToolEvent).tool;
const fix = (base: unknown) => ({ mode: "repair", base, errors: ["Oops"] });

const LESSON_REPLY =
  "```json\n" +
  JSON.stringify({
    title: "Ear training",
    summary: "We worked on fifths.",
    topics: ["intervals"],
    notes: "## Fifths",
    plan: [],
  }) +
  "\n```";
const PLAN_REPLY = '```json\n{"reply":"Rest tomorrow.","actions":[]}\n```';

function setup(
  options: {
    config?: Partial<FreeConfig>;
    reply?: string | ((request: CompletionRequest) => string);
    cost?: number;
    now?: Date;
    ledger?: CreditLedger;
    payments?: PaymentRecords;
    stripe?: { secretKey: string; webhookSecret: string; fetch?: typeof fetch };
    codeSecret?: string;
    stems?: Partial<StemsLimits>;
    notes?: Partial<NotesLimits>;
    draw?: (request: PictureRequest, paid: boolean) => Promise<DrawOutcome>;
    staff?: string[];
    docs?: boolean;
    turn?: {
      keyId: string;
      apiToken: string;
      fetch?: typeof fetch;
      lessonRooms?: ReadLessonRoom;
    };
    paidChat?: ChatModel;
    chat?: ChatModel;
    adminReports?: boolean;
    buildCalls?: boolean;
    runDeadlineMs?: number;
    indexNow?: { key: string; fetch?: typeof fetch };
    waitUntil?: (promise: Promise<unknown>) => void;
    upstream?: () => Promise<UpstreamCredit>;
  } = {},
) {
  const config: FreeConfig = {
    ...readConfig({
      FIREBASE_PROJECT_ID: "p",
      APP_ORIGINS: APP,
      LAUNCH_ENDS: "2026-12-31",
    }),
    ...options.config,
  };
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = options.chat ?? {
    complete: async (request) => {
      calls.push(request);
      const text =
        typeof options.reply === "function"
          ? options.reply(request)
          : (options.reply ?? TOOL_REPLY);
      return {
        text,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 10,
          completionTokens: 20,
          cachedTokens: 0,
          cost: options.cost ?? 0.1,
        },
      };
    },
  };
  const db = d1();
  const store = new FreeStore(db);
  let clock = options.now ?? new Date("2026-12-05T12:00:00Z");
  const app = createFreeApp({
    config,
    store,
    verify: async (token) =>
      token.startsWith("good-") ? { uid: token.slice(5) } : null,
    verifyAppCheck: async (token) => token === "visitor-check",
    chat,
    sources: { reference: "ref", conventions: "conv", templates: [] },
    ...(options.ledger ? { ledger: options.ledger } : {}),
    ...(options.payments ? { payments: options.payments } : {}),
    ...(options.stripe ? { stripe: options.stripe } : {}),
    ...(options.codeSecret ? { codeSecret: options.codeSecret } : {}),
    ...(options.turn ? { turn: options.turn } : {}),
    ...(options.stems
      ? {
          stems: {
            url: "https://stems.example/separate",
            secret: "stems-secret",
            uses: new StemsUses(db as never),
            limits: { ...STEMS_LIMITS, ...options.stems },
          },
        }
      : {}),
    ...(options.notes
      ? {
          notes: {
            url: "https://notes.example/transcribe",
            secret: "stems-secret",
            uses: new NotesUses(db as never),
            limits: { ...NOTES_LIMITS, ...options.notes },
          },
        }
      : {}),
    moderationUses: new ModerationUses(db),
    ...(options.draw
      ? { pictures: { uses: new PictureUses(db), draw: options.draw } }
      : {}),
    ...(options.staff ? { staff: options.staff } : {}),
    ...(options.docs
      ? {
          docs: createDocsLibrary(
            {
              "../../../docs/rules.md":
                "# Working rules\n\nSee [setup](setup.md).",
              "../../../packages/sdk/REFERENCE.md":
                "# SDK reference\n\nOPENROUTER_API_KEY=sk-or-v1-abcdefghijklmnop\n",
            },
            { "../../../docs/a/pic.png": "data:image/png;base64,iVBORw==" },
            ["apps/worker/src/app.ts", "docs/rules.md"],
          ),
        }
      : {}),
    ...(options.paidChat ? { paidChat: options.paidChat } : {}),
    ...(options.adminReports
      ? {
          adminReports: new AdminReports(db),
          setup: { paidKey: true, relay: false },
        }
      : {}),
    ...(options.buildCalls ? { buildCalls: new BuildCallStore(db) } : {}),
    ...(options.runDeadlineMs ? { runDeadlineMs: options.runDeadlineMs } : {}),
    ...(options.indexNow ? { indexNow: options.indexNow } : {}),
    ...(options.waitUntil ? { waitUntil: options.waitUntil } : {}),
    ...(options.upstream ? { upstream: options.upstream } : {}),
    retrySleep: async () => {},
    // The scripted replies are whole files with no brief (brief.ts and edits.ts have their own tests).
    brief: false,
    edits: false,
    now: () => clock,
  });
  const request = (
    path: string,
    init: {
      user?: string;
      body?: unknown;
      origin?: string;
      replace?: boolean;
    } = {},
  ) =>
    app.request(path, {
      method: init.body ? "POST" : "GET",
      headers: {
        Origin: init.origin ?? APP,
        ...(init.user ? { Authorization: `Bearer good-${init.user}` } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.replace ? { "X-Replace-Running": "1" } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  const status = async (user: string) =>
    (await (await request("/free/status", { user })).json()) as FreeStatus;
  const build = async (
    user: string,
    body: unknown = {
      mode: "create",
      prompt: "a drone",
      model: "openai/gpt-6.2-sol",
      effort: "high",
    },
    replace = false,
  ) => {
    const response = await request("/free/generate", { user, body, replace });
    if (!response.headers.get("content-type")?.includes("ndjson"))
      return {
        status: response.status,
        json: (await response.json()) as { error: string; code: string },
      };
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as GenerateEvent);
    return { status: response.status, events };
  };
  const assist = async (user: string, path: "/free/lesson" | "/free/plan") => {
    const body =
      path === "/free/lesson"
        ? {
            transcript: "We worked on fifths.",
            model: "anthropic/claude-opus-5.5",
          }
        : {
            messages: [{ role: "user", text: "Plan my week" }],
            context: "{}",
            model: "anthropic/claude-opus-5.5",
            effort: "high",
          };
    const response = await request(path, { user, body });
    if (!response.headers.get("content-type")?.includes("ndjson"))
      return {
        status: response.status,
        json: (await response.json()) as { error: string; code: string },
      };
    return {
      status: response.status,
      events: (await response.text())
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as { type: string }),
    };
  };
  return {
    request,
    status,
    build,
    assist,
    calls,
    store,
    db,
    app,
    setClock: (next: Date) => {
      clock = next;
    },
    now: () => clock.getTime(),
  };
}

/** A signed-out visitor's build from `ip`, read to the end. */
async function visitFrom(app: ReturnType<typeof createFreeApp>, ip: string) {
  const response = await app.request("/free/generate", {
    method: "POST",
    headers: {
      Origin: APP,
      "Content-Type": "application/json",
      "CF-Connecting-IP": ip,
      "X-Firebase-AppCheck": "visitor-check",
    },
    body: JSON.stringify({ mode: "create", prompt: "a drone" }),
  });
  return { status: response.status, body: await response.text() };
}

describe("free builds", () => {
  it("tells a free user their request was refused by the provider's content check, and records why", async () => {
    const flagged: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "OpenRouter error 403: flagged",
          403,
          undefined,
          {
            code: 403,
            message: 'Your input was flagged for "harassment".',
            reasons: ["harassment"],
          },
        );
      },
    };
    const t = setup({ chat: flagged });
    const logged: string[] = [];
    const spy = vi
      .spyOn(console, "error")
      .mockImplementation((line: unknown) => void logged.push(String(line)));
    const result = await t.build("ann");
    spy.mockRestore();
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "content_refused",
    });
    expect(JSON.stringify(result.events)).toContain("content check refused");
    const row = await t.db
      .prepare("SELECT error FROM free_runs WHERE uid = ?")
      .bind("ann")
      .first<{ error: string }>();
    expect(row?.error).toContain(
      "[content_refused: status 403; code 403; reasons harassment",
    );
    expect(logged.find((l) => l.includes("free_failed"))).toContain(
      '"refusal":"content_refused"',
    );
  });

  it("keeps a free 402's own message (no paid_limit offer for free AI)", async () => {
    const broke: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "Your OpenRouter account is out of credits.",
          402,
          undefined,
          { code: 402, message: "Insufficient credits" },
        );
      },
    };
    const t = setup({ chat: broke });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await t.build("ann");
    spy.mockRestore();
    const last = result.events?.at(-1) as
      | { code?: string; message?: string }
      | undefined;
    expect(last?.code).toBeUndefined();
    expect(last?.message).toContain("out of credits");
  });

  it("gives a signed-out visitor no free build: sign in, or use your own key (Bryan, 8 December)", async () => {
    const t = setup();
    // With or without App Check, from any network: free AI is for accounts only.
    for (const ip of ["192.0.2.1", "2001:db8:a:b::1"]) {
      const refused = await visitFrom(t.app, ip);
      expect(refused.status).toBe(401);
      expect(JSON.parse(refused.body)).toMatchObject({
        code: "signed_out",
        error: expect.stringMatching(
          /Free AI needs an account.*own OpenRouter key/,
        ),
      });
    }
    expect(t.calls).toHaveLength(0);
    // Signed in, the account's free builds work as before.
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
  });

  it("gives a signed-in user 2 builds on Opus, then 10 on GPT, whatever model they asked for", async () => {
    const t = setup();
    expect(await t.status("ann")).toMatchObject({
      limit: 12,
      used: 0,
      remaining: 12,
      budgetOpen: true,
      tiers: [
        { model: "anthropic/claude-opus-5.5", effort: "low", builds: 2 },
        { model: "openai/gpt-6.2-sol", effort: "medium", builds: 10 },
      ],
      model: "anthropic/claude-opus-5.5",
      effort: "low",
    });

    const first = await t.build("ann");
    expect(first.events?.at(-1)).toMatchObject({
      type: "tool",
      tool: { manifest: { title: "Drone Lab" } },
    });
    await t.build("ann");
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([
      ["anthropic/claude-opus-5.5", "low"],
      ["anthropic/claude-opus-5.5", "low"],
    ]);
    expect(await t.status("ann")).toMatchObject({
      used: 2,
      remaining: 10,
      model: "openai/gpt-6.2-sol",
      effort: "medium",
    });

    for (let i = 0; i < 10; i++)
      expect((await t.build("ann")).events?.at(-1)).toMatchObject({
        type: "tool",
      });
    expect(
      t.calls
        .slice(2)
        .every(
          (c) => c.model === "openai/gpt-6.2-sol" && c.effort === "medium",
        ),
    ).toBe(true);
    expect(await t.status("ann")).toMatchObject({
      used: 12,
      remaining: 0,
      model: "openai/gpt-6.2-sol",
    });

    // Then building stops: the DeepSeek requests are for lesson notes and the planner only (7 December).
    const last = await t.build("ann");
    expect(last.status).toBe(403);
    expect(last.json).toMatchObject({
      code: "used_up",
      error: expect.stringContaining("Buy credits"),
    });
    expect(t.calls).toHaveLength(12);
    expect(await t.status("ann")).toMatchObject({
      used: 12,
      remaining: 0,
      assists: { used: 0, remaining: 10 },
    });
    // Each account has its own.
    expect(await t.status("bob")).toMatchObject({ remaining: 12 });
  });

  it("does not give a user's free builds back when the shared budget starts a new month", async () => {
    const t = setup();
    await t.build("ann");
    expect(await t.status("ann")).toMatchObject({ used: 1, remaining: 11 });
    t.setClock(new Date("2027-03-15T00:00:00Z"));
    const later = await t.status("ann");
    expect(later).toMatchObject({ used: 1, remaining: 11 });
    expect(later.resetsAt.startsWith("2027-04")).toBe(true);
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await t.status("ann")).toMatchObject({ used: 2, remaining: 10 });
  });

  it("fixes a tool with the model that built it, without using a build", async () => {
    const t = setup({ reply: numberedTools() });
    const first = toolOf(await t.build("ann"));
    await t.build("ann");
    const third = toolOf(await t.build("ann"));
    await t.build("ann", fix(first));
    expect(t.calls.at(-1)).toMatchObject({
      model: "anthropic/claude-opus-5.5",
      effort: "low",
    });
    await t.build("ann", fix(third));
    expect(t.calls.at(-1)).toMatchObject({
      model: "openai/gpt-6.2-sol",
      effort: "medium",
    });
    expect(await t.status("ann")).toMatchObject({
      used: 3,
      assists: { used: 0 },
    });
  });

  it("allows 2 fixes per build, then refuses without using a DeepSeek request", async () => {
    const t = setup({ reply: numberedTools() });
    let tool = toolOf(await t.build("ann"));
    expect(await t.status("ann")).toMatchObject({ repairsRemaining: 2 });
    for (let i = 0; i < 2; i++) tool = toolOf(await t.build("ann", fix(tool)));
    expect(t.calls.map((c) => c.model)).toEqual(
      Array(3).fill("anthropic/claude-opus-5.5"),
    );
    expect(await t.status("ann")).toMatchObject({ repairsRemaining: 0 });
    const refused = await t.build("ann", fix(tool));
    expect(refused.status).toBe(403);
    expect(refused.json).toMatchObject({ code: "used_up" });
    expect(t.calls).toHaveLength(3);
    expect(await t.status("ann")).toMatchObject({
      used: 1,
      remaining: 11,
      assists: { used: 0, remaining: 10 },
    });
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
    for (let i = 0; i < 6; i++)
      expect((await t.build("ann")).events?.at(-1)).toMatchObject({
        type: "error",
      });
    const refused = await t.build("ann");
    expect(refused.status).toBe(403);
    expect(refused.json).toMatchObject({
      code: "failing",
      error: expect.stringContaining("paused"),
    });
    expect((await t.assist("ann", "/free/plan")).json).toMatchObject({
      code: "failing",
    });
    expect(await t.status("ann")).toMatchObject({
      used: 0,
      remaining: 12,
      paused: true,
    });
    expect(await t.status("bob")).toMatchObject({ paused: false });
    // Others are unaffected.
    expect((await t.build("bob")).events?.at(-1)).toMatchObject({
      type: "error",
    });
  });

  it("gives 10 requests on DeepSeek for lesson notes and the planner, apart from tool builds", async () => {
    const t = setup({
      reply: (request) =>
        JSON.stringify(request.messages[0]).includes("practice planner")
          ? PLAN_REPLY
          : LESSON_REPLY,
      cost: 0.01,
    });
    expect((await t.status("ann")).assists).toEqual({
      limit: 10,
      used: 0,
      remaining: 10,
      model: "deepseek/deepseek-v4.1-flash",
      effort: "medium",
    });
    expect(
      (await t.assist("ann", "/free/lesson")).events?.at(-1),
    ).toMatchObject({ type: "lesson" });
    expect((await t.assist("ann", "/free/plan")).events?.at(-1)).toMatchObject({
      type: "plan",
    });
    expect(
      t.calls.every(
        (c) =>
          c.model === "deepseek/deepseek-v4.1-flash" && c.effort === "medium",
      ),
    ).toBe(true);
    for (let i = 0; i < 8; i++)
      await t.assist("ann", i % 2 ? "/free/plan" : "/free/lesson");
    const eleventh = await t.assist("ann", "/free/plan");
    expect(eleventh.status).toBe(403);
    expect(eleventh.json).toMatchObject({
      code: "used_up",
      error: expect.stringContaining(
        "10 free AI requests for lesson notes and the planner",
      ),
    });
    // Tool builds are untouched.
    expect(await t.status("ann")).toMatchObject({
      used: 0,
      remaining: 12,
      assists: { used: 10, remaining: 0 },
    });
    expect(await t.store.budget("launch")).toEqual({
      spentMicro: 100_000,
      reservedMicro: 0,
    });
  });

  it("tells anyone what an account gets, without signing in", async () => {
    const t = setup();
    const offer = await t.request("/free/offer");
    expect(offer.status).toBe(200);
    expect(await offer.json()).toMatchObject({
      limit: 12,
      tiers: [{ builds: 2 }, { builds: 10 }],
      assists: { model: "deepseek/deepseek-v4.1-flash", builds: 10 },
    });
    // No Stripe here, so nothing is on sale.
    expect(
      ((await (await t.request("/free/offer")).json()) as { packs: unknown[] })
        .packs,
    ).toEqual([]);
  });

  it("refuses requests that aren't signed in or don't come from the app", async () => {
    const t = setup();
    expect((await t.request("/free/status")).status).toBe(401);
    expect(
      (
        await t.request("/free/status", {
          user: "ann",
          origin: "https://evil.example",
        })
      ).status,
    ).toBe(403);
    const preflight = await t.request("/free/status", { origin: APP });
    expect(preflight.status).toBe(401);
  });

  it("lets the browser send every header the web app sends (CORS preflight)", async () => {
    const t = setup();
    // Every custom "X-…" header the web app sets anywhere, plus the standard ones it sends.
    const web = new URL("../../web/src/", import.meta.url);
    const custom = new Set<string>();
    for (const file of readdirSync(web, { recursive: true }) as string[]) {
      if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file)) continue;
      for (const match of readFileSync(new URL(file, web), "utf8").matchAll(
        /["'](X-[A-Za-z-]+)["']\s*:/g,
      ))
        custom.add(match[1]!);
    }
    expect([...custom]).toEqual(
      expect.arrayContaining(["X-Firebase-AppCheck", "X-Replace-Running"]),
    );
    const sent = ["Authorization", "Content-Type", ...custom];
    const preflight = await t.app.request("/free/generate", {
      method: "OPTIONS",
      headers: {
        Origin: APP,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": sent.join(", ").toLowerCase(),
      },
    });
    expect(preflight.headers.get("access-control-allow-origin")).toBe(APP);
    const allowed = (
      preflight.headers.get("access-control-allow-headers") ?? ""
    )
      .toLowerCase()
      .split(/\s*,\s*/);
    for (const header of sent) expect(allowed).toContain(header.toLowerCase());
  });

  it("doesn't count a build that fails, but charges what it cost", async () => {
    const t = setup({ reply: "No tool here, sorry.", cost: 0.2 });
    const failed = await t.build("ann");
    expect(failed.events?.at(-1)).toMatchObject({ type: "error" });
    expect(await t.status("ann")).toMatchObject({ used: 0, remaining: 12 });
    // Two attempts at $0.20 each.
    expect(await t.store.budget("launch")).toEqual({
      spentMicro: 400_000,
      reservedMicro: 0,
    });
  });

  it("stops when everyone's builds have spent the budget, and says why", async () => {
    // $1 cap, $0.50 held per build, each build really costing $0.40.
    const t = setup({
      config: { launchCapUsd: 1, reserveUsd: 0.5 },
      cost: 0.4,
    });
    await t.build("a");
    await t.build("b");
    expect(await t.status("c")).toMatchObject({ budgetOpen: false });
    const refused = await t.build("c");
    expect(refused.status).toBe(503);
    expect(refused.json).toMatchObject({
      code: "budget",
      error: expect.stringContaining(
        "Other new users have used up this month's free AI budget",
      ),
    });
    expect(refused.json?.error).toContain("January 1");
    // A refused build doesn't use one of theirs.
    expect(await t.status("c")).toMatchObject({ remaining: 12 });
  });

  it("runs one free build at a time per user", async () => {
    const t = setup();
    const store = t.store;
    await store.begin({
      id: "r1",
      uid: "ann",
      kind: "build",
      period: "launch",
      capMicro: 50_000_000,
      reserveMicro: 500_000,
      limits: { builds: 12, repairsPerBuild: 2, assists: 10, failures: 6 },
      now: Date.parse("2026-12-05T12:00:00Z"),
    });
    expect((await t.build("ann")).json).toMatchObject({
      code: "busy",
      replaceable: true,
    });
  });

  it("starts this build in place of the one already running when asked", async () => {
    const t = setup();
    await t.store.begin({
      id: "r1",
      uid: "ann",
      kind: "build",
      period: "launch",
      capMicro: 50_000_000,
      reserveMicro: 500_000,
      limits: { builds: 12, repairsPerBuild: 2, assists: 10, failures: 6 },
      now: Date.parse("2026-12-05T12:00:00Z"),
    });
    const replaced = await t.build(
      "ann",
      {
        mode: "create",
        prompt: "a drone",
        model: "openai/gpt-6.2-sol",
        effort: "high",
      },
      true,
    );
    expect(replaced.events?.at(-1)).toMatchObject({ type: "tool" });
    expect(await t.status("ann")).toMatchObject({ used: 1 });
  });

  it("stops the free run that's streaming and starts the new one", async () => {
    let calls = 0;
    const chat: ChatModel = {
      async complete(request) {
        calls += 1;
        if (calls === 1) {
          return new Promise((_resolve, reject) => {
            const fail = () => reject(new Error("aborted"));
            if (request.signal?.aborted) fail();
            else
              request.signal?.addEventListener("abort", fail, { once: true });
          });
        }
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 10,
            completionTokens: 20,
            cachedTokens: 0,
            cost: 0.1,
          },
        };
      },
    };
    const t = setup({ chat });
    let firstSettled = false;
    const first = t.build("ann").finally(() => {
      firstSettled = true;
    });
    for (let i = 0; i < 50 && calls === 0; i++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toBe(1);
    expect(firstSettled).toBe(false);
    const second = await t.build(
      "ann",
      {
        mode: "create",
        prompt: "a drone",
        model: "openai/gpt-6.2-sol",
        effort: "high",
      },
      true,
    );
    expect(second.events?.at(-1)).toMatchObject({ type: "tool" });
    const stopped = await first;
    expect(stopped.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "error",
          message: "Stopped because a newer request started.",
        }),
      ]),
    );
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 1,
      failures: 1,
    });
  });

  it("releases a run that never finished after the timeout, charging its reservation", async () => {
    const t = setup();
    const start = Date.parse("2026-12-05T12:00:00Z");
    await t.store.begin({
      id: "r1",
      uid: "ann",
      kind: "build",
      period: "launch",
      capMicro: 50_000_000,
      reserveMicro: 500_000,
      limits: { builds: 12, repairsPerBuild: 2, assists: 10, failures: 6 },
      now: start,
    });
    t.setClock(new Date(start + RUN_TIMEOUT_MS + 1000));
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    const budget = await t.store.budget("launch");
    expect(budget.reservedMicro).toBe(0);
    expect(budget.spentMicro).toBe(500_000 + 100_000);
    expect(await t.status("ann")).toMatchObject({ used: 1 });
  });
});

describe("long requests (bug hunt AE)", () => {
  const START = Date.parse("2026-12-05T12:00:00Z");
  const done = (request: CompletionRequest) => ({
    text: TOOL_REPLY,
    finishReason: "stop" as const,
    usage: {
      model: request.model,
      promptTokens: 10,
      completionTokens: 20,
      cachedTokens: 0,
      cost: 0.1,
    },
  });
  /** A model whose first call waits until it's let go (or aborted); later calls answer at once. */
  function slowFirstCall(): {
    chat: ChatModel;
    started: () => boolean;
    release: () => void;
  } {
    let calls = 0;
    let release = () => {};
    const chat: ChatModel = {
      async complete(request) {
        if (++calls > 1) return done(request);
        return new Promise((resolve, reject) => {
          release = () => resolve(done(request));
          request.signal?.addEventListener(
            "abort",
            () => reject(new Error("aborted")),
            { once: true },
          );
        });
      },
    };
    return { chat, started: () => calls > 0, release: () => release() };
  }
  const waitFor = async (condition: () => boolean) => {
    for (let i = 0; i < 100 && !condition(); i++)
      await new Promise((resolve) => setTimeout(resolve, 10));
    expect(condition()).toBe(true);
  };
  const paidConfig = {
    billing: {
      ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
      live: true,
      holdUsd: 1,
      paidModels: ["openai/gpt-6.2-sol"],
      paidMaxTokens: 32_000,
    },
  };
  const credits = { mode: "create", prompt: "a drone", payWith: "credits" };

  it("stops every request comfortably before its hold or run could be reclaimed", () => {
    expect(RUN_DEADLINE_MS).toBeLessThanOrEqual(
      Math.min(HOLD_TIMEOUT_MS, RUN_TIMEOUT_MS) - 2 * 60_000,
    );
  });

  it("stops a free build at the deadline, says so, and frees the slot and the reservation", async () => {
    const slow = slowFirstCall();
    const t = setup({ chat: slow.chat, runDeadlineMs: 50 });
    const result = await t.build("ann");
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      message: expect.stringContaining("took too long"),
    });
    expect(await t.store.budget("launch")).toMatchObject({ reservedMicro: 0 });
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 0,
      failures: 1,
    });
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
  });

  it("stops a paid build at the deadline and charges nothing", async () => {
    const slow = slowFirstCall();
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const t = setup({
      chat: slow.chat,
      ledger,
      config: paidConfig,
      runDeadlineMs: 50,
    });
    const result = await t.build("a", credits);
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      message: expect.stringContaining("took too long"),
    });
    expect(await ledger.balance("a")).toEqual({
      balanceMicro: 5_000_000,
      reservedMicro: 0,
      availableMicro: 5_000_000,
    });
  });

  it("still charges a paid build whose hold expired while it ran", async () => {
    const slow = slowFirstCall();
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await ledger.credit({
      uid: "b",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const t = setup({
      chat: slow.chat,
      ledger,
      config: paidConfig,
      now: new Date(START),
    });
    const first = t.build("a", credits);
    await waitFor(slow.started);
    // Someone else's request after the hold timeout expires a's hold while a's build is running.
    t.setClock(new Date(START + HOLD_TIMEOUT_MS + 60_000));
    expect((await t.build("b", credits)).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await ledger.balance("a")).toMatchObject({ reservedMicro: 0 });
    slow.release();
    expect((await first).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(await ledger.balance("a")).toEqual({
      balanceMicro: 4_900_000,
      reservedMicro: 0,
      availableMicro: 4_900_000,
    });
    expect(
      (await ledger.history("a"))
        .filter((e) => e.kind === "usage")
        .map((e) => e.amountMicro),
    ).toEqual([-100_000]);
  });

  it("counts a free build that worked after the reclaimer closed it as timed out", async () => {
    const slow = slowFirstCall();
    const t = setup({ chat: slow.chat, now: new Date(START) });
    const first = t.build("ann");
    await waitFor(slow.started);
    t.setClock(new Date(START + RUN_TIMEOUT_MS + 60_000));
    expect((await t.build("bob")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 0,
      failures: 1,
    });
    slow.release();
    const tool = toolOf(await first);
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 1,
      failures: 0,
    });
    // Charged what it cost, not its whole reservation; and fixing the tool is a fix, not a build.
    expect(await t.store.budget("launch")).toEqual({
      spentMicro: 200_000,
      reservedMicro: 0,
    });
    expect((await t.build("ann", fix(tool))).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await t.store.usage("ann")).toMatchObject({ builds: 1, repairs: 1 });
  });
});

describe("budget periods", () => {
  const config = readConfig({
    FIREBASE_PROJECT_ID: "p",
    LAUNCH_ENDS: "2026-12-31",
    LAUNCH_CAP_USD: "50",
    MONTHLY_CAP_USD: "10",
  });
  it("uses the launch cap until the end of the launch day, then one budget per calendar month", () => {
    expect(budgetPeriod(config, new Date("2026-11-30T09:00:00Z"))).toEqual({
      period: "launch",
      capMicro: 50_000_000,
      resetsAt: "2027-01-01T00:00:00.000Z",
    });
    expect(
      budgetPeriod(config, new Date("2026-12-31T23:59:00Z")),
    ).toMatchObject({ period: "launch" });
    expect(budgetPeriod(config, new Date("2027-01-01T00:00:00Z"))).toEqual({
      period: "2027-01",
      capMicro: 10_000_000,
      resetsAt: "2027-02-01T00:00:00.000Z",
    });
  });
});

describe("tiers", () => {
  it("reads model:effort:count lists, including model ids with a colon", () => {
    expect(
      parseTiers("anthropic/claude-opus-5.5:low:2, some/model:free:high:3"),
    ).toEqual([
      { model: "anthropic/claude-opus-5.5", effort: "low", builds: 2 },
      { model: "some/model:free", effort: "high", builds: 3 },
    ]);
    expect(() => parseTiers("anthropic/claude-opus-5.5:max:2")).toThrow(
      /effort/,
    );
    expect(() => parseTiers("anthropic/claude-opus-5.5:low:0")).toThrow(
      /whole number/,
    );
  });
  it("picks the tier for each build number", () => {
    const tiers = parseTiers("a/opus:low:2,b/gpt:medium:10");
    expect([0, 1, 2, 11, 12].map((i) => tierFor(tiers, i).model)).toEqual([
      "a/opus",
      "a/opus",
      "b/gpt",
      "b/gpt",
      "b/gpt",
    ]);
  });
});

describe("credits endpoint", () => {
  it("answers with the signed-in user's balance and ledger", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "user-1",
      kind: "grant",
      amountMicro: 2_000_000,
      note: "Welcome",
      now: 1,
    });
    const response = await setup({ ledger }).request("/free/credits", {
      user: "user-1",
    });
    const body = (await response.json()) as {
      enabled: boolean;
      availableMicro: number;
      history: { kind: string; note: string }[];
    };
    expect(body.enabled).toBe(true);
    expect(body.availableMicro).toBe(2_000_000);
    expect(body.history[0]).toMatchObject({ kind: "grant", note: "Welcome" });
  });
});

describe("the paid TURN relay", () => {
  const turn = (ok = true) => {
    const calls: string[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls.push(String(init.body));
      return ok
        ? Response.json({
            iceServers: {
              urls: ["turn:turn.example"],
              username: "u",
              credential: "c",
            },
          })
        : new Response("no", { status: 500 });
    }) as unknown as typeof fetch;
    return { calls, config: { keyId: "k", apiToken: "t", fetch: fetcher } };
  };

  it("says what an hour costs before anyone pays", async () => {
    const response = await setup({
      ledger: new CreditLedger(d1()),
      turn: turn().config,
    }).request("/free/turn", { user: "a" });
    // creditsPerUsd: 1 credit per cent of the first pack's price ($5 for $3.57 of AI → 140 a dollar).
    expect(await response.json()).toEqual({
      available: true,
      hourMicro: 1_000_000,
      creditsPerUsd: expect.closeTo(140, 3),
      dailyHours: 4,
    });
  });

  it("charges an hour of credit up front for a one-hour credential", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "purchase",
      amountMicro: 1_500_000,
      ref: "p1",
      now: 1,
    });
    const relay = turn();
    const app = setup({ ledger, turn: relay.config });
    const response = await app.request("/free/turn", { user: "a", body: {} });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      iceServers: { urls: ["turn:turn.example"] },
      chargedMicro: 1_000_000,
    });
    expect(JSON.parse(relay.calls[0]!)).toEqual({ ttl: 3_600 });
    expect((await ledger.balance("a")).availableMicro).toBe(500_000);
    // Not enough left for another hour: refused, and no credential is made.
    const again = await app.request("/free/turn", { user: "a", body: {} });
    expect(again.status).toBe(402);
    expect(relay.calls).toHaveLength(1);
  });

  it("charges nothing when the relay service fails", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "purchase",
      amountMicro: 2_000_000,
      ref: "p1",
      now: 1,
    });
    const response = await setup({ ledger, turn: turn(false).config }).request(
      "/free/turn",
      { user: "a", body: {} },
    );
    expect(response.status).toBe(502);
    expect((await ledger.balance("a")).availableMicro).toBe(2_000_000);
  });

  it("limits each account to a few relay hours a day", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "purchase",
      amountMicro: 10_000_000,
      ref: "p1",
      now: 1,
    });
    const app = setup({
      ledger,
      turn: turn().config,
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          turnDailyHours: 2,
        },
      },
    });
    expect(
      (await app.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(200);
    expect(
      (await app.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(200);
    const third = await app.request("/free/turn", { user: "a", body: {} });
    expect(third.status).toBe(429);
    expect((await ledger.balance("a")).availableMicro).toBe(8_000_000);
  });

  it("needs a signed-in user", async () => {
    const response = await setup({
      ledger: new CreditLedger(d1()),
      turn: turn().config,
    }).request("/free/turn", { body: {} });
    expect(response.status).toBe(401);
  });

  // Security audit, task 32.
  const funded = async (micro = 10_000_000) => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "purchase",
      amountMicro: micro,
      ref: "p1",
      now: 1,
    });
    return ledger;
  };
  const billing = (extra: Partial<FreeConfig["billing"]>) => ({
    billing: { ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing, ...extra },
  });
  /** A relay service that answers with `body` (JSON) and counts calls. */
  const answering = (body: unknown) => {
    const calls: string[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls.push(String(init.body));
      return typeof body === "string"
        ? new Response(body, { status: 200 })
        : Response.json(body);
    }) as unknown as typeof fetch;
    return { calls, config: { keyId: "k", apiToken: "t", fetch: fetcher } };
  };

  it("sells the account's last hour only once when two requests arrive together", async () => {
    const ledger = await funded();
    const relay = turn();
    const app = setup({
      ledger,
      turn: relay.config,
      config: billing({ turnDailyHours: 1 }),
    });
    const [a, b] = await Promise.all([
      app.request("/free/turn", { user: "a", body: {} }),
      app.request("/free/turn", { user: "a", body: {} }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 429]);
    expect(relay.calls).toHaveLength(1);
    expect((await ledger.balance("a")).balanceMicro).toBe(9_000_000);
  });

  it("doesn't count a failed attempt toward the daily hours", async () => {
    const ledger = await funded();
    const app = setup({
      ledger,
      turn: turn(false).config,
      config: billing({ turnDailyHours: 1 }),
    });
    expect(
      (await app.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(502);
    const working = setup({
      ledger,
      turn: turn().config,
      config: billing({ turnDailyHours: 1 }),
    });
    expect(
      (await working.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(200);
  });

  it("charges nothing for an answer that isn't a usable credential", async () => {
    for (const body of [
      "not json",
      { iceServers: [] },
      { iceServers: { urls: ["turn:x.example"] } },
      { iceServers: { urls: "stun:x.example" } },
      {},
    ]) {
      const ledger = await funded();
      const relay = answering(body);
      const response = await setup({ ledger, turn: relay.config }).request(
        "/free/turn",
        { user: "a", body: {} },
      );
      expect(response.status).toBe(502);
      expect(await response.json()).not.toHaveProperty("iceServers");
      expect(await ledger.balance("a")).toEqual({
        balanceMicro: 10_000_000,
        reservedMicro: 0,
        availableMicro: 10_000_000,
      });
    }
  });

  it("answers a retry with the same requestId from the hour already paid for", async () => {
    const ledger = await funded();
    const relay = turn();
    const app = setup({ ledger, turn: relay.config });
    const first = await app.request("/free/turn", {
      user: "a",
      body: { requestId: "room-1-abcdef" },
    });
    const firstBody = (await first.json()) as {
      expiresAt: number;
      chargedMicro: number;
    };
    app.setClock(new Date("2026-12-05T12:20:00Z"));
    const retry = await app.request("/free/turn", {
      user: "a",
      body: { requestId: "room-1-abcdef" },
    });
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({
      expiresAt: firstBody.expiresAt,
      chargedMicro: 1_000_000,
      replayed: true,
      iceServers: { urls: ["turn:turn.example"] },
    });
    // Charged once; the replayed credential ends when the paid hour does.
    expect((await ledger.balance("a")).balanceMicro).toBe(9_000_000);
    expect(JSON.parse(relay.calls[1]!)).toEqual({ ttl: 40 * 60 });
    // Another requestId is another hour.
    expect(
      (
        await app.request("/free/turn", {
          user: "a",
          body: { requestId: "room-1-ghijkl" },
        })
      ).status,
    ).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(8_000_000);
    // After the hour, the old id doesn't buy or replay anything.
    app.setClock(new Date("2026-12-05T13:00:00Z"));
    const late = await app.request("/free/turn", {
      user: "a",
      body: { requestId: "room-1-abcdef" },
    });
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ code: "turn_ended" });
  });

  it("charges once when the same requestId arrives twice at once", async () => {
    const ledger = await funded();
    const relay = turn();
    const app = setup({ ledger, turn: relay.config });
    const send = () =>
      app.request("/free/turn", {
        user: "a",
        body: { requestId: "same-request-1" },
      });
    const statuses = (await Promise.all([send(), send()]))
      .map((r) => r.status)
      .sort();
    expect(statuses).toEqual([200, 409]);
    expect((await ledger.balance("a")).balanceMicro).toBe(9_000_000);
  });

  it("lets a requestId try again after its attempt failed", async () => {
    const ledger = await funded();
    const failing = setup({ ledger, turn: turn(false).config });
    expect(
      (
        await failing.request("/free/turn", {
          user: "a",
          body: { requestId: "retry-me-123" },
        })
      ).status,
    ).toBe(502);
    const working = setup({ ledger, turn: turn().config });
    expect(
      (
        await working.request("/free/turn", {
          user: "a",
          body: { requestId: "retry-me-123" },
        })
      ).status,
    ).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(9_000_000);
  });

  it("sells the relay only to someone with a seat in an open lesson, read with their own token", async () => {
    const open = Date.parse("2026-12-05T13:00:00Z");
    const rooms: Record<string, LessonRoom> = {
      lesson: { hostId: "a", guestId: "b", status: "open", expiresAt: open },
      ended: { hostId: "a", guestId: "b", status: "ended", expiresAt: open },
      expired: {
        hostId: "a",
        guestId: null,
        status: "open",
        expiresAt: Date.parse("2026-12-05T11:00:00Z"),
      },
    };
    const tokens: string[] = [];
    const lessonRooms: ReadLessonRoom = async (roomId, token) => {
      tokens.push(token);
      return roomId === "down" ? "unreachable" : (rooms[roomId] ?? null);
    };
    const ledger = await funded();
    await ledger.credit({
      uid: "b",
      kind: "purchase",
      amountMicro: 10_000_000,
      ref: "p2",
      now: 1,
    });
    const app = setup({ ledger, turn: { ...turn().config, lessonRooms } });
    const send = (user: string, body: object) =>
      app.request("/free/turn", { user, body });

    expect((await send("a", {})).status).toBe(400);
    expect(await (await send("a", { roomId: "../x" })).json()).toMatchObject({
      code: "not_in_lesson",
    });
    for (const [user, roomId] of [
      ["c", "lesson"],
      ["a", "ended"],
      ["a", "expired"],
      ["a", "missing"],
    ]) {
      const refused = await send(user!, { roomId });
      expect(refused.status).toBe(403);
      expect(await refused.json()).toMatchObject({ code: "not_in_lesson" });
    }
    expect((await send("a", { roomId: "down" })).status).toBe(503);
    // Nothing was charged for any of those.
    expect((await ledger.balance("a")).balanceMicro).toBe(10_000_000);

    // The host and the guest can.
    expect((await send("a", { roomId: "lesson" })).status).toBe(200);
    expect(
      (await send("b", { roomId: "lesson", requestId: "guest-hour-1" })).status,
    ).toBe(200);
    expect(tokens.at(-1)).toBe("good-b");
  });

  it("refuses a malformed requestId", async () => {
    const response = await setup({
      ledger: await funded(),
      turn: turn().config,
    }).request("/free/turn", { user: "a", body: { requestId: "short" } });
    expect(response.status).toBe(400);
  });

  it("stops selling for everyone at the service-wide daily hours", async () => {
    const ledger = await funded();
    await ledger.credit({
      uid: "b",
      kind: "purchase",
      amountMicro: 10_000_000,
      ref: "p2",
      now: 1,
    });
    const app = setup({
      ledger,
      turn: turn().config,
      config: billing({ turnServiceDailyHours: 1 }),
    });
    expect(
      (await app.request("/free/turn", { user: "a", body: {} })).status,
    ).toBe(200);
    const other = await app.request("/free/turn", { user: "b", body: {} });
    expect(other.status).toBe(503);
    expect(await other.json()).toMatchObject({ code: "turn_service_limit" });
    expect((await ledger.balance("b")).balanceMicro).toBe(10_000_000);
  });

  it("checks ICE servers", () => {
    const relay = {
      urls: ["turn:a.example:3478?transport=udp", "turns:a.example:5349"],
      username: "u",
      credential: "c",
    };
    expect(validIceServers(relay)).toBe(relay);
    expect(validIceServers([{ urls: "stun:a.example" }, relay])).toEqual([
      { urls: "stun:a.example" },
      relay,
    ]);
    expect(validIceServers([{ urls: "stun:a.example" }])).toBeNull();
    expect(
      validIceServers({ ...relay, urls: ["https://evil.example"] }),
    ).toBeNull();
    expect(validIceServers({ ...relay, credential: "" })).toBeNull();
    expect(validIceServers(null)).toBeNull();
  });
});

describe("buying and spending credits", () => {
  const live = (
    ledger: CreditLedger,
    fetcher?: typeof fetch,
    payments?: PaymentRecords,
  ) =>
    setup({
      ledger,
      payments: payments ?? new PaymentRecords(d1()),
      config: { billing: BILLING },
      stripe: {
        secretKey: "sk_test",
        webhookSecret: "whsec_test",
        ...(fetcher ? { fetch: fetcher } : {}),
      },
    });
  const BILLING: FreeConfig["billing"] = {
    live: true,
    holdUsd: 1,
    buildHoldUsd: 2,
    automaticTax: false,
    appCheck: false,
    turnHourUsd: 1,
    turnDailyHours: 4,
    turnServiceDailyHours: 100,
    paidModels: ["openai/gpt-6.2-sol"],
    paidMaxTokens: 32_000,
    upstreamLowUsd: 20,
    upstreamStopUsd: 5,
    packs: [{ id: "small", priceCents: 500, creditMicro: 2_500_000 }],
    creditsPerUsd: 200,
  };
  const checkoutFetch = (async () =>
    Response.json({
      id: "cs_1",
      url: "https://checkout.stripe.com/pay",
    })) as unknown as typeof fetch;
  /** A ledger and payment records on one database, like the Worker's D1. */
  const books = () => {
    const db = d1();
    return { ledger: new CreditLedger(db), payments: new PaymentRecords(db) };
  };

  it("lists the packs on sale in the public offer, for the pricing page", async () => {
    const t = live(books().ledger);
    const offer = (await (await t.request("/free/offer")).json()) as {
      packs: unknown[];
    };
    expect(offer.packs).toEqual([
      { id: "small", priceCents: 500, creditMicro: 2_500_000 },
    ]);
  });
  const signed = async (event: unknown) => {
    const payload = JSON.stringify(event);
    const t = Math.floor(new Date("2026-12-05T12:00:00Z").getTime() / 1000);
    return {
      payload,
      signature: `t=${t},v1=${await stripeSignature(payload, "whsec_test", t)}`,
    };
  };
  const webhook = async (
    app: {
      request: (
        path: string,
        init: RequestInit,
      ) => Response | Promise<Response>;
    },
    event: unknown,
    sig?: string,
  ) => {
    const { payload, signature } = await signed(event);
    return app.request("/stripe/webhook", {
      method: "POST",
      headers: {
        "stripe-signature": sig ?? signature,
        "content-type": "application/json",
      },
      body: payload,
    });
  };
  const paid = (
    id = "evt_1",
    {
      subtotal = 500,
      total = subtotal,
      legacy = false,
    }: { subtotal?: number; total?: number; legacy?: boolean } = {},
  ) => ({
    id,
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_1",
        payment_status: "paid",
        payment_intent: "pi_1",
        amount_subtotal: subtotal,
        amount_total: total,
        currency: "usd",
        metadata: legacy ? {} : { pack_price_is_total: "true" },
      },
    },
  });

  it("won't sell credits while billing is off", async () => {
    const response = await setup({ ledger: new CreditLedger(d1()) }).request(
      "/free/checkout",
      { user: "a", body: { pack: "small" } },
    );
    expect(response.status).toBe(503);
  });

  it.each(["capacitor://localhost", "https://localhost"])(
    "won't start a checkout from the iOS or Android app (%s)",
    async (app) => {
      const ledger = new CreditLedger(d1());
      const t = setup({
        ledger,
        payments: new PaymentRecords(d1()),
        config: { appOrigins: [APP, app], billing: BILLING },
        stripe: {
          secretKey: "sk_test",
          webhookSecret: "whsec_test",
          fetch: checkoutFetch,
        },
      });
      const response = await t.request("/free/checkout", {
        user: "a",
        body: { pack: "small" },
        origin: app,
      });
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ code: "app_purchase" });
      // The same request from the website still works.
      expect(
        await (
          await t.request("/free/checkout", {
            user: "a",
            body: { pack: "small" },
          })
        ).json(),
      ).toMatchObject({ url: "https://checkout.stripe.com/pay" });
    },
  );

  it("starts a Stripe Checkout for a known pack", async () => {
    const t = live(new CreditLedger(d1()), checkoutFetch);
    const credits = await t.request("/free/credits", { user: "a" });
    expect(await credits.json()).toMatchObject({
      packPricesIncludeTax: true,
      packs: [{ id: "small", priceCents: 500 }],
    });
    const response = await t.request("/free/checkout", {
      user: "a",
      body: { pack: "small" },
    });
    expect(await response.json()).toMatchObject({
      url: "https://checkout.stripe.com/pay",
    });
  });

  it("sends the buyer back to a Workshop page only when asked, and never elsewhere", async () => {
    const forms: string[] = [];
    const fetcher = (async (_url: string, init?: RequestInit) => {
      forms.push(String(init?.body));
      return Response.json({
        id: "cs_1",
        url: "https://checkout.stripe.com/pay",
      });
    }) as unknown as typeof fetch;
    const t = live(new CreditLedger(d1()), fetcher);
    for (const returnTo of [
      "/t/abc123/edit",
      "https://evil.example/",
      "//evil.example",
      "/settings",
    ])
      await t.request("/free/checkout", {
        user: "a",
        body: { pack: "small", returnTo },
      });
    // Each carries its own analytics order id (investigation 06); the rest of the address is fixed.
    const success = forms.map((f) =>
      (new URLSearchParams(f).get("success_url") ?? "").replace(
        /order=[0-9a-f-]{36}&/,
        "order=ID&",
      ),
    );
    expect(success[0]).toBe(
      `${APP}/t/abc123/edit?credits=bought&order=ID&pack=small&cents=500`,
    );
    for (const url of success.slice(1))
      expect(url).toBe(
        `${APP}/settings?credits=bought&order=ID&pack=small&cents=500#billing`,
      );
  });

  it("pauses a paid build that runs short of credit partway, charges what it cost, keeps its draft, and resumes it charging only the rest", async () => {
    const ledger = new CreditLedger(d1());
    // $0.60 of credit: the build holds all of it (less than the $2 a build may hold), so it stops at $0.30.
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 600_000,
      now: 1,
    });
    const t = setup({
      ledger,
      config: { billing: { ...BILLING, holdUsd: 0.5 } },
      cost: 0.35,
      // The first answer can't be used; the correction is what makes the tool.
      reply: (request) =>
        JSON.stringify(request.messages).includes("can't be used yet")
          ? TOOL_REPLY
          : "Here it is, without a file.",
    });
    const body = {
      mode: "create",
      prompt: "a drone",
      payWith: "credits",
      runId: "run-short-1",
    };
    const stopped = await t.build("a", body);
    expect(stopped.status).toBe(200);
    expect(stopped.events?.at(-1)).toMatchObject({
      type: "error",
      code: "credits_short",
      resumable: true,
    });
    expect(t.calls).toHaveLength(1);
    // The stopped part is charged what it cost (bug hunt A-2); the run says it can carry on.
    expect((await ledger.balance("a")).balanceMicro).toBe(250_000);
    const status = await (
      await t.request("/free/run/run-short-1", { user: "a" })
    ).json();
    expect(status).toMatchObject({
      status: "failed",
      code: "credits_short",
      resumable: true,
    });
    expect(JSON.stringify(status)).not.toContain("without a file");

    // Someone else can't resume it: their build starts from scratch (a first call, then a correction).
    await ledger.credit({
      uid: "b",
      kind: "grant",
      amountMicro: 9_000_000,
      now: 1,
    });
    const callsBefore = t.calls.length;
    const other = await t.build("b", {
      ...body,
      resume: "run-short-1",
      runId: "run-other-1",
    });
    expect(other.events?.at(-1)).toMatchObject({ type: "tool" });
    expect(t.calls.length - callsBefore).toBe(2);

    // A top-up, then the musician carries on from the draft.
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 600_000,
      now: 2,
    });
    const before = t.calls.length;
    const resumed = await t.build("a", {
      ...body,
      runId: "run-short-2",
      resume: "run-short-1",
    });
    expect(resumed.events?.at(-1)).toMatchObject({
      type: "tool",
      cost: { paid: true, chargedMicro: 350_000 },
    });
    expect(t.calls.length - before).toBe(1);
    expect(JSON.stringify(t.calls.at(-1)?.messages)).toContain(
      "Here it is, without a file.",
    );
    expect((await ledger.balance("a")).balanceMicro).toBe(500_000);
  });

  it("says a cost limit, not credits, when the build held all it may", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 9_000_000,
      now: 1,
    });
    const t = setup({
      ledger,
      config: { billing: BILLING },
      cost: 1.5,
      reply: () => "No file here.",
    });
    const stopped = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      payWith: "credits",
    });
    expect(stopped.events?.at(-1)).toMatchObject({ type: "error" });
    expect(stopped.events?.at(-1)).not.toMatchObject({ code: "credits_short" });
  });

  it("adds credit for a recorded checkout exactly once, and ignores bad signatures", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    expect((await webhook(t.app, paid(), "t=1,v1=nope")).status).toBe(400);
    const payment = paid("evt_1", { subtotal: 469, total: 500 });
    expect((await webhook(t.app, payment)).status).toBe(200);
    expect((await webhook(t.app, payment)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(2_500_000);
  });

  it("adds no credit for a checkout it didn't start, or for the wrong amount", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    expect((await webhook(t.app, paid())).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    expect(
      (await webhook(t.app, paid("evt_2", { subtotal: 500, total: 533 })))
        .status,
    ).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
  });

  it("asks Stripe to retry a refund that arrives before its purchase", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    const refund = {
      id: "evt_r",
      type: "charge.refunded",
      data: {
        object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
      },
    };
    expect((await webhook(t.app, refund)).status).toBe(503);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    expect((await webhook(t.app, refund)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
  });

  it("asks Stripe to retry a refund when the credit can't be taken back yet", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    const refund = {
      id: "evt_r2",
      type: "charge.refunded",
      data: {
        object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
      },
    };
    // A paid hold landed between the balance read and the credit.
    const credit = ledger.credit.bind(ledger);
    let refusals = 1;
    ledger.credit = async (entry) =>
      entry.kind === "refund" && refusals-- > 0
        ? { ok: false, reason: "insufficient" }
        : credit(entry);
    expect((await webhook(t.app, refund)).status).toBe(503);
    expect((await ledger.balance("a")).balanceMicro).toBe(2_500_000);
    expect((await webhook(t.app, refund)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
  });

  describe("confirmed orders for Analytics (investigation 06)", () => {
    const UUID =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    /** Stripe as checkoutFetch, remembering the return addresses the Worker asked for. */
    const recordingStripe = () => {
      const sent: URLSearchParams[] = [];
      const fetcher = (async (_url: string, init?: RequestInit) => {
        sent.push(new URLSearchParams(String(init?.body)));
        return Response.json({
          id: "cs_1",
          url: "https://checkout.stripe.com/pay",
        });
      }) as unknown as typeof fetch;
      return { sent, fetcher };
    };
    const start = async (
      t: ReturnType<typeof live>,
      user = "a",
      placement: unknown = "free_builds_used",
    ) =>
      (await (
        await t.request("/free/checkout", {
          user,
          body: { pack: "small", placement },
        })
      ).json()) as { url: string; order: string };
    const lookup = async (
      t: ReturnType<typeof live>,
      order: string,
      user = "a",
    ) => {
      const response = await t.request(
        `/free/checkout/order?order=${encodeURIComponent(order)}`,
        { user },
      );
      return {
        status: response.status,
        text: await response.text(),
        cache: response.headers.get("cache-control"),
      };
    };
    const body = (r: { text: string }) =>
      JSON.parse(r.text) as Record<string, unknown>;

    it("gives each checkout one random order id, in both return addresses and the private record", async () => {
      const { ledger, payments } = books();
      const stripe = recordingStripe();
      const t = live(ledger, stripe.fetcher, payments);
      const { order } = await start(t);
      expect(order).toMatch(UUID);
      const sentToStripe = stripe.sent[0]!;
      expect(sentToStripe.get("success_url")).toContain(`order=${order}`);
      expect(sentToStripe.get("cancel_url")).toContain(`order=${order}`);
      // Stripe doesn't get the order id anywhere else, and Analytics never gets a Stripe id.
      expect(
        [...sentToStripe.entries()]
          .filter(([, v]) => v.includes(order))
          .map(([k]) => k),
      ).toEqual(["success_url", "cancel_url"]);
      // A second checkout gets another id.
      expect((await start(t)).order).not.toBe(order);
    });

    it("stores only known placements", async () => {
      const db = d1();
      const ledger = new CreditLedger(db);
      const payments = new PaymentRecords(db);
      const ids = ["cs_1", "cs_2", "cs_3"];
      const fetcher = (async () =>
        Response.json({
          id: ids.shift(),
          url: "https://checkout.stripe.com/pay",
        })) as unknown as typeof fetch;
      const t = live(ledger, fetcher, payments);
      await start(t, "a", "settings");
      await start(t, "a", "<script>");
      await start(t, "a", null);
      const rows = await db
        .prepare("SELECT id, placement FROM stripe_checkouts ORDER BY id")
        .all<{ id: string; placement: string }>();
      expect(rows.results.map((r) => r.placement)).toEqual([
        "settings",
        "other",
        "other",
      ]);
    });

    it("records no order when Stripe refuses to create the session", async () => {
      const db = d1();
      const t = live(
        new CreditLedger(db),
        (async () =>
          Response.json(
            { error: { message: "down" } },
            { status: 500 },
          )) as unknown as typeof fetch,
        new PaymentRecords(db),
      );
      const response = await t.request("/free/checkout", {
        user: "a",
        body: { pack: "small", placement: "settings" },
      });
      expect(response.status).toBe(502);
      expect(await response.json()).not.toHaveProperty("order");
      const rows = await db
        .prepare("SELECT COUNT(*) AS n FROM stripe_checkouts")
        .first<{ n: number }>();
      expect(rows?.n).toBe(0);
    });

    it("says pending until the webhook settles it (a return before the webhook, or no return), then paid", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      const before = await lookup(t, order);
      expect(before.status).toBe(200);
      expect(before.cache).toBe("no-store");
      expect(body(before)).toEqual({
        order,
        status: "pending",
        pack: "small",
        priceCents: 500,
        currency: "usd",
      });
      await webhook(t.app, paid());
      const after = await lookup(t, order);
      expect(body(after)).toMatchObject({
        order,
        status: "paid",
        pack: "small",
        priceCents: 500,
      });
      // Never a Stripe id.
      expect(after.text).not.toMatch(/cs_|pi_/);
    });

    it("a cancelled or expired checkout stays pending and adds no credit", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      const expired = {
        id: "evt_x",
        type: "checkout.session.expired",
        data: { object: { id: "cs_1", payment_status: "unpaid" } },
      };
      expect((await webhook(t.app, expired)).status).toBe(200);
      expect(body(await lookup(t, order)).status).toBe("pending");
      expect((await ledger.balance("a")).balanceMicro).toBe(0);
    });

    it("duplicate webhooks and repeated returns: credit once, the same order id every time", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      await webhook(t.app, paid("evt_1"));
      await webhook(t.app, paid("evt_1"));
      // Stripe may send both events for one session; a second event id is still one purchase.
      await webhook(t.app, {
        ...paid("evt_2"),
        type: "checkout.session.async_payment_succeeded",
      });
      const answers = await Promise.all([
        lookup(t, order),
        lookup(t, order),
        lookup(t, order),
      ]);
      for (const answer of answers)
        expect(body(answer)).toMatchObject({ order, status: "paid" });
      expect((await ledger.balance("a")).balanceMicro).toBe(2_500_000);
    });

    it("never shows one account's order to another, and an unknown or malformed id looks the same", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t, "a");
      await webhook(t.app, paid());
      const other = await lookup(t, order, "b");
      const unknown = await lookup(
        t,
        "00000000-0000-4000-8000-000000000000",
        "a",
      );
      const malformed = await lookup(t, "cs_1", "a");
      const empty = await lookup(t, "", "a");
      for (const r of [other, unknown, malformed, empty]) {
        expect(r.status).toBe(404);
        expect(r.text).toBe(other.text);
      }
      // Signed out: refused before any lookup.
      const signedOut = await t.request(`/free/checkout/order?order=${order}`);
      expect(signedOut.status).toBe(401);
    });

    it("a price or currency mismatch never becomes paid", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      await webhook(t.app, paid("evt_1", { subtotal: 400, total: 400 }));
      const eur = paid("evt_2");
      (eur.data.object as Record<string, unknown>).currency = "eur";
      await webhook(t.app, eur);
      expect(body(await lookup(t, order)).status).toBe("pending");
      expect((await ledger.balance("a")).balanceMicro).toBe(0);
    });

    it("says refunded after a refund or a dispute, and paid again when a dispute is won", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      await webhook(t.app, paid());
      await webhook(t.app, {
        id: "evt_d",
        type: "charge.dispute.created",
        data: { object: { payment_intent: "pi_1", amount: 500 } },
      });
      expect(body(await lookup(t, order)).status).toBe("refunded");
      await webhook(t.app, {
        id: "evt_w",
        type: "charge.dispute.closed",
        data: { object: { payment_intent: "pi_1", status: "won" } },
      });
      expect(body(await lookup(t, order)).status).toBe("paid");
      await webhook(t.app, {
        id: "evt_r",
        type: "charge.refunded",
        data: {
          object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
        },
      });
      expect(body(await lookup(t, order)).status).toBe("refunded");
    });

    it("answers billing_off without payment records", async () => {
      const response = await setup({ ledger: new CreditLedger(d1()) }).request(
        "/free/checkout/order?order=00000000-0000-4000-8000-000000000000",
        { user: "a" },
      );
      expect(response.status).toBe(503);
    });
  });

  /** Stripe for refunds: refunds succeed unless `refuse`. */
  const stripeWithRefunds = (refuse = false, charge = 500) => {
    const refunded: { amount: number; key: string | null }[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      if (url.includes("/checkout/sessions"))
        return Response.json({
          id: "cs_1",
          url: "https://checkout.stripe.com/pay",
        });
      if (url.includes("/v1/charges?payment_intent=pi_1"))
        return Response.json({
          data: [
            {
              amount: charge,
              amount_refunded: refunded.reduce((s, r) => s + r.amount, 0),
              currency: "usd",
              paid: true,
              status: "succeeded",
            },
          ],
        });
      if (url.endsWith("/v1/refunds")) {
        if (refuse)
          return Response.json(
            { error: { message: "Charge is too old to refund" } },
            { status: 400 },
          );
        const amount = Number(
          new URLSearchParams(String(init?.body)).get("amount"),
        );
        refunded.push({
          amount,
          key: new Headers(init?.headers).get("Idempotency-Key"),
        });
        return Response.json({
          id: `re_${refunded.length}`,
          status: "succeeded",
        });
      }
      return new Response("not found", { status: 404 });
    }) as unknown as typeof fetch;
    return { fetcher, refunded };
  };

  it.each([
    { subtotal: 469, total: 500, legacy: false, refundCents: 300 },
    { subtotal: 500, total: 530, legacy: true, refundCents: 318 },
  ])(
    "refunds against the original $total-cent charge (legacy: $legacy)",
    async ({ subtotal, total, legacy, refundCents }) => {
      const { ledger, payments } = books();
      const stripe = stripeWithRefunds(false, total);
      const t = live(ledger, stripe.fetcher, payments);
      await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
      await webhook(t.app, paid("evt_1", { subtotal, total, legacy }));
      // 1,000,000 of 2,500,000 spent, so 60% of the charge comes back.
      await ledger.hold({ id: "h", uid: "a", amountMicro: 1_000_000, now: 1 });
      await ledger.settle({ id: "h", costMicro: 1_000_000, ok: true, now: 2 });
      const response = await t.request("/free/credits/refund", {
        user: "a",
        body: { reason: "requested" },
      });
      expect(await response.json()).toMatchObject({
        refundedCents: refundCents,
        refundedMicro: 1_500_000,
        pendingMicro: 0,
      });
      expect(stripe.refunded).toEqual([
        {
          amount: refundCents,
          key: expect.stringMatching(
            `^credit-refund:pi_1:${refundCents}:auto-`,
          ),
        },
      ]);
      expect((await ledger.balance("a")).availableMicro).toBe(0);
      // Stripe's charge.refunded notification for that refund changes nothing.
      const notice = {
        id: "evt_r",
        type: "charge.refunded",
        data: {
          object: {
            payment_intent: "pi_1",
            amount: total,
            amount_refunded: refundCents,
          },
        },
      };
      expect((await webhook(t.app, notice)).status).toBe(200);
      expect((await ledger.balance("a")).balanceMicro).toBe(0);
      expect(await payments.openShortfalls()).toEqual([]);
      // Nothing left to refund.
      expect(
        (
          await t.request("/free/credits/refund", {
            user: "a",
            body: { reason: "requested" },
          })
        ).status,
      ).toBe(400);
    },
  );

  it("puts the credit back and sets it aside to refund by hand when Stripe refuses", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, stripeWithRefunds(true).fetcher, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    const response = await t.request("/free/credits/refund", {
      user: "a",
      body: { reason: "requested" },
    });
    expect(await response.json()).toMatchObject({
      refundedCents: 0,
      pendingMicro: 2_500_000,
    });
    expect(await ledger.refundedFor("pi_1")).toBe(0);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
  });

  it("takes the credit once when a refund set aside by hand is then refunded in Stripe", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, stripeWithRefunds(true).fetcher, payments);
    // Credit Practice Lab gave: not money, so never part of a refund.
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      ref: "gift",
      now: 1,
    });
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    // Stripe refuses the automatic refund, so the paid credit is set aside to refund by hand.
    await t.request("/free/credits/refund", {
      user: "a",
      body: { reason: "requested" },
    });
    expect(await ledger.setAsideMicro("a")).toBe(2_500_000);
    expect((await ledger.balance("a")).balanceMicro).toBe(1_000_000);
    // The owner refunds the payment in Stripe, as the steps in docs/features/credits.md say.
    const refund = {
      id: "evt_hand",
      type: "charge.refunded",
      data: {
        object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
      },
    };
    expect((await webhook(t.app, refund)).status).toBe(200);
    // The gift is untouched, nothing is owed, and the payment's credit is accounted for once.
    expect((await ledger.balance("a")).balanceMicro).toBe(1_000_000);
    expect(await payments.openShortfalls()).toEqual([]);
    expect(await ledger.refundedFor("pi_1")).toBe(2_500_000);
    expect(await ledger.setAsideMicro("a")).toBe(0);
    expect(await ledger.refundableMicro("a")).toBe(0);
    // Stripe sending the same refund again (another event id) changes nothing.
    expect((await webhook(t.app, { ...refund, id: "evt_hand2" })).status).toBe(
      200,
    );
    expect((await ledger.balance("a")).balanceMicro).toBe(1_000_000);
  });

  it("takes credit back for a dispute, records what was already spent, and restores it if won", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    await ledger.hold({ id: "h", uid: "a", amountMicro: 1_000_000, now: 1 });
    await ledger.settle({ id: "h", costMicro: 1_000_000, ok: true, now: 2 });
    const dispute = {
      id: "evt_d",
      type: "charge.dispute.created",
      data: { object: { payment_intent: "pi_1", amount: 500 } },
    };
    expect((await webhook(t.app, dispute)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
    expect(await payments.openShortfalls()).toEqual([
      expect.objectContaining({
        uid: "a",
        paymentIntent: "pi_1",
        amountMicro: 1_000_000,
      }),
    ]);
    const won = {
      id: "evt_w",
      type: "charge.dispute.closed",
      data: { object: { payment_intent: "pi_1", status: "won" } },
    };
    expect((await webhook(t.app, won)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(1_500_000);
  });

  describe("refunds pay back only purchased credit; paid credit is spent first (bug hunt A, B)", () => {
    /** Stripe with any number of $5 checkouts (cs_N → pi_N) and refunds that succeed unless `refuse`. */
    const stripe = (refuse = false) => {
      let sessions = 0;
      const refunds: { pi: string; cents: number }[] = [];
      const refundedOf = (pi: string) =>
        refunds.filter((r) => r.pi === pi).reduce((s, r) => s + r.cents, 0);
      const fetcher = (async (url: string, init?: RequestInit) => {
        if (url.includes("/checkout/sessions"))
          return Response.json({
            id: `cs_${++sessions}`,
            url: "https://checkout.stripe.com/pay",
          });
        const charge = /\/v1\/charges\?payment_intent=([^&]+)/.exec(url);
        if (charge)
          return Response.json({
            data: [
              {
                amount: 500,
                amount_refunded: refundedOf(charge[1]!),
                currency: "usd",
                paid: true,
                status: "succeeded",
              },
            ],
          });
        if (url.endsWith("/v1/refunds")) {
          if (refuse)
            return Response.json(
              { error: { message: "Charge is too old to refund" } },
              { status: 400 },
            );
          const body = new URLSearchParams(String(init?.body));
          refunds.push({
            pi: body.get("payment_intent")!,
            cents: Number(body.get("amount")),
          });
          return Response.json({
            id: `re_${refunds.length}`,
            status: "succeeded",
          });
        }
        return new Response("not found", { status: 404 });
      }) as unknown as typeof fetch;
      return { fetcher, refunds, refundedOf };
    };
    const world = (refuse = false) => {
      const { ledger, payments } = books();
      const s = stripe(refuse);
      const t = live(ledger, s.fetcher, payments);
      let n = 0;
      let at = 1_000;
      const buy = async () => {
        n += 1;
        await t.request("/free/checkout", {
          user: "a",
          body: { pack: "small" },
        });
        const event = {
          id: `evt_p${n}`,
          type: "checkout.session.completed",
          data: {
            object: {
              id: `cs_${n}`,
              payment_status: "paid",
              payment_intent: `pi_${n}`,
              amount_subtotal: 500,
              amount_total: 500,
              currency: "usd",
              metadata: { pack_price_is_total: "true" },
            },
          },
        };
        expect((await webhook(t.app, event)).status).toBe(200);
      };
      const grant = async (amountMicro: number) => {
        await ledger.credit({
          uid: "a",
          kind: "grant",
          amountMicro,
          ref: `feedback:${++at}`,
          now: at,
        });
      };
      const spend = async (amountMicro: number) => {
        const id = `h${++at}`;
        expect(
          await ledger.hold({ id, uid: "a", amountMicro, now: at }),
        ).toEqual({ ok: true });
        await ledger.settle({ id, costMicro: amountMicro, ok: true, now: at });
      };
      const refund = async () => {
        const response = await t.request("/free/credits/refund", {
          user: "a",
          body: { reason: "requested" },
        });
        return {
          status: response.status,
          body: (await response.json()) as Record<string, unknown>,
        };
      };
      const balance = async () => (await ledger.balance("a")).balanceMicro;
      return {
        t,
        ledger,
        payments,
        stripe: s,
        buy,
        grant,
        spend,
        refund,
        balance,
      };
    };

    it("after partial spending, refunds the unspent purchased credit", async () => {
      const w = world();
      await w.buy();
      await w.spend(1_000_000);
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 1_500_000,
        refundedCents: 300,
      });
      expect(await w.balance()).toBe(0);
    });

    it("a purchase plus a grant: spending uses the purchase first, and the grant is never refunded", async () => {
      const w = world();
      await w.buy();
      await w.grant(2_500_000);
      await w.spend(2_500_000);
      const r = await w.refund();
      expect(r.status).toBe(400);
      expect(w.stripe.refunds).toEqual([]);
      expect(await w.balance()).toBe(2_500_000);
    });

    it("a purchase plus a grant after partial spending: refunds only what's left of the purchase", async () => {
      const w = world();
      await w.grant(2_500_000);
      await w.buy();
      await w.spend(1_000_000);
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 1_500_000,
        refundedCents: 300,
        pendingMicro: 0,
      });
      expect(await w.balance()).toBe(2_500_000);
      // Asking again finds no paid credit.
      expect((await w.refund()).status).toBe(400);
    });

    it("grant credit spent before anything was bought doesn't reduce a later purchase's refund", async () => {
      const w = world();
      await w.grant(1_000_000);
      await w.spend(1_000_000);
      await w.buy();
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 2_500_000,
        refundedCents: 500,
      });
    });

    it("two purchases: spending uses paid credit first, the refund comes from the newest payment", async () => {
      const w = world();
      await w.buy();
      await w.grant(1_000_000);
      await w.buy();
      await w.spend(3_000_000);
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 2_000_000,
        refundedCents: 400,
      });
      expect(w.stripe.refunds).toEqual([{ pi: "pi_2", cents: 400 }]);
      expect(await w.balance()).toBe(1_000_000);
    });

    it("a refund that falls back to a person sets aside only purchased credit", async () => {
      const w = world(true);
      await w.buy();
      await w.grant(2_500_000);
      await w.spend(1_000_000);
      expect((await w.refund()).body).toMatchObject({
        refundedCents: 0,
        pendingMicro: 1_500_000,
      });
      expect(await w.balance()).toBe(2_500_000);
    });

    const disputeWon = async (w: ReturnType<typeof world>) => {
      await webhook(w.t.app, {
        id: "evt_d",
        type: "charge.dispute.created",
        data: { object: { payment_intent: "pi_1", amount: 500 } },
      });
      expect(await w.balance()).toBe(0);
      await webhook(w.t.app, {
        id: "evt_w",
        type: "charge.dispute.closed",
        data: { object: { payment_intent: "pi_1", status: "won" } },
      });
      expect(await w.balance()).toBe(2_500_000);
      expect(await w.ledger.refundedFor("pi_1")).toBe(0);
    };

    it("a won dispute, then a full refund from the Stripe dashboard, takes the credit back", async () => {
      const w = world();
      await w.buy();
      await disputeWon(w);
      await webhook(w.t.app, {
        id: "evt_r",
        type: "charge.refunded",
        data: {
          object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
        },
      });
      expect(await w.balance()).toBe(0);
      expect(await w.payments.openShortfalls()).toEqual([]);
    });

    it("a won dispute, then an in-app refund request, refunds the purchase", async () => {
      const w = world();
      await w.buy();
      await disputeWon(w);
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 2_500_000,
        refundedCents: 500,
      });
      expect(w.stripe.refunds).toEqual([{ pi: "pi_1", cents: 500 }]);
      expect(await w.balance()).toBe(0);
    });
  });

  it("runs on credit once the free allowance is used up, and refuses without enough", async () => {
    const ledger = new CreditLedger(d1());
    const s = live(ledger);
    const noFree = {
      ...s.store,
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    };
    Object.assign(s.store, noFree);
    const refused = await s.build("a");
    expect(refused.status).toBe(402);
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 2_000_000,
      now: 1,
    });
    const paid = await s.build("a");
    expect(paid.status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(2_000_000 - 100_000);
  });

  it("charges credits when asked, and leaves the free allowance unused", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 2_000_000,
      now: 1,
    });
    const t = setup({
      ledger,
      config: {
        billing: {
          live: true,
          holdUsd: 1,
          buildHoldUsd: 2,
          automaticTax: false,
          appCheck: false,
          turnHourUsd: 1,
          turnDailyHours: 4,
          turnServiceDailyHours: 100,
          paidModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
          upstreamLowUsd: 20,
          upstreamStopUsd: 5,
          packs: [{ id: "small", priceCents: 500, creditMicro: 2_500_000 }],
          creditsPerUsd: 200,
        },
      },
    });
    const paid = await t.build("ann", {
      mode: "create",
      prompt: "a drone",
      model: "anthropic/claude-opus-5.5",
      effort: "high",
      payWith: "credits",
    });
    expect(paid.status).toBe(200);
    expect(t.calls.at(-1)).toMatchObject({
      model: "anthropic/claude-opus-5.5",
      effort: "high",
    });
    expect(await t.status("ann")).toMatchObject({ used: 0, remaining: 12 });
    expect((await ledger.balance("ann")).balanceMicro).toBe(
      2_000_000 - 100_000,
    );
    // The tool arrives after the hold settled, with the real charge and the balance, in credits.
    const tool = paid.events?.find((e) => e.type === "tool");
    expect(tool).toMatchObject({
      cost: {
        paid: true,
        credits: 20,
        chargedMicro: 100_000,
        balanceCredits: 380,
      },
    });
    expect(paid.events?.at(-1)?.type).toBe("tool");
  });

  it("says how many free builds are left once a free build has settled", async () => {
    const t = setup();
    const first = await t.build("a");
    expect(first.events?.find((e) => e.type === "tool")).toMatchObject({
      cost: { paid: false, kind: "build", buildsLeft: 11 },
    });
  });

  it("still sends the tool, without a cost, when settling the charge fails", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 2_000_000,
      now: 1,
    });
    ledger.settle = async () => {
      throw new Error("D1 hiccup");
    };
    const t = setup({
      ledger,
      config: {
        billing: {
          live: true,
          holdUsd: 1,
          buildHoldUsd: 2,
          automaticTax: false,
          appCheck: false,
          turnHourUsd: 1,
          turnDailyHours: 4,
          turnServiceDailyHours: 100,
          paidModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
          upstreamLowUsd: 20,
          upstreamStopUsd: 5,
          packs: [{ id: "small", priceCents: 500, creditMicro: 2_500_000 }],
          creditsPerUsd: 200,
        },
      },
    });
    const paid = await t
      .build("ann", {
        mode: "create",
        prompt: "a drone",
        model: "anthropic/claude-opus-5.5",
        effort: "high",
        payWith: "credits",
      })
      .catch(() => null);
    const tool = paid?.events?.find((e) => e.type === "tool");
    expect(tool).toBeTruthy();
    expect(tool).not.toHaveProperty("cost");
  });

  it("keeps a run collectable when settling fails after its stream broke", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    ledger.settle = async () => {
      throw new Error("D1 hiccup");
    };
    const pending: Promise<unknown>[] = [];
    const runId = "run-settle-fails-1";
    const t = setup({
      ledger,
      paidChat: {
        complete: async (request) => {
          await new Promise((resolve) => setTimeout(resolve, 30));
          return {
            text: TOOL_REPLY,
            finishReason: "stop",
            usage: {
              model: request.model,
              promptTokens: 10,
              completionTokens: 20,
              cachedTokens: 0,
              cost: 0.1,
            },
          };
        },
      },
      waitUntil: (p) => void pending.push(p.catch(() => {})),
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
      },
    });
    const response = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone", payWith: "credits", runId },
    });
    await response.body!.cancel();
    await Promise.all(pending);
    const status = (await (
      await t.request(`/free/run/${runId}`, { user: "ann" })
    ).json()) as RunStatus;
    expect(status).toMatchObject({ status: "done", charged: false });
    expect(
      (status.event as { tool: { manifest: { title: string } } }).tool.manifest
        .title,
    ).toBe("Drone Lab");
  });

  it("does not spend credits when the musician asked to use free AI and it is used up", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 2_000_000,
      now: 1,
    });
    const t = live(ledger);
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    const refused = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      payWith: "free",
    });
    expect(refused.status).toBe(403);
    expect(refused.json).toMatchObject({ code: "used_up" });
    expect((await ledger.balance("a")).balanceMicro).toBe(2_000_000);
  });
  it("refuses an oversized webhook or checkout body before reading it (security audit, 9 December)", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    const response = await t.app.request("/stripe/webhook", {
      method: "POST",
      headers: {
        "stripe-signature": "t=1,v1=00",
        "content-type": "application/json",
      },
      body: "x".repeat(WEBHOOK_BODY_BYTES + 1),
    });
    expect(response.status).toBe(413);
    const checkout = await t.request("/free/checkout", {
      user: "a",
      body: { pack: "small", padding: "x".repeat(SMALL_BODY_BYTES) },
    });
    expect(checkout.status).toBe(413);
    // An ordinary checkout and its signed event still go through.
    expect(
      (
        await t.request("/free/checkout", {
          user: "a",
          body: { pack: "small" },
        })
      ).status,
    ).toBe(200);
    expect((await webhook(t.app, paid())).status).toBe(200);
    expect((await ledger.balance("a")).availableMicro).toBe(2_500_000);
  });
});

describe("testing payments on the live site", () => {
  it("lets only staff buy credit while billing is off", async () => {
    const db = d1();
    const fetcher = (async () =>
      Response.json({
        id: "cs_1",
        url: "https://checkout.stripe.com/pay",
      })) as unknown as typeof fetch;
    const t = setup({
      ledger: new CreditLedger(db),
      payments: new PaymentRecords(db),
      staff: ["bryan"],
      stripe: {
        secretKey: "sk_test",
        webhookSecret: "whsec_test",
        fetch: fetcher,
      },
    });
    expect(
      (
        await t.request("/free/checkout", {
          user: "someone",
          body: { pack: "small" },
        })
      ).status,
    ).toBe(503);
    expect(
      (
        await t.request("/free/checkout", {
          user: "bryan",
          body: { pack: "small" },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        (await (
          await t.request("/free/credits", { user: "someone" })
        ).json()) as { purchasesOpen: boolean }
      ).purchasesOpen,
    ).toBe(false);
  });
});

describe("paid requests stay within bounds", () => {
  const paidSetup = (
    cost: number,
    reply?: string | ((request: CompletionRequest) => string),
    paidChat?: ChatModel,
    extra: {
      upstream?: () => Promise<UpstreamCredit>;
      billing?: Partial<FreeConfig["billing"]>;
      buildCalls?: boolean;
    } = {},
  ) => {
    const ledgerDb = d1();
    const ledger = new CreditLedger(ledgerDb);
    const t = setup({
      ledger,
      ...(extra.buildCalls ? { buildCalls: true } : {}),
      cost,
      ...(reply ? { reply } : {}),
      ...(paidChat ? { paidChat } : {}),
      ...(extra.upstream ? { upstream: extra.upstream } : {}),
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
          ...extra.billing,
        },
      },
    });
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    const failureReasons = async () =>
      (
        (
          await ledgerDb
            .prepare(
              "SELECT failure_reason AS reason FROM credit_holds ORDER BY created_at",
            )
            .all()
        ).results as { reason: string | null }[]
      ).map((r) => r.reason);
    return { ...t, ledger, failureReasons };
  };
  const credit = (
    remainingUsd: number | null,
    extra: Partial<UpstreamCredit> = {},
  ): UpstreamCredit => ({
    level:
      remainingUsd === null
        ? "unknown"
        : remainingUsd <= 0.5
          ? "out"
          : remainingUsd <= 20
            ? "low"
            : "ok",
    remainingUsd,
    accountUsd: remainingUsd,
    keyUsd: 270,
    account: "known",
    checkedAt: 0,
    ...extra,
  });
  const quietErrors = () => {
    const logged: string[] = [];
    const spy = vi
      .spyOn(console, "error")
      .mockImplementation((line: unknown) => void logged.push(String(line)));
    return { logged, restore: () => spy.mockRestore() };
  };

  it("uses only the server's paid models and caps each call's output", async () => {
    const t = paidSetup(0.1);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "some/expensive-model",
      effort: "high",
    });
    expect(t.calls.at(-1)?.model).toBe("openai/gpt-6.2-sol");
    expect(t.calls.at(-1)?.maxTokens).toBeLessThanOrEqual(32_000);
  });

  it("starts no new model call once the request has used half its hold", async () => {
    // A reply that isn't a working tool makes the generator try again. A build holds $2 here, so
    // after one $0.60 call there's room for a second; after two ($1.20) there isn't.
    const t = paidSetup(0.6, "this is not a tool");
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "openai/gpt-6.2-sol",
      effort: "high",
    });
    expect(t.calls.length).toBe(2);
    expect(JSON.stringify(result)).toContain("still had problems");
    // A failed request is charged nothing.
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  it("says the connection dropped, not that a cost limit was reached, when paid calls keep failing part-way", async () => {
    let calls = 0;
    const dropping: ChatModel = {
      complete: async () => {
        calls++;
        throw new OpenRouterError(
          "The connection to the model dropped before the reply finished.",
          undefined,
          true,
        );
      },
    };
    const t = paidSetup(0.1, undefined, dropping);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a");
    // Each dropped call counts as a quarter of the $2 hold, so one retry runs, then it stops at half.
    expect(calls).toBe(2);
    const text = JSON.stringify(result.events);
    expect(text).toContain("connection to the model dropped");
    expect(text).not.toContain("cost limit");
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  it("records a paid build's calls as paid and a free build's as free", async () => {
    const paidOf = async (t: Pick<ReturnType<typeof setup>, "db">) =>
      (
        await t.db
          .prepare("SELECT paid FROM build_calls")
          .all<{ paid: number }>()
      ).results.map((row) => row.paid);
    const t = paidSetup(0.1, undefined, undefined, { buildCalls: true });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).status).toBe(200);
    const paid = await paidOf(t);
    expect(paid.length).toBeGreaterThan(0);
    expect(new Set(paid)).toEqual(new Set([1]));

    const free = setup({ buildCalls: true });
    expect((await free.build("ann")).status).toBe(200);
    expect(new Set(await paidOf(free))).toEqual(new Set([0]));
  });

  it("sends paid requests through the paid key and free ones through the free key", async () => {
    const paidCalls: CompletionRequest[] = [];
    const paidChat: ChatModel = {
      complete: async (request) => {
        paidCalls.push(request);
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 10,
            completionTokens: 20,
            cachedTokens: 0,
            cost: 0.1,
          },
        };
      },
    };
    const t = paidSetup(0.1, undefined, paidChat);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a");
    expect(result.status).toBe(200);
    expect(paidCalls).toHaveLength(1);
    expect(t.calls).toHaveLength(0);
    expect((await t.ledger.balance("a")).balanceMicro).toBe(4_900_000);

    const free = setup({ paidChat });
    await free.build("ann");
    expect(free.calls).toHaveLength(1);
    expect(paidCalls).toHaveLength(1);
  });

  // Auto (9 December): a short Opus 5.5 low-effort pick first, then the real request on that model.
  const isPick = (request: CompletionRequest) =>
    request.model === "anthropic/claude-opus-5.5" &&
    request.effort === "low" &&
    String(request.messages[0]?.content).startsWith(
      "You choose which AI model",
    );
  const autoReply = (pick: string) => (request: CompletionRequest) =>
    isPick(request) ? pick : TOOL_REPLY;
  const autoModels = {
    paidModels: [
      "anthropic/claude-opus-5.5",
      "anthropic/claude-sonnet-5.5",
      "openai/gpt-6.2-sol",
      "anthropic/claude-haiku-5.5",
    ],
  };

  it("Auto on credits picks Sonnet 5.5 or Opus 5.5 for a tool, says which and why, and charges the pick with the build", async () => {
    const calls: CompletionRequest[] = [];
    const reply = autoReply(
      '{"model":"anthropic/claude-sonnet-5.5","reason":"A simple drone; Sonnet will do."}',
    );
    const chat: ChatModel = {
      complete: async (request) => {
        calls.push(request);
        return {
          text: reply(request),
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 10,
            completionTokens: 20,
            cachedTokens: 0,
            cost: isPick(request) ? 0.01 : 0.1,
          },
        };
      },
    };
    const t = paidSetup(0.1, undefined, chat, { billing: autoModels });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "anthropic/claude-opus-5.5",
      autoModel: true,
      payWith: "credits",
    });
    expect(calls.map((c) => c.model)).toEqual([
      "anthropic/claude-opus-5.5",
      "anthropic/claude-sonnet-5.5",
    ]);
    expect(calls[0]!.maxTokens).toBeLessThanOrEqual(1_200);
    // Only paid models are offered, and for a tool only Sonnet 5.5 and Opus 5.5 (11 December).
    const offered = String(calls[0]!.messages[0]!.content);
    expect(offered).not.toContain("deepseek");
    expect(offered).not.toContain("openai/gpt-6.2-sol");
    expect(offered).toContain("anthropic/claude-sonnet-5.5");
    expect(result.events).toContainEqual({
      type: "model",
      pick: {
        model: "anthropic/claude-sonnet-5.5",
        reason: "A simple drone; Sonnet will do.",
        auto: true,
      },
    });
    // The pick ($0.01) is charged with the build ($0.10), from the same hold.
    expect((await t.ledger.balance("a")).balanceMicro).toBe(
      5_000_000 - 110_000,
    );
  });

  it("Auto on credits falls back to the request's model when the pick isn't usable, and a chosen model is never re-picked", async () => {
    const t = paidSetup(
      0.1,
      autoReply('{"model":"some/unlisted-model","reason":"x"}'),
      undefined,
      { billing: autoModels },
    );
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "anthropic/claude-haiku-5.5",
      autoModel: true,
    });
    expect(t.calls.map((c) => c.model)).toEqual([
      "anthropic/claude-opus-5.5",
      "anthropic/claude-haiku-5.5",
    ]);
    expect(JSON.stringify(result.events)).toContain('"fellBack":true');

    const chosen = paidSetup(0.1, undefined, undefined, {
      billing: autoModels,
    });
    await chosen.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await chosen.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "openai/gpt-6.2-sol",
    });
    expect(chosen.calls.map((c) => c.model)).toEqual(["openai/gpt-6.2-sol"]);
  });

  it("tells a paying customer when an OpenRouter spending limit blocks the request, and charges nothing", async () => {
    const limited: ChatModel = {
      complete: async () => {
        throw new OpenRouterError("Key limit exceeded", 403);
      },
    };
    const t = paidSetup(0.1, undefined, limited);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a");
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "paid_limit",
    });
    expect(JSON.stringify(result.events)).toContain("still in testing");
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  it("answers paid_limit to a 402 (out of credit) and records why on the hold", async () => {
    const broke: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "Your OpenRouter account is out of credits.",
          402,
          undefined,
          {
            code: 402,
            message:
              "Insufficient credits. Add more using https://openrouter.ai/credits",
          },
        );
      },
    };
    const t = paidSetup(0.1, undefined, broke);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const errors = quietErrors();
    const result = await t.build("a", {
      mode: "create",
      prompt: "a secret drone idea",
      model: "openai/gpt-6.2-sol",
      effort: "high",
    });
    errors.restore();
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "paid_limit",
    });
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
    expect((await t.failureReasons())[0]).toMatch(
      /^spending_limit: status 402; code 402; Insufficient credits/,
    );
    const line = errors.logged.find((l) => l.includes("paid_failed"));
    expect(line).toContain('"uid":"a"');
    expect(line).toContain("status 402");
    expect(line).not.toContain("secret drone");
  });

  it("tells a moderation refusal (403, flagged) apart from a spending limit: no refund or reward offer", async () => {
    const flagged: ChatModel = {
      complete: async () => {
        throw new OpenRouterError(
          "OpenRouter error 403: flagged",
          403,
          undefined,
          {
            code: 403,
            message:
              'openai/gpt-6.2-sol requires moderation on OpenAI. Your input was flagged for "violence". No credits were charged.',
            reasons: ["violence"],
            provider: "OpenAI",
          },
        );
      },
    };
    const t = paidSetup(0.1, undefined, flagged);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const errors = quietErrors();
    const result = await t.build("a");
    errors.restore();
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "content_refused",
    });
    const text = JSON.stringify(result.events);
    expect(text).toContain("content check refused");
    expect(text).toContain("No credits were used");
    expect(text).not.toContain("still in testing");
    expect(text).not.toContain("refund");
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
    expect((await t.failureReasons())[0]).toMatch(
      /^content_refused: status 403; code 403; reasons violence; provider OpenAI/,
    );
    expect(errors.logged.some((l) => l.includes("content_refused"))).toBe(true);
  });

  it("pauses paid AI before it fails when the known balance is below what a build can cost", async () => {
    // Stop line $0.50, a build holds up to $2: $1.50 left is above the stop line but below the hold.
    const billing = { upstreamStopUsd: 0.5, buildHoldUsd: 2 };
    const low = paidSetup(0.1, undefined, undefined, {
      billing,
      upstream: async () => credit(1.5),
    });
    await low.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const errors = quietErrors();
    expect(await low.build("a")).toMatchObject({
      status: 503,
      json: { code: "paid_limit" },
    });
    errors.restore();
    expect(low.calls).toHaveLength(0);
    expect(errors.logged.some((l) => l.includes("paid_paused"))).toBe(true);
    // At or under the stop line too.
    const out = paidSetup(0.1, undefined, undefined, {
      billing,
      upstream: async () => credit(0.4),
    });
    await out.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const quiet = quietErrors();
    expect(await out.build("a")).toMatchObject({
      status: 503,
      json: { code: "paid_limit" },
    });
    quiet.restore();
    // Enough for the hold: runs.
    const fine = paidSetup(0.1, undefined, undefined, {
      billing,
      upstream: async () => credit(3),
    });
    await fine.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await fine.build("a")).status).toBe(200);
  });

  it("doesn't block paid AI when the account's balance is unknown (no management key), and staff see why", async () => {
    const unknown = credit(270, {
      level: "ok",
      accountUsd: null,
      account: "unknown",
      accountProblem: "no_management_key",
    });
    const t = paidSetup(0.1, undefined, undefined, {
      upstream: async () => unknown,
    });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).status).toBe(200);
    const staff = setup({ staff: ["boss"], upstream: async () => unknown });
    const seen = (await (
      await staff.request("/free/upstream", { user: "boss" })
    ).json()) as Record<string, unknown>;
    expect(seen).toMatchObject({
      account: "unknown",
      accountNote:
        "Account balance not visible: add OPENROUTER_MANAGEMENT_KEY.",
    });
    const other = (await (
      await staff.request("/free/upstream", { user: "ann" })
    ).json()) as Record<string, unknown>;
    expect(other.account).toBeUndefined();
    expect(other.remainingUsd).toBeNull();
  });

  it("runs one paid request at a time per account", async () => {
    const t = paidSetup(0.1);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await t.ledger.hold({
      id: "running",
      uid: "a",
      amountMicro: 1_000_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
    });
    const refused = await t.build("a");
    expect(refused.status).toBe(429);
  });
});

describe("page help (credits only)", () => {
  const HELP_ANSWER = "Press **Start the 10-minute warm-up**.";
  const helpSetup = (
    options: {
      live?: boolean;
      paidChat?: ChatModel;
      dailyMax?: number;
      staff?: string[];
    } = {},
  ) => {
    const ledger = new CreditLedger(d1());
    const base = readConfig({ FIREBASE_PROJECT_ID: "p" });
    const t = setup({
      ledger,
      ...(options.staff ? { staff: options.staff } : {}),
      cost: 0.01,
      reply: HELP_ANSWER,
      ...(options.paidChat ? { paidChat: options.paidChat } : {}),
      config: {
        billing: {
          ...base.billing,
          live: options.live ?? true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
        help: {
          ...base.help,
          model: "anthropic/claude-haiku-5.5",
          holdUsd: 0.07,
          dailyMax: options.dailyMax ?? 60,
          maxTokens: 1500,
        },
      },
    });
    const ask = async (user: string, question = "How do I start?") => {
      const response = await t.request("/free/help", {
        user,
        body: {
          messages: [{ role: "user", text: question }],
          path: "/calendar",
          page: '[1] button "Start the 10-minute warm-up"',
        },
      });
      if (!response.headers.get("content-type")?.includes("ndjson"))
        return {
          status: response.status,
          json: (await response.json()) as { error: string; code: string },
        };
      return {
        status: response.status,
        events: (await response.text())
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line) as { type: string; text?: string }),
      };
    };
    return { ...t, ledger, ask };
  };

  it("answers on the server's help model and charges credits, never the free allowance", async () => {
    const t = helpSetup();
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    const before = await t.status("a");
    const result = await t.ask("a");
    expect(result.status).toBe(200);
    expect(result.events?.at(-1)).toMatchObject({
      type: "answer",
      text: HELP_ANSWER,
    });
    expect(t.calls.at(-1)?.model).toBe("anthropic/claude-haiku-5.5");
    expect(t.calls.at(-1)?.effort).toBe("low");
    expect(t.calls.at(-1)?.maxTokens).toBeLessThanOrEqual(1500);
    // The server's instructions and site guide, cached; the page goes with the question.
    expect(JSON.stringify(t.calls.at(-1)?.messages[0])).toContain(
      "page help in Practice Lab",
    );
    expect(t.calls.at(-1)?.messages.at(-1)?.content).toContain(
      '<page path="/calendar">',
    );
    expect((await t.ledger.balance("a")).balanceMicro).toBe(990_000);
    const after = await t.status("a");
    expect(after.used).toBe(before.used);
    expect(after.assists.used).toBe(before.assists.used);
  });

  it("refuses without credits, and when billing is off for the account", async () => {
    const t = helpSetup();
    const none = await t.ask("a");
    expect(none.status).toBe(402);
    expect(none.json?.error).toContain("Page help uses credits");
    expect(t.calls).toHaveLength(0);
    const off = helpSetup({ live: false });
    expect((await off.ask("a")).json?.code).toBe("help_needs_credits");
  });

  it("needs sign-in", async () => {
    const t = helpSetup();
    const response = await t.request("/free/help", {
      body: { messages: [{ role: "user", text: "Hi" }], path: "/", page: "" },
    });
    expect(response.status).toBe(401);
  });

  it("refuses a request that tries to pick the model or sends no question", async () => {
    const t = helpSetup();
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    const bad = await t.request("/free/help", {
      user: "a",
      body: {
        messages: [{ role: "assistant", text: "Hi" }],
        path: "/",
        page: "",
      },
    });
    expect(bad.status).toBe(400);
    await t.request("/free/help", {
      user: "a",
      body: {
        messages: [{ role: "user", text: "Hi" }],
        path: "/",
        page: "",
        model: "some/expensive-model",
      },
    });
    expect(t.calls.at(-1)?.model).toBe("anthropic/claude-haiku-5.5");
  });

  it("works while a build is running, and doesn't block one", async () => {
    const t = helpSetup();
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await t.ledger.hold({
      id: "running-build",
      uid: "a",
      amountMicro: 1_000_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
      exclusive: true,
    });
    expect((await t.ask("a")).status).toBe(200);
    // An open help hold doesn't stop a build from starting.
    await t.ledger.settle({
      id: "running-build",
      costMicro: 0,
      ok: false,
      now: 2,
    });
    await t.ledger.hold({
      id: "help:open",
      uid: "a",
      amountMicro: 70_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
    });
    const build = await t.ledger.hold({
      id: "next-build",
      uid: "a",
      amountMicro: 1_000_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
      exclusive: true,
    });
    expect(build.ok).toBe(true);
  });

  it("has a daily limit per account", async () => {
    const t = helpSetup({ dailyMax: 2 });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    expect((await t.ask("a")).status).toBe(200);
    expect((await t.ask("a")).status).toBe(200);
    const third = await t.ask("a");
    expect(third.status).toBe(429);
    expect(third.json?.code).toBe("help_daily_limit");
    t.setClock(new Date("2026-12-06T12:00:01Z"));
    expect((await t.ask("a")).status).toBe(200);
  });

  it("counts questions and credits used for staff, with no accounts in it", async () => {
    const t = helpSetup({ staff: ["bryan"] });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    await t.ledger.credit({
      uid: "b",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    await t.ask("a");
    await t.ask("a");
    await t.ask("b");
    // A build's hold isn't page help.
    await t.ledger.hold({
      id: "build-1",
      uid: "a",
      amountMicro: 100_000,
      now: Date.parse("2026-12-05T12:00:00Z"),
    });

    expect((await t.request("/free/help/stats", { user: "a" })).status).toBe(
      403,
    );
    expect((await t.request("/free/help/stats")).status).toBe(401);
    const response = await t.request("/free/help/stats", { user: "bryan" });
    expect(response.status).toBe(200);
    const stats = (await response.json()) as {
      enabled: boolean;
      periods: {
        period: string;
        questions: number;
        answered: number;
        people: number;
        credits: number;
      }[];
    };
    // $0.01 a question, at the config's credits per dollar.
    const credits = Math.round(
      0.03 * readConfig({ FIREBASE_PROJECT_ID: "p" }).billing.creditsPerUsd,
    );
    expect(stats.periods.find((p) => p.period === "day")).toEqual({
      period: "day",
      days: 1,
      questions: 3,
      answered: 3,
      people: 2,
      credits,
    });
    expect(JSON.stringify(stats)).not.toMatch(/"a"|"b"|uid/);

    // A week later they're out of the day's count, still in the month's.
    t.setClock(new Date("2026-12-13T12:00:00Z"));
    const later = (await (
      await t.request("/free/help/stats", { user: "bryan" })
    ).json()) as typeof stats;
    expect(later.periods.map((p) => p.questions)).toEqual([0, 0, 3]);
  });

  it("charges nothing when the paid key hits its limit", async () => {
    const limited: ChatModel = {
      complete: async () => {
        throw new OpenRouterError("Key limit exceeded", 403);
      },
    };
    const t = helpSetup({ paidChat: limited });
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    const result = await t.ask("a");
    expect(result.events?.at(-1)).toMatchObject({
      type: "error",
      code: "paid_limit",
    });
    expect((await t.ledger.balance("a")).balanceMicro).toBe(1_000_000);
  });
});

describe("publish-time check (decision 7)", () => {
  it("asks the low-cost model, charges the budget, and reads its verdict", async () => {
    const t = setup({
      reply: '{"verdict":"block","reason":"Spam link."}',
      cost: 0.0004,
    });
    const response = await t.request("/free/moderate", {
      user: "ann",
      body: { title: "Scales", description: "", text: "buy now" },
    });
    expect(await response.json()).toMatchObject({
      verdict: "block",
      reason: "Spam link.",
    });
    expect(t.calls.at(-1)?.effort).toBe("low");
    expect((await t.store.budget("launch")).spentMicro).toBe(400);
    expect(await t.status("ann")).toMatchObject({ used: 0 });
  });
  it("says unchecked when the budget is spent", async () => {
    const t = setup({ config: { launchCapUsd: 0 } });
    const response = await t.request("/free/moderate", {
      user: "ann",
      body: { title: "Scales" },
    });
    expect(await response.json()).toMatchObject({ verdict: "unchecked" });
    expect(t.calls.length).toBe(0);
  });
  it("lets one account check only so many tools a day, however fast it asks (E1)", async () => {
    const t = setup({
      reply: '{"verdict":"ok","reason":""}',
      cost: 0.0004,
      config: { moderationsPerDay: 3 },
    });
    const check = (user: string) =>
      t.request("/free/moderate", { user, body: { title: "Scales" } });
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => check("ann")),
    );
    expect(answers.map((a) => a.status).sort()).toEqual([
      200, 200, 200, 429, 429,
    ]);
    expect(t.calls.length).toBe(3);
    expect(await (await check("ann")).json()).toMatchObject({
      code: "moderation_limit",
    });
    expect((await check("bob")).status).toBe(200);
  });
  it("counts the last 24 hours, and forgets older checks", async () => {
    const db = d1();
    const uses = new ModerationUses(db);
    const day = 24 * 60 * 60 * 1000;
    const take = (id: string, now: number) =>
      uses.take({ id, uid: "ann", now, perDay: 1 });
    expect(await take("a", day)).toBe(true);
    expect(await take("b", 2 * day - 1)).toBe(false);
    expect(await take("c", 2 * day)).toBe(true);
    const rows = await db.prepare("SELECT id FROM moderation_uses").all();
    expect(rows.results).toEqual([{ id: "c" }]);
  });
});

describe("the free pool's figures (security audit, 9 December)", () => {
  it("are for staff only; everyone else gets a refusal", async () => {
    const t = setup({ staff: ["boss"] });
    const staff = await t.request("/free/budget", { user: "boss" });
    expect(staff.status).toBe(200);
    expect(await staff.json()).toMatchObject({ capMicro: expect.any(Number) });
    const other = await t.request("/free/budget", { user: "ann" });
    expect(other.status).toBe(403);
    expect(JSON.stringify(await other.json())).not.toContain("capMicro");
    expect((await t.request("/free/budget")).status).toBe(401);
  });
});

describe("completion codes (decision 8)", () => {
  it("refuses an oversized body on the code and refund routes (security audit, 9 December)", async () => {
    const t = setup({ codeSecret: "s3cret" });
    const padding = "x".repeat(SMALL_BODY_BYTES);
    for (const path of [
      "/free/practice/start",
      "/free/practice/finish",
      "/free/practice/verify",
      "/free/credits/refund",
    ])
      expect(
        (await t.request(path, { user: "stu", body: { padding } })).status,
      ).toBe(413);
    expect(
      (
        await t.request("/free/practice/start", {
          user: "stu",
          body: { shareId: "share1" },
        })
      ).status,
    ).toBe(200);
  });

  it("certifies no more time than passed, and only for the student who started", async () => {
    const t = setup({ codeSecret: "s3cret" });
    const { token } = (await (
      await t.request("/free/practice/start", {
        user: "stu",
        body: { shareId: "share1" },
      })
    ).json()) as { token: string };
    t.setClock(
      new Date(new Date("2026-12-05T12:00:00Z").getTime() + 10 * 60 * 1000),
    );
    expect(
      (
        await t.request("/free/practice/finish", {
          user: "other",
          body: { token, seconds: 600, title: "Scales" },
        })
      ).status,
    ).toBe(400);
    const done = (await (
      await t.request("/free/practice/finish", {
        user: "stu",
        body: { token, seconds: 3600, title: "Scales" },
      })
    ).json()) as { code: string; seconds: number };
    expect(done.seconds).toBe(600);
    const checked = await (
      await t.request("/free/practice/verify", {
        user: "teacher",
        body: { code: done.code },
      })
    ).json();
    expect(checked).toMatchObject({
      valid: true,
      shareId: "share1",
      uid: "stu",
      seconds: 600,
      title: "Scales",
    });
    expect(
      await (
        await t.request("/free/practice/verify", {
          user: "teacher",
          body: { code: done.code.slice(0, -2) + "xx" },
        })
      ).json(),
    ).toEqual({ valid: false });
  });
  it("signs each drill's reported score into the code, and verify returns them", async () => {
    const t = setup({ codeSecret: "s3cret" });
    const { token } = (await (
      await t.request("/free/practice/start", {
        user: "stu",
        body: { shareId: "share1" },
      })
    ).json()) as { token: string };
    t.setClock(
      new Date(new Date("2026-12-05T12:00:00Z").getTime() + 10 * 60 * 1000),
    );
    const results = [
      { title: "Interval Reader", correct: 18, attempts: 20 },
      { title: "Gap Click Ramp", reps: 6, summary: "ignored" },
      { title: "Nothing reported" },
      ...Array.from({ length: 15 }, (_, i) => ({
        title: `Drill ${i}`,
        reps: 1,
      })),
    ];
    const done = (await (
      await t.request("/free/practice/finish", {
        user: "stu",
        body: { token, seconds: 600, title: "Scales", results },
      })
    ).json()) as { code: string };
    const checked = (await (
      await t.request("/free/practice/verify", {
        user: "teacher",
        body: { code: done.code },
      })
    ).json()) as { results: unknown[] };
    expect(checked).toMatchObject({
      valid: true,
      shareId: "share1",
      uid: "stu",
      seconds: 600,
      title: "Scales",
    });
    // At most 12 drills are read; one without numbers is dropped.
    expect(checked.results).toHaveLength(11);
    expect(checked.results.slice(0, 2)).toEqual([
      { title: "Interval Reader", correct: 18, attempts: 20 },
      { title: "Gap Click Ramp", reps: 6 },
    ]);
  });
  it("still verifies codes signed before scores, exactly as before", async () => {
    const t = setup({ codeSecret: "s3cret" });
    const old: CompletionCode = {
      v: 1,
      kind: "done",
      uid: "stu",
      shareId: "share1",
      title: "Scales",
      seconds: 600,
      at: 1_764_936_000_000,
    };
    const code = await sign("s3cret", old);
    expect(
      await (
        await t.request("/free/practice/verify", {
          user: "teacher",
          body: { code },
        })
      ).json(),
    ).toEqual({
      valid: true,
      shareId: "share1",
      uid: "stu",
      title: "Scales",
      seconds: 600,
      at: 1_764_936_000_000,
    });
  });
  it("says not set up without a secret", async () => {
    const t = setup();
    expect(
      (
        await t.request("/free/practice/start", {
          user: "stu",
          body: { shareId: "s" },
        })
      ).status,
    ).toBe(503);
  });
});

describe("admin docs (staff only)", () => {
  it("lists and serves the docs folder to staff only, and nothing outside it", async () => {
    const t = setup({ staff: ["bryan"], docs: true });
    expect((await t.request("/free/admin/docs")).status).toBe(401);
    expect((await t.request("/free/admin/docs", { user: "a" })).status).toBe(
      403,
    );
    expect(
      (
        await t.request("/free/admin/docs/file?path=docs/rules.md", {
          user: "a",
        })
      ).status,
    ).toBe(403);
    // Signed in but not staff: refused on both routes, with nothing cached or indexed.
    for (const path of [
      "/free/admin/docs",
      "/free/admin/docs/file?path=docs/rules.md",
      "/free/admin/docs/file?path=../.env",
    ]) {
      const refused = await t.request(path, { user: "a" });
      expect(refused.status, path).toBe(403);
      expect(refused.headers.get("Cache-Control"), path).toBe("no-store");
      expect(refused.headers.get("X-Robots-Tag"), path).toBe(
        "noindex, nofollow",
      );
      expect(await refused.text(), path).not.toContain("Working rules");
    }
    expect(
      (await t.request("/free/admin/docs")).headers.get("X-Robots-Tag"),
    ).toBe("noindex, nofollow");
    const list = await t.request("/free/admin/docs", { user: "bryan" });
    expect(list.headers.get("Cache-Control")).toBe("no-store");
    expect(list.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    const listed = (await list.json()) as { docs: unknown[]; repo: string[] };
    expect(listed.docs).toEqual([
      { path: "docs/a/pic.png", title: "pic.png", kind: "image", bytes: 4 },
      {
        path: "docs/rules.md",
        title: "Working rules",
        kind: "markdown",
        bytes: 39,
        links: ["setup.md"],
      },
      {
        path: "packages/sdk/REFERENCE.md",
        title: "SDK reference",
        kind: "markdown",
        bytes: 62,
        links: [],
      },
    ]);
    // The tracked files' names, so code mentions can link to them (never their contents).
    expect(listed.repo).toEqual(["apps/worker/src/app.ts", "docs/rules.md"]);
    // Repository Markdown outside docs/ is served too, with secrets scrubbed.
    const reference = (await (
      await t.request("/free/admin/docs/file?path=packages/sdk/REFERENCE.md", {
        user: "bryan",
      })
    ).json()) as { text: string };
    expect(reference.text).toContain("# SDK reference");
    expect(reference.text).not.toContain("sk-or-v1-abcdefghijklmnop");
    // A tracked code file is listed by name only: it can't be read here.
    expect(
      (
        await t.request("/free/admin/docs/file?path=apps/worker/src/app.ts", {
          user: "bryan",
        })
      ).status,
    ).toBe(400);
    expect(
      await (
        await t.request("/free/admin/docs/file?path=docs/rules.md", {
          user: "bryan",
        })
      ).json(),
    ).toEqual({
      path: "docs/rules.md",
      text: "# Working rules\n\nSee [setup](setup.md).",
    });
    const picture = await t.request(
      "/free/admin/docs/file?path=docs/a/pic.png",
      { user: "bryan" },
    );
    expect(picture.headers.get("Content-Type")).toBe("image/png");
    expect(picture.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(picture.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect([...new Uint8Array(await picture.arrayBuffer())]).toEqual([
      0x89, 0x50, 0x4e, 0x47,
    ]);
    expect(
      (
        await t.request("/free/admin/docs/file?path=docs/nope.md", {
          user: "bryan",
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await t.request("/free/admin/docs/file?path=apps/worker/.dev.vars", {
          user: "bryan",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.request("/free/admin/docs/file?path=docs/../README.md", {
          user: "bryan",
        })
      ).status,
    ).toBe(400);
  });

  it("marks every admin answer noindex", async () => {
    const t = setup({ staff: ["bryan"] });
    for (const path of [
      "/free/admin/overview",
      "/free/admin/money",
      "/free/admin/account",
    ])
      expect(
        (await t.request(path, { user: "a" })).headers.get("X-Robots-Tag"),
        path,
      ).toBe("noindex, nofollow");
    expect(
      (await t.request("/free/offer")).headers.get("X-Robots-Tag"),
    ).toBeNull();
  });

  it("lists a doc's links to other files, not web addresses, sections or code", () => {
    const text = [
      "See [setup](setup.md), [rules](../rules.md#deploying) and [the web](https://example.com).",
      "[Up](#top) ![shot](pics/a.png) `[not](code.md)`",
      "```",
      "[also not](fence.md)",
      "```",
      "[ref]: features/credits.md",
    ].join("\n");
    expect(linkTargets(text)).toEqual([
      "setup.md",
      "../rules.md#deploying",
      "pics/a.png",
      "features/credits.md",
    ]);
  });

  it("says so when the Worker has no docs", async () => {
    const t = setup({ staff: ["bryan"] });
    expect(
      (await t.request("/free/admin/docs", { user: "bryan" })).status,
    ).toBe(503);
  });

  it("bundles every Markdown file, picture and PDF in docs/, titled by its first heading", () => {
    const list = docsLibrary.list();
    const paths = new Set(list.map((d) => d.path));
    for (const file of readdirSync(new URL("../../../docs", import.meta.url), {
      recursive: true,
    }) as string[]) {
      if (/\.(md|png|jpe?g|gif|webp|svg|pdf)$/.test(file))
        expect(paths, file).toContain(`docs/${file}`);
    }
    expect(list.find((d) => d.path === "docs/rules.md")?.kind).toBe("markdown");
    expect(docsLibrary.text("docs/rules.md")).toContain(
      "Starting and finishing",
    );
    expect(list.some((d) => d.kind === "pdf")).toBe(true);
    expect(titleOf("docs/x.md", "intro\n# Title here ##\n")).toBe("Title here");
    expect(titleOf("docs/x.md", "no heading")).toBe("x.md");
  });
});

describe("admin overview and money (staff only, read only)", () => {
  it("refuses anyone not on the staff list", async () => {
    const t = setup({ staff: ["bryan"], adminReports: true });
    expect((await t.request("/free/admin/overview")).status).toBe(401);
    expect(
      (await t.request("/free/admin/overview", { user: "a" })).status,
    ).toBe(403);
    expect((await t.request("/free/admin/money", { user: "a" })).status).toBe(
      403,
    );
  });

  it("records each hosted build's calls (usage only) and shows staff the summary", async () => {
    const t = setup({ staff: ["bryan"], buildCalls: true });
    expect((await t.build("a")).status).toBe(200);
    expect((await t.build("b")).status).toBe(200);
    expect(
      (await t.request("/free/admin/build-calls", { user: "a" })).status,
    ).toBe(403);
    const body = (await (
      await t.request("/free/admin/build-calls?days=7", { user: "bryan" })
    ).json()) as BuildCallSummary & { enabled: boolean };
    expect(body).toMatchObject({ enabled: true, days: 7, builds: 2 });
    expect(body.byVariant).toEqual([
      expect.objectContaining({ variant: "lean-v1", builds: 2 }),
    ]);
    expect(body.costMicro).toBeGreaterThan(0);
  });

  it("gives staff the budget, the paid key's limits, setup flags and the D1 counts", async () => {
    const t = setup({ staff: ["bryan"], adminReports: true });
    const body = (await (
      await t.request("/free/admin/overview", { user: "bryan" })
    ).json()) as {
      freeBudget: { capMicro: number };
      paidKey: { limitUsd: number; expiresOn: string };
      setup: Record<string, boolean>;
      reports: { refunds: { open: number } };
    };
    expect(body.paidKey).toEqual({ limitUsd: 300, expiresOn: "2027-05-31" });
    expect(body.setup).toEqual({ paidKey: true, relay: false });
    expect(body.reports.refunds.open).toBe(0);
    expect(body.freeBudget.capMicro).toBeGreaterThan(0);
    const money = (await (
      await t.request("/free/admin/money", { user: "bryan" })
    ).json()) as { enabled: boolean; purchases: unknown[] };
    expect(money).toMatchObject({ enabled: true, purchases: [] });
  });

  it("lets staff mark a refund done once, read one account, and tell search engines", async () => {
    const t = setup({ staff: ["bryan"], adminReports: true });
    await t.db
      .prepare(
        "INSERT INTO refund_requests (id, uid, amount_micro, reason, status, created_at) VALUES ('r1', 'u1', 2000000, 'requested', 'open', 1)",
      )
      .run();
    expect(
      (
        await t.request("/free/admin/refunds/done", {
          user: "a",
          body: { id: "r1" },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await t.request("/free/admin/refunds/done", {
          user: "bryan",
          body: { nope: 1 },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.request("/free/admin/refunds/done", {
          user: "bryan",
          body: { id: "r1" },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await t.request("/free/admin/refunds/done", {
          user: "bryan",
          body: { id: "r1" },
        })
      ).status,
    ).toBe(409);

    expect(
      (await t.request("/free/admin/account?uid=u1", { user: "a" })).status,
    ).toBe(403);
    expect(
      (await t.request("/free/admin/account?uid=bad%20id", { user: "bryan" }))
        .status,
    ).toBe(400);
    const account = (await (
      await t.request("/free/admin/account?uid=u1", { user: "bryan" })
    ).json()) as { enabled: boolean; refunds: { status: string }[] };
    expect(account).toMatchObject({
      enabled: true,
      refunds: [{ status: "done" }],
    });

    expect(
      (await t.request("/free/admin/indexnow", { user: "bryan", body: {} }))
        .status,
    ).toBe(503);
    const sent: string[] = [];
    const fake = (async (url: string | URL | Request, init?: RequestInit) => {
      sent.push(String(url));
      if (String(url).endsWith("/sitemap.xml"))
        return new Response(
          `<urlset><url><loc>${APP}/</loc></url><url><loc>${APP}/library</loc></url></urlset>`,
        );
      return new Response(null, {
        status: init?.method === "POST" ? 202 : 404,
      });
    }) as typeof fetch;
    const withKey = setup({
      staff: ["bryan"],
      adminReports: true,
      indexNow: { key: "k123", fetch: fake },
    });
    expect(
      (await withKey.request("/free/admin/indexnow", { user: "a", body: {} }))
        .status,
    ).toBe(403);
    const response = await withKey.request("/free/admin/indexnow", {
      user: "bryan",
      body: {},
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      status: 202,
      urls: 2,
    });
    expect(sent).toEqual([
      `${APP}/sitemap.xml`,
      "https://api.indexnow.org/indexnow",
    ]);
  });
});

describe("build reliability guards (docs/plans/build-reliability.md)", () => {
  /** A model that waits until its request is cancelled. */
  const hanging = (): ChatModel & { started: number } => {
    const model = {
      started: 0,
      async complete(request: CompletionRequest) {
        model.started += 1;
        return new Promise<never>((_resolve, reject) => {
          const fail = () => reject(new DOMException("Aborted", "AbortError"));
          if (request.signal?.aborted) fail();
          else request.signal?.addEventListener("abort", fail, { once: true });
        });
      },
    };
    return model;
  };

  it("keeps the whole run alive with waitUntil, not only its settling", async () => {
    const chat = hanging();
    const kept: Promise<unknown>[] = [];
    const t = setup({ chat, waitUntil: (promise) => kept.push(promise) });
    const controller = new AbortController();
    const response = await t.app.request("/free/generate", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Origin: APP,
        Authorization: "Bearer good-ann",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ mode: "create", prompt: "a drone" }),
    });
    for (let i = 0; i < 50 && chat.started === 0; i++)
      await new Promise((resolve) => setTimeout(resolve, 10));
    // The model call is still running, and the run is already in waitUntil's hands.
    expect(chat.started).toBe(1);
    expect(kept.length).toBeGreaterThan(0);
    // The browser goes away: the run stops, settles, and frees the slot.
    controller.abort();
    await response.body?.cancel().catch(() => {});
    await Promise.allSettled(kept);
    for (let i = 0; i < 20; i++) await Promise.allSettled(kept);
    const [row] = await t.db
      .prepare("SELECT finished_at, ok FROM free_runs WHERE uid = 'ann'")
      .all()
      .then((r) => r.results as { finished_at: number | null; ok: number }[]);
    expect(row?.finished_at).not.toBeNull();
    expect(row?.ok).toBe(0);
    // The next build isn't refused as busy.
    Object.assign(chat, {
      complete: async (request: CompletionRequest) => ({
        text: TOOL_REPLY,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 1,
          completionTokens: 1,
          cachedTokens: 0,
          cost: 0.1,
        },
      }),
    });
    expect((await t.build("ann")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
  });

  it("retries a provider error, then builds on the backup model, recording the run as a success", async () => {
    const models: string[] = [];
    const chat: ChatModel = {
      async complete(request) {
        models.push(request.model);
        if (request.model !== "anthropic/claude-sonnet-5.5")
          throw new OpenRouterError("OpenRouter error 503: overloaded", 503);
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            cost: 0.1,
          },
        };
      },
    };
    const t = setup({
      chat,
      config: {
        tiers: [
          { model: "anthropic/claude-opus-5.5", effort: "high", builds: 2 },
        ],
      },
    });
    const result = await t.build("ann");
    expect(result.events?.at(-1)).toMatchObject({ type: "tool" });
    expect(models).toEqual([
      "anthropic/claude-opus-5.5",
      "anthropic/claude-opus-5.5",
      "anthropic/claude-opus-5.5",
      "anthropic/claude-sonnet-5.5",
    ]);
    expect(await t.store.usage("ann")).toMatchObject({
      builds: 1,
      failures: 0,
    });
  });

  it("uses no backup model when BUILD_FALLBACK_MODEL is none", async () => {
    expect(
      readConfig({ FIREBASE_PROJECT_ID: "p", BUILD_FALLBACK_MODEL: "none" })
        .buildFallbackModel,
    ).toBeUndefined();
    expect(readConfig({ FIREBASE_PROJECT_ID: "p" }).buildFallbackModel).toBe(
      "anthropic/claude-sonnet-5.5",
    );
  });

  it("lets a paid build retry a provider refusal that cost nothing", async () => {
    const ledger = new CreditLedger(d1());
    let n = 0;
    const paidChat: ChatModel = {
      async complete(request) {
        n += 1;
        if (n === 1)
          throw new OpenRouterError("OpenRouter error 429: rate limited", 429);
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            cost: 0.2,
          },
        };
      },
    };
    const t = setup({
      ledger,
      paidChat,
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
      },
    });
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const result = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      model: "openai/gpt-6.2-sol",
      effort: "high",
    });
    expect(result.events?.at(-1)).toMatchObject({ type: "tool" });
    expect(n).toBe(2);
    expect((await ledger.balance("a")).balanceMicro).toBe(5_000_000 - 200_000);
  });
});

describe("paid hold decisions (Bryan, 7 December; docs/features/credits.md)", () => {
  const paid = (
    paidChat: ChatModel,
    billing: Partial<FreeConfig["billing"]> = {},
  ) => {
    const ledgerDb = d1();
    const ledger = new CreditLedger(ledgerDb);
    const t = setup({
      ledger,
      paidChat,
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          buildHoldUsd: 2,
          paidModels: ["anthropic/claude-opus-5.5"],
          paidMaxTokens: 32_000,
          ...billing,
        },
      },
    });
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    const holds = async () =>
      (
        await ledgerDb
          .prepare(
            "SELECT amount_micro AS amount, charged_micro AS charged, upstream_micro AS upstream, outcome FROM credit_holds ORDER BY created_at",
          )
          .all()
      ).results as {
        amount: number;
        charged: number;
        upstream: number | null;
        outcome: string;
      }[];
    return { ...t, ledger, holds };
  };
  const answering = (
    ...costs: (number | undefined | "drop")[]
  ): ChatModel & { calls: number } => {
    const model = {
      calls: 0,
      async complete(request: CompletionRequest) {
        const cost = costs[model.calls++];
        if (cost === "drop")
          throw new OpenRouterError(
            "The connection to the model dropped before the reply finished.",
            undefined,
            true,
          );
        return {
          text: TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            ...(cost === undefined ? {} : { cost }),
          },
        };
      },
    };
    return model;
  };

  it("holds $2 for a paid build, or what the buyer has between $1 and $2, and $1 for lesson notes", async () => {
    const rich = paid(answering(0.7));
    await rich.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await rich.build("a")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await rich.holds()).toEqual([
      expect.objectContaining({
        amount: 2_000_000,
        charged: 700_000,
        outcome: "ok",
      }),
    ]);
    // Unused hold goes back: only the cost is taken.
    expect(await rich.ledger.balance("a")).toMatchObject({
      balanceMicro: 4_300_000,
      availableMicro: 4_300_000,
    });

    const some = paid(answering(0.7));
    await some.ledger.credit({
      uid: "b",
      kind: "grant",
      amountMicro: 1_500_000,
      now: 1,
    });
    expect((await some.build("b")).events?.at(-1)).toMatchObject({
      type: "tool",
    });
    expect(await some.holds()).toEqual([
      expect.objectContaining({ amount: 1_500_000, charged: 700_000 }),
    ]);

    const short = paid(answering(0.7));
    await short.ledger.credit({
      uid: "c",
      kind: "grant",
      amountMicro: 800_000,
      now: 1,
    });
    expect(await short.build("c")).toMatchObject({
      status: 402,
      json: { code: "no_credits" },
    });

    const notes = paid({
      complete: async (request) => ({
        text: LESSON_REPLY,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 1,
          completionTokens: 1,
          cachedTokens: 0,
          cost: 0.01,
        },
      }),
    });
    await notes.ledger.credit({
      uid: "d",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    await notes.assist("d", "/free/lesson");
    expect(await notes.holds()).toEqual([
      expect.objectContaining({ amount: 1_000_000 }),
    ]);
  });

  it("lets a paid Opus build retry a file that failed the checks (it couldn't with a $1 hold)", async () => {
    let n = 0;
    const chat: ChatModel = {
      async complete(request) {
        n += 1;
        return {
          text: n === 1 ? "this is not a tool" : TOOL_REPLY,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            cost: 0.7,
          },
        };
      },
    };
    const t = paid(chat);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(n).toBe(2);
    expect(await t.holds()).toEqual([
      expect.objectContaining({ amount: 2_000_000, charged: 1_400_000 }),
    ]);
  });

  it("retries a paid build after a dropped connection, and charges only the call that answered", async () => {
    const chat = answering("drop", 0.6);
    const t = paid(chat);
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(chat.calls).toBe(2);
    const [hold] = await t.holds();
    expect(hold).toMatchObject({ charged: 600_000, outcome: "ok" });
    // What it may have cost upstream is still recorded on the hold, for the paid key's books.
    expect(hold!.upstream).toBe(2_000_000);
  });

  it("charges only the known cost when a call doesn't report one, not the whole hold", async () => {
    const t = paid(answering(undefined));
    await t.ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    expect((await t.build("a")).events?.at(-1)).toMatchObject({ type: "tool" });
    expect(await t.holds()).toEqual([
      expect.objectContaining({ charged: 0, outcome: "ok" }),
    ]);
    expect((await t.ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  describe("uncharged cancelled or failed paid builds (E17, audit finding 2)", () => {
    /** A paid model that fails the next `failures` calls outright, then answers at `cost`. */
    const failingFirst = (failures: number, cost = 0.3): ChatModel => {
      let left = failures;
      return {
        async complete(request: CompletionRequest) {
          if (left > 0) {
            left--;
            throw new Error("The model gave up.");
          }
          return {
            text: TOOL_REPLY,
            finishReason: "stop",
            usage: {
              model: request.model,
              promptTokens: 1,
              completionTokens: 1,
              cachedTokens: 0,
              cost,
            },
          };
        },
      };
    };
    const funded = async (chat: ChatModel) => {
      const t = paid(chat);
      await t.ledger.credit({
        uid: "a",
        kind: "grant",
        amountMicro: 20_000_000,
        now: 1,
      });
      return t;
    };
    const failThree = async (t: Awaited<ReturnType<typeof funded>>) => {
      for (let i = 0; i < 3; i++)
        expect((await t.build("a")).events?.at(-1)).toMatchObject({
          type: "error",
        });
    };

    it("refuses the 4th paid build of the day after 3 uncharged failures, with when it resets", async () => {
      const t = await funded(failingFirst(1_000));
      await failThree(t);
      expect(await t.holds()).toHaveLength(3);
      expect((await t.holds()).every((h) => h.charged === 0)).toBe(true);
      const refused = await t.build("a");
      expect(refused.status).toBe(429);
      expect(refused.json).toMatchObject({
        code: "paid_uncharged_limit",
        resetsAt: "2026-12-06T00:00:00.000Z",
      });
      expect(refused.json?.error).toMatch(/midnight UTC/);
      expect(refused.json?.error).not.toMatch(/\$/);
      // Refused before any hold or model call.
      expect(await t.holds()).toHaveLength(3);
      // Lesson notes and the planner share the paid slot, so they pause too.
      expect((await t.assist("a", "/free/lesson")).json).toMatchObject({
        code: "paid_uncharged_limit",
      });
      // Someone else is unaffected.
      await t.ledger.credit({
        uid: "b",
        kind: "grant",
        amountMicro: 5_000_000,
        now: 1,
      });
      expect((await t.build("b")).json?.code).not.toBe("paid_uncharged_limit");
    });

    it("lets paid builds run again at midnight UTC", async () => {
      const t = await funded(failingFirst(3));
      await failThree(t);
      t.setClock(new Date("2026-12-05T23:59:59Z"));
      expect((await t.build("a")).status).toBe(429);
      t.setClock(new Date("2026-12-06T00:00:00Z"));
      expect((await t.build("a")).events?.at(-1)).toMatchObject({
        type: "tool",
      });
    });

    it("doesn't count successful, charged builds", async () => {
      const t = await funded(failingFirst(2));
      await t.build("a");
      await t.build("a");
      for (let i = 0; i < 4; i++)
        expect((await t.build("a")).events?.at(-1)).toMatchObject({
          type: "tool",
        });
      expect((await t.holds()).filter((h) => h.charged > 0)).toHaveLength(4);
      // 2 failures so far: one more is still allowed.
      expect((await t.build("a")).events?.at(-1)).toMatchObject({
        type: "tool",
      });
    });

    it("leaves free builds to their own limits", async () => {
      const ledger = new CreditLedger(d1());
      await ledger.credit({
        uid: "ann",
        kind: "grant",
        amountMicro: 9_000_000,
        now: 1,
      });
      const at = new Date("2026-12-05T12:00:00Z").getTime();
      for (const id of ["x", "y", "z"]) {
        await ledger.hold({ id, uid: "ann", amountMicro: 500_000, now: at });
        await ledger.settle({ id, costMicro: 0, ok: false, now: at + 1 });
      }
      const t = setup({ ledger });
      expect((await t.build("ann")).events?.at(-1)).toMatchObject({
        type: "tool",
      });
    });
  });

  it("still counts the whole reservation against the free budget when a free call's cost is unknown", async () => {
    const t = setup({ chat: answering(undefined) });
    await t.build("ann");
    const budget = await t.store.budget("launch");
    expect(budget.spentMicro).toBe(1_000_000);
  });
});

describe("Auto and free AI", () => {
  it("keeps free AI on its fixed models and ignores Auto while FREE_AUTO_MODELS is empty", async () => {
    const t = setup({
      config: { tiers: parseTiers("anthropic/claude-opus-5.5:high:2") },
    });
    const result = await t.build("ann", {
      mode: "create",
      prompt: "a drone",
      autoModel: true,
      payWith: "free",
    });
    expect(result.status).toBe(200);
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([
      ["anthropic/claude-opus-5.5", "high"],
    ]);
    expect(JSON.stringify(result.events)).not.toContain('"type":"model"');
  });

  it("keeps free builds on their tier's model even with FREE_AUTO_MODELS set (Bryan, 11 December), while lesson notes still use Auto", async () => {
    const isPick = (request: CompletionRequest) =>
      request.effort === "low" &&
      String(request.messages[0]?.content).startsWith(
        "You choose which AI model",
      );
    const t = setup({
      config: {
        tiers: parseTiers("anthropic/claude-opus-5.5:high:2"),
        freeAutoModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-sol"],
      },
      reply: (request) =>
        isPick(request)
          ? '{"model":"openai/gpt-6.2-sol","reason":"Quick and simple."}'
          : JSON.stringify(request.messages[0]).includes(
                "You write music-practice tools",
              )
            ? TOOL_REPLY
            : LESSON_REPLY,
      cost: 0.05,
    });
    const result = await t.build("ann", {
      mode: "create",
      prompt: "a drone",
      autoModel: true,
      payWith: "free",
    });
    expect(result.status).toBe(200);
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([
      ["anthropic/claude-opus-5.5", "high"],
    ]);
    expect(JSON.stringify(result.events)).not.toContain('"type":"model"');
    const run = await t.db
      .prepare("SELECT model, cost_micro FROM free_runs WHERE uid = 'ann'")
      .first<{ model: string; cost_micro: number }>();
    expect(run).toEqual({
      model: "anthropic/claude-opus-5.5",
      cost_micro: 50_000,
    });

    t.calls.length = 0;
    const lesson = await t.request("/free/lesson", {
      user: "ann",
      body: { transcript: "We worked on fifths.", autoModel: true },
    });
    expect(lesson.status).toBe(200);
    expect(t.calls.map((c) => c.model)).toEqual([
      "anthropic/claude-opus-5.5",
      "openai/gpt-6.2-sol",
    ]);
  });

  it("fixes a tool Auto built on a cheaper model with that model, not the last tier's", async () => {
    const isPick = (request: CompletionRequest) =>
      request.effort === "low" &&
      String(request.messages[0]?.content).startsWith(
        "You choose which AI model",
      );
    const t = setup({
      config: {
        tiers: parseTiers("anthropic/claude-opus-5.5:high:2"),
        freeAutoModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-sol"],
      },
      reply: (request) =>
        isPick(request)
          ? '{"model":"openai/gpt-6.2-sol","reason":"Quick and simple."}'
          : TOOL_REPLY,
      cost: 0.05,
    });
    const made = toolOf(
      await t.build("ann", {
        mode: "create",
        prompt: "a drone",
        autoModel: true,
        payWith: "free",
      }),
    );
    // Free builds use Opus since 11 December; a tool Auto built on a cheaper model before then is
    // recorded with that model.
    await t.db
      .prepare(
        "UPDATE free_runs SET model = 'openai/gpt-6.2-sol' WHERE uid = 'ann'",
      )
      .run();
    t.calls.length = 0;
    expect((await t.build("ann", fix(made))).status).toBe(200);
    expect(t.calls.map((c) => [c.model, c.effort])).toEqual([
      ["openai/gpt-6.2-sol", "high"],
    ]);
  });
});

describe('a request survives its stream breaking (9 December: "Load failed" on iPhone)', () => {
  /** A model that answers after `ms`, or stops when its request is aborted. */
  const slowChat = (
    ms: number,
    calls: CompletionRequest[] = [],
  ): ChatModel => ({
    complete: (request) =>
      new Promise((resolve, reject) => {
        calls.push(request);
        const timer = setTimeout(
          () =>
            resolve({
              text: TOOL_REPLY,
              finishReason: "stop",
              usage: {
                model: request.model,
                promptTokens: 10,
                completionTokens: 20,
                cachedTokens: 0,
                cost: 0.1,
              },
            }),
          ms,
        );
        request.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
  });
  const runId = "run-0123456789abcdef";

  it("keeps building after the browser goes away, then hands over the tool", async () => {
    const pending: Promise<unknown>[] = [];
    const t = setup({
      chat: slowChat(30),
      waitUntil: (p) => void pending.push(p),
    });
    const response = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone", runId },
    });
    expect(response.status).toBe(200);
    // The phone drops the stream (Safari went to the background).
    await response.body!.cancel();
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "ann" })).json(),
    ).toMatchObject({ status: "running" });
    await Promise.all(pending);
    const done = (await (
      await t.request(`/free/run/${runId}`, { user: "ann" })
    ).json()) as RunStatus;
    expect(done).toMatchObject({ status: "done", paid: false, charged: false });
    expect(
      (done.event as { type: string; tool: { manifest: { title: string } } })
        .tool.manifest.title,
    ).toBe("Drone Lab");
    // It counted as the free build it was.
    expect((await t.status("ann")).used).toBe(1);
    // Only your own runs, and a run nobody started is unknown.
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "bob" })).json(),
    ).toEqual({ status: "unknown" });
    expect((await t.request("/free/run/x", { user: "ann" })).status).toBe(400);
  });

  it("still stops at once when a request without a run id loses its browser", async () => {
    const calls: CompletionRequest[] = [];
    const pending: Promise<unknown>[] = [];
    const t = setup({
      chat: slowChat(5_000, calls),
      waitUntil: (p) => void pending.push(p),
    });
    const response = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone" },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await response.body!.cancel();
    await Promise.all(pending);
    expect(calls[0]!.signal?.aborted).toBe(true);
  });

  it("charges a paid request that finished after its stream broke, and says so", async () => {
    const ledger = new CreditLedger(d1());
    const pending: Promise<unknown>[] = [];
    const t = setup({
      ledger,
      paidChat: slowChat(30),
      waitUntil: (p) => void pending.push(p),
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
      },
    });
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const response = await t.request("/free/generate", {
      user: "a",
      body: { mode: "create", prompt: "a drone", payWith: "credits", runId },
    });
    await response.body!.cancel();
    await Promise.all(pending);
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "a" })).json(),
    ).toMatchObject({ status: "done", paid: true, charged: true });
    expect((await ledger.balance("a")).balanceMicro).toBe(4_900_000);
  });

  it("cancels a run whose stream broke, and charges nothing", async () => {
    const ledger = new CreditLedger(d1());
    const pending: Promise<unknown>[] = [];
    const t = setup({
      ledger,
      paidChat: slowChat(60_000),
      waitUntil: (p) => void pending.push(p),
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
      },
    });
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const response = await t.request("/free/generate", {
      user: "a",
      body: { mode: "create", prompt: "a drone", payWith: "credits", runId },
    });
    await response.body!.cancel();
    expect(
      await (
        await t.request(`/free/run/${runId}/cancel`, { user: "a", body: {} })
      ).json(),
    ).toEqual({ cancelled: true });
    await Promise.all(pending);
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "a" })).json(),
    ).toMatchObject({ status: "failed", code: "cancelled", charged: false });
    expect((await ledger.balance("a")).balanceMicro).toBe(5_000_000);
  });

  // Build reliability, "find where builds stop" (17 December): a run stranded by a Worker that was
  // stopped mid-run (a deploy, or the runtime ending the request) never reaches its settling code.
  it("reports a run the Worker never finished as failed, and frees the slot for the next build", async () => {
    let calls = 0;
    const t = setup({
      // The first call never answers and nothing settles it: the Worker was stopped.
      chat: {
        complete: (request) =>
          ++calls === 1
            ? new Promise(() => {})
            : Promise.resolve({
                text: TOOL_REPLY,
                finishReason: "stop",
                usage: {
                  model: request.model,
                  promptTokens: 10,
                  completionTokens: 20,
                  cachedTokens: 0,
                  cost: 0.1,
                },
              }),
      },
      // waitUntil's promise is dropped, as when the isolate goes away.
      waitUntil: () => {},
    });
    const start = new Date("2026-12-05T12:00:00Z").getTime();
    const response = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone", runId },
    });
    await response.body!.cancel();
    // Within the deadline it is still running; after it, the app is told it stopped.
    t.setClock(new Date(start + RUN_DEADLINE_MS));
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "ann" })).json(),
    ).toMatchObject({ status: "running" });
    t.setClock(new Date(start + RUN_DEADLINE_MS + 61_000));
    expect(
      await (await t.request(`/free/run/${runId}`, { user: "ann" })).json(),
    ).toEqual({
      status: "failed",
      error: "The request stopped without finishing.",
      paid: false,
      charged: false,
    });
    // Once the reclaimer's timeout has passed, the next build isn't refused as busy.
    t.setClock(new Date(start + RUN_TIMEOUT_MS + 60_000));
    const next = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone", runId: "run-next-0123456789" },
    });
    expect(next.status).toBe(200);
    const text = await next.text();
    expect(text).toContain('"type":"tool"');
  });
});

const STEMS_LIMITS: StemsLimits = {
  perDay: 20,
  monthlyAll: 2000,
  visitorFree: 5,
  visitorDaily: 30,
  accountFree: 10,
  priceMicro: 50_000,
};

const NOTES_LIMITS: NotesLimits = {
  monthly: 2000,
  daily: 200,
  perDay: 3,
  networkDaily: 5,
};

describe("Song Studio notes: MuScriptor free for everyone up to the month's budget", () => {
  // Bryan, 20 December 2026: free, signed in or not, until the month's budget is spent; then the usual way.
  const DEVICE = "device-0123456789abcdef";
  const nonceOf = (token: string) =>
    JSON.parse(atob(token.split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/")))
      .nonce as string;
  function notes(limits: Partial<NotesLimits> = {}) {
    const t = setup({ notes: limits });
    const call = (
      path: string,
      init: { user?: string; body?: unknown; ip?: string } = {},
    ) =>
      t.app.request(path, {
        method: "POST",
        headers: {
          Origin: APP,
          "Content-Type": "application/json",
          ...(init.user ? { Authorization: `Bearer good-${init.user}` } : {}),
          "CF-Connecting-IP": init.ip ?? "203.0.113.7",
        },
        body: JSON.stringify(init.body ?? {}),
      });
    const ticket = async (init: Parameters<typeof call>[1] = {}) => {
      const response = await call("/free/notes/ticket", init);
      return {
        status: response.status,
        json: (await response.json()) as Record<string, unknown>,
      };
    };
    const status = async (init: Parameters<typeof call>[1] = {}) =>
      (await (await call("/free/notes/status", init)).json()) as Record<
        string,
        unknown
      >;
    const report = async (body: object, key?: string) => {
      const text = JSON.stringify(body);
      const sign = async (secret: string, message: string) => {
        const k = await crypto.subtle.importKey(
          "raw",
          new TextEncoder().encode(secret),
          { name: "HMAC", hash: "SHA-256" },
          false,
          ["sign"],
        );
        return [
          ...new Uint8Array(
            await crypto.subtle.sign(
              "HMAC",
              k,
              new TextEncoder().encode(message),
            ),
          ),
        ]
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      };
      return t.app.request("/notes/settle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Notes-Signature": await sign(
            key ?? (await notesKey("stems-secret")),
            text,
          ),
        },
        body: text,
      });
    };
    return { ...t, call, ticket, status, report };
  }

  it("is not offered until the service is set up, and says so in the public offer once it is", async () => {
    const off = setup();
    expect(
      (await off.request("/free/notes/ticket", { body: { device: DEVICE } }))
        .status,
    ).toBe(404);
    expect(
      (
        (await (await off.app.request("/free/offer")).json()) as Record<
          string,
          unknown
        >
      ).notes,
    ).toBeUndefined();
    const t = notes();
    expect(
      (
        (await (await t.app.request("/free/offer")).json()) as Record<
          string,
          unknown
        >
      ).notes,
    ).toEqual({
      perDay: 3,
    });
    // A budget of 0 turns it off.
    const zero = notes({ monthly: 0 });
    expect(
      (
        (await (await zero.app.request("/free/offer")).json()) as Record<
          string,
          unknown
        >
      ).notes,
    ).toBeUndefined();
  });

  it("gives a ticket signed out and signed in, under its own key: not the separation service's", async () => {
    const t = notes();
    expect(await t.status({ body: { device: DEVICE } })).toEqual({
      offered: true,
    });
    const visitor = await t.ticket({ body: { device: DEVICE } });
    expect(visitor.status).toBe(200);
    expect(visitor.json.url).toBe("https://notes.example/transcribe");
    const account = await t.ticket({ user: "ann" });
    expect(account.status).toBe(200);
    // Signed with the notes key: a separation ticket made with the raw secret would differ.
    const nonce = nonceOf(String(account.json.token));
    const asStems = await stemsToken("stems-secret", t.now(), nonce);
    expect(String(account.json.token).split(".")[0]).toBe(
      asStems.token.split(".")[0],
    );
    expect(String(account.json.token)).not.toBe(asStems.token);
    const asNotes = await stemsToken(
      await notesKey("stems-secret"),
      t.now(),
      nonce,
    );
    expect(String(account.json.token)).toBe(asNotes.token);
  });

  it("stops one browser after its songs for the day, and one network too", async () => {
    const t = notes();
    for (let i = 0; i < 3; i++)
      expect((await t.ticket({ body: { device: DEVICE } })).status).toBe(200);
    const fourth = await t.ticket({ body: { device: DEVICE } });
    expect(fourth.status).toBe(429);
    expect(fourth.json.code).toBe("notes_daily");
    expect(String(fourth.json.error)).toContain("3 songs a day");
    expect(await t.status({ body: { device: DEVICE } })).toMatchObject({
      offered: false,
      code: "notes_daily",
    });
    // Another browser on the same network: two more, then the network's brake.
    const other = "device-fedcba9876543210";
    for (let i = 0; i < 2; i++)
      expect((await t.ticket({ body: { device: other } })).status).toBe(200);
    expect((await t.ticket({ body: { device: other } })).json.code).toBe(
      "notes_network",
    );
    // A browser elsewhere is untouched; an account is counted by itself.
    expect(
      (await t.ticket({ body: { device: other }, ip: "198.51.100.9" })).status,
    ).toBe(200);
    expect((await t.ticket({ user: "ann" })).status).toBe(200);
  });

  it("stops everyone once the month's budget or the day's is spent", async () => {
    const t = notes({ monthly: 4, perDay: 10, networkDaily: 10 });
    for (let i = 0; i < 4; i++)
      expect((await t.ticket({ user: `u${i}` })).status).toBe(200);
    const over = await t.ticket({ user: "zed" });
    expect(over.json.code).toBe("notes_monthly");
    expect(await t.status({ body: { device: DEVICE } })).toMatchObject({
      offered: false,
      code: "notes_monthly",
    });
    const day = notes({ daily: 2 });
    for (let i = 0; i < 2; i++)
      expect((await day.ticket({ user: `u${i}` })).status).toBe(200);
    expect((await day.ticket({ user: "zed" })).json.code).toBe(
      "notes_daily_all",
    );
  });

  it("makes the same ticket key as the service (services/transcription/test_ticket.py)", async () => {
    expect(await notesKey("stems-secret")).toBe(
      "c0b78a26d33d40fda90cbe3f9334568b2fb75ad6ed471c5437f2b31e4660115b",
    );
  });

  it("takes the service's signed report once, and refuses one signed with the separation key", async () => {
    const t = notes();
    const got = await t.ticket({ user: "ann" });
    const nonce = nonceOf(String(got.json.token));
    const at = Math.floor(t.now() / 1000);
    expect(
      (await t.report({ nonce, ok: true, at }, "stems-secret")).status,
    ).toBe(401);
    expect((await t.report({ nonce, ok: true, at })).status).toBe(200);
    expect(
      (await t.report({ nonce: "nobody-at-all", ok: true, at })).status,
    ).toBe(404);
    expect((await t.report({ nonce, ok: true, at: at - 3600 })).status).toBe(
      400,
    );
  });
});

describe("Song Studio stems: free tries, then credits", () => {
  const DEVICE = "device-0123456789abcdef";
  const signedReport = async (body: object, secret = "stems-secret") => {
    const text = JSON.stringify(body);
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const mac = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)),
    );
    return {
      text,
      signature: [...mac].map((b) => b.toString(16).padStart(2, "0")).join(""),
    };
  };
  const nonceOf = (token: string) =>
    JSON.parse(atob(token.split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/")))
      .nonce as string;

  function stems(options: Parameters<typeof setup>[0] = {}) {
    const t = setup({ stems: {}, ...options });
    const call = (
      path: string,
      init: { user?: string; body?: unknown; ip?: string; token?: string } = {},
    ) =>
      t.app.request(path, {
        method: "POST",
        headers: {
          Origin: APP,
          "Content-Type": "application/json",
          ...(init.user ? { Authorization: `Bearer good-${init.user}` } : {}),
          ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
          "CF-Connecting-IP": init.ip ?? "203.0.113.7",
        },
        body: JSON.stringify(init.body ?? {}),
      });
    const ticket = async (
      init: Parameters<typeof call>[1] = {},
    ): Promise<{ status: number; json: Record<string, unknown> }> => {
      const response = await call("/free/stems/ticket", init);
      return {
        status: response.status,
        json: (await response.json()) as Record<string, unknown>,
      };
    };
    const quote = async (init: Parameters<typeof call>[1] = {}) =>
      (await (await call("/free/stems/status", init)).json()) as Record<
        string,
        unknown
      >;
    const report = async (nonce: string, ok: boolean, at?: number) => {
      const { text, signature } = await signedReport({
        nonce,
        ok,
        at: at ?? Math.floor(t.now() / 1000),
      });
      return t.app.request("/stems/settle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Stems-Signature": signature,
        },
        body: text,
      });
    };
    return { ...t, call, ticket, quote, report };
  }

  it("is not there until the service is set up", async () => {
    const { request } = setup();
    const response = await request("/free/stems/ticket", {
      user: "ann",
      body: {},
    });
    expect(response.status).toBe(404);
  });

  it("gives a signed ticket that names nobody", async () => {
    const t = stems();
    const first = await t.ticket({ user: "ann", body: { expect: "free" } });
    expect(first.status).toBe(200);
    expect(first.json.url).toBe("https://stems.example/separate");
    expect(first.json.pay).toBe("free");
    const [body, mac] = String(first.json.token).split(".");
    expect(mac).toMatch(/^[\w-]{43}$/);
    const claims = JSON.parse(
      atob(body!.replace(/-/g, "+").replace(/_/g, "/")),
    );
    expect(Object.keys(claims).sort()).toEqual(["exp", "nonce", "v"]);
    expect(claims.exp).toBe(first.json.expires);
  });

  it("gives a browser 5 free songs signed out, then asks it to sign in", async () => {
    const t = stems();
    expect(await t.quote({ body: { device: DEVICE } })).toEqual({
      pay: "free",
      left: 5,
      of: 5,
      signedIn: false,
    });
    for (let i = 0; i < 5; i++)
      expect((await t.ticket({ body: { device: DEVICE } })).status).toBe(200);
    const sixth = await t.ticket({ body: { device: DEVICE } });
    expect(sixth.status).toBe(429);
    expect(sixth.json.code).toBe("stems_sign_in");
    expect(sixth.json.error).toContain("Sign in for 10 more");
    // A new browser on the same network doesn't start over (private mode, another browser)…
    const sameNetwork = await t.ticket({
      body: { device: "device-another-browser-1" },
    });
    expect(sameNetwork.json.code).toBe("stems_sign_in");
    // …nor the same browser on another network (a VPN).
    const sameBrowser = await t.ticket({
      body: { device: DEVICE },
      ip: "198.51.100.9",
    });
    expect(sameBrowser.json.code).toBe("stems_sign_in");
    // Someone else, elsewhere, has theirs.
    expect(
      (
        await t.ticket({
          body: { device: "device-someone-else-12" },
          ip: "198.51.100.10",
        })
      ).status,
    ).toBe(200);
  });

  it("counts an IPv6 visitor by the /56 their address is in", async () => {
    const t = stems({ stems: { visitorFree: 1 } });
    expect(
      (
        await t.ticket({
          body: { device: "device-v6-one-0000001" },
          ip: "2001:db8:1:2::1",
        })
      ).status,
    ).toBe(200);
    const sameNet = await t.ticket({
      body: { device: "device-v6-two-0000002" },
      ip: "2001:0db8:0001:0002:ffff::9",
    });
    expect(sameNet.json.code).toBe("stems_sign_in");
    // Another /64 in the same /56 is the same home.
    const nextBlock = await t.ticket({
      body: { device: "device-v6-three-000003" },
      ip: "2001:db8:1:ff::5",
    });
    expect(nextBlock.json.code).toBe("stems_sign_in");
    // The next /56 is someone else.
    expect(
      (
        await t.ticket({
          body: { device: "device-v6-four-0000004" },
          ip: "2001:db8:1:100::5",
        })
      ).status,
    ).toBe(200);
  });

  it("caps free songs for all signed-out visitors together each day", async () => {
    const t = stems({ stems: { visitorDaily: 2 } });
    for (const n of [1, 2])
      expect(
        (
          await t.ticket({
            body: { device: `device-visitor-0000${n}` },
            ip: `192.0.2.${n}`,
          })
        ).status,
      ).toBe(200);
    const third = await t.ticket({
      body: { device: "device-visitor-00003" },
      ip: "192.0.2.3",
    });
    expect(third.json.code).toBe("stems_pool");
    // The next day the pool is open again.
    t.setClock(new Date(t.now() + 25 * 60 * 60 * 1000));
    expect(
      (
        await t.ticket({
          body: { device: "device-visitor-00003" },
          ip: "192.0.2.3",
        })
      ).status,
    ).toBe(200);
  });

  it("refuses a visitor without a browser id, a bad sign-in, and another site", async () => {
    const t = stems();
    expect((await t.ticket({ body: {} })).json.code).toBe("stems_device");
    expect((await t.ticket({ body: { device: "short" } })).json.code).toBe(
      "stems_device",
    );
    // A token that fails is refused, not taken as a visitor.
    expect(
      (await t.ticket({ token: "forged", body: { device: DEVICE } })).status,
    ).toBe(401);
    const elsewhere = await t.app.request("/free/stems/ticket", {
      method: "POST",
      headers: {
        Origin: "https://evil.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ device: DEVICE }),
    });
    expect(elsewhere.status).toBe(403);
  });

  it("needs App Check for a ticket when it is on, signed out too", async () => {
    const t = stems({
      config: {
        billing: {
          ...readConfig({
            FIREBASE_PROJECT_ID: "p",
            APP_ORIGINS: APP,
            LAUNCH_ENDS: "2026-12-31",
          }).billing,
          appCheck: true,
        },
      },
    });
    const response = await t.ticket({ body: { device: DEVICE } });
    expect(response.status).toBe(403);
    expect(response.json.code).toBe("app_check");
  });

  it("gives an account 10 free songs, then asks before using credits", async () => {
    const t = stems();
    expect(await t.quote({ user: "ann" })).toEqual({
      pay: "free",
      left: 10,
      of: 10,
      signedIn: true,
    });
    for (let i = 0; i < 10; i++)
      expect(
        (await t.ticket({ user: "ann", body: { expect: "free" } })).json.pay,
      ).toBe("free");
    expect(await t.quote({ user: "ann" })).toEqual({
      pay: "credits",
      priceMicro: 50_000,
      poolEmpty: false,
      availableMicro: 0,
    });
    // An app that agreed to a free song is never charged: it is told the price instead.
    const unasked = await t.ticket({ user: "ann", body: { expect: "free" } });
    expect(unasked.status).toBe(409);
    expect(unasked.json.code).toBe("stems_price");
    expect(unasked.json.error).toContain("5 cents");
    // So is an app from before the paywall, which sends nothing, and one that saw a lower price.
    expect((await t.ticket({ user: "ann", body: {} })).status).toBe(409);
    expect(
      (
        await t.ticket({
          user: "ann",
          body: { expect: "credits", price: 40_000 },
        })
      ).json.code,
    ).toBe("stems_price");
    expect(
      (await t.ticket({ user: "ann", body: { expect: "credits" } })).json.code,
    ).toBe("stems_price");
    // Agreed to pay, with no ledger here: not enough credit.
    const broke = await t.ticket({
      user: "ann",
      body: { expect: "credits", price: 50_000 },
    });
    expect(broke.status).toBe(402);
    expect(broke.json.code).toBe("credits_short");
  });

  it("holds 5 cents for a paid song and charges it only when the service says it was separated", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 120_000,
      now: 1,
    });
    const t = stems({ ledger, stems: { accountFree: 0 } });
    const paid = await t.ticket({
      user: "ann",
      body: { expect: "credits", price: 50_000 },
    });
    expect(paid.status).toBe(200);
    expect(paid.json.pay).toBe("credits");
    expect(await ledger.balance("ann")).toMatchObject({
      reservedMicro: 50_000,
      availableMicro: 70_000,
    });
    const nonce = nonceOf(String(paid.json.token));
    expect(await (await t.report(nonce, true)).json()).toEqual({
      settled: true,
    });
    expect(await ledger.balance("ann")).toEqual({
      balanceMicro: 70_000,
      reservedMicro: 0,
      availableMicro: 70_000,
    });
    // A repeated report charges nothing more, nor can it turn the outcome round.
    expect(await (await t.report(nonce, true)).json()).toEqual({
      settled: false,
    });
    expect(await (await t.report(nonce, false)).json()).toEqual({
      settled: false,
    });
    expect((await ledger.balance("ann")).balanceMicro).toBe(70_000);

    // A failed separation costs nothing.
    const second = await t.ticket({
      user: "ann",
      body: { expect: "credits", price: 50_000 },
    });
    await t.report(nonceOf(String(second.json.token)), false);
    expect(await ledger.balance("ann")).toEqual({
      balanceMicro: 70_000,
      reservedMicro: 0,
      availableMicro: 70_000,
    });
    // 20 cents left after one more: with 2 held, a third can't be held.
    await t.ticket({ user: "ann", body: { expect: "credits", price: 50_000 } });
    const short = await t.ticket({
      user: "ann",
      body: { expect: "credits", price: 50_000 },
    });
    expect(short.json.code).toBe("credits_short");
  });

  it("uses a free song before credits even when the app agreed to pay", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 120_000,
      now: 1,
    });
    const t = stems({ ledger });
    expect(
      (
        await t.ticket({
          user: "ann",
          body: { expect: "credits", price: 50_000 },
        })
      ).json.pay,
    ).toBe("free");
    expect((await ledger.balance("ann")).reservedMicro).toBe(0);
  });

  it("gives a free song back only on the service's report of a failure", async () => {
    const t = stems({ stems: { accountFree: 1 } });
    const first = await t.ticket({ user: "ann", body: { expect: "free" } });
    // While the song is at the service, it counts.
    expect((await t.quote({ user: "ann" })).pay).toBe("credits");
    await t.report(nonceOf(String(first.json.token)), false);
    expect((await t.quote({ user: "ann" })).pay).toBe("free");
    const second = await t.ticket({ user: "ann", body: { expect: "free" } });
    await t.report(nonceOf(String(second.json.token)), true);
    expect((await t.quote({ user: "ann" })).pay).toBe("credits");
  });

  it("still counts failed songs toward the day, so failing on purpose can't run the GPU for free", async () => {
    const t = stems({ stems: { perDay: 2 } });
    for (let i = 0; i < 2; i++) {
      const one = await t.ticket({ user: "ann", body: { expect: "free" } });
      await t.report(nonceOf(String(one.json.token)), false);
    }
    expect(await t.quote({ user: "ann" })).toMatchObject({
      pay: "none",
      code: "stems_daily",
    });
    // The free songs themselves are all still there tomorrow.
    t.setClock(new Date(t.now() + 25 * 60 * 60 * 1000));
    expect(await t.quote({ user: "ann" })).toMatchObject({
      pay: "free",
      left: 10,
    });
    // Signed out, failures fill the day's shared pool the same way.
    const v = stems({ stems: { visitorDaily: 1 } });
    const first = await v.ticket({ body: { device: DEVICE } });
    await v.report(nonceOf(String(first.json.token)), false);
    expect((await v.ticket({ body: { device: DEVICE } })).json.code).toBe(
      "stems_pool",
    );
  });

  it("checks the service's signature the way the service makes it (services/stems/test_ticket.py)", async () => {
    const { reportSignatureOk } = await import("./stems");
    expect(
      await reportSignatureOk(
        "stems-secret",
        '{"nonce":"n-1","ok":true,"at":1000}',
        "c1e40453be074279e7b1457c03ca2d52356749065145bf96898d9b46ec7346b0",
      ),
    ).toBe(true);
  });

  it("keeps counting a ticket the service never reported toward the day and the pool", async () => {
    // As if the service's reports stopped arriving: the person's own try comes back, the brakes hold.
    const t = stems({ stems: { visitorDaily: 1 } });
    await t.ticket({ body: { device: DEVICE } });
    t.setClock(new Date(t.now() + 11 * 60 * 1000));
    expect((await t.ticket({ body: { device: DEVICE } })).json.code).toBe(
      "stems_pool",
    );
    const a = stems({ stems: { perDay: 1 } });
    await a.ticket({ user: "ann", body: { expect: "free" } });
    a.setClock(new Date(a.now() + 11 * 60 * 1000));
    expect(await a.quote({ user: "ann" })).toMatchObject({
      pay: "none",
      code: "stems_daily",
    });
  });

  it("charges a paid song on the service's retry when the first report's charge failed", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 120_000,
      now: 1,
    });
    const t = stems({ ledger, stems: { accountFree: 0 } });
    const paid = await t.ticket({
      user: "ann",
      body: { expect: "credits", price: 50_000 },
    });
    const nonce = nonceOf(String(paid.json.token));
    const settle = ledger.settle.bind(ledger);
    ledger.settle = async () => {
      throw new Error("D1 hiccup");
    };
    expect((await t.report(nonce, true)).status).toBe(500);
    ledger.settle = settle;
    expect(await (await t.report(nonce, true)).json()).toEqual({
      settled: false,
    });
    expect(await ledger.balance("ann")).toEqual({
      balanceMicro: 70_000,
      reservedMicro: 0,
      availableMicro: 70_000,
    });
  });

  it("gives a ticket that was never used back after 10 minutes, not before", async () => {
    const t = stems({ stems: { accountFree: 1 } });
    await t.ticket({ user: "ann", body: { expect: "free" } });
    t.setClock(new Date(t.now() + 9 * 60 * 1000));
    expect((await t.quote({ user: "ann" })).pay).toBe("credits");
    t.setClock(new Date(t.now() + 2 * 60 * 1000));
    expect((await t.quote({ user: "ann" })).pay).toBe("free");
  });

  it("refuses a report that isn't signed with the secret, or is old", async () => {
    const t = stems({ stems: { accountFree: 1 } });
    const first = await t.ticket({ user: "ann", body: { expect: "free" } });
    const nonce = nonceOf(String(first.json.token));
    const { text } = await signedReport({
      nonce,
      ok: false,
      at: Math.floor(t.now() / 1000),
    });
    const forged = await signedReport(JSON.parse(text), "wrong-secret");
    const bad = await t.app.request("/stems/settle", {
      method: "POST",
      headers: { "X-Stems-Signature": forged.signature },
      body: text,
    });
    expect(bad.status).toBe(401);
    expect(
      (await t.report(nonce, false, Math.floor(t.now() / 1000) - 3600)).status,
    ).toBe(400);
    // The free song is still taken: neither report counted.
    expect((await t.quote({ user: "ann" })).pay).toBe("credits");
  });

  it("brakes an account at its songs a day, free or paid", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    const t = stems({ ledger, stems: { perDay: 2, accountFree: 1 } });
    expect(
      (
        await t.ticket({
          user: "ann",
          body: { expect: "credits", price: 50_000 },
        })
      ).json.pay,
    ).toBe("free");
    expect(
      (
        await t.ticket({
          user: "ann",
          body: { expect: "credits", price: 50_000 },
        })
      ).json.pay,
    ).toBe("credits");
    const third = await t.ticket({
      user: "ann",
      body: { expect: "credits", price: 50_000 },
    });
    expect(third.json.code).toBe("stems_daily");
    // Nothing is left held for the refused one.
    expect((await ledger.balance("ann")).reservedMicro).toBe(50_000);
  });

  it("stops free songs for everyone at the monthly pool; credits still work", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "cy",
      kind: "grant",
      amountMicro: 100_000,
      now: 1,
    });
    const t = stems({ ledger, stems: { monthlyAll: 2 } });
    await t.ticket({ user: "ann", body: { expect: "free" } });
    await t.ticket({ body: { device: DEVICE } });
    expect(
      (await t.ticket({ user: "bob", body: { expect: "free" } })).json.code,
    ).toBe("stems_price");
    expect(
      (
        await t.ticket({
          body: { device: "device-someone-else-12" },
          ip: "198.51.100.10",
        })
      ).json.code,
    ).toBe("stems_monthly");
    expect(await t.quote({ user: "cy" })).toMatchObject({
      pay: "credits",
      poolEmpty: true,
    });
    expect(
      (
        await t.ticket({
          user: "cy",
          body: { expect: "credits", price: 50_000 },
        })
      ).json.pay,
    ).toBe("credits");
  });

  it("offers the prices in the public offer", async () => {
    const t = stems();
    const offer = (await (await t.request("/free/offer")).json()) as FreeOffer;
    expect(offer.stems).toEqual({
      perDay: 20,
      visitorFree: 5,
      accountFree: 10,
      priceMicro: 50_000,
    });
  });
});

describe("drawn pictures of tools (picture.ts)", () => {
  const body = {
    title: "Silent bars",
    category: "Metronome",
    description: "Keep time through silence.",
    image: `data:image/jpeg;base64,${"A".repeat(200)}`,
  };
  const on = (over: Partial<FreeConfig["pictures"]> = {}) => ({
    pictures: {
      ...readConfig({ FIREBASE_PROJECT_ID: "p" }).pictures,
      monthlyUsd: 4,
      ...over,
    },
  });
  const ask = async (t: ReturnType<typeof setup>, user = "ann", sent = body) =>
    (await (await t.request("/free/picture", { user, body: sent })).json()) as {
      status?: string;
      reason?: string;
      image?: string;
    };

  it("is off until a monthly budget is set, and needs an account", async () => {
    const draw = vi.fn(
      async (): Promise<DrawOutcome> => ({
        ok: true,
        image: "data:image/jpeg;base64,AAAA",
      }),
    );
    const off = setup({ draw });
    expect(await ask(off)).toEqual({ status: "none", reason: "off" });
    const t = setup({ draw, config: on() });
    expect((await t.request("/free/picture", { body })).status).toBe(401);
    expect(draw).not.toHaveBeenCalled();
    expect(await ask(t)).toMatchObject({ status: "drawn" });
  });

  it("refuses anything that isn't a screenshot from the app", async () => {
    const draw = vi.fn();
    const t = setup({ draw, config: on() });
    for (const image of [
      "https://example.com/a.jpg",
      "data:image/svg+xml;base64,AAAA",
      7,
    ])
      expect(
        (
          await t.request("/free/picture", {
            user: "ann",
            body: { ...body, image },
          })
        ).status,
      ).toBe(400);
    expect(draw).not.toHaveBeenCalled();
  });

  it("limits each account a day, and lets staff draw more", async () => {
    const t = setup({
      draw: async () => ({
        ok: true,
        image: "data:image/jpeg;base64,AAAA",
        costUsd: 0.01,
      }),
      config: on({ perDay: 2, staffPerDay: 4 }),
      staff: ["boss"],
    });
    const asked = async (user: string, times: number) => {
      const out = [];
      for (let i = 0; i < times; i++) out.push((await ask(t, user)).status);
      return out;
    };
    expect(await asked("ann", 3)).toEqual(["drawn", "drawn", "none"]);
    expect(await asked("boss", 5)).toEqual([
      "drawn",
      "drawn",
      "drawn",
      "drawn",
      "none",
    ]);
  });

  it("never spends past the month's budget, even when asked all at once", async () => {
    let drawn = 0;
    const t = setup({
      draw: async () => {
        drawn++;
        return {
          ok: true,
          image: "data:image/jpeg;base64,AAAA",
          costUsd: 0.05,
        };
      },
      config: on({ monthlyUsd: 0.2, reserveUsd: 0.08 }),
    });
    const all = await Promise.all(
      Array.from({ length: 10 }, (_, i) => ask(t, `user-${i}`)),
    );
    expect(all.filter((a) => a.status === "drawn")).toHaveLength(2);
    expect(drawn).toBe(2);
    // 10 cents spent: one more fits beside its hold, then no more.
    expect((await ask(t, "late-1")).status).toBe("drawn");
    expect(await ask(t, "late-2")).toEqual({ status: "none", reason: "limit" });
  });

  it("charges the picture to the credits that paid for the tool, and to nobody else's", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    const paidFor: boolean[] = [];
    let drawn: DrawOutcome = {
      ok: true,
      image: "data:image/jpeg;base64,AAAA",
      costUsd: 0.05,
    };
    const t = setup({
      draw: async (_request, paid) => {
        paidFor.push(paid);
        return drawn;
      },
      ledger,
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
        },
        ...on({ perDay: 5, paidPerDay: 3 }),
      },
    });
    const left = async () => (await ledger.balance("ann")).balanceMicro;
    const now = Date.now();
    /** A finished run; one paid with credits has its 17-cent charge in the ledger. */
    const built = async (uid: string, run: string, paid: boolean) => {
      const ref = `hold-${run}`;
      await t.store.startRunResult(uid, run, paid, now);
      if (paid && uid === "ann") {
        await ledger.hold({ id: ref, uid, amountMicro: 1_000_000, now });
        await ledger.settle({ id: ref, costMicro: 170_000, ok: true, now });
      }
      const cost = { paid, credits: 24, chargedMicro: 170_000, ref };
      await t.store.finishRunResult(
        uid,
        run,
        {
          ok: true,
          result: JSON.stringify({ type: "tool", ...(paid ? { cost } : {}) }),
          chargedMicro: paid ? 170_000 : 0,
        },
        now,
      );
    };
    const withRun = (run: string) =>
      ask(t, "ann", { ...body, run } as typeof body);
    const charges = async () =>
      (await ledger.history("ann"))
        .filter((entry) => entry.kind === "usage")
        .map((entry) => entry.amountMicro);

    await built("ann", "run-credits", true);
    const answer = await withRun("run-credits");
    expect(answer.status).toBe("drawn");
    // One build cost: what was taken, what the app shows and the one line in the history are the same.
    expect(answer).toMatchObject({
      cost: { paid: true, chargedMicro: 220_000, ref: "hold-run-credits" },
    });
    expect(await left()).toBe(4_780_000);
    expect(await charges()).toEqual([-220_000]);
    expect((await ledger.history("ann"))[0]!.balanceAfterMicro).toBe(4_780_000);
    // Asked again (the tab closed before it arrived), it is drawn at our cost: never charged twice.
    expect(await withRun("run-credits")).toEqual({
      status: "drawn",
      image: "data:image/jpeg;base64,AAAA",
    });
    expect(await left()).toBe(4_780_000);

    // Free AI, their own key (no such run) and someone else's run: the owners pay.
    await built("ann", "run-free-ai", false);
    await built("bob", "run-of-bobs", true);
    for (const run of ["run-free-ai", "run-of-bobs", "no-such-run"])
      expect((await withRun(run)).status).toBe("drawn");
    expect(await left()).toBe(4_780_000);
    expect(paidFor).toEqual([true, false, false, false, false]);

    // A picture that didn't come costs them nothing: the build alone, and the hold comes back.
    drawn = { ok: false, free: false };
    await built("ann", "run-failed", true);
    expect(await withRun("run-failed")).toEqual({
      status: "none",
      reason: "failed",
    });
    expect(await ledger.balance("ann")).toEqual({
      balanceMicro: 4_610_000,
      reservedMicro: 0,
      availableMicro: 4_610_000,
    });
    expect(await charges()).toEqual([-170_000, -220_000]);
    await built("ann", "run-third", true);
    await withRun("run-third");
    await built("ann", "run-fourth", true);
    expect(await withRun("run-fourth")).toEqual({
      status: "none",
      reason: "limit",
    });
    // It never counts as an uncharged build, which would pause paid builds for the day.
    expect(await ledger.unchargedToday("ann", 0)).toBe(0);
  });

  it("gives the money back only when nothing was drawn", async () => {
    const outcomes: DrawOutcome[] = [
      { ok: false, free: true },
      { ok: false, free: false },
    ];
    const t = setup({
      draw: async () => outcomes.shift() ?? { ok: false, free: false },
      config: on({ monthlyUsd: 0.1, reserveUsd: 0.08 }),
    });
    expect((await ask(t, "a")).reason).toBe("failed");
    // The first cost nothing, so this one still fits; it may have been billed, so nothing fits after it.
    expect((await ask(t, "b")).reason).toBe("failed");
    expect((await ask(t, "c")).reason).toBe("limit");
  });
});
