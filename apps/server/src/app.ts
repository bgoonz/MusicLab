import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { stream } from "hono/streaming";
import {
  DigestLessonRequestSchema,
  PlannerRequestSchema,
  type PlannerEvent,
  GenerateRequestSchema,
  type DigestLessonEvent,
  type Effort,
  type GenerateEvent,
  type ModelInfo,
  type RunStatus,
  type ServerStatus,
  describeIssues,
} from "@practice-lab/protocol";
import type { z } from "zod";
import {
  digestLesson,
  failureMessage,
  generateTool,
  planPractice,
  summarizeTemplates,
  type ChatModel,
  type GeneratorSources,
} from "@practice-lab/generator";

export interface AppDeps {
  /** Null when the server has no OpenRouter key; users can still bring their own in the browser. */
  chat: ChatModel | null;
  loadSources: () => Promise<GeneratorSources>;
  listModels: () => Promise<ModelInfo[]>;
  defaultModel: string;
  defaultEffort: Effort;
  /** Pages allowed to call the paid endpoints (the app). Defaults to the local dev app. */
  allowedOrigins?: string[];
}

/**
 * The generation API as a standard fetch handler (`app.fetch`). Locally it runs on Node; in
 * production the same app can be mounted in a Cloud Function.
 */
export function createApp(deps: AppDeps) {
  const app = new Hono();
  let models: { at: number; list: ModelInfo[] } | null = null;
  const allowed = new Set(deps.allowedOrigins ?? ["http://localhost:5173"]);

  // The POST endpoints spend the server's OpenRouter key, so only the app may call them. Any other
  // web page the user visits could otherwise send a "simple" cross-site POST to this loopback server.
  // Requiring JSON makes browsers ask permission first (which this server never grants), and an
  // Origin that isn't the app is refused outright.
  app.use("/api/*", async (c, next) => {
    if (c.req.method !== "POST") return next();
    const origin = c.req.header("origin");
    if (origin && !allowed.has(origin))
      return c.json(
        { error: "Requests from other sites aren't allowed." },
        403,
      );
    if (c.req.header("sec-fetch-site") === "cross-site")
      return c.json(
        { error: "Requests from other sites aren't allowed." },
        403,
      );
    if (
      !(c.req.header("content-type") ?? "")
        .toLowerCase()
        .startsWith("application/json")
    ) {
      return c.json(
        { error: "Send JSON (Content-Type: application/json)." },
        415,
      );
    }
    return next();
  });

  app.get("/api/status", (c) => {
    const status: ServerStatus = {
      configured: deps.chat !== null,
      defaultModel: deps.defaultModel,
      defaultEffort: deps.defaultEffort,
      message: deps.chat
        ? undefined
        : "The server has no OPENROUTER_API_KEY. Add your own key in the app, or set it in .env.",
    };
    return c.json(status);
  });

  app.get("/api/models", async (c) => {
    try {
      if (!models || Date.now() - models.at > 3_600_000)
        models = { at: Date.now(), list: await deps.listModels() };
      return c.json(models.list);
    } catch (error) {
      return c.json(
        {
          error:
            error instanceof Error ? error.message : "Couldn't load models.",
        },
        502,
      );
    }
  });

  /**
   * Answer a POST with newline-delimited JSON events: check the server has a key and the body is
   * valid, then run `work`, which sends progress events and its result. A failure becomes one
   * `{ type: "error" }` event, unless the client went away.
   */
  /** Requests sent with a run id, by id (in memory: the local server is one process). */
  const runs = new Map<string, RunStatus & { controller: AbortController }>();

  function streamRun<S extends z.ZodType, E extends { type: string }>(
    schema: S,
    failure: string,
    work: (
      request: z.infer<S>,
      chat: ChatModel,
      signal: AbortSignal,
      send: (event: E) => Promise<unknown>,
    ) => Promise<void>,
  ) {
    return async (c: Context) => {
      const chat = deps.chat;
      if (!chat)
        return c.json(
          {
            error:
              "The server has no OpenRouter key. Add your own key in the app.",
          },
          503,
        );
      const parsed = schema.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success)
        return c.json({ error: describeIssues(parsed.error) }, 400);

      c.header("Content-Type", "application/x-ndjson; charset=utf-8");
      c.header("Cache-Control", "no-store");
      return stream(c, async (out) => {
        const controller = new AbortController();
        // Like the Worker: a request with a run id keeps going when the browser goes away, and its
        // result is kept for GET /api/run/:id; Cancel then comes through POST /api/run/:id/cancel.
        const id = (parsed.data as { runId?: string }).runId;
        let detached = false;
        out.onAbort(() => {
          if (id) detached = true;
          else controller.abort();
        });
        if (id) runs.set(id, { status: "running", controller });
        const send = async (event: E) => {
          if (
            id &&
            !["status", "progress", "model", "thinking", "error"].includes(
              event.type,
            )
          )
            runs.set(id, { status: "done", event, controller });
          if (detached) return;
          await out
            .write(`${JSON.stringify(event)}\n`)
            .catch((error: unknown) => {
              if (!id) throw error;
              detached = true;
            });
        };
        try {
          await work(parsed.data, chat, controller.signal, send);
        } catch (error) {
          const message = controller.signal.aborted
            ? "Cancelled"
            : failureMessage(error, failure);
          if (id)
            runs.set(id, {
              status: "failed",
              error: message,
              ...(controller.signal.aborted ? { code: "cancelled" } : {}),
              controller,
            });
          if (controller.signal.aborted) return;
          await send({ type: "error", message } as unknown as E);
        } finally {
          // Kept for ten minutes, for the app to collect.
          if (id) setTimeout(() => runs.delete(id), 10 * 60_000).unref?.();
        }
      });
    };
  }

  // What became of a request whose stream broke (the Worker's GET /free/run/:id, for local development).
  app.get("/api/run/:id", (c) => {
    const run = runs.get(c.req.param("id"));
    if (!run) return c.json({ status: "unknown" } satisfies RunStatus);
    const { controller: _, ...status } = run;
    return c.json(status satisfies RunStatus);
  });
  app.post("/api/run/:id/cancel", (c) => {
    const run = runs.get(c.req.param("id"));
    if (run?.status === "running") run.controller.abort();
    return c.json({ cancelled: run?.status === "running" });
  });

  // A build can include the current tool plus up to three shrunk pictures (see PROMPT_IMAGE_LIMITS).
  app.post(
    "/api/generate",
    bodyLimit({ maxSize: 2 * 1024 * 1024 }),
    streamRun<typeof GenerateRequestSchema, GenerateEvent>(
      GenerateRequestSchema,
      "Generation failed",
      async (request, chat, signal, send) => {
        const started = Date.now();
        const result = await generateTool(request, {
          chat,
          sources: await deps.loadSources(),
          defaultModel: deps.defaultModel,
          defaultEffort: deps.defaultEffort,
          signal,
          // This server is only for development: always shown here (the Worker has SHOW_THINKING).
          thinking: true,
          onEvent: (event) => void send(event),
        });
        const u = result.usage;
        console.log(
          `[generate] ${request.mode} "${result.tool.manifest.title}" in ${((Date.now() - started) / 1000).toFixed(1)}s · ${
            u
              ? `${u.model} · ${u.promptTokens} in (${u.cachedTokens} cached) · ${u.completionTokens} out · ${u.cost !== undefined ? `$${u.cost.toFixed(4)}` : "cost n/a"}`
              : "no usage reported"
          }`,
        );
        await send({
          type: "tool",
          tool: result.tool,
          summary: result.summary,
          usage: result.usage,
        });
      },
    ),
  );

  app.post(
    "/api/plan",
    bodyLimit({ maxSize: 512 * 1024 }),
    streamRun<typeof PlannerRequestSchema, PlannerEvent>(
      PlannerRequestSchema,
      "Planning failed",
      async (request, chat, signal, send) => {
        const { plan, usage } = await planPractice(request, {
          chat,
          signal,
          onEvent: (event) => void send(event),
        });
        await send({ type: "plan", plan, usage });
      },
    ),
  );

  app.post(
    "/api/lesson",
    bodyLimit({ maxSize: 512 * 1024 }),
    streamRun<typeof DigestLessonRequestSchema, DigestLessonEvent>(
      DigestLessonRequestSchema,
      "Cleanup failed",
      async (request, chat, signal, send) => {
        const { digest, usage } = await digestLesson(request, {
          chat,
          templates: summarizeTemplates((await deps.loadSources()).templates),
          defaultModel: deps.defaultModel,
          signal,
          onEvent: (event) => void send(event),
        });
        console.log(
          `[lesson] "${digest.title}" · ${usage ? `${usage.model} · ${usage.promptTokens} in · ${usage.completionTokens} out` : "no usage reported"}`,
        );
        await send({ type: "lesson", digest, usage });
      },
    ),
  );

  return app;
}
