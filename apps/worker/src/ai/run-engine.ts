import {
  OpenRouterError,
  failureMessage,
  type ChatModel,
  type CompletionRequest,
  autoCandidates,
  type AutoOptions,
  type BuildDraft,
} from "@practice-lab/generator";
import {
  CREDITS_SHORT_CODE,
  type FreeRefusal,
  type Effort,
  type FreeTier,
  type RunCost,
} from "@practice-lab/protocol";
import type { Context } from "hono";
import { stream } from "hono/streaming";
import { budgetPeriod, tierFor, toMicro } from "../config";
import type { RunKind } from "./store";
import { PAID_UNCHARGED_DAILY_LIMIT, utcDay } from "../credits/ledger";
import { CONTENT_REFUSED, classifyRefusal, upstreamReason } from "./refusals";
import { type Env, type RunContext, APP_CHECK_FAILED } from "../app-context";
import type { HeldFree, HeldPaid } from "./build-host";
import {
  FINISHING_FREE,
  finishFree,
  type Finishing,
  type TakePurse,
} from "./finish-free";

/**
 * The run engine: every AI request goes through here, free (`run`) or paid with credits (`paidRun`). It takes
 * the slot or the hold, streams the work's events (`respond`), then settles what it really cost.
 */

export function isRunCost(value: unknown): value is RunCost {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { paid?: unknown }).paid === "boolean"
  );
}

/**
 * What a request's work hands back. `final`, when given, is the request's last event (the tool):
 * it's sent after the run has settled, with what it really cost added (RunCost).
 */
export interface WorkResult<E> {
  title: string;
  outputHash?: string;
  model?: string;
  final?: E;
}

export const REFUSALS: Record<
  FreeRefusal,
  {
    status: 401 | 403 | 409 | 503;
    message: (d: {
      kind: RunKind;
      limit: number;
      model: string;
      resetsAt: string;
    }) => string;
  }
> = {
  signed_out: {
    status: 401,
    message: () =>
      "Free AI needs an account. Sign in to get your free builds, or use your own OpenRouter key without signing in.",
  },
  used_up: {
    status: 403,
    message: ({ kind, limit, model }) =>
      kind === "assist"
        ? `You've used your ${limit} free AI requests for lesson notes and the planner. Buy credits in Settings › Plan & billing, from $5, or add your own OpenRouter key to keep using them.`
        : "You've used your free tool builds (or this tool's free fixes). Buy credits in Settings › Plan & billing, from $5, or add your own OpenRouter key to keep building.",
  },
  busy: {
    status: 409,
    message: () =>
      "One of your free AI requests is already running. Wait for it to finish, then try again.",
  },
  failing: {
    status: 403,
    message: () =>
      "Free AI is paused for your account because several of your free requests ended without a result. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep going. If something's wrong, send feedback.",
  },
  budget: {
    status: 503,
    message: ({ resetsAt }) =>
      `Other new users have used up this month's free AI budget. It comes back on ${new Date(resetsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}; until then you can add your own OpenRouter key.`,
  },
};

/**
 * A paid request blocked by an OpenRouter spending limit (Practice Lab's own key ran out or hit its
 * cap). The app answers `paid_limit` with an offer to refund unused credits or report it for a reward.
 */
const PAID_LIMIT =
  "Practice Lab is still in testing, so its AI spending has set limits, and paid AI just reached one. This request didn't use any of your credits. You can get your unused credits refunded, or report it and we'll add $5 of credits to your account.";

/**
 * E17: paid AI paused for the rest of the UTC day after PAID_UNCHARGED_DAILY_LIMIT ended
 * cancelled or failed without a charge. The app swaps "midnight UTC" for the person's own clock.
 */
export const PAID_UNCHARGED_LIMIT_CODE = "paid_uncharged_limit";
const PAID_UNCHARGED_LIMIT = `Paid AI is paused on your account for now. ${PAID_UNCHARGED_DAILY_LIMIT} of your paid requests today were cancelled or didn't finish. Those aren't charged, so that's as many as we allow in a day. Your credits haven't been touched. Paid AI starts again at midnight UTC.`;

/** A hosted request refused because of Practice Lab's own OpenRouter account or key: nothing the musician can fix. */
const OUR_PROBLEM =
  "Practice Lab's AI has a problem on our side. Try again later, or add your own OpenRouter key.";

/** How often a free run checks that it still holds the user's slot. A newer request can take it. */
const SLOT_CHECK_MS = 1_000;

/** A page that has read nothing for this long (a phone asleep) no longer holds up its own run. */
export const STALLED_PAGE_MS = 10_000;

/** Sent to the request that lost its slot because a newer one started. */
const REPLACED_MESSAGE = "Stopped because a newer request started.";

/**
 * The longest a request runs before it's stopped (bug hunt AE). Comfortably under the 15 minutes
 * after which a hold (ledger.ts HOLD_TIMEOUT_MS) or a free run (store.ts RUN_TIMEOUT_MS) is presumed
 * dead and released by the next request, so a request that's still running is never reclaimed.
 */
export const RUN_DEADLINE_MS = 12 * 60_000;

/** Sent to a request stopped at RUN_DEADLINE_MS. */
const TIMED_OUT_MESSAGE =
  "This request took too long and was stopped. Try again, or ask for a smaller change.";

/**
 * Count what a request's model calls cost, including calls in a run that fails. With limits (paid
 * requests), each call's output is capped, and no new call starts once the request has used
 * `stopAtUsd` of its hold, so retries and repairs stay within what it holds.
 *
 * A call whose cost OpenRouter didn't report (one that dropped part-way, or a reply without a cost)
 * is counted at `unknownCallUsd` for that check, so a paid build may retry after a dropped
 * connection while the hold still covers it (Bryan, 7 December: "Yes, within the hold"). What the
 * buyer is charged is only the known cost (`costUsd`); see respond().
 */
/**
 * A paid request stopped before its next call so it can't cost more than it holds. `draft`, when the
 * build had one, is the progress it keeps (the generate route adds it).
 */
export class CostLimitError extends Error {
  override name = "CostLimitError";
  draft?: BuildDraft;
  /** It stopped over calls that dropped, not over what it cost: more credit wouldn't help. */
  dropped = false;
}

/** Said when a paid build stopped because the credit it could hold ran out partway. */
export const CREDITS_SHORT =
  "You don't have enough credits left to finish this. Add credits, then Continue: it carries on from where it stopped. This part was charged what it cost so far.";

/** Said when it stopped before there was anything to carry on from. */
export const CREDITS_SHORT_AFRESH =
  "You don't have enough credits left to finish this. No credits were used. Add credits, then Continue: it starts again from the beginning.";

interface RunLimits {
  stopAtUsd: number;
  maxTokens: number;
  unknownCallUsd: number;
  /** The hold was cut to the person's balance: running into stopAtUsd means they ran short of credit. */
  balanceLimited?: boolean;
}

/**
 * The chat models handed to paid runs. A run's work gets its own metered wrapper, never the paid
 * key's chat itself, so "was this run paid?" can't be answered by comparing it with deps.paidChat.
 */
export const paidRuns = new WeakSet<ChatModel>();

/** A paid build stopped because the person's credit, not our own limit, ran out. */
const ranShort = (
  error: unknown,
  limits: RunLimits | undefined,
  signal: AbortSignal,
): error is CostLimitError =>
  Boolean(limits?.balanceLimited) &&
  error instanceof CostLimitError &&
  !error.dropped &&
  !signal.aborted;

function metered(chat: ChatModel, limits?: RunLimits) {
  const totals = { costUsd: 0, unknown: false, unknownUsd: 0 };
  // Why the cost became unknown (a call that failed part-way), to say so instead of "cost limit".
  let unknownBecause = "";
  /** What a call of unknown cost counts as: a call that knows its own most (the plan) says so. */
  const unknownUsd = (request: CompletionRequest) =>
    Math.min(
      limits?.unknownCallUsd ?? 0,
      request.mostUsd ?? Number.POSITIVE_INFINITY,
    );
  const model: ChatModel = {
    async complete(request) {
      if (limits && totals.costUsd + totals.unknownUsd >= limits.stopAtUsd) {
        if (unknownBecause) {
          const stopped = new CostLimitError(
            `${unknownBecause} This paid request stopped there, so it can't cost more than it holds. Try again.`,
          );
          stopped.dropped = totals.costUsd < limits.stopAtUsd;
          throw stopped;
        }
        throw new CostLimitError(
          "This request reached its cost limit. Try a smaller change, or a lower effort.",
        );
      }
      if (limits)
        request = {
          ...request,
          maxTokens: Math.min(
            request.maxTokens ?? limits.maxTokens,
            limits.maxTokens,
          ),
        };
      try {
        const result = await chat.complete(request);
        if (result.usage?.cost !== undefined)
          totals.costUsd += result.usage.cost;
        else {
          totals.unknown = true;
          totals.unknownUsd += unknownUsd(request);
        }
        return result;
      } catch (error) {
        // A call that failed part-way may still have been billed. One refused with an HTTP error
        // before anything streamed (overloaded, rate limited) was not, so a retry may still run.
        if (!(error instanceof OpenRouterError && error.status !== undefined)) {
          totals.unknown = true;
          totals.unknownUsd += unknownUsd(request);
          unknownBecause ||= (error as Error).message;
        }
        throw error;
      }
    },
  };
  return { model, totals };
}

/** The answer to a request that needs an account. */
export const SIGNED_OUT = {
  error: REFUSALS.signed_out.message({
    kind: "build",
    limit: 0,
    model: "",
    resetsAt: "",
  }),
  code: "signed_out",
};

export function createRunEngine({
  deps,
  config,
  store,
  now,
  newId,
  appChecked,
  billingFor,
}: RunContext) {
  /**
   * One free run: take the user's slot and reserve budget (or say why not), stream the work's events,
   * then charge what it really cost and count it if it worked.
   */
  async function run<E extends { type: string }>(
    c: Context<Env>,
    requested: RunKind,
    work: (
      tier: FreeTier,
      chat: ChatModel,
      signal: AbortSignal,
      send: (event: E) => Promise<unknown>,
      auto: AutoOptions,
      carryOn?: BuildDraft,
    ) => Promise<WorkResult<E>>,
    failure: string,
    /** For a fix: the tier of the model that made the tool being fixed. */
    repairTier?: FreeTier,
    /** The model and effort the musician chose, used for paid runs. `payWith: "credits"` leaves free AI alone. */
    chosen?: {
      model?: string;
      effort?: Effort;
      payWith?: "free" | "credits";
      ownKey?: boolean;
      autoModel?: boolean;
      runId?: string;
      /** How the app saves the result (JSON), when the run may outlive its page. */
      keep?: string;
      /** The month's shared pool, to finish a build whose credits run out; absent when it may not pay for this one. */
      pool?: TakePurse;
    },
  ) {
    const uid = c.get("uid");
    const kind = requested;
    const at = now();
    const { period, capMicro, resetsAt } = budgetPeriod(config, at);
    const asked = kind;
    const limits = config.limits;
    // Paid credits, chosen in the app: don't touch the one-time free allowance.
    if (chosen?.payWith === "credits") {
      if (billingFor(uid) && deps.ledger)
        return paidRun(c, work, failure, chosen, buildHold(kind));
      return c.json(
        {
          error:
            "Paid credits aren't available for this account. Buy credits in Settings, or choose free AI or your own key.",
          code: "no_credits",
        },
        402,
      );
    }
    const reserveMicro = toMicro(
      kind === "assist" ? config.assistReserveUsd : config.reserveUsd,
    );
    const id = newId();
    const wantsReplace = c.req.header("X-Replace-Running") === "1";
    const begin = (replace = false) =>
      store.begin({
        id,
        uid,
        kind,
        period,
        capMicro,
        reserveMicro,
        limits,
        now: at.getTime(),
        replace,
      });
    let begun = await begin();
    // Free AI can't pay for this: credits do, for someone who chose "free" too, which means free first
    // (Bryan, 30 December: "it should automatically switch to paid credits if they have credits").
    // The app's order as well (apps/web ai-payer.ts). With too few credits (`ready` in /free/status)
    // "free" still hears why free AI can't pay. So does someone with a key of their own, which comes before credits:
    // it is only in the app, which then sends the request with it.
    if (
      !begun.ok &&
      begun.reason !== "busy" &&
      !chosen?.ownKey &&
      billingFor(uid) &&
      deps.ledger &&
      (chosen?.payWith !== "free" ||
        (await deps.ledger.balance(uid)).availableMicro >=
          toMicro(config.billing.holdUsd))
    )
      return paidRun(c, work, failure, chosen, buildHold(kind));
    // The person asked to stop the run that's going and start this one. The slot is taken here;
    // the run that had it notices and stops.
    if (!begun.ok && begun.reason === "busy" && wantsReplace)
      begun = await begin(true);
    if (!begun.ok) {
      const reason = begun.reason;
      const refusal = REFUSALS[reason];
      return c.json(
        {
          error: refusal.message({
            kind: asked,
            limit: config.limits.assists,
            model: config.assists.model.replace(/^.*\//, ""),
            resetsAt,
          }),
          code: reason,
          ...(reason === "busy" ? { replaceable: true } : {}),
        },
        refusal.status,
      );
    }

    await hostHears(
      { paid: false, id, uid, kind, period, reserveMicro },
      chosen,
    );

    // The model comes from here, never from the request: a build uses the tier of the build it is
    // (their 3rd build, the 3rd slot), a fix the model that made the tool, and anything on the
    // fallback the backup model. The user's slot is held now, so their counts can't change.
    const { builds } = await store.usage(uid);
    const tier =
      kind === "assist"
        ? config.assists
        : kind === "repair"
          ? repairTier!
          : tierFor(config.tiers, builds);
    // Free builds always run on their tier's model (Opus 5.5; Bryan, 11 December: "Free builds only
    // happen twice per user and we want to funnel new users into using the website"), and a fix keeps
    // the model that made the tool. Lesson notes and the planner may use Auto among FREE_AUTO_MODELS;
    // the pick's cost is counted in this run's budget (metered).
    const auto: AutoOptions =
      chosen?.autoModel && kind === "assist" && config.freeAutoModels.length
        ? {
            candidates: autoCandidates(config.freeAutoModels),
            fallback: tier.model,
          }
        : false;
    return respond(
      c,
      tier,
      work,
      failure,
      reserveMicro,
      async ({ reason, model, ...outcome }, costMicro) => {
        await store.finish({
          id,
          uid,
          kind,
          period,
          reserveMicro,
          costMicro,
          ...outcome,
          ...(reason && outcome.error
            ? { error: `${outcome.error} [${reason}]` }
            : {}),
          model: model ?? tier.model,
          now: now().getTime(),
        });
        if (!outcome.ok) return undefined;
        if (kind !== "build") return { paid: false, kind } satisfies RunCost;
        const used = await store
          .usage(uid)
          .then((u) => u.builds)
          .catch(() => null);
        return {
          paid: false,
          kind,
          ...(used === null
            ? {}
            : { buildsLeft: Math.max(0, config.limits.builds - used) }),
        } satisfies RunCost;
      },
      undefined,
      deps.chat,
      false,
      { uid, runId: id },
      auto,
      chosen?.runId,
      chosen?.keep,
    );
  }

  /** The slot of the free run a paid build is being finished by, so a newer request can take it. */
  type Slot = { uid: string; runId: string };

  /**
   * The account's own free budget, to finish a build whose credits ran out: a free build like any other (its count,
   * the month's budget, the one-at-a-time slot), on the model free builds use.
   */
  const accountPurse =
    (uid: string, slot: Slot): TakePurse =>
    async () => {
      const id = newId();
      const at = now();
      const { period, capMicro } = budgetPeriod(config, at);
      const reserveMicro = toMicro(config.reserveUsd);
      const run = { id, uid, kind: "build" as const, period, reserveMicro };
      const begun = await store.begin({
        ...run,
        capMicro,
        limits: config.limits,
        now: at.getTime(),
      });
      if (!begun.ok) return null;
      slot.runId = id;
      const { builds } = await store.usage(uid).catch(() => ({ builds: 0 }));
      const tier = tierFor(config.tiers, builds);
      const { model: chat, totals } = metered(deps.chat);
      return {
        tier,
        chat,
        settle: async ({ ok, title, model, outputHash, error }, cut) => {
          slot.runId = "";
          const known = toMicro(totals.costUsd);
          await store.finish({
            ...run,
            costMicro:
              cut || totals.unknown ? Math.max(reserveMicro, known) : known,
            ok,
            model: model ?? tier.model,
            ...(title ? { title } : {}),
            ...(outputHash ? { outputHash } : {}),
            ...(ok ? {} : { error: upstreamReason(error) }),
            now: now().getTime(),
          });
        },
      };
    };

  /** Tell the run's host (build-host.ts), if it has one, what to release should it stop half-way. */
  async function hostHears(
    held: HeldFree | HeldPaid,
    chosen: { runId?: string } | undefined,
  ) {
    if (!deps.host || !chosen?.runId) return;
    // Not recorded: the run goes on, and its hold still expires by itself (store.ts, ledger.ts).
    await deps.host
      .began({ ...held, runId: chosen.runId })
      .catch((error: unknown) => console.error("host not told", error));
  }

  /** A paid tool build or fix holds up to PAID_BUILD_HOLD_USD; lesson notes and the planner the usual hold. */
  const buildHold = (kind: RunKind) =>
    kind === "assist" ? {} : { holdUpToUsd: config.billing.buildHoldUsd };

  /**
   * A paid run (phase 19), once the free allowance is used up: hold credit for the most it may
   * cost, run on the model the musician chose (from the server's list), then charge the real cost
   * (nothing if it fails). One at a time per account; calls are capped so the upstream cost stays
   * near the hold, and what it really cost upstream is kept on the hold either way.
   */
  async function paidRun<E extends { type: string }>(
    c: Context<Env>,
    work: (
      tier: FreeTier,
      chat: ChatModel,
      signal: AbortSignal,
      send: (event: E) => Promise<unknown>,
      auto: AutoOptions,
      carryOn?: BuildDraft,
    ) => Promise<WorkResult<E>>,
    failure: string,
    requested:
      | {
          model?: string;
          effort?: Effort;
          autoModel?: boolean;
          runId?: string;
          keep?: string;
          pool?: TakePurse;
        }
      | undefined,
    /**
     * For page help: a fixed model, a smaller hold, an id prefix for its holds, and not exclusive
     * (help may run while a build does). Builds, lessons and the planner leave this out.
     */
    options: {
      model?: string;
      effort?: Effort;
      holdUsd?: number;
      holdUpToUsd?: number;
      maxTokens?: number;
      prefix?: string;
      exclusive?: boolean;
      noCredits?: string;
    } = {},
  ) {
    const ledger = deps.ledger!;
    const uid = c.get("uid");
    if (!(await appChecked(c)))
      return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
    // E17 (security audit finding 2): cancelled and failed paid builds aren't charged, but the paid
    // key still paid for them. After PAID_UNCHARGED_DAILY_LIMIT of those in a UTC day, paid builds
    // pause until the next one. Page help (its own prefix, small fixed hold) isn't counted or paused,
    // nor are pauses for credits and OpenRouter money refusals (ledger.ts `unchargedToday`).
    if (!options.prefix) {
      const day = utcDay(now().getTime());
      if (
        (await ledger.unchargedToday(uid, day.start)) >=
        PAID_UNCHARGED_DAILY_LIMIT
      )
        return c.json(
          {
            error: PAID_UNCHARGED_LIMIT,
            code: PAID_UNCHARGED_LIMIT_CODE,
            resetsAt: new Date(day.next).toISOString(),
          },
          429,
        );
    }
    // Pause before failing: out, or a known balance below what this request may cost (its hold or
    // the stop line, whichever is higher). On 8 December the account had $2.82 and every paid
    // request failed upstream instead.
    const credit = await deps.upstream?.();
    const mayCostUsd = Math.max(
      config.billing.upstreamStopUsd,
      options.holdUpToUsd ?? 0,
      options.holdUsd ?? config.billing.holdUsd,
    );
    if (
      credit?.level === "out" ||
      (credit?.remainingUsd != null && credit.remainingUsd < mayCostUsd)
    ) {
      console.error(
        JSON.stringify({
          event: "paid_paused",
          uid,
          level: credit.level,
          remainingUsd: credit.remainingUsd,
          accountUsd: credit.accountUsd,
          keyUsd: credit.keyUsd,
          mayCostUsd,
        }),
      );
      return c.json({ error: PAID_LIMIT, code: "paid_limit" }, 503);
    }
    const holdId = `${options.prefix ?? ""}${newId()}`;
    // A build holds up to PAID_BUILD_HOLD_USD (about $2, Bryan 7 December) so an Opus build has room
    // to retry. Someone with less credit than that, but at least the usual hold, holds what they have.
    let holdMicro = toMicro(options.holdUsd ?? config.billing.holdUsd);
    if (options.holdUpToUsd && toMicro(options.holdUpToUsd) > holdMicro) {
      const { availableMicro } = await ledger.balance(uid);
      holdMicro = Math.max(
        holdMicro,
        Math.min(toMicro(options.holdUpToUsd), Math.floor(availableMicro)),
      );
    }
    const holdUsd = holdMicro / 1_000_000;
    const held = await ledger.hold({
      id: holdId,
      uid,
      amountMicro: holdMicro,
      now: now().getTime(),
      exclusive: options.exclusive ?? true,
    });
    if (!held.ok && held.reason === "busy")
      return c.json(
        {
          error:
            "Another paid request of yours is still running. Wait for it to finish.",
          code: "busy",
        },
        429,
      );
    if (!held.ok) {
      return c.json(
        {
          error:
            options.noCredits ??
            `You don't have enough credits for this request: ${Math.round(config.billing.holdUsd * config.billing.creditsPerUsd)} are set aside while it runs. Buy credits in Settings, or add your own OpenRouter key.`,
          code: "no_credits",
        },
        402,
      );
    }
    await hostHears({ paid: true, id: holdId, uid }, requested);
    const allowed = config.billing.paidModels;
    const model =
      options.model ??
      (requested?.model && allowed.includes(requested.model)
        ? requested.model
        : (allowed[0] ?? config.tiers[0]!.model));
    const tier: FreeTier = {
      model,
      effort: options.effort ?? requested?.effort ?? "medium",
      builds: 0,
    };
    // Auto (no model chosen): a short pick among PAID_MODELS first, inside this hold; the first
    // paid model is the default if the pick fails. Page help keeps its fixed model.
    const auto: AutoOptions =
      !options.model && requested?.autoModel
        ? { candidates: autoCandidates(allowed), fallback: model, allowed }
        : false;
    const limits: RunLimits = {
      stopAtUsd: holdUsd / 2,
      unknownCallUsd: holdUsd / 4,
      maxTokens: options.maxTokens ?? config.billing.paidMaxTokens,
      balanceLimited: Boolean(
        options.holdUpToUsd && holdMicro < toMicro(options.holdUpToUsd),
      ),
    };
    // Its credits run out part-way: our free budget finishes it, the account's own first, then the month's pool.
    const finishing: Finishing = { purse: null, working: false, afresh: false };
    const slot: Slot = { uid, runId: "" };
    const startedAt = Date.now();
    const deadlineMs = deps.runDeadlineMs ?? RUN_DEADLINE_MS;
    const orFinish: typeof work = async (tier, chat, signal, send, auto) => {
      try {
        return await work(tier, chat, signal, send, auto);
      } catch (error) {
        if (!config.billing.finishFree || !ranShort(error, limits, signal))
          throw error;
        // Less than two of the twelve minutes left is too little to finish in.
        const timeLeftMs = deadlineMs * 0.97 - (Date.now() - startedAt);
        if (timeLeftMs < deadlineMs / 6) throw error;
        return finishFree({
          short: error,
          purses: [
            accountPurse(uid, slot),
            ...(requested?.pool ? [requested.pool] : []),
          ],
          signal,
          timeLeftMs,
          finishing,
          onStart: () =>
            send({ type: "status", message: FINISHING_FREE } as unknown as E),
          build: (purse, signal, draft) =>
            work(
              purse.tier,
              purse.chat,
              signal,
              // The line above stays until it is done.
              async (event) =>
                event.type === "status" ? undefined : send(event),
              false,
              draft,
            ),
        });
      }
    };
    c.header("X-Paid", "1");
    return respond(
      c,
      tier,
      orFinish,
      failure,
      holdMicro,
      async (outcome, costMicro, upstreamMicro) => {
        const { purse, afresh } = finishing;
        // Before the credits, and never in their way: unsettled, it goes on counting all it set aside.
        await purse
          ?.settle(outcome, finishing.working)
          .catch((error: unknown) =>
            console.error("finish not settled", (error as Error).message),
          );
        // Built again from the start: what the credits' part cost isn't charged, as when nobody finishes it.
        const free = Boolean(purse && outcome.ok && afresh);
        // `late`: if the hold expired meanwhile, a delivered result is still charged (capped at the hold).
        // The buyer pays only the known cost; `upstreamMicro` also counts calls whose cost wasn't reported.
        const settled = await ledger.settle({
          id: holdId,
          costMicro,
          upstreamMicro,
          ok: outcome.ok && !free,
          now: now().getTime(),
          late: true,
          ...(free
            ? { reason: "credits_short_no_draft" }
            : outcome.reason
              ? { reason: outcome.reason }
              : {}),
        });
        if (!outcome.ok || !settled) return undefined;
        const balance = await ledger.balance(uid).catch(() => null);
        const credits = (micro: number) =>
          Math.round((micro / 1_000_000) * config.billing.creditsPerUsd);
        return {
          paid: true,
          credits: credits(settled.chargedMicro),
          chargedMicro: settled.chargedMicro,
          ...(balance
            ? { balanceCredits: credits(Math.max(0, balance.availableMicro)) }
            : {}),
          ref: holdId,
          ...(purse ? { finishedFree: true as const } : {}),
        } satisfies RunCost;
      },
      limits,
      deps.paidChat ?? deps.chat,
      true,
      slot,
      auto,
      requested?.runId,
      requested?.keep,
    );
  }

  /** Stream the work's events, then settle what it cost however it ended. */
  function respond<E extends { type: string }>(
    c: Context<Env>,
    tier: FreeTier,
    work: (
      tier: FreeTier,
      chat: ChatModel,
      signal: AbortSignal,
      send: (event: E) => Promise<unknown>,
      auto: AutoOptions,
      carryOn?: BuildDraft,
    ) => Promise<WorkResult<E>>,
    failure: string,
    reserveMicro: number,
    /** `reason`: why it failed upstream (status, OpenRouter's code and message), for D1. */
    settle: (
      outcome: {
        ok: boolean;
        title?: string;
        error?: string;
        outputHash?: string;
        reason?: string;
        model?: string;
      },
      costMicro: number,
      upstreamMicro: number,
    ) => Promise<unknown>,
    limits?: RunLimits,
    upstreamChat: ChatModel = deps.chat,
    paid = false,
    /** Set for a free run, so a newer request can take the slot and this one stops. */
    slot?: { uid: string; runId: string },
    /** What Auto may pick from for this run, or false when the model is fixed. */
    auto: AutoOptions = false,
    /**
     * The app's id for this request. With one, the outcome is kept (run_results) and the run carries
     * on when the browser's stream breaks, so the app can collect the result (GET /free/run/:id).
     */
    runId?: string,
    /** How the app saves the result (JSON): kept with it, so any device can (GET /free/builds). */
    keep?: string,
  ) {
    c.header("X-Free-Model", tier.model);
    const { model: chat, totals } = metered(upstreamChat, limits);
    if (paid) paidRuns.add(chat);
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-store");
    // The whole run is kept alive with waitUntil, not only its settling: if the browser goes away
    // (a closed tab, a reload, a phone locking), Cloudflare cancels the request's own promises,
    // which used to strand the run unsettled, holding the user's slot or credit for 15 minutes and
    // refusing their next build as "busy" (docs/plans/ai-and-money/build-reliability.md).
    return stream(c, (out) => {
      const done = runStream(out);
      deps.waitUntil?.(done.catch(() => {}));
      return done;
    });
    async function runStream(out: Parameters<Parameters<typeof stream>[1]>[0]) {
      const controller = new AbortController();
      const watchAbort = new AbortController();
      const uid = c.get("uid");
      // A run the app can collect keeps going when the browser goes away (iOS drops the stream when
      // Safari is in the background); one without an id stops, as before. Cancel then comes through
      // POST /free/run/:id/cancel.
      let detached = false;
      out.onAbort(() => {
        if (runId) detached = true;
        else controller.abort();
      });
      if (runId)
        await store
          .startRunResult(uid, runId, paid, now().getTime(), keep)
          .catch(() => {
            runId = undefined;
          });
      // The request's final event (the tool, the notes, the plan), kept for the app to collect.
      let finalEvent: E | undefined;
      let errorCode: string | undefined;
      // A paid build that ran short of credit partway keeps its draft here, for `resume`.
      let paused: BuildDraft | undefined;
      const send = (event: E): Promise<unknown> => {
        if (
          ![
            "status",
            "progress",
            "model",
            "thinking",
            "hosted",
            "error",
          ].includes(event.type)
        )
          finalEvent = event;
        if (detached) return Promise.resolve();
        const written = out.write(`${JSON.stringify(event)}\n`);
        if (!runId) return written;
        // A phone that went to sleep keeps its connection and reads nothing: the run mustn't wait for it
        // before its result is kept.
        let stalled: ReturnType<typeof setTimeout> | undefined;
        return Promise.race([
          written.catch(() => {
            detached = true;
          }),
          new Promise<void>((resolve) => {
            stalled = setTimeout(() => {
              detached = true;
              resolve();
            }, STALLED_PAGE_MS);
          }),
        ]).finally(() => clearTimeout(stalled));
      };
      if (deps.host && runId) void send({ type: "hosted" } as unknown as E);
      let outcome: {
        ok: boolean;
        title?: string;
        error?: string;
        outputHash?: string;
        reason?: string;
        model?: string;
      } = { ok: false, error: "Cancelled" };
      let replaced = false;
      // The work's last event, held back until the run has settled so it can say what it cost.
      let finalLater: E | undefined;
      const lostSlot = async () => {
        if (!slot?.runId || replaced || watchAbort.signal.aborted)
          return replaced;
        const held = slot.runId;
        let mine = true;
        try {
          mine = await store.owns(slot.uid, held);
        } catch {
          mine = true;
        }
        // Not held any more: a free finish gave its slot back itself while this was being read.
        if (mine || watchAbort.signal.aborted || slot.runId !== held)
          return false;
        replaced = true;
        controller.abort();
        return true;
      };
      let cancelled = false;
      const cancelAsked = async () => {
        if (!runId) return false;
        const row = await store.runResult(uid, runId).catch(() => null);
        if (!row?.cancel || watchAbort.signal.aborted) return false;
        cancelled = true;
        controller.abort();
        return true;
      };
      const watch =
        slot || runId
          ? (async () => {
              while (!watchAbort.signal.aborted && !controller.signal.aborted) {
                if (await lostSlot()) return;
                if (await cancelAsked()) return;
                await new Promise<void>((resolve) => {
                  const timer = setTimeout(
                    resolve,
                    deps.host?.checkMs ?? SLOT_CHECK_MS,
                  );
                  deps.host?.onCancel(() => {
                    clearTimeout(timer);
                    resolve();
                  });
                  watchAbort.signal.addEventListener(
                    "abort",
                    () => {
                      clearTimeout(timer);
                      resolve();
                    },
                    { once: true },
                  );
                });
              }
            })()
          : null;
      const tellReplaced = async () => {
        outcome = { ok: false, error: REPLACED_MESSAGE };
        try {
          await send({
            type: "error",
            message: REPLACED_MESSAGE,
          } as unknown as E);
        } catch {
          // The client already closed the stream.
        }
      };
      // The hard deadline: stop the work (and stop waiting for it) before its hold or run can time out.
      let timedOut = false;
      let deadline: ReturnType<typeof setTimeout> | undefined;
      const overdue = new Promise<never>((_resolve, reject) => {
        deadline = setTimeout(() => {
          timedOut = true;
          controller.abort();
          reject(new Error(TIMED_OUT_MESSAGE));
        }, deps.runDeadlineMs ?? RUN_DEADLINE_MS);
      });
      overdue.catch(() => {});
      try {
        const { title, outputHash, model, final } = await Promise.race([
          work(tier, chat, controller.signal, send, auto),
          overdue,
        ]);
        if (await lostSlot()) {
          errorCode = "replaced";
          await tellReplaced();
        } else if (cancelled || (await cancelAsked())) {
          // Cancelled in the last moment, since the watch last looked: not counted or charged as a build.
          errorCode = "cancelled";
          outcome = { ok: false, error: "Cancelled" };
        } else {
          outcome = {
            ok: true,
            title,
            outputHash,
            ...(model ? { model } : {}),
          };
          finalLater = final;
        }
      } catch (error) {
        if (replaced || (!timedOut && (await lostSlot()))) {
          errorCode = "replaced";
          await tellReplaced();
        } else if (cancelled) {
          errorCode = "cancelled";
          outcome = { ok: false, error: "Cancelled" };
        } else if (paid && ranShort(error, limits, controller.signal)) {
          // Ran short of the credit it could hold: stop here, keep the draft, say how to carry on. With
          // nothing to carry on from (its answer was cut off), it isn't charged: it starts again.
          errorCode = CREDITS_SHORT_CODE;
          paused = runId ? error.draft : undefined;
          const message = paused ? CREDITS_SHORT : CREDITS_SHORT_AFRESH;
          outcome = {
            ok: false,
            error: message,
            reason: paused ? "credits_short" : "credits_short_no_draft",
          };
          await send({
            type: "error",
            message,
            code: CREDITS_SHORT_CODE,
            resumable: Boolean(paused),
          } as unknown as E).catch(() => {});
        } else if (timedOut) {
          errorCode = "timed_out";
          // Settled like any stopped request; the call that was cut off may still be billed upstream.
          totals.unknown = true;
          outcome = { ok: false, error: TIMED_OUT_MESSAGE };
          await send({
            type: "error",
            message: TIMED_OUT_MESSAGE,
          } as unknown as E).catch(() => {});
        } else {
          // Tell a money limit from a moderation refusal (8 December: both showed "Paid AI reached
          // a limit"), and log why for `wrangler tail`: status, OpenRouter's code and message, no prompt.
          const refusal = classifyRefusal(error);
          const reason = upstreamReason(error);
          if (!controller.signal.aborted)
            console.error(
              JSON.stringify({
                event: paid ? "paid_failed" : "free_failed",
                uid: slot?.uid ?? c.get("uid"),
                model: tier.model,
                refusal,
                reason,
              }),
            );
          const code =
            refusal === "content_refused"
              ? "content_refused"
              : paid && refusal === "spending_limit"
                ? "paid_limit"
                : undefined;
          const message =
            code === "content_refused"
              ? CONTENT_REFUSED
              : code === "paid_limit"
                ? PAID_LIMIT
                : refusal === "spending_limit" ||
                    (error instanceof OpenRouterError && error.status === 401)
                  ? OUR_PROBLEM
                  : failureMessage(error, failure);
          outcome = { ok: false, error: message, reason };
          errorCode = code;
          if (!controller.signal.aborted)
            await send({
              type: "error",
              message,
              ...(code ? { code } : {}),
            } as unknown as E);
        }
      } finally {
        clearTimeout(deadline);
        watchAbort.abort();
        await watch?.catch(() => {});
        // Charge what OpenRouter reported. A paid request charges the buyer only that, even when a
        // call's cost went unreported (Bryan, 7 December: "Charge only the known cost"); the free
        // budget, our own money, still counts the whole reservation then, to stay under its cap.
        const knownMicro = toMicro(totals.costUsd);
        const upstreamMicro = totals.unknown
          ? Math.max(reserveMicro, knownMicro)
          : knownMicro;
        const costMicro = paid ? knownMicro : upstreamMicro;
        const settled = settle(outcome, costMicro, upstreamMicro);
        deps.waitUntil?.(settled);
        // A settle that fails must not cost the musician their tool: it is sent without a cost line,
        // then the failure goes on as before.
        let settleFailure: unknown = null;
        const settledWith = await settled.catch((error: unknown) => {
          settleFailure = error ?? new Error("settle failed");
          return undefined;
        });
        // What it really cost, read after settling; nothing when it couldn't be read (fail-soft).
        const cost = isRunCost(settledWith) ? settledWith : undefined;
        if (outcome.ok && finalLater) {
          await send({ ...finalLater, ...(cost ? { cost } : {}) }).catch(
            () => {},
          );
        }
        if (runId) {
          // Kept for the app to collect if its stream broke. A paid request is charged only when it worked.
          await store
            .finishRunResult(
              uid,
              runId,
              {
                ok: outcome.ok,
                ...(outcome.ok && finalEvent
                  ? { result: JSON.stringify(finalEvent) }
                  : {}),
                // Kept for `resume` only; GET /free/run/:id never returns it.
                ...(paused ? { result: JSON.stringify({ paused }) } : {}),
                ...(outcome.error ? { error: outcome.error } : {}),
                ...(errorCode ? { errorCode } : {}),
                // A failed settle charged nothing: the hold is released when it expires.
                chargedMicro:
                  paid && outcome.ok && !settleFailure
                    ? cost?.paid
                      ? cost.chargedMicro
                      : costMicro
                    : 0,
              },
              now().getTime(),
            )
            .catch(() => {});
        }
        // After the run is kept, so a broken stream can still collect the tool (bug hunt L).
        if (settleFailure) throw settleFailure;
      }
    }
  }

  return { run, paidRun };
}

export type RunEngine = ReturnType<typeof createRunEngine>;
