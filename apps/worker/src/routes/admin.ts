import { poolPeriod } from "../build-pool/store";
import { submitIndexNow } from "../admin/indexnow";
import { PAID_KEY } from "../admin/admin-reports";
import { failureMessage, completeUnlessRefused } from "@practice-lab/generator";
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { stream } from "hono/streaming";
import { budgetPeriod, toMicro } from "../config";
import { classifyRefusal } from "../ai/refusals";
import {
  AdminChatRequestSchema,
  adminChatMessages,
  adminChatPeriod,
  type AdminChatEvent,
} from "../admin/admin-chat";
import { type Env, type AppContext, APP_CHECK_FAILED } from "../app-context";

/** The admin page's routes, staff only: overview, account, docs, money, build calls and the admin chat. */

/** OpenRouter refusing for money reasons: out of credit (402) or the key's spending limit (403, not moderation). */
function isSpendingLimit(error: unknown) {
  return classifyRefusal(error) === "spending_limit";
}

/** Counted for an admin chat question whose cost OpenRouter didn't say. */
const ROUGH_USD = 0.05;

export function adminRoutes(app: Hono<Env>, ctx: AppContext) {
  const {
    deps,
    config,
    store,
    now,
    appChecked,
    staffOnly,
    freshStaffOnly,
    body,
  } = ctx;

  // The admin page's Home and Money (docs/proposals/operations/admin-panel.md): counts and lists, read only.
  app.get("/free/admin/overview", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    const at = now();
    const { period, capMicro, resetsAt } = budgetPeriod(config, at);
    const [budget, chatBudget, credit, reports, welcome, buildPool] =
      await Promise.all([
        store.budget(period),
        store.budget(adminChatPeriod(at)),
        deps.upstream
          ? deps.upstream().catch(() => null)
          : Promise.resolve(null),
        deps.adminReports
          ? deps.adminReports.overview(at.getTime())
          : Promise.resolve(null),
        deps.welcome
          ? deps.welcome.store.stats(at.getTime()).catch(() => null)
          : Promise.resolve(null),
        deps.pool
          ? deps.pool.store
              .state(
                poolPeriod(config.pool.renewsDay, at).period,
                at.getTime(),
                config.pool.limits,
              )
              .catch(() => null)
          : Promise.resolve(null),
      ]);
    return c.json({
      freeBudget: {
        period,
        capMicro,
        resetsAt,
        ...budget,
        // What a build sets aside: with less than this left, builds are refused.
        buildMicro: toMicro(config.reserveUsd),
      },
      // Free builds on the Anthropic credit, which go on when the budget above is used up. Null: off, or not read.
      buildPool,
      adminChat: {
        spentMicro: chatBudget.spentMicro,
        capUsd: config.adminChat.monthlyCapUsd,
      },
      upstream: {
        level: credit?.level ?? "unknown",
        remainingUsd: credit?.remainingUsd ?? null,
        accountUsd: credit?.accountUsd ?? null,
        keyUsd: credit?.keyUsd ?? null,
        account: credit?.account ?? "unknown",
        ...(credit?.accountProblem
          ? { accountProblem: credit.accountProblem }
          : {}),
        ...(credit?.keyProblem ? { keyProblem: credit.keyProblem } : {}),
        lowUsd: config.billing.upstreamLowUsd,
        stopUsd: config.billing.upstreamStopUsd,
      },
      paidKey: PAID_KEY,
      billingLive: config.billing.live,
      // What credit cost on the card: Home's refund requests are in card dollars.
      creditsPerUsd: config.billing.creditsPerUsd,
      setup: deps.setup ?? {},
      // The Worker's staff list (STAFF_UIDS), shown read-only on the Admins card (Bryan, 7 December).
      staff: deps.staff ?? [],
      reports,
      ...(welcome && deps.welcome
        ? {
            welcomeEmail: {
              ...welcome,
              configured: Boolean(deps.welcome.config),
              dailyMax: deps.welcome.dailyMax,
            },
          }
        : {}),
    });
  });

  // Turn the welcome email on or off (staff). Off, new accounts get none; nothing else changes.
  app.post(
    "/free/admin/welcome-email",
    bodyLimit({ maxSize: 1024 }),
    async (c) => {
      const refused = staffOnly(c);
      if (refused) return refused;
      if (!deps.welcome) return c.json({ error: "Not set up." }, 503);
      const input = (await c.req.json().catch(() => null)) as {
        enabled?: unknown;
      } | null;
      if (typeof input?.enabled !== "boolean")
        return c.json({ error: "Send { enabled: true | false }." }, 400);
      await deps.welcome.store.setEnabled(
        input.enabled,
        c.get("uid"),
        now().getTime(),
      );
      return c.json({ enabled: input.enabled });
    },
  );

  // Close an open refund request once it's refunded in Stripe. Moves no money (Bryan, 7 December).
  app.post(
    "/free/admin/refunds/done",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      const refused = freshStaffOnly(c);
      if (refused) return refused;
      if (!deps.adminReports) return c.json({ error: "Not set up." }, 503);
      const input = (await c.req.json().catch(() => null)) as {
        id?: unknown;
      } | null;
      if (typeof input?.id !== "string" || !input.id || input.id.length > 100)
        return c.json({ error: "Send the refund request's id." }, 400);
      const done = await deps.adminReports.markRefundDone(
        input.id,
        now().getTime(),
      );
      return done
        ? c.json({ done: true })
        : c.json({ error: "That request isn't open." }, 409);
    },
  );

  // One account's credit, free use, payments and feedback (the admin account page).
  app.get("/free/admin/account", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.adminReports) return c.json({ enabled: false });
    const uid = c.req.query("uid") ?? "";
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid))
      return c.json({ error: "Send an account id." }, 400);
    return c.json({ enabled: true, ...(await deps.adminReports.account(uid)) });
  });

  // Tell search engines (IndexNow: Bing, Yandex and others) about the site's pages, from its sitemap.
  app.post("/free/admin/indexnow", async (c) => {
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.indexNow)
      return c.json({ error: "IndexNow isn't set up (INDEXNOW_KEY)." }, 503);
    const result = await submitIndexNow({
      ...deps.indexNow,
      site: config.appOrigins[0] ?? "",
    });
    return c.json(result, result.ok ? 200 : 502);
  });

  // Admin → Docs: the whole docs/ folder as of the last Worker deploy (docs-library.ts). Staff only,
  // and never cached, since the docs are internal.
  app.get("/free/admin/docs", (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.docs)
      return c.json({ error: "Docs aren't bundled in this Worker." }, 503);
    // `repo`: the names of the files git tracks, so a doc's mention of a code file can link to it.
    // `asOf`: the date of the commit they were bundled from, since docs land without a Worker deploy.
    return c.json({
      docs: deps.docs.list(),
      repo: deps.docs.repoFiles(),
      asOf: deps.docs.asOf,
    });
  });

  app.get("/free/admin/docs/file", (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.docs)
      return c.json({ error: "Docs aren't bundled in this Worker." }, 503);
    const path = c.req.query("path") ?? "";
    if (path.includes("..") || path.length > 300)
      return c.json({ error: "Send a path inside docs/." }, 400);
    const text = deps.docs.text(path);
    // Outside docs/, only the repository Markdown the library holds (README.md, REFERENCE.md…).
    if (!path.startsWith("docs/") && text === null)
      return c.json({ error: "Send a path inside docs/." }, 400);
    if (text !== null) return c.json({ path, text });
    const file = deps.docs.file(path);
    if (!file) return c.json({ error: "No such file in docs/." }, 404);
    return new Response(file.body, {
      headers: {
        "Content-Type": file.type,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  app.get("/free/admin/money", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.adminReports) return c.json({ enabled: false });
    return c.json({
      enabled: true,
      creditsPerUsd: config.billing.creditsPerUsd,
      ...(await deps.adminReports.money()),
    });
  });

  // Hosted builds' upstream usage by prompt variant: cache hit rate, gaps, cost (staff only).
  app.get("/free/admin/build-calls", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.buildCalls) return c.json({ enabled: false });
    const days = Math.min(90, Math.max(1, Number(c.req.query("days")) || 7));
    return c.json({
      enabled: true,
      ...(await deps.buildCalls.summary(now().getTime(), days)),
    });
  });

  // The admin chat (admin-chat.ts): staff ask questions about the site, its code and integrations,
  // with the docs bundle (admin-context.ts) as the system prompt. It spends the paid key within
  // ADMIN_CHAT_MONTHLY_USD a month, counted in free_budget under
  // "admin-chat:YYYY-MM", apart from the free AI's budget.
  app.get("/free/admin/chat", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.adminChat) return c.json({ enabled: false });
    const { context } = deps.adminChat;
    const settings = config.adminChat;
    const { spentMicro } = await store.budget(adminChatPeriod(now()));
    return c.json({
      enabled: true,
      models: settings.models,
      effort: settings.effort,
      monthSpentUsd: spentMicro / 1_000_000,
      monthlyCapUsd: settings.monthlyCapUsd,
      context: {
        chars: context.chars,
        approxTokens: context.approxTokens,
        included: context.included,
        skipped: context.skipped,
      },
    });
  });

  app.post(
    "/free/admin/chat",
    bodyLimit({ maxSize: 512 * 1024 }),
    async (c) => {
      const refused = staffOnly(c);
      if (refused) return refused;
      if (!(await appChecked(c)))
        return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
      const admin = deps.adminChat;
      if (!admin)
        return c.json(
          {
            error: "The admin chat isn't set up on the Worker.",
            code: "not_configured",
          },
          503,
        );
      const read = await body(c, AdminChatRequestSchema);
      if ("response" in read) return read.response;
      const settings = config.adminChat;
      const period = adminChatPeriod(now());
      if (!(await store.hasBudget(period, toMicro(settings.monthlyCapUsd)))) {
        return c.json(
          {
            error: `The admin chat has used this month's $${settings.monthlyCapUsd} (ADMIN_CHAT_MONTHLY_USD). It starts again next month, or raise the cap in wrangler.toml.`,
            code: "admin_chat_cap",
          },
          429,
        );
      }
      const model =
        read.data.model && settings.models.includes(read.data.model)
          ? read.data.model
          : settings.models[0]!;
      c.header("Content-Type", "application/x-ndjson; charset=utf-8");
      c.header("Cache-Control", "no-store");
      return stream(c, async (out) => {
        const controller = new AbortController();
        out.onAbort(() => controller.abort());
        const send = (event: AdminChatEvent) =>
          out.write(`${JSON.stringify(event)}\n`);
        let shown = 0;
        let charged = false;
        // Kept going if the browser leaves, which is how an answer is stopped.
        const charge = (usd: number) => {
          charged = true;
          const done = store.charge(period, toMicro(usd));
          deps.waitUntil?.(done.catch(() => {}));
          return done;
        };
        try {
          const result = await completeUnlessRefused(admin.chat, {
            model,
            effort: settings.effort,
            maxTokens: settings.maxTokens,
            messages: adminChatMessages(admin.context.text, read.data),
            signal: controller.signal,
            onText: (chars) => {
              if (chars - shown < 200) return;
              shown = chars;
              void send({ type: "progress", chars });
            },
          });
          // What OpenRouter says it cost; a rough figure for a question when it doesn't say.
          await charge(result.usage?.cost ?? ROUGH_USD);
          const { spentMicro } = await store.budget(period);
          await send({
            type: "answer",
            text: result.text.trim(),
            model,
            ...(result.usage
              ? {
                  usage: {
                    promptTokens: result.usage.promptTokens,
                    completionTokens: result.usage.completionTokens,
                    cachedTokens: result.usage.cachedTokens,
                    ...(result.usage.cost !== undefined
                      ? { cost: result.usage.cost }
                      : {}),
                  },
                }
              : {}),
            monthSpentUsd: spentMicro / 1_000_000,
          });
        } catch (error) {
          // Stopped or broken off, the question and the docs with it had been sent all the same. Only one
          // OpenRouter turned away (it answers with a status) cost nothing.
          if (!charged && (error as { status?: number }).status === undefined)
            await charge(ROUGH_USD).catch(() => {});
          if (controller.signal.aborted) return;
          const message = isSpendingLimit(error)
            ? "The paid OpenRouter key (OPENROUTER_PAID_KEY) is out of credit or at its limit. Top up OpenRouter, or raise the key's limit."
            : failureMessage(error, "The admin chat couldn't answer");
          await send({ type: "error", message });
        }
      });
    },
  );
}
