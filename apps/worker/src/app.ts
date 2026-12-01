import {
  digestLesson,
  failureMessage,
  generateTool,
  planPractice,
  summarizeTemplates,
  type ChatModel,
  type GeneratorSources,
} from "@practice-lab/generator";
import {
  DigestLessonRequestSchema,
  GenerateRequestSchema,
  PlannerRequestSchema,
  describeIssues,
  type FreeOffer,
  type FreeRefusal,
  type FreeStatus,
  type DigestLessonEvent,
  type FreeTier,
  type GenerateEvent,
  type PlannerEvent,
} from "@practice-lab/protocol";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { stream } from "hono/streaming";
import type { z } from "zod";
import type { VerifyToken } from "./auth";
import { budgetPeriod, tierFor, toMicro, type FreeConfig } from "./config";
import type { FreeStore, RunKind } from "./store";
import type { CreditLedger } from "./ledger";

export interface FreeAppDeps {
  config: FreeConfig;
  store: FreeStore;
  verify: VerifyToken;
  /** OpenRouter with the app's key. */
  chat: ChatModel;
  sources: GeneratorSources;
  /** Cloudflare Realtime TURN, for live lessons on networks that block peer-to-peer calls. */
  turn?: { keyId: string; apiToken: string; fetch?: typeof fetch };
  /** Paid generation credits (phase 17); absent until billing is set up. */
  ledger?: CreditLedger;
  now?: () => Date;
  newId?: () => string;
  /** Keeps the Worker alive until settling finishes after the response has ended. */
  waitUntil?: (promise: Promise<unknown>) => void;
}

type Env = { Variables: { uid: string } };

const REFUSALS: Record<FreeRefusal, { status: 401 | 403 | 409 | 503; message: (d: { kind: RunKind; limit: number; model: string; resetsAt: string }) => string }> = {
  signed_out: { status: 401, message: () => "Sign in to use your free AI requests." },
  used_up: {
    status: 403,
    message: ({ kind, limit, model }) =>
      kind === "assist"
        ? `You've used your ${limit} free AI requests for lesson notes and the planner. Add your own OpenRouter key to keep using them.`
        : `You've used all your free AI: your tool builds and their fixes, and then your ${limit} free requests on ${model}. Add your own OpenRouter key to keep building.`,
  },
  busy: { status: 409, message: () => "One of your free AI requests is already running. Wait for it to finish, then try again." },
  failing: {
    status: 403,
    message: () =>
      "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.",
  },
  budget: {
    status: 503,
    message: ({ resetsAt }) =>
      `Other new users have used up this month's free AI budget. It comes back on ${new Date(resetsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}; until then you can add your own OpenRouter key.`,
  },
};

/** Counts what each model call costs, including calls in a run that fails. */
function metered(chat: ChatModel) {
  const totals = { costUsd: 0, unknown: false };
  const model: ChatModel = {
    async complete(request) {
      try {
        const result = await chat.complete(request);
        if (result.usage?.cost !== undefined) totals.costUsd += result.usage.cost;
        else totals.unknown = true;
        return result;
      } catch (error) {
        // A call that failed part-way may still have been billed.
        totals.unknown = true;
        throw error;
      }
    },
  };
  return { model, totals };
}

/** A tool's fingerprint: SHA-256 of its HTML (saving a tool only changes its manifest's version). */
async function fingerprint(html: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The free AI API. Each signed-in user gets, on the app's OpenRouter key and inside a monthly
 * budget shared by everyone:
 * - a set number of tool builds, the first few on the best model and the rest on a cheaper one
 *   (FREE_TIERS), plus a couple of error fixes per build;
 * - a set number of requests for everything else, lesson notes and the planner (FREE_ASSISTS), which
 *   tool builds and fixes also fall back to once their own allowance is used up.
 *
 *   GET  /free/offer     → FreeOffer (no sign-in needed)
 *   GET  /free/status    → FreeStatus
 *   POST /free/generate  → newline-delimited GenerateEvent JSON, like the dev server's /api/generate
 *   POST /free/lesson    → DigestLessonEvent JSON lines, like /api/lesson
 *   POST /free/plan      → PlannerEvent JSON lines, like /api/plan
 */
export function createFreeApp(deps: FreeAppDeps) {
  const { config, store } = deps;
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const templates = summarizeTemplates(deps.sources.templates);
  const app = new Hono<Env>();

  app.use("/free/*", cors({ origin: config.appOrigins, allowMethods: ["GET", "POST", "OPTIONS"], allowHeaders: ["Authorization", "Content-Type"], maxAge: 86_400 }));

  // What every account gets, for people who haven't signed in yet. Public: it's the same for everyone.
  app.get("/free/offer", (c) => {
    const offer: FreeOffer = { limit: config.limits.builds, tiers: config.tiers, assists: config.assists };
    c.header("Cache-Control", "public, max-age=300");
    return c.json(offer);
  });

  // Only the app may spend the key, and only for a signed-in user.
  app.use("/free/*", async (c, next) => {
    if (c.req.method === "OPTIONS" || c.req.path === "/free/offer") return next();
    const origin = c.req.header("origin");
    if (!origin || !config.appOrigins.includes(origin)) return c.json({ error: "Requests from other sites aren't allowed." }, 403);
    const token = /^Bearer (.+)$/.exec(c.req.header("authorization") ?? "")?.[1];
    const user = token ? await deps.verify(token) : null;
    if (!user) return c.json({ error: REFUSALS.signed_out.message({ kind: "build", limit: 0, model: "", resetsAt: "" }), code: "signed_out" }, 401);
    c.set("uid", user.uid);
    return next();
  });

  app.get("/free/status", async (c) => {
    const { period, capMicro, resetsAt } = budgetPeriod(config, now());
    const [usage, budget] = await Promise.all([store.usage(c.get("uid")), store.budget(period)]);
    // The next tool build's model: its tier while builds are left, then the backup model.
    const next = usage.builds < config.limits.builds ? tierFor(config.tiers, usage.builds) : config.assists;
    const status: FreeStatus = {
      limit: config.limits.builds,
      used: Math.min(usage.builds, config.limits.builds),
      remaining: Math.max(0, config.limits.builds - usage.builds),
      budgetOpen: budget.spentMicro + budget.reservedMicro + toMicro(config.reserveUsd) <= capMicro,
      paused: usage.failures >= config.limits.failures,
      repairsPerBuild: config.limits.repairsPerBuild,
      tiers: config.tiers,
      model: next.model,
      effort: next.effort,
      resetsAt,
      assists: {
        limit: config.limits.assists,
        used: Math.min(usage.assists, config.limits.assists),
        remaining: Math.max(0, config.limits.assists - usage.assists),
        model: config.assists.model,
        effort: config.assists.effort,
      },
    };
    c.header("Cache-Control", "no-store");
    return c.json(status);
  });

  // Short-lived TURN relay credentials for a live lesson (24 hours). Only for signed-in users.
  app.get("/free/turn", async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.turn) return c.json({ error: "No TURN relay is set up." }, 404);
    const response = await (deps.turn.fetch ?? fetch)(`https://rtc.live.cloudflare.com/v1/turn/keys/${deps.turn.keyId}/credentials/generate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${deps.turn.apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 86_400 }),
    });
    if (!response.ok) return c.json({ error: `The TURN service answered ${response.status}.` }, 502);
    const json = (await response.json()) as { iceServers?: unknown };
    return c.json({ iceServers: json.iceServers ?? [] });
  // The shared budget for this period (for the admin dashboard's alert; it holds no personal data).
  app.get("/free/budget", async (c) => {
    const { period, capMicro, resetsAt } = budgetPeriod(config, now());
    const budget = await store.budget(period);
    return c.json({ period, capMicro, resetsAt, ...budget });
  // The signed-in user's paid credits and their ledger (read-only; nothing is sold yet).
  app.get("/free/credits", async (c) => {
    if (!deps.ledger) return c.json({ enabled: false, balanceMicro: 0, reservedMicro: 0, availableMicro: 0, history: [] });
    const uid = c.get("uid");
    const [balance, history] = await Promise.all([deps.ledger.balance(uid), deps.ledger.history(uid, 50)]);
    return c.json({ enabled: true, ...balance, history: history.map(({ uid: _uid, ...entry }) => entry) });
  });

  /**
   * One free run: take the user's slot and reserve budget (or say why not), stream the work's events,
   * then charge what it really cost and count it if it worked.
   */
  async function run<E extends { type: string }>(
    c: Context<Env>,
    requested: RunKind,
    work: (tier: FreeTier, chat: ChatModel, signal: AbortSignal, send: (event: E) => Promise<unknown>) => Promise<{ title: string; outputHash?: string }>,
    failure: string,
    /** For a fix: the tier of the model that made the tool being fixed. */
    repairTier?: FreeTier,
  ) {
    const uid = c.get("uid");
    let kind = requested;
    const at = now();
    const { period, capMicro, resetsAt } = budgetPeriod(config, at);
    const asked = kind;
    let reserveMicro = toMicro(kind === "assist" ? config.assistReserveUsd : config.reserveUsd);
    const id = newId();
    const begin = () => store.begin({ id, uid, kind, period, capMicro, reserveMicro, limits: config.limits, now: at.getTime() });
    let begun = await begin();
    // Out of tool builds, or of fixes for this build: carry on with the free requests on the backup
    // model (FREE_ASSISTS) before saying everything's used up.
    if (!begun.ok && begun.reason === "used_up" && kind !== "assist") {
      kind = "assist";
      reserveMicro = toMicro(config.assistReserveUsd);
      begun = await begin();
    }
    if (!begun.ok) {
      const refusal = REFUSALS[begun.reason];
      return c.json({ error: refusal.message({ kind: asked, limit: config.limits.assists, model: config.assists.model.replace(/^.*\//, ""), resetsAt }), code: begun.reason }, refusal.status);
    }

    // The model comes from here, never from the request: a build uses the tier of the build it is
    // (their 3rd build, the 3rd slot), a fix the model that made the tool, and anything on the
    // fallback the backup model. The user's slot is held now, so their counts can't change.
    const { builds } = await store.usage(uid);
    const tier = kind === "assist" ? config.assists : kind === "repair" ? repairTier! : tierFor(config.tiers, builds);
    c.header("X-Free-Model", tier.model);
    const { model: chat, totals } = metered(deps.chat);
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-store");
    return stream(c, async (out) => {
      const controller = new AbortController();
      out.onAbort(() => controller.abort());
      const send = (event: E) => out.write(`${JSON.stringify(event)}\n`);
      let outcome: { ok: boolean; title?: string; error?: string; outputHash?: string } = { ok: false, error: "Cancelled" };
      try {
        const { title, outputHash } = await work(tier, chat, controller.signal, send);
        outcome = { ok: true, title, outputHash };
      } catch (error) {
        const message = failureMessage(error, failure);
        outcome = { ok: false, error: message };
        if (!controller.signal.aborted) await send({ type: "error", message } as unknown as E);
      } finally {
        // Charge what OpenRouter reported; if a call's cost is unknown, charge the whole reservation.
        const costMicro = totals.unknown ? Math.max(reserveMicro, toMicro(totals.costUsd)) : toMicro(totals.costUsd);
        const settled = store.finish({ id, uid, kind, period, reserveMicro, costMicro, ...outcome, model: tier.model, now: now().getTime() });
        deps.waitUntil?.(settled);
        await settled;
      }
    });
  }

  /** Read and check a JSON body, or answer with what's wrong. */
  async function body<S extends z.ZodType>(c: Context<Env>, schema: S): Promise<{ data: z.infer<S> } | { response: Response }> {
    if (!(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return { response: c.json({ error: "Send JSON." }, 415) };
    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    return parsed.success ? { data: parsed.data } : { response: c.json({ error: describeIssues(parsed.error) }, 400) };
  }

  app.post("/free/generate", bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    const read = await body(c, GenerateRequestSchema);
    if ("response" in read) return read.response;
    // A fix is free only for a tool the free AI made for this user, and uses the model that made it.
    // Fixing anything else (a template, your own edits, a tool from your own key) is a build.
    let kind: RunKind = "build";
    let repairTier: FreeTier | undefined;
    if (read.data.mode === "repair") {
      const madeWith = await store.madeBy(c.get("uid"), await fingerprint(read.data.base.html));
      if (madeWith) {
        kind = "repair";
        repairTier = [...config.tiers, config.assists].find((tier) => tier.model === madeWith) ?? config.tiers.at(-1)!;
      }
    }
    return run<GenerateEvent>(c, kind, async (tier, chat, signal, send) => {
      const request = { ...read.data, model: tier.model, effort: tier.effort };
      const result = await generateTool(request, { chat, sources: deps.sources, signal, onEvent: (event) => void send(event) });
      await send({ type: "tool", tool: result.tool, summary: result.summary, usage: result.usage });
      return { title: result.tool.manifest.title, outputHash: await fingerprint(result.tool.html) };
    }, "Generation failed", repairTier);
  });

  app.post("/free/lesson", bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    const read = await body(c, DigestLessonRequestSchema);
    if ("response" in read) return read.response;
    return run<DigestLessonEvent>(c, "assist", async (tier, chat, signal, send) => {
      const request = { ...read.data, model: tier.model, effort: tier.effort };
      const { digest, usage } = await digestLesson(request, { chat, templates, signal, onEvent: (event) => void send(event) });
      await send({ type: "lesson", digest, usage });
      return { title: `Lesson: ${digest.title}` };
    }, "Cleanup failed");
  });

  app.post("/free/plan", bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    const read = await body(c, PlannerRequestSchema);
    if ("response" in read) return read.response;
    return run<PlannerEvent>(c, "assist", async (tier, chat, signal, send) => {
      const request = { ...read.data, model: tier.model, effort: tier.effort };
      const { plan, usage } = await planPractice(request, { chat, signal, onEvent: (event) => void send(event) });
      await send({ type: "plan", plan, usage });
      return { title: "Planner" };
    }, "Planning failed");
  });

  return app;
}
