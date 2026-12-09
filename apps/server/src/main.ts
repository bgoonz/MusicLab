import { serve } from "@hono/node-server";
import { EFFORTS, type Effort } from "@practice-lab/protocol";
import {
  DEFAULT_MODEL,
  createOpenRouterModel,
  listModels,
} from "@practice-lab/generator";
import { createApp } from "./app";
import { ENV_FILE, loadSources } from "./sources";

try {
  process.loadEnvFile(ENV_FILE);
} catch {
  // No .env file: fine, users can bring their own key in the browser.
}

const apiKey = process.env.OPENROUTER_API_KEY?.trim();
const defaultModel = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
const effortSetting = process.env.PRACTICE_LAB_EFFORT?.trim() as
  Effort | undefined;
const defaultEffort: Effort =
  effortSetting && EFFORTS.includes(effortSetting) ? effortSetting : "medium";
// API_PORT, not PORT: dev tools set PORT for the web app, and the API must stay where Vite proxies (8787).
const port = Number(process.env.API_PORT ?? 8787);

const app = createApp({
  chat: apiKey
    ? createOpenRouterModel({ apiKey, referer: process.env.PRACTICE_LAB_URL })
    : null,
  loadSources,
  listModels,
  defaultModel,
  defaultEffort,
  // The local app (through the Vite proxy); PRACTICE_LAB_APP_ORIGINS adds others, comma-separated.
  allowedOrigins: (
    process.env.PRACTICE_LAB_APP_ORIGINS ?? "http://localhost:5173"
  )
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
});

// Loopback only: this server spends the key in .env, so it must not be reachable from the network.
serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, () => {
  console.log(
    `api on http://127.0.0.1:${port} · ${apiKey ? `server key set, default model ${defaultModel}` : "no server key (bring-your-own-key only)"}`,
  );
});
