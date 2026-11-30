import { GenerationError, OpenRouterError, generateTool, type ChatModel, type GeneratorSources } from "@practice-lab/generator";
import { GenerateRequestSchema, type FreeRefusal, type FreeStatus, type GenerateEvent } from "@practice-lab/protocol";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { stream } from "hono/streaming";
import type { VerifyToken } from "./auth";
import { budgetPeriod, toMicro, type FreeConfig } from "./config";
import type { FreeStore, RunKind } from "./store";

export interface FreeAppDeps {
  config: FreeConfig;
  store: FreeStore;
  verify: VerifyToken;
  /** OpenRouter with the app's key. */
  chat: ChatModel;
  sources: GeneratorSources;
  now?: () => Date;
  newId?: () => string;
  /** Keeps the Worker alive until settling finishes after the response has ended. */
  waitUntil?: (promise: Promise<unknown>) => void;
}

const REFUSALS: Record<FreeRefusal, { status: 401 | 403 | 409 | 503; message: (d: { limit: number; resetsAt: string }) => string }> = {
  signed_out: { status: 401, message: () => "Sign in to use your free tool builds." },
  used_up: { status: 403, message: ({ limit }) => `You've used your ${limit} free tool builds. Add your own OpenRouter key to keep building.` },
  busy: { status: 409, message: () => "One of your free builds is already running. Wait for it to finish, then try again." },
  budget: {
    status: 503,
    message: ({ resetsAt }) =>
      `Other new users have used up this month's free AI budget. Free builds come back on ${new Date(resetsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}; until then you can add your own OpenRouter key to keep building.`,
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

/**
 * The free-builds API: each signed-in user gets a few AI tool builds on the app's OpenRouter key,
 * always with one model and effort, inside a monthly budget shared by everyone.
 *
 *   GET  /free/status    → FreeStatus
 *   POST /free/generate  → newline-delimited GenerateEvent JSON, like the dev server's /api/generate
 */
export function createFreeApp(deps: FreeAppDeps) {
  const { config, store } = deps;
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const app = new Hono<{ Variables: { uid: string } }>();

  app.use("/free/*", cors({ origin: config.appOrigins, allowMethods: ["GET", "POST", "OPTIONS"], allowHeaders: ["Authorization", "Content-Type"], maxAge: 86_400 }));

  // Only the app may spend the key, and only for a signed-in user.
  app.use("/free/*", async (c, next) => {
    if (c.req.method === "OPTIONS") return next();
    const origin = c.req.header("origin");
    if (!origin || !config.appOrigins.includes(origin)) return c.json({ error: "Requests from other sites aren't allowed." }, 403);
    const token = /^Bearer (.+)$/.exec(c.req.header("authorization") ?? "")?.[1];
    const user = token ? await deps.verify(token) : null;
    if (!user) return c.json({ error: REFUSALS.signed_out.message({ limit: 0, resetsAt: "" }), code: "signed_out" }, 401);
    c.set("uid", user.uid);
    return next();
  });

  app.get("/free/status", async (c) => {
    const at = now();
    const { period, capMicro, resetsAt } = budgetPeriod(config, at);
    const [usage, budget] = await Promise.all([store.usage(c.get("uid")), store.budget(period)]);
    const status: FreeStatus = {
      limit: config.limits.builds,
      used: Math.min(usage.builds, config.limits.builds),
      remaining: Math.max(0, config.limits.builds - usage.builds),
      budgetOpen: budget.spentMicro + budget.reservedMicro + toMicro(config.reserveUsd) <= capMicro,
      model: config.model,
      effort: config.effort,
      resetsAt,
    };
    c.header("Cache-Control", "no-store");
    return c.json(status);
  });

  app.post("/free/generate", bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    if (!(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ error: "Send JSON." }, 415);
    const parsed = GenerateRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);

    const uid = c.get("uid");
    const kind: RunKind = parsed.data.mode === "repair" ? "repair" : "build";
    const at = now();
    const { period, capMicro, resetsAt } = budgetPeriod(config, at);
    const reserveMicro = toMicro(config.reserveUsd);
    const id = newId();
    const begun = await store.begin({ id, uid, kind, period, capMicro, reserveMicro, limits: config.limits, now: at.getTime() });
    if (!begun.ok) {
      const refusal = REFUSALS[begun.reason];
      return c.json({ error: refusal.message({ limit: config.limits.builds, resetsAt }), code: begun.reason }, refusal.status);
    }

    // Free builds always use the configured model and effort, whatever the request asked for.
    const request = { ...parsed.data, model: config.model, effort: config.effort };
    const { model: chat, totals } = metered(deps.chat);
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-store");
    return stream(c, async (out) => {
      const controller = new AbortController();
      out.onAbort(() => controller.abort());
      const send = (event: GenerateEvent) => out.write(`${JSON.stringify(event)}\n`);
      let outcome: { ok: boolean; title?: string; error?: string } = { ok: false, error: "Cancelled" };
      try {
        const result = await generateTool(request, { chat, sources: deps.sources, signal: controller.signal, onEvent: (event) => void send(event) });
        outcome = { ok: true, title: result.tool.manifest.title };
        await send({ type: "tool", tool: result.tool, summary: result.summary, usage: result.usage });
      } catch (error) {
        const message = error instanceof GenerationError || error instanceof OpenRouterError ? error.message : `Generation failed: ${(error as Error).message}`;
        outcome = { ok: false, error: message };
        if (!controller.signal.aborted) await send({ type: "error", message });
      } finally {
        // Charge what OpenRouter reported; if a call's cost is unknown, charge the whole reservation.
        const costMicro = totals.unknown ? Math.max(reserveMicro, toMicro(totals.costUsd)) : toMicro(totals.costUsd);
        const settled = store.finish({ id, uid, kind, period, reserveMicro, costMicro, ...outcome, now: now().getTime() });
        deps.waitUntil?.(settled);
        await settled;
      }
    });
  });

  return app;
}
