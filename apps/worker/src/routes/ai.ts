import {
  digestLesson,
  generateTool,
  answerHelp,
  planPractice,
  type AttemptRecord,
  type AutoOptions,
  type ChatModel,
  type BuildDraft,
  DEFAULT_PROMPT_VARIANT,
} from "@practice-lab/generator";
import {
  DigestLessonRequestSchema,
  GenerateRequestSchema,
  HELP_NEEDS_CREDITS,
  HelpRequestSchema,
  PlannerRequestSchema,
  RunIdSchema,
  CREDITS_SHORT_CODE,
  type BuildKeep,
  type WaitingBuild,
  type DigestLessonEvent,
  type FreeTier,
  type GenerateEvent,
  type HelpEvent,
  type RunStatus,
  type PlannerEvent,
} from "@practice-lab/protocol";
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { RunKind } from "../ai/store";
import { APP_CHECK_FAILED, type AppContext, type Env } from "../app-context";
import {
  RUN_DEADLINE_MS,
  SIGNED_OUT,
  CostLimitError,
  paidRuns,
  type WorkResult,
} from "../ai/run-engine";
import { poolBuild, poolChecked, poolWho, VISITOR } from "../build-pool/run";
import { poolPurse } from "../build-pool/finish";
import { mayUsePool } from "./build-pool";

/** The AI requests: builds, lesson notes, the planner and page help, and what became of a run. */

/** Said of a run that never recorded its end. */
const STRANDED = "The request stopped without finishing.";

/** The draft a run that ran short of credit kept (run_results.result), or null. */
function pausedDraft(result: string | null): BuildDraft | null {
  if (!result) return null;
  try {
    const draft = (JSON.parse(result) as { paused?: BuildDraft }).paused;
    return draft &&
      typeof draft.text === "string" &&
      typeof draft.model === "string" &&
      Array.isArray(draft.problems)
      ? draft
      : null;
  } catch {
    return null;
  }
}

/** A tool's fingerprint: SHA-256 of its HTML (saving a tool only changes its manifest's version). */
async function fingerprint(html: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(html),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function aiRoutes(app: Hono<Env>, ctx: AppContext) {
  const {
    deps,
    config,
    store,
    now,
    newId,
    templates,
    siteGuide,
    billingFor,
    body,
    run,
    paidRun,
  } = ctx;

  /** Still "running" long after the deadline: the Worker was stopped before it could record the end. */
  const isStranded = (startedAt: number) =>
    now().getTime() - startedAt >
    (deps.runDeadlineMs ?? RUN_DEADLINE_MS) + 60_000;

  // What became of a request whose stream broke (9 December: iOS drops it while Safari is in the
  // background, and the app showed "Load failed" for a tool that had been built). Only your own runs.
  app.get("/free/run/:id", async (c) => {
    const id = c.req.param("id");
    if (!RunIdSchema.safeParse(id).success)
      return c.json({ error: "Not a run id." }, 400);
    c.header("Cache-Control", "no-store");
    const row = await store.runResult(c.get("uid") || VISITOR, id);
    if (!row) return c.json({ status: "unknown" } satisfies RunStatus);
    const paid = row.paid === 1;
    if (row.status === "running" && isStranded(row.startedAt)) {
      return c.json({
        status: "failed",
        error: STRANDED,
        paid,
        charged: false,
      } satisfies RunStatus);
    }
    if (row.status === "running") {
      const uid = c.get("uid");
      // For a page that came back: only the build's own Durable Object knows, and only while it runs.
      const thinking =
        config.showThinking && row.kept === 1 && deps.handOver?.on(uid)
          ? await deps.handOver.thinking(uid, id)
          : [];
      return c.json({
        status: "running",
        paid,
        ...(thinking.length ? { thinking } : {}),
      } satisfies RunStatus);
    }
    if (row.status === "done")
      return c.json({
        status: "done",
        event: row.result ? JSON.parse(row.result) : undefined,
        ...(row.seenAt ? { saved: true } : {}),
        paid,
        charged: (row.chargedMicro ?? 0) > 0,
      } satisfies RunStatus);
    return c.json({
      status: "failed",
      error: row.error ?? "The request failed.",
      ...(row.errorCode ? { code: row.errorCode } : {}),
      ...(row.errorCode === CREDITS_SHORT_CODE
        ? { resumable: pausedDraft(row.result) !== null }
        : {}),
      paid,
      charged: false,
    } satisfies RunStatus);
  });

  // Cancel a request whose stream already broke: it stops at its next check (about a second).
  app.post("/free/run/:id/cancel", async (c) => {
    const id = c.req.param("id");
    if (!RunIdSchema.safeParse(id).success)
      return c.json({ error: "Not a run id." }, 400);
    const uid = c.get("uid");
    const cancelled = await store.cancelRunResult(uid || VISITOR, id);
    // Its Durable Object looks less often than a request does: tell it now.
    if (cancelled && uid) await deps.handOver?.cancel(uid, id);
    return c.json({ cancelled });
  });

  // Builds whose page was closed (docs/plans/ai-and-money/builds-outlive-the-page.md): still running, or ended and not
  // yet with any app. The app that opens next, on any device, reads each result (GET /free/run/:id).
  app.get("/free/builds", async (c) => {
    c.header("Cache-Control", "no-store");
    const at = now().getTime();
    const rows = await store.waitingBuilds(c.get("uid"), at);
    const builds = rows.map((row): WaitingBuild => {
      const stopped = row.status === "running" && isStranded(row.startedAt);
      const error = stopped ? STRANDED : row.error;
      return {
        ...(JSON.parse(row.keep) as BuildKeep & Pick<WaitingBuild, "mode">),
        runId: row.runId,
        status: stopped ? "failed" : row.status,
        startedAt: row.startedAt,
        paid: row.paid === 1,
        ...(error ? { error } : {}),
        ...(row.errorCode ? { code: row.errorCode } : {}),
      };
    });
    return c.json({ builds });
  });

  // An app saved this build, or told the person why it failed.
  app.post("/free/run/:id/seen", async (c) => {
    const id = c.req.param("id");
    if (!RunIdSchema.safeParse(id).success)
      return c.json({ error: "Not a run id." }, 400);
    await store.seenRunResult(c.get("uid"), id, now().getTime());
    return c.json({ ok: true });
  });

  // A build can include the current tool plus up to three shrunk pictures (see PROMPT_IMAGE_LIMITS).
  app.post(
    "/free/generate",
    bodyLimit({ maxSize: 2 * 1024 * 1024 }),
    async (c) => {
      const read = await body(c, GenerateRequestSchema);
      if ("response" in read) return read.response;
      const { runId } = read.data;
      // Only a signed-in build outlives its page: nobody could find one built without an account again.
      if (runId && !c.env?.withoutPool && deps.handOver?.on(c.get("uid"))) {
        const hosted = await deps.handOver.build(
          c.get("uid"),
          runId,
          new Request(c.req.url, {
            method: "POST",
            headers: c.req.raw.headers,
            body: await c.req.text(),
          }),
        );
        // Null: it couldn't be handed over and never began, so it runs here as it used to.
        if (hosted) return hosted;
      }
      // A fix is free only for a tool the free AI made for this user, and uses the model that made it.
      // Fixing anything else (a template, your own edits, a tool from your own key) is a build.
      let kind: RunKind = "build";
      let repairTier: FreeTier | undefined;
      const madeWith =
        read.data.mode === "repair"
          ? await store.madeBy(
              c.get("uid"),
              await fingerprint(read.data.base.html),
            )
          : null;
      if (read.data.mode === "repair") {
        if (madeWith) {
          kind = "repair";
          // A tool Auto built on one of FREE_AUTO_MODELS is fixed on that model too (at the build
          // tier's effort, as it was built), not on the last tier's.
          const lastTier = config.tiers.at(-1)!;
          repairTier =
            [...config.tiers, config.assists].find(
              (tier) => tier.model === madeWith,
            ) ??
            (config.freeAutoModels.includes(madeWith)
              ? { ...lastTier, model: madeWith }
              : lastTier);
        }
      }
      // Carrying on from a paid build of yours that ran short of credits: its draft, if still kept. Whatever
      // `payWith` says, credits can end up paying (run-engine.ts); used only when they do.
      const resumeFrom = read.data.resume
        ? pausedDraft(
            (await store
              .runResult(c.get("uid"), read.data.resume)
              .catch(() => null)
              .then((row) =>
                row?.errorCode === CREDITS_SHORT_CODE ? row.result : null,
              )) ?? null,
          )
        : null;
      const work = async (
        tier: FreeTier,
        chat: ChatModel,
        signal: AbortSignal,
        send: (event: GenerateEvent) => Promise<unknown>,
        auto: AutoOptions,
        /** The draft of this very request, whose credits ran out: free AI finishes it on its own model. */
        carryOn?: BuildDraft,
      ): Promise<WorkResult<GenerateEvent>> => {
        const { keep: _keep, ...asked } = read.data;
        const request = {
          ...asked,
          model: tier.model,
          effort: tier.effort,
        };
        // The plan's model is the musician's choice only on a paid run, and only from the paid list;
        // anything else (a free build, a model we don't offer) plans as on Auto.
        if (
          request.mode === "create" &&
          !(
            paidRuns.has(chat) &&
            request.planModel &&
            config.billing.paidModels.includes(request.planModel)
          )
        )
          delete request.planModel;
        // The gear's other choices are for paid runs too: a free build is always the usual one.
        if (!paidRuns.has(chat)) {
          delete request.promptSize;
          if (request.mode === "create") {
            delete request.plan;
            delete request.examples;
          }
        }
        // Only after the chosen model's service has failed three times in a row (generate.ts); a paid
        // build still stays within its hold (metered).
        const fallbackModel = config.buildFallbackModel;
        // Each upstream call's usage, for the cache and cost numbers on Admin → System.
        const attempts: AttemptRecord[] = [];
        let variant: string = DEFAULT_PROMPT_VARIANT;
        const record = () =>
          deps.buildCalls?.record(
            {
              buildId: newId(),
              at: at.getTime(),
              mode: read.data.mode,
              paid: paidRuns.has(chat),
              variant,
            },
            attempts,
          );
        const at = now();
        let result: Awaited<ReturnType<typeof generateTool>>;
        // The last answer that couldn't be used yet: kept if this build runs short of credits.
        let draft: BuildDraft | undefined;
        // Only a model this run may use (a paid draft's model came from the same list).
        const resume = carryOn
          ? { ...carryOn, model: tier.model }
          : resumeFrom &&
              paidRuns.has(chat) &&
              config.billing.paidModels.includes(resumeFrom.model)
            ? resumeFrom
            : undefined;
        try {
          result = await generateTool(request, {
            chat,
            sources: deps.sources,
            signal,
            fallbackModel,
            auto,
            ...(deps.retrySleep ? { sleep: deps.retrySleep } : {}),
            ...(deps.brief !== undefined ? { brief: deps.brief } : {}),
            ...(deps.edits !== undefined ? { edits: deps.edits } : {}),
            thinking: config.showThinking,
            onEvent: (event) => {
              if (event.type === "thinking")
                deps.host?.thought({ text: event.text, lang: event.lang });
              void send(event);
            },
            onAttempt: (attempt) => void attempts.push(attempt),
            onDraft: (next) => {
              draft = next;
            },
            ...(resume ? { resumeFrom: resume } : {}),
          });
        } catch (error) {
          await record();
          if (error instanceof CostLimitError) error.draft = draft ?? resume;
          throw error;
        }
        variant = result.prompt?.variant ?? variant;
        await record();
        return {
          title: result.tool.manifest.title,
          outputHash: await fingerprint(result.tool.html),
          ...(result.model ? { model: result.model } : {}),
          // Sent once the run has settled, with what it cost.
          final: {
            type: "tool",
            tool: result.tool,
            summary: result.summary,
            usage: result.usage,
          },
        };
      };
      // Only a build that outlives its page is kept for another device.
      const keep =
        deps.host && c.get("uid") && read.data.keep
          ? JSON.stringify({ ...read.data.keep, mode: read.data.mode })
          : undefined;
      // The monthly pool pays first, for anyone; what it doesn't take goes on below as if it weren't there.
      if (deps.pool && !c.env?.withoutPool) {
        const who = madeWith ? null : await poolWho(c, ctx, read.data.device);
        const fixOf =
          who && read.data.mode === "repair"
            ? await deps.pool.store
                .madeBy(who.person, await fingerprint(read.data.base.html))
                .catch(() => null)
            : null;
        const pooled =
          who &&
          mayUsePool(config, read.data, Boolean(fixOf)) &&
          (await poolBuild(c, ctx, {
            who,
            ...(fixOf ? { fixOf } : {}),
            runId: read.data.runId,
            ...(keep ? { keep } : {}),
            work,
            today: async () => {
              return app.fetch(
                new Request(c.req.url, {
                  method: "POST",
                  headers: c.req.raw.headers,
                  body: JSON.stringify(read.data),
                }),
                { withoutPool: true },
              );
            },
          }));
        if (pooled) return pooled;
      }
      // Only the pool builds for somebody without an account, and only in a browser Google's check lets through.
      if (
        !c.get("uid") &&
        deps.pool &&
        !c.env?.withoutPool &&
        !(await poolChecked(c, ctx))
      )
        return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
      if (!c.get("uid"))
        return c.json(
          {
            ...SIGNED_OUT,
            error:
              "There's no free build without an account right now. Sign in to get your free builds, or use your own OpenRouter key without signing in.",
          },
          401,
        );
      // Should credits pay and run out part-way, the pool may finish it, for the real app only, as ever. Asked now:
      // the token is good for five minutes.
      const finisher =
        deps.pool && !c.env?.withoutPool && (await poolChecked(c, ctx))
          ? await poolWho(c, ctx, undefined)
          : null;
      return run<GenerateEvent>(
        c,
        kind,
        work,
        "Generation failed",
        repairTier,
        {
          model: read.data.model,
          effort: read.data.effort,
          payWith: read.data.payWith,
          ownKey: read.data.ownKey,
          autoModel: read.data.autoModel,
          runId,
          ...(keep ? { keep } : {}),
          ...(finisher ? { pool: poolPurse(ctx, finisher) } : {}),
        },
      );
    },
  );

  app.post("/free/lesson", bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    const read = await body(c, DigestLessonRequestSchema);
    if ("response" in read) return read.response;
    return run<DigestLessonEvent>(
      c,
      "assist",
      async (tier, chat, signal, send, auto) => {
        const request = {
          ...read.data,
          model: tier.model,
          effort: tier.effort,
        };
        const { digest, usage } = await digestLesson(request, {
          chat,
          templates,
          signal,
          auto,
          onEvent: (event) => void send(event),
        });
        await send({ type: "lesson", digest, usage });
        return { title: `Lesson: ${digest.title}` };
      },
      "Cleanup failed",
      undefined,
      {
        model: read.data.model,
        effort: read.data.effort,
        payWith: read.data.payWith,
        ownKey: read.data.ownKey,
        autoModel: read.data.autoModel,
        runId: read.data.runId,
      },
    );
  });

  app.post("/free/plan", bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    const read = await body(c, PlannerRequestSchema);
    if ("response" in read) return read.response;
    return run<PlannerEvent>(
      c,
      "assist",
      async (tier, chat, signal, send, auto) => {
        const request = {
          ...read.data,
          model: tier.model,
          effort: tier.effort,
        };
        const { plan, usage } = await planPractice(request, {
          chat,
          signal,
          auto,
          onEvent: (event) => void send(event),
        });
        await send({ type: "plan", plan, usage });
        return { title: "Planner" };
      },
      "Planning failed",
      undefined,
      {
        model: read.data.model,
        effort: read.data.effort,
        payWith: read.data.payWith,
        ownKey: read.data.ownKey,
        autoModel: read.data.autoModel,
        runId: read.data.runId,
      },
    );
  });

  // Page help (docs/plans/product/page-help-chat.md): the "?" chat. Paid with credits only, never the free
  // allowance: one fixed model, a small hold, a daily limit, and help holds never block (or wait for)
  // a build that's running.
  app.post("/free/help", bodyLimit({ maxSize: 64 * 1024 }), async (c) => {
    const read = await body(c, HelpRequestSchema);
    if ("response" in read) return read.response;
    const uid = c.get("uid");
    if (!billingFor(uid) || !deps.ledger)
      return c.json(
        {
          error: "Page help uses credits, which aren't available yet.",
          code: "help_needs_credits",
        },
        402,
      );
    const prefix = "help:";
    if (
      (await deps.ledger.countHolds(
        uid,
        prefix,
        now().getTime() - 86_400_000,
      )) >= config.help.dailyMax
    ) {
      return c.json(
        {
          error:
            "You've asked a lot of questions today. Page help is back tomorrow; the written tip is always there.",
          code: "help_daily_limit",
        },
        429,
      );
    }
    const help = config.help;
    return paidRun<HelpEvent>(
      c,
      async (tier, chat, signal, send) => {
        const { text, usage } = await answerHelp(read.data, {
          chat,
          model: tier.model,
          guide: siteGuide,
          maxTokens: help.maxTokens,
          signal,
          onEvent: (event) => void send(event),
        });
        // Sent once the run has settled, with what it cost.
        return {
          title: "Page help",
          final: { type: "answer", text, usage },
        };
      },
      "The help couldn't answer",
      undefined,
      {
        model: help.model,
        effort: help.effort,
        holdUsd: help.holdUsd,
        maxTokens: help.maxTokens,
        prefix,
        exclusive: false,
        noCredits: `Page help uses credits: a question needs ${HELP_NEEDS_CREDITS} set aside while it's answered, and you don't have that many. Add credits in Settings › Plan & billing.`,
      },
    );
  });

  // The admin page's Page help line: questions asked and credits used, for the last day, week and
  // month. Totals only (no accounts), and only for staff, like the exact OpenRouter balance.
  app.get("/free/help/stats", async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.staff?.includes(c.get("uid")))
      return c.json({ error: "Staff only.", code: "staff_only" }, 403);
    if (!deps.ledger) return c.json({ enabled: false, periods: [] });
    const ledger = deps.ledger;
    const at = now().getTime();
    const { creditsPerUsd } = config.billing;
    const periods = await Promise.all(
      (
        [
          ["day", 1],
          ["week", 7],
          ["month", 30],
        ] as const
      ).map(async ([period, days]) => {
        const totals = await ledger.prefixTotals(
          "help:",
          at - days * 86_400_000,
        );
        return {
          period,
          days,
          questions: totals.count,
          answered: totals.answered,
          people: totals.people,
          credits: Math.round(
            (totals.chargedMicro / 1_000_000) * creditsPerUsd,
          ),
        };
      }),
    );
    return c.json({ enabled: true, periods });
  });
}
