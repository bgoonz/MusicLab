import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { stream } from "hono/streaming";
import {
  DigestLessonRequestSchema,
  GenerateRequestSchema,
  type DigestLessonEvent,
  type Effort,
  type GenerateEvent,
  type ModelInfo,
  type ServerStatus,
} from "@practice-lab/protocol";
import { GenerationError, OpenRouterError, digestLesson, generateTool, summarizeTemplates, type ChatModel, type GeneratorSources } from "@practice-lab/generator";

export interface AppDeps {
  /** Null when the server has no OpenRouter key; users can still bring their own in the browser. */
  chat: ChatModel | null;
  loadSources: () => Promise<GeneratorSources>;
  listModels: () => Promise<ModelInfo[]>;
  defaultModel: string;
  defaultEffort: Effort;
}

/**
 * The generation API as a standard fetch handler (`app.fetch`). Locally it runs on Node; in
 * production the same app can be mounted in a Cloud Function.
 */
export function createApp(deps: AppDeps) {
  const app = new Hono();
  let models: { at: number; list: ModelInfo[] } | null = null;

  app.get("/api/status", (c) => {
    const status: ServerStatus = {
      configured: deps.chat !== null,
      defaultModel: deps.defaultModel,
      defaultEffort: deps.defaultEffort,
      message: deps.chat ? undefined : "The server has no OPENROUTER_API_KEY. Add your own key in the app, or set it in .env.",
    };
    return c.json(status);
  });

  app.get("/api/models", async (c) => {
    try {
      if (!models || Date.now() - models.at > 3_600_000) models = { at: Date.now(), list: await deps.listModels() };
      return c.json(models.list);
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : "Couldn't load models." }, 502);
    }
  });

  app.post("/api/generate", bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    if (!deps.chat) return c.json({ error: "The server has no OpenRouter key. Add your own key in the app." }, 503);
    const parsed = GenerateRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);

    const chat = deps.chat;
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-store");
    return stream(c, async (out) => {
      const controller = new AbortController();
      out.onAbort(() => controller.abort());
      const send = (event: GenerateEvent) => out.write(`${JSON.stringify(event)}\n`);
      const started = Date.now();
      try {
        const result = await generateTool(parsed.data, {
          chat,
          sources: await deps.loadSources(),
          defaultModel: deps.defaultModel,
          defaultEffort: deps.defaultEffort,
          signal: controller.signal,
          onEvent: (event) => void send(event),
        });
        const u = result.usage;
        console.log(`[generate] ${parsed.data.mode} "${result.tool.manifest.title}" in ${((Date.now() - started) / 1000).toFixed(1)}s · ${
          u ? `${u.model} · ${u.promptTokens} in (${u.cachedTokens} cached) · ${u.completionTokens} out · ${u.cost !== undefined ? `$${u.cost.toFixed(4)}` : "cost n/a"}` : "no usage reported"}`);
        await send({ type: "tool", tool: result.tool, summary: result.summary, usage: result.usage });
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof GenerationError || error instanceof OpenRouterError ? error.message : `Generation failed: ${(error as Error).message}`;
        await send({ type: "error", message });
      }
    });
  });

  app.post("/api/lesson", bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    if (!deps.chat) return c.json({ error: "The server has no OpenRouter key. Add your own key in the app." }, 503);
    const parsed = DigestLessonRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);

    const chat = deps.chat;
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-store");
    return stream(c, async (out) => {
      const controller = new AbortController();
      out.onAbort(() => controller.abort());
      const send = (event: DigestLessonEvent) => out.write(`${JSON.stringify(event)}
`);
      try {
        const { digest, usage } = await digestLesson(parsed.data, {
          chat,
          templates: summarizeTemplates((await deps.loadSources()).templates),
          defaultModel: deps.defaultModel,
          signal: controller.signal,
          onEvent: (event) => void send(event),
        });
        console.log(`[lesson] "${digest.title}" · ${usage ? `${usage.model} · ${usage.promptTokens} in · ${usage.completionTokens} out` : "no usage reported"}`);
        await send({ type: "lesson", digest, usage });
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof GenerationError || error instanceof OpenRouterError ? error.message : `Cleanup failed: ${(error as Error).message}`;
        await send({ type: "error", message });
      }
    });
  });

  return app;
}
