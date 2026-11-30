import { createOpenRouterModel } from "@practice-lab/generator";
import { createFreeApp } from "./app";
import { firebaseVerifier } from "./auth";
import { readConfig } from "./config";
import { sources } from "./sources";
import { FreeStore, type D1Database } from "./store";

interface Env {
  DB: D1Database;
  OPENROUTER_API_KEY?: string;
  [name: string]: unknown;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

/** Cloudflare Workers entry point: the free-builds API (see app.ts). */
export default {
  async fetch(request: Request, env: Env, context: ExecutionContext): Promise<Response> {
    if (!env.OPENROUTER_API_KEY) return Response.json({ error: "Free builds aren't set up (no OPENROUTER_API_KEY secret)." }, { status: 503 });
    const config = readConfig(env);
    const app = createFreeApp({
      config,
      store: new FreeStore(env.DB),
      verify: firebaseVerifier(config.firebaseProjectId),
      chat: createOpenRouterModel({ apiKey: env.OPENROUTER_API_KEY, referer: config.appOrigins[0] }),
      sources,
      waitUntil: (promise) => context.waitUntil(promise),
    });
    return app.fetch(request);
  },
};
