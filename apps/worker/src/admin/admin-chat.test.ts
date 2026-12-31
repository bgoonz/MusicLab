import { describe, expect, it } from "vitest";
import type {
  ChatModel,
  CompletionRequest,
  TextPart,
} from "@practice-lab/generator";
import { OpenRouterError } from "@practice-lab/generator";
import { createFreeApp } from "../app";
import { readConfig, type FreeConfig } from "../config";
import { FreeStore } from "../ai/store";
import { d1 } from "../test-d1";
import {
  ADMIN_CONTEXT_BUDGET_CHARS,
  buildAdminContext,
  markdownOutline,
  markdownSections,
  scrubSecrets,
} from "./admin-context";
import { adminDocs } from "./admin-docs";
import type { AdminChatEvent } from "./admin-chat";

const APP = "https://practice-lab.example";

describe("the admin chat's docs bundle", () => {
  it("takes out keys, tokens and email addresses", () => {
    const text = [
      "Owner: someone@example.com",
      "OPENROUTER_API_KEY = sk-or-v1-0123456789abcdef0123456789abcdef",
      "STRIPE_SECRET_KEY=sk_live_51Hxxxxxxxxxxxxxxxx",
      'GITHUB_TOKEN = "ghp_abcdefghijklmnopqrstuvwxyz0123"',
      "webhook whsec_abcdef0123456789",
      "Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123456789",
      "firebase apiKey AIzaSyA1234567890abcdefghijklmnopqr",
      "OPENROUTER_PAID_KEY (the paid key) is a secret",
    ].join("\n");
    const out = scrubSecrets(text);
    expect(out).not.toMatch(
      /someone@|sk-or-v1-0|sk_live_51|ghp_abc|whsec_abc|abcdefghijklmnopqrstuvwxyz0123456789|AIzaSy/,
    );
    // Talking about a secret by name is fine; only values go.
    expect(out).toContain("OPENROUTER_PAID_KEY (the paid key) is a secret");
  });

  it("keeps only the chosen sections, or only the headings", () => {
    const md =
      "# Title\nintro\n## Current state\nnow\n## Log\nold\n## Open tasks\ntodo\n### Sub\nmore";
    expect(markdownSections(md, ["Current state", "Open tasks"])).toBe(
      "## Current state\nnow\n\n## Open tasks\ntodo\n### Sub\nmore",
    );
    expect(markdownOutline(md)).toBe(
      "- Title\n  - Current state\n  - Log\n  - Open tasks\n    - Sub",
    );
  });

  it("leaves out docs past the budget and says which", () => {
    const context = buildAdminContext(
      [
        { path: "a.md", text: "a".repeat(50) },
        { path: "big.md", text: "b".repeat(500) },
        { path: "c.md", text: "c".repeat(50) },
      ],
      300,
    );
    expect(context.included).toEqual(["a.md", "c.md"]);
    expect(context.skipped).toEqual(["big.md"]);
    expect(context.chars).toBeLessThanOrEqual(300);
    expect(context.text).toContain('<doc path="a.md">');
  });

  it("bundles the repo's docs within budget, with no secrets or personal data", () => {
    const context = buildAdminContext(adminDocs);
    expect(context.chars).toBeLessThanOrEqual(ADMIN_CONTEXT_BUDGET_CHARS);
    expect(context.included).toEqual(
      expect.arrayContaining([
        "HANDOFF.md",
        "docs/rules.md",
        "docs/code-architecture/README.md",
        "docs/code-architecture/03-runtime-architecture.md",
        "docs/features/app/credits.md",
        "apps/web/src/admin/system/services.ts",
        "apps/worker/wrangler.toml",
        "apps/worker/src/settings.ts",
      ]),
    );
    // The most important docs always fit.
    expect(
      context.skipped.filter(
        (path) =>
          path.startsWith("docs/code-architecture") ||
          path === "HANDOFF.md" ||
          path === "docs/rules.md",
      ),
    ).toEqual([]);
    expect(context.text).not.toMatch(
      /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
    );
    expect(context.text).not.toMatch(
      /sk-or-v1-|sk_live_|whsec_[A-Za-z0-9]|ghp_[A-Za-z0-9]|-----BEGIN/,
    );
    // The running note, not the per-session log or the gotchas.
    expect(context.text).toContain("**Who is on what**");
    expect(context.text).not.toContain('<doc path="docs/log/');
    expect(context.text).not.toContain('<doc path="docs/gotchas/');
  });
});

function setup(
  options: {
    staff?: string[];
    reply?: string;
    cost?: number;
    fail?: Error;
    /** Never answers: waits to be stopped. */
    hang?: boolean;
    config?: Partial<FreeConfig>;
    noAdmin?: boolean;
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
  const adminCalls: CompletionRequest[] = [];
  const fake = (into: CompletionRequest[]): ChatModel => ({
    complete: async (request) => {
      into.push(request);
      if (options.fail) throw options.fail;
      if (options.hang)
        await new Promise((_, stop) =>
          request.signal?.addEventListener("abort", () =>
            stop(request.signal?.reason),
          ),
        );
      request.onText?.(250);
      return {
        text: options.reply ?? " The Worker is in apps/worker. ",
        finishReason: "stop",
        ...(options.cost === -1
          ? {}
          : {
              usage: {
                model: request.model,
                promptTokens: 1000,
                completionTokens: 50,
                cachedTokens: 900,
                cost: options.cost ?? 0.02,
              },
            }),
      };
    },
  });
  const app = createFreeApp({
    config,
    store: new FreeStore(d1()),
    verify: async (token) =>
      token.startsWith("good-") ? { uid: token.slice(5) } : null,
    chat: fake(calls),
    sources: { reference: "ref", conventions: "conv", templates: [] },
    staff: options.staff ?? ["boss"],
    ...(options.noAdmin
      ? {}
      : {
          adminChat: {
            chat: fake(adminCalls),
            context: buildAdminContext([
              { path: "docs/x.md", text: "The Worker is in apps/worker." },
            ]),
          },
        }),
    now: () => new Date("2026-12-05T12:00:00Z"),
  });
  const request = (init: { user?: string; body?: unknown } = {}) =>
    app.request("/free/admin/chat", {
      method: init.body ? "POST" : "GET",
      headers: {
        Origin: APP,
        ...(init.user ? { Authorization: `Bearer good-${init.user}` } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  const ask = async (
    user: string,
    body: unknown = {
      messages: [{ role: "user", text: "Where is the Worker?" }],
    },
  ) => {
    const response = await request({ user, body });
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
        .map((line) => JSON.parse(line) as AdminChatEvent),
    };
  };
  return { request, ask, calls, adminCalls };
}

describe("POST /free/admin/chat", () => {
  it("answers staff from the docs, on the paid key, and reports the cost", async () => {
    const t = setup();
    const result = await t.ask("boss");
    expect(result.status).toBe(200);
    expect(result.events?.[0]).toEqual({ type: "progress", chars: 250 });
    expect(result.events?.at(-1)).toEqual({
      type: "answer",
      text: "The Worker is in apps/worker.",
      model: "anthropic/claude-sonnet-5.5",
      usage: {
        promptTokens: 1000,
        completionTokens: 50,
        cachedTokens: 900,
        cost: 0.02,
      },
      monthSpentUsd: 0.02,
    });
    // Never the free key.
    expect(t.calls).toHaveLength(0);
    const call = t.adminCalls[0]!;
    expect(call).toMatchObject({
      model: "anthropic/claude-sonnet-5.5",
      effort: "low",
      maxTokens: 4000,
    });
    const system = call.messages[0]!;
    expect(system.role).toBe("system");
    const part = (system.content as TextPart[])[0]!;
    expect(part.text).toContain("admin assistant for Practice Lab");
    expect(part.text).toContain('<doc path="docs/x.md">');
    expect(part.cache_control).toEqual({ type: "ephemeral", ttl: "1h" });
    expect(call.messages.slice(1)).toEqual([
      { role: "user", content: "Where is the Worker?" },
    ]);
  });

  it("uses a model from the picker's list, and the default for anything else", async () => {
    const t = setup();
    await t.ask("boss", {
      messages: [{ role: "user", text: "Hi" }],
      model: "anthropic/claude-opus-5.5",
    });
    await t.ask("boss", {
      messages: [{ role: "user", text: "Hi" }],
      model: "someone/expensive-model",
    });
    expect(t.adminCalls.map((c) => c.model)).toEqual([
      "anthropic/claude-opus-5.5",
      "anthropic/claude-sonnet-5.5",
    ]);
  });

  it("is for staff only", async () => {
    const t = setup();
    expect((await t.ask("someone")).status).toBe(403);
    expect((await t.request({ user: "someone" })).status).toBe(403);
    expect((await t.ask("someone")).json?.code).toBe("staff_only");
    expect((await t.request()).status).toBe(401);
    expect(t.adminCalls).toHaveLength(0);
  });

  it("needs App Check when it's on", async () => {
    const t = setup({
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          appCheck: true,
        },
      },
    });
    const result = await t.ask("boss");
    expect(result).toMatchObject({ status: 403, json: { code: "app_check" } });
    expect(t.adminCalls).toHaveLength(0);
  });

  it("stops at the monthly cap", async () => {
    const t = setup({
      cost: 0.6,
      config: {
        adminChat: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).adminChat,
          monthlyCapUsd: 1,
        },
      },
    });
    expect((await t.ask("boss")).status).toBe(200);
    expect((await t.ask("boss")).status).toBe(200);
    const third = await t.ask("boss");
    expect(third).toMatchObject({
      status: 429,
      json: { code: "admin_chat_cap" },
    });
    expect(t.adminCalls).toHaveLength(2);
    expect(await (await t.request({ user: "boss" })).json()).toMatchObject({
      monthSpentUsd: 1.2,
      monthlyCapUsd: 1,
    });
  });

  it("counts a rough cost when OpenRouter doesn't report one", async () => {
    const t = setup({ cost: -1 });
    expect((await t.ask("boss")).events?.at(-1)).toMatchObject({
      type: "answer",
      monthSpentUsd: 0.05,
    });
  });

  it("counts a rough cost for a stopped or broken-off question, and nothing for one turned away", async () => {
    const spent = async (t: ReturnType<typeof setup>) =>
      (
        (await (await t.request({ user: "boss" })).json()) as {
          monthSpentUsd: number;
        }
      ).monthSpentUsd;

    const stopped = setup({ hang: true });
    const response = await stopped.request({
      user: "boss",
      body: { messages: [{ role: "user", text: "Hi" }] },
    });
    await expect.poll(() => stopped.adminCalls.length).toBe(1);
    await response.body!.cancel();
    await expect.poll(() => spent(stopped)).toBe(0.05);

    const broken = setup({ fail: new Error("The answer stopped halfway.") });
    expect((await broken.ask("boss")).events?.at(-1)?.type).toBe("error");
    expect(await spent(broken)).toBe(0.05);

    const refused = setup({ fail: new OpenRouterError("Key limit", 403) });
    await refused.ask("boss");
    expect(await spent(refused)).toBe(0);
  });

  it("checks the conversation", async () => {
    const t = setup();
    expect((await t.ask("boss", { messages: [] })).status).toBe(400);
    expect(
      (
        await t.ask("boss", {
          messages: [
            { role: "user", text: "Q" },
            { role: "assistant", text: "A" },
          ],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.ask("boss", {
          messages: [{ role: "user", text: "x".repeat(20_000) }],
        })
      ).status,
    ).toBe(400);
  });

  it("explains a key at its limit", async () => {
    const t = setup({ fail: new OpenRouterError("Key limit", 403) });
    expect((await t.ask("boss")).events?.at(-1)).toEqual({
      type: "error",
      message: expect.stringContaining(
        "The paid OpenRouter key (OPENROUTER_PAID_KEY) is out of credit",
      ),
    });
  });

  it("says when it isn't set up", async () => {
    const t = setup({ noAdmin: true });
    expect(await (await t.request({ user: "boss" })).json()).toEqual({
      enabled: false,
    });
    expect((await t.ask("boss")).status).toBe(503);
  });
});

describe("GET /free/admin/chat", () => {
  it("tells staff the models, the key, this month's spending and what the docs bundle holds", async () => {
    const t = setup();
    expect(await (await t.request({ user: "boss" })).json()).toEqual({
      enabled: true,
      models: [
        "anthropic/claude-sonnet-5.5",
        "anthropic/claude-haiku-5.5",
        "anthropic/claude-opus-5.5",
        "openai/gpt-6.2-sol",
        "google/gemini-4-carbon",
      ],
      effort: "low",
      monthSpentUsd: 0,
      monthlyCapUsd: 10,
      context: {
        chars: expect.any(Number),
        approxTokens: expect.any(Number),
        included: ["docs/x.md"],
        skipped: [],
      },
    });
  });
});
