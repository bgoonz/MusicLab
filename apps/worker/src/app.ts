import { reportAlert, type ReportAlertDeps } from "./report-alert";
import {
  deviceOf,
  networkOf,
  reportSignatureOk,
  STEMS_HOLD_PREFIX,
  stemsHash,
  stemsToken,
  type StemsLimits,
  type StemsQuote,
  type StemsUses,
} from "./stems";
import {
  notesHash,
  notesReportOk,
  notesToken,
  type NotesLimits,
  type NotesUses,
  type NotesWho,
} from "./notes";
import {
  makePicture,
  PICTURE_HOLD_PREFIX,
  pictureRequest,
  type DrawOutcome,
  type PictureRequest,
  type PictureStep,
  type PictureUses,
} from "./picture";
import type { DocsLibrary } from "./docs-library";
import { submitIndexNow } from "./indexnow";
import { PAID_KEY, type AdminReports } from "./admin-reports";
import {
  OpenRouterError,
  digestLesson,
  failureMessage,
  generateTool,
  answerHelp,
  buildSiteGuide,
  completeUnlessRefused,
  planPractice,
  summarizeTemplates,
  type ChatModel,
  type GeneratorSources,
  autoCandidates,
  type AutoOptions,
  type AttemptRecord,
  type BuildDraft,
  DEFAULT_PROMPT_VARIANT,
} from "@practice-lab/generator";
import type { BuildCallStore } from "./build-calls";
import {
  DigestLessonRequestSchema,
  GenerateRequestSchema,
  HELP_HIDDEN_PATHS,
  HelpRequestSchema,
  PlannerRequestSchema,
  RunIdSchema,
  CREDITS_SHORT_CODE,
  apiFetch,
  describeIssues,
  type FreeOffer,
  type FreeRefusal,
  type FreeStatus,
  type DigestLessonEvent,
  type Effort,
  type FreeTier,
  type GenerateEvent,
  type HelpEvent,
  type RunStatus,
  type RunCost,
  type PlannerEvent,
} from "@practice-lab/protocol";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { stream } from "hono/streaming";
import type { z } from "zod";
import type { VerifiedUser, VerifyAppCheck, VerifyToken } from "./auth";
import {
  sendWelcome,
  type WelcomeConfig,
  type WelcomeEmailStore,
} from "./welcome-email";
import type { ModerationUses } from "./moderation-uses";
import { budgetPeriod, tierFor, toMicro, type FreeConfig } from "./config";
import type { FreeStore, RunKind } from "./store";
import {
  PAID_UNCHARGED_DAILY_LIMIT,
  RELAY_PREFIX,
  utcDay,
  type CreditLedger,
} from "./ledger";
import {
  accountLock,
  checkoutPlacement,
  type PaymentRecords,
} from "./payments";
import { ACCOUNT_UNKNOWN_MESSAGE, type UpstreamCredit } from "./upstream";
import { CONTENT_REFUSED, classifyRefusal, upstreamReason } from "./refusals";
import {
  PACK_PRICE_IS_TOTAL,
  RefundUnknownError,
  createCheckoutSession,
  createRefund,
  paymentCharge,
  verifyStripeSignature,
} from "./stripe";
import {
  MAX_SESSION_MS,
  cleanScores,
  creditedSeconds,
  open,
  openCode,
  sign,
  signCode,
  type StartToken,
} from "./codes";
import {
  MODERATION_LIMITS,
  SHORT_ANSWER_TOKENS,
  moderationPrompt,
  parseVerdict,
} from "./moderation";
import {
  AdminChatRequestSchema,
  adminChatMessages,
  adminChatPeriod,
  type AdminChatEvent,
} from "./admin-chat";
import type { AdminContext } from "./admin-context";
import { ROOM_ID, inActiveLesson, type ReadLessonRoom } from "./lesson-room";
import {
  REWARD_LIMITS,
  REWARD_TOPICS,
  type RewardFeedback,
  type RewardFeedbackStore,
  type RewardTopic,
} from "./reward-feedback";

/** Body caps for routes that read small JSON (security audit, 9 December 2026): none of the app's
 *  requests to them comes near; a bigger body is refused (413) before it is read. */
export const SMALL_BODY_BYTES = 64 * 1024;
export const WEBHOOK_BODY_BYTES = 256 * 1024;

export interface FreeAppDeps {
  config: FreeConfig;
  store: FreeStore;
  verify: VerifyToken;
  /** OpenRouter with the free key (OPENROUTER_API_KEY): free AI and the publish-time check. */
  chat: ChatModel;
  /**
   * OpenRouter with the paid key (OPENROUTER_PAID_KEY), for requests paid with credits, so the free
   * key's spending limit can be tight without ever stopping paying customers. Falls back to `chat`.
   */
  paidChat?: ChatModel;
  sources: GeneratorSources;
  /** Cloudflare Realtime TURN, for live lessons on networks that block peer-to-peer calls. */
  turn?: {
    keyId: string;
    apiToken: string;
    fetch?: typeof fetch;
    /**
     * Reads a live-lesson room as the caller (security audit: the relay only for someone in an open
     * lesson). When set, POST /free/turn needs { roomId } for a room the caller holds a seat in.
     */
    lessonRooms?: ReadLessonRoom;
  };
  /**
   * Song Studio stems: the separation service's address and the secret both sides sign tickets with
   * (STEMS_URL, STEMS_SECRET). Absent until Bryan sets the service up; the route then says so.
   */
  stems?: {
    url: string;
    secret: string;
    uses: StemsUses;
    limits: StemsLimits;
  };
  /**
   * Song Studio notes (notes.ts): MuScriptor's address (NOTES_URL) and the stems secret its tickets' key comes
   * from. Absent, or a monthly budget of 0, and the app writes songs the usual way.
   */
  notes?: {
    url: string;
    secret: string;
    uses: NotesUses;
    limits: NotesLimits;
  };
  /** Drawn pictures of the tools people build (picture.ts); absent, or a monthly cap of 0, turns them off. */
  pictures?: {
    uses: PictureUses;
    draw(prompt: string, paid: boolean): Promise<DrawOutcome>;
  };
  /** Counts each account's publish-time checks (moderation-uses.ts); without it none is made. */
  moderationUses?: ModerationUses;
  /** Paid generation credits (phase 17); absent until billing is set up. */
  ledger?: CreditLedger;
  /**
   * Accounts that can buy credit and run paid requests while billing is off (to test payments on
   * the live site with Stripe test keys), and see the exact OpenRouter balance. From STAFF_UIDS.
   */
  staff?: readonly string[];
  /** The docs/ folder for Admin → Docs (docs-library.ts), staff only. */
  docs?: DocsLibrary;
  /** Reads how much OpenRouter credit is left (paid AI stops before it runs out). */
  upstream?: () => Promise<UpstreamCredit>;
  /** Checkout and webhook records for reconciling payments (needed to sell credit). */
  payments?: PaymentRecords;
  /** Checks App Check tokens; required on paid requests and checkout when config.billing.appCheck is on. */
  verifyAppCheck?: VerifyAppCheck;
  /** Signs completion codes for shared routines (PRACTICE_CODE_SECRET); the routes say "not set up" without it. */
  codeSecret?: string;
  /** Stripe, for selling credits (phase 19). */
  stripe?: { secretKey: string; webhookSecret: string; fetch?: typeof fetch };
  now?: () => Date;
  newId?: () => string;
  /** Keeps the Worker alive until a run has finished and settled, even if the browser has gone. */
  waitUntil?: (promise: Promise<unknown>) => void;
  /** Plan new tools with a brief first (brief.ts); unset means BRIEF_ENABLED. Tests turn it off. */
  brief?: boolean;
  /** Changes and fixes come back as edits (edits.ts); unset means EDITS_ENABLED. Tests turn it off. */
  edits?: boolean;
  /** The pause between retries of a provider error (tests make it instant). */
  retrySleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /**
   * The admin chat (staff only): OpenRouter with the paid key (OPENROUTER_PAID_KEY), and the docs
   * bundle it answers from. Absent without the paid key.
   */
  adminChat?: { chat: ChatModel; context: AdminContext };
  /** Feedback that can earn credits (the promotion banner, the paid-limit report); staff award it. */
  rewardFeedback?: RewardFeedbackStore;
  /** Read-only D1 numbers for the admin page's Home and Money (staff only). */
  adminReports?: AdminReports;
  /** Usage of every hosted build's upstream calls (build-calls.ts): no user id or text. */
  buildCalls?: BuildCallStore;
  /** IndexNow: the public key (its file is served at /<key>.txt on the site). */
  indexNow?: { key: string; fetch?: typeof fetch };
  /** Which secrets and settings are in place, as yes/no only (never values), for the admin Setup list. */
  setup?: Readonly<Record<string, boolean>>;
  /** How long a request may run before it's stopped (tests shorten it). Default RUN_DEADLINE_MS. */
  runDeadlineMs?: number;
  /**
   * The welcome email (welcome-email.ts): its D1 record, and Resend's settings once Bryan has set
   * them up (RESEND_API_KEY, WELCOME_REPLY_TO). Without `config` nothing is sent.
   */
  welcome?: {
    store: WelcomeEmailStore;
    config?: WelcomeConfig | undefined;
    dailyMax: number;
  };
  /** The email to Bryan when a Community tool is reported (report-alert.ts). Without it: skipped. */
  reportAlert?: ReportAlertDeps;
}

type Env = { Variables: { uid: string; user: VerifiedUser } };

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

/** The charge of a finished build paid with credits, from its own record; null when credits weren't charged. */
function chargedBuild(
  run: { status: string; paid: number; result: string | null } | null,
): { ref: string; chargedMicro: number } | null {
  if (!run?.paid || run.status !== "done" || !run.result) return null;
  try {
    const { cost } = JSON.parse(run.result) as { cost?: unknown };
    return isRunCost(cost) && cost.paid && cost.ref && cost.chargedMicro > 0
      ? { ref: cost.ref, chargedMicro: cost.chargedMicro }
      : null;
  } catch {
    return null;
  }
}

function isRunCost(value: unknown): value is RunCost {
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
interface WorkResult<E> {
  title: string;
  outputHash?: string;
  model?: string;
  final?: E;
}

/** The iOS and Android apps' page origins (Capacitor: iOS, then Android). They're in APP_ORIGINS, but never buy. */
export const NATIVE_APP_ORIGINS: readonly string[] = [
  "capacitor://localhost",
  "https://localhost",
];

const REFUSALS: Record<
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
        ? `You've used your ${limit} free AI requests for lesson notes and the planner. Add your own OpenRouter key to keep using them.`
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
      "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.",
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

/** OpenRouter refusing for money reasons: out of credit (402) or the key's spending limit (403, not moderation). */
function isSpendingLimit(error: unknown) {
  return classifyRefusal(error) === "spending_limit";
}

const APP_CHECK_FAILED =
  "This request couldn't be confirmed as coming from the Practice Lab app. Reload the page and try again.";

/** How often a free run checks that it still holds the user's slot. A newer request can take it. */
const SLOT_CHECK_MS = 1_000;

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

/** Credit to take back when `refundedCents` of a `paidCents` payment has been refunded. */
export function refundCredit(
  creditMicro: number,
  paidCents: number,
  refundedCents: number,
) {
  if (paidCents <= 0) return 0;
  return Math.round(
    creditMicro * Math.min(1, Math.max(0, refundedCents) / paidCents),
  );
}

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
}

/** Workshop pages Stripe Checkout may return to (POST /free/checkout `returnTo`). */
export const WORKSHOP_RETURN =
  /^\/(new|t\/[A-Za-z0-9_-]{1,100}\/edit|templates\/[A-Za-z0-9_-]{1,100}\.html\/edit)$/;

/** Said when a paid build stopped because the credit it could hold ran out partway. */
export const CREDITS_SHORT =
  "You ran out of credits partway through. Add credits, then Continue: it carries on from where it stopped. This part was charged what it cost so far.";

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
const paidRuns = new WeakSet<ChatModel>();

function metered(chat: ChatModel, limits?: RunLimits) {
  const totals = { costUsd: 0, unknown: false, unknownCalls: 0 };
  // Why the cost became unknown (a call that failed part-way), to say so instead of "cost limit".
  let unknownBecause = "";
  const model: ChatModel = {
    async complete(request) {
      if (
        limits &&
        totals.costUsd + totals.unknownCalls * limits.unknownCallUsd >=
          limits.stopAtUsd
      ) {
        if (unknownBecause)
          throw new CostLimitError(
            `${unknownBecause} This paid request stopped there, so it can't cost more than it holds. Try again.`,
          );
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
          totals.unknownCalls += 1;
        }
        return result;
      } catch (error) {
        // A call that failed part-way may still have been billed. One refused with an HTTP error
        // before anything streamed (overloaded, rate limited) was not, so a retry may still run.
        if (!(error instanceof OpenRouterError && error.status !== undefined)) {
          totals.unknown = true;
          totals.unknownCalls += 1;
          unknownBecause ||= (error as Error).message;
        }
        throw error;
      }
    },
  };
  return { model, totals };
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

const RELAY_HOUR_MS = 3_600_000;
/** A relay request's idempotency key (any random id the app makes, e.g. a UUID). */
const RELAY_REQUEST_ID = /^[\w-]{8,64}$/;

/**
 * Whether Cloudflare's answer is a usable set of ICE servers: one server or a list of them, each with
 * stun:/turn:/turns: URLs, and a username and credential wherever there's a TURN URL. Returns them as
 * they came (one object or a list; the app accepts both), or null.
 */
export function validIceServers(value: unknown): unknown {
  const servers = Array.isArray(value)
    ? value
    : value && typeof value === "object"
      ? [value]
      : [];
  if (servers.length === 0 || servers.length > 10) return null;
  let relays = 0;
  for (const server of servers) {
    if (!server || typeof server !== "object") return null;
    const { urls, username, credential } = server as {
      urls?: unknown;
      username?: unknown;
      credential?: unknown;
    };
    const list =
      typeof urls === "string" ? [urls] : Array.isArray(urls) ? urls : [];
    if (
      list.length === 0 ||
      !list.every(
        (url) =>
          typeof url === "string" && /^(stun|turns?):[^\s]{1,250}$/.test(url),
      )
    )
      return null;
    if (list.some((url: string) => url.startsWith("turn"))) {
      if (
        typeof username !== "string" ||
        !username ||
        typeof credential !== "string" ||
        !credential
      )
        return null;
      relays++;
    }
  }
  // What's paid for is the relay, so there has to be one.
  return relays > 0 ? value : null;
}

/** A TURN credential from Cloudflare Realtime that lasts `seconds`, checked before anyone is charged. */
async function relayCredential(
  turn: NonNullable<FreeAppDeps["turn"]>,
  seconds: number,
): Promise<{ ok: true; iceServers: unknown } | { ok: false; status?: number }> {
  // The musician pays for the hour once, whichever try answers, so a second one is safe.
  const response = await apiFetch(
    "once",
    `https://rtc.live.cloudflare.com/v1/turn/keys/${turn.keyId}/credentials/generate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${turn.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl: seconds }),
    },
    { fetch: turn.fetch, timeoutMs: 10_000 },
  ).catch(() => null);
  if (!response?.ok)
    return response ? { ok: false, status: response.status } : { ok: false };
  const json = (await response.json().catch(() => null)) as {
    iceServers?: unknown;
  } | null;
  const iceServers = validIceServers(json?.iceServers);
  if (!iceServers) {
    console.error("TURN relay: Cloudflare's answer had no usable ICE servers");
    return { ok: false };
  }
  return { ok: true, iceServers };
}

/**
 * The free AI API. Each signed-in user gets, once, on the app's OpenRouter key and inside a
 * budget shared by everyone (the shared pool is capped per month; a person's own allowance is not):
 * - a set number of tool builds, the first few on the best model and the rest on a cheaper one
 *   (FREE_TIERS), plus a couple of error fixes per build;
 * - a set number of requests for everything else, lesson notes and the planner (FREE_ASSISTS). Tool
 *   builds and fixes don't fall back onto these (decided 7 December): once the free builds are used,
 *   building moves to credits or the musician's own key.
 *
 *   GET  /free/offer     → FreeOffer (no sign-in needed)
 *   GET  /free/status    → FreeStatus
 *   POST /free/generate  → newline-delimited GenerateEvent JSON, like the dev server's /api/generate
 *   POST /free/lesson    → DigestLessonEvent JSON lines, like /api/lesson
 *   POST /free/plan      → PlannerEvent JSON lines, like /api/plan
 */
/** How long a sign-in counts as fresh for staff's money actions; firestore.rules' freshAdmin() says the same. */
export const FRESH_SIGN_IN_MS = 10 * 60_000;

export function createFreeApp(deps: FreeAppDeps) {
  const { config, store } = deps;
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const templates = summarizeTemplates(deps.sources.templates);
  // The page help's site guide: the same for everyone, so OpenRouter caches it.
  const siteGuide = buildSiteGuide(templates, { hidden: HELP_HIDDEN_PATHS });

  /** With App Check on (decision 15), money only moves for requests from the real app. */
  async function appChecked(c: Context<Env>) {
    if (!config.billing.appCheck) return true;
    const token = c.req.header("x-firebase-appcheck");
    return Boolean(
      token && deps.verifyAppCheck && (await deps.verifyAppCheck(token)),
    );
  }
  const app = new Hono<Env>();

  app.use(
    "/free/*",
    cors({
      origin: config.appOrigins,
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: [
        "Authorization",
        "Content-Type",
        "X-Firebase-AppCheck",
        "X-Replace-Running",
      ],
      maxAge: 86_400,
    }),
  );

  // Admin answers are never for search engines, whatever they say (refusals included).
  app.use("/free/admin/*", async (c, next) => {
    await next();
    c.res.headers.set("X-Robots-Tag", "noindex, nofollow");
  });

  // What every account gets, for people who haven't signed in yet. Public: it's the same for everyone.
  app.get("/free/offer", (c) => {
    const packs = purchasesAreOpen("")
      ? config.billing.packs.map(({ id, priceCents, creditMicro }) => ({
          id,
          priceCents,
          creditMicro,
        }))
      : [];
    const offer: FreeOffer = {
      limit: config.limits.builds,
      tiers: config.tiers,
      assists: config.assists,
      packs,
      ...(deps.stems
        ? {
            stems: {
              perDay: deps.stems.limits.accountDaily,
              visitorPerDay: deps.stems.limits.visitorDaily,
            },
          }
        : {}),
      ...(deps.notes && deps.notes.limits.monthly > 0
        ? { notes: { perDay: deps.notes.limits.perDay } }
        : {}),
    };
    c.header("Cache-Control", "public, max-age=300");
    return c.json(offer);
  });

  // Only the app may spend the key, and only for a signed-in user.
  app.use("/free/*", async (c, next) => {
    if (c.req.method === "OPTIONS" || c.req.path === "/free/offer")
      return next();
    const origin = c.req.header("origin");
    if (!origin || !config.appOrigins.includes(origin))
      return c.json(
        { error: "Requests from other sites aren't allowed." },
        403,
      );
    const token = /^Bearer (.+)$/.exec(
      c.req.header("authorization") ?? "",
    )?.[1];
    // Free AI is for signed-in accounts only (Bryan, 8 December 2026). The signed-out visitor trial
    // build is gone: without an account, people build with their own OpenRouter key.
    // The one exception is Song Studio stems (Bryan, 17 and 21 December 2026): a few free songs a day signed out.
    // Those two routes go on with no uid when no account is sent; a token that fails is still refused.
    // And Song Studio notes (Bryan, 20 December 2026): free for everyone up to a monthly budget.
    if (
      !token &&
      (c.req.path === "/free/stems/ticket" ||
        c.req.path === "/free/stems/status" ||
        c.req.path === "/free/notes/ticket" ||
        c.req.path === "/free/notes/status")
    ) {
      c.set("uid", "");
      return next();
    }
    const user = token ? await deps.verify(token) : null;
    if (!user)
      return c.json(
        {
          error: REFUSALS.signed_out.message({
            kind: "build",
            limit: 0,
            model: "",
            resetsAt: "",
          }),
          code: "signed_out",
        },
        401,
      );
    c.set("uid", user.uid);
    c.set("user", user);
    return next();
  });

  // The welcome email, asked for by the app right after a sign-in that made a new account. Sent at
  // most once per account (welcome-email.ts); whatever happens, the answer is 200 and the account works.
  app.post("/free/welcome", async (c) => {
    if (!deps.welcome)
      return c.json({ status: "skipped", reason: "not_configured" });
    const outcome = await sendWelcome(
      {
        store: deps.welcome.store,
        config: deps.welcome.config,
        now: () => now().getTime(),
      },
      c.get("user"),
    );
    return c.json(outcome.status === "failed" ? { status: "failed" } : outcome);
  });

  // A Community tool was just reported (the app filed it in Firestore): email Bryan now, within limits.
  // The body is an id and a reason of at most 500 characters: anything bigger is refused unread.
  app.post(
    "/free/report-alert",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      if (!deps.reportAlert) return c.json({ status: "skipped" });
      const body: unknown = await c.req.json().catch(() => null);
      const status = await reportAlert(
        deps.reportAlert,
        c.get("uid"),
        body,
        now(),
      );
      if (status === "invalid") return c.json({ status }, 400);
      if (status === "limited") return c.json({ status }, 429);
      return c.json({ status });
    },
  );

  app.get("/free/status", async (c) => {
    const { period, capMicro, resetsAt } = budgetPeriod(config, now());
    const uid = c.get("uid");
    const [usage, budget, balance] = await Promise.all([
      store.usage(uid),
      store.budget(period),
      billingFor(uid) && deps.ledger ? deps.ledger.balance(uid) : null,
    ]);
    // The next tool build's model: its tier while builds are left, then the last tier's (fixes use the model that made the tool).
    const next = tierFor(config.tiers, usage.builds);
    const status: FreeStatus = {
      limit: config.limits.builds,
      used: Math.min(usage.builds, config.limits.builds),
      remaining: Math.max(0, config.limits.builds - usage.builds),
      budgetOpen:
        budget.spentMicro + budget.reservedMicro + toMicro(config.reserveUsd) <=
        capMicro,
      paused: usage.failures >= config.limits.failures,
      repairsPerBuild: config.limits.repairsPerBuild,
      repairsRemaining: Math.max(
        0,
        Math.min(usage.builds, config.limits.builds) *
          config.limits.repairsPerBuild -
          usage.repairs,
      ),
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
      // Whether credits can pay once the free allowance is used up: a paid request holds PAID_HOLD_USD.
      ...(balance
        ? {
            credits: {
              ready: balance.availableMicro >= toMicro(config.billing.holdUsd),
            },
          }
        : {}),
    };
    c.header("Cache-Control", "no-store");
    return c.json(status);
  });

  // What the TURN relay costs, so the live lesson page can say so before anyone pays.
  app.get("/free/turn", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json({
      available: Boolean(deps.turn && deps.ledger),
      hourMicro: toMicro(config.billing.turnHourUsd),
      creditsPerUsd: config.billing.creditsPerUsd,
      dailyHours: config.billing.turnDailyHours,
    });
  });

  // One hour of TURN relay for a live lesson, paid from credits up front. The relay is the only part
  // of a live lesson that costs Practice Lab money, so it's priced well above what it can cost, each
  // account can buy only a few hours a day, and the whole service only TURN_SERVICE_DAILY_HOURS.
  // Direct (peer-to-peer) calls stay free.
  //
  // Security audit (task 32): the daily slots and the credit are reserved in one transaction; a
  // failed attempt doesn't use a slot; Cloudflare's answer is checked before anything is charged; and
  // a request can carry { requestId } so a retry gets the hour it already paid for, not a second one.
  app.post("/free/turn", bodyLimit({ maxSize: 4 * 1024 }), async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.turn || !deps.ledger)
      return c.json(
        { error: "The relay isn't set up.", code: "unavailable" },
        404,
      );
    if (!(await appChecked(c)))
      return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
    const turn = deps.turn;
    const ledger = deps.ledger;
    const uid = c.get("uid");
    const at = now().getTime();
    const input = (await c.req.json().catch(() => ({}))) as {
      requestId?: unknown;
      roomId?: unknown;
    } | null;
    const requestId = input?.requestId;
    if (
      requestId !== undefined &&
      (typeof requestId !== "string" || !RELAY_REQUEST_ID.test(requestId))
    ) {
      return c.json(
        { error: "requestId is 8 to 64 letters, digits, '-' or '_'." },
        400,
      );
    }
    // Only for someone with a seat in an open lesson, read as them (their token, Firestore's rules).
    if (turn.lessonRooms) {
      const roomId = input?.roomId;
      if (typeof roomId !== "string" || !ROOM_ID.test(roomId))
        return c.json(
          {
            error: "The relay is for a live lesson: send its roomId.",
            code: "not_in_lesson",
          },
          400,
        );
      const token =
        /^Bearer (.+)$/.exec(c.req.header("authorization") ?? "")?.[1] ?? "";
      const room = await turn.lessonRooms(roomId, token);
      if (room === "unreachable")
        return c.json(
          {
            error:
              "Couldn't check the lesson just now. You weren't charged; try again.",
          },
          503,
        );
      if (!inActiveLesson(room, uid, at))
        return c.json(
          {
            error: "The relay is only for someone in an open live lesson.",
            code: "not_in_lesson",
          },
          403,
        );
    }
    const busy = () =>
      c.json(
        {
          error:
            "Your relay hour is still being set up. Try again in a moment.",
          code: "turn_in_progress",
        },
        409,
      );

    // A retry of a request that already paid: a new credential for the rest of the same hour, free.
    if (requestId) {
      const earlier = await ledger.relayRequest(uid, requestId);
      if (earlier && earlier.outcome === null) return busy();
      if (earlier?.outcome?.startsWith("ok")) {
        const expiresAt = earlier.createdAt + RELAY_HOUR_MS;
        const seconds = Math.floor((expiresAt - at) / 1000);
        if (seconds < 60)
          return c.json(
            {
              error:
                "That relay hour has ended. Buy another to keep using the relay.",
              code: "turn_ended",
            },
            409,
          );
        const credential = await relayCredential(turn, seconds);
        if (!credential.ok)
          return c.json(
            {
              error: `The relay service didn't answer${credential.status ? ` (${credential.status})` : ""}. Your hour is still paid for; try again.`,
            },
            502,
          );
        return c.json({
          iceServers: credential.iceServers,
          expiresAt,
          chargedMicro: earlier.chargedMicro ?? 0,
          replayed: true,
        });
      }
    }

    const holdId = `${RELAY_PREFIX}${newId()}`;
    const price = toMicro(config.billing.turnHourUsd);
    const held = await ledger.holdRelay({
      id: holdId,
      uid,
      amountMicro: price,
      now: at,
      ...(requestId ? { requestKey: requestId } : {}),
      accountLimit: config.billing.turnDailyHours,
      serviceLimit: config.billing.turnServiceDailyHours,
    });
    if (!held.ok) {
      switch (held.reason) {
        case "duplicate":
          return busy();
        case "account_limit":
          return c.json(
            {
              error: `You've used the relay for ${config.billing.turnDailyHours} hours in the last day. It opens again tomorrow.`,
              code: "turn_daily_limit",
            },
            429,
          );
        case "service_limit":
          console.error(
            "TURN relay: the service-wide daily limit is reached",
            config.billing.turnServiceDailyHours,
          );
          return c.json(
            {
              error:
                "The relay has reached its limit for today. Direct calls still work; the relay opens again tomorrow.",
              code: "turn_service_limit",
            },
            503,
          );
        default:
          return c.json(
            {
              error:
                "The relay costs credit, and you don't have enough. Buy credits in Settings.",
              code: "no_credits",
            },
            402,
          );
      }
    }
    const credential = await relayCredential(turn, RELAY_HOUR_MS / 1000);
    if (!credential.ok) {
      await ledger.settle({ id: holdId, costMicro: 0, ok: false, now: at });
      return c.json(
        {
          error: `The relay service didn't answer${credential.status ? ` (${credential.status})` : ""}. You weren't charged.`,
        },
        502,
      );
    }
    const settled = await ledger.settle({
      id: holdId,
      costMicro: price,
      ok: true,
      now: at,
    });
    // Only if the hold timed out meanwhile (15 minutes): it was released without a charge, so the
    // credential isn't handed over.
    if (!settled)
      return c.json(
        {
          error:
            "The relay took too long to set up. You weren't charged; try again.",
        },
        502,
      );
    return c.json({
      iceServers: credential.iceServers,
      expiresAt: at + RELAY_HOUR_MS,
      chargedMicro: settled.chargedMicro,
    });
  });

  // The shared budget for this period (for the admin dashboard's alert; it holds no personal data).
  // Whether the platform's OpenRouter credit is fine, low or out (the admin page warns on low).
  app.get("/free/upstream", async (c) => {
    c.header("Cache-Control", "no-store");
    const credit = deps.upstream ? await deps.upstream() : null;
    // The amount is business information: staff see it, everyone else only whether it's fine.
    const staff = Boolean(deps.staff?.includes(c.get("uid")));
    // Staff also see whether the account's balance is visible at all (it needs the management key).
    const account = staff
      ? {
          account: credit?.account ?? "unknown",
          ...(credit?.account === "known"
            ? {}
            : { accountNote: ACCOUNT_UNKNOWN_MESSAGE }),
        }
      : {};
    return c.json({
      level: credit?.level ?? "unknown",
      remainingUsd: staff ? (credit?.remainingUsd ?? null) : null,
      ...account,
      lowUsd: config.billing.upstreamLowUsd,
      stopUsd: config.billing.upstreamStopUsd,
    });
  });

  // The shared pool's exact figures: staff only, like /free/upstream (security audit, 9 December 2026).
  // Nothing in the app reads it; people see only budgetOpen, in /free/status.
  app.get("/free/budget", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    const { period, capMicro, resetsAt } = budgetPeriod(config, now());
    const budget = await store.budget(period);
    c.header("Cache-Control", "no-store");
    return c.json({ period, capMicro, resetsAt, ...budget });
  });

  // The signed-in user's paid credits, ledger and available packs.
  app.get("/free/credits", async (c) => {
    c.header("Cache-Control", "no-store");
    const purchasesOpen = purchasesAreOpen(c.get("uid"));
    const packs = purchasesOpen ? config.billing.packs : [];
    const catalog = {
      purchasesOpen,
      packs,
      packPricesIncludeTax: true,
      creditsPerUsd: config.billing.creditsPerUsd,
    };
    if (!deps.ledger)
      return c.json({
        enabled: false,
        ...catalog,
        balanceMicro: 0,
        reservedMicro: 0,
        availableMicro: 0,
        history: [],
      });
    const uid = c.get("uid");
    // A request that never ended gives its credit back first, so the balance shown is the real one.
    await deps.ledger.expireStale(now().getTime());
    const [balance, history] = await Promise.all([
      deps.ledger.balance(uid),
      deps.ledger.history(uid, 50),
    ]);
    return c.json({
      enabled: true,
      ...catalog,
      ...balance,
      history: history.map(({ uid: _uid, ...entry }) => entry),
    });
  });

  // Refund unused credit (decision 13): on request, or because the account is being deleted. The
  // credit comes off the balance now; the refund itself is made in Stripe (see refund_requests).
  app.post(
    "/free/credits/refund",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      if (!deps.ledger) return c.json({ error: "Credits aren't set up." }, 503);
      const input = (await c.req.json().catch(() => null)) as {
        reason?: unknown;
        note?: unknown;
      } | null;
      const reason =
        input?.reason === "account_deleted" ? "account_deleted" : "requested";
      const note =
        typeof input?.note === "string" ? input.note.trim().slice(0, 200) : "";
      const uid = c.get("uid");
      const why = note ? `${reason}: ${note}` : reason;
      const result = await keepAlive(refundUnused(uid, why));
      if (result === "busy")
        return c.json(
          {
            error: "A refund is already being made. Look again in a minute.",
            code: "busy",
          },
          409,
        );
      if (result === "nothing")
        return c.json(
          { error: "There's no unused credit to refund.", code: "nothing" },
          400,
        );
      const { auto, manual } = result;
      const refundedCents = auto.refunds.reduce((sum, r) => sum + r.cents, 0);
      const pendingMicro = auto.unsureMicro + (manual?.amountMicro ?? 0);
      if (!refundedCents && !pendingMicro)
        return c.json(
          {
            error:
              "There's no paid credit to refund. Credits Practice Lab added for you can't be refunded.",
            code: "nothing",
          },
          400,
        );
      return c.json({
        amountMicro: auto.refundedMicro + pendingMicro,
        refundedMicro: auto.refundedMicro,
        refundedCents,
        currency: auto.refunds[0]?.currency ?? "usd",
        pendingMicro,
      });
    },
  );

  /** Work that must finish even if the app goes away: Cloudflare drops a request's promises when it does. */
  function keepAlive<T>(work: Promise<T>): Promise<T> {
    deps.waitUntil?.(work.catch(() => {}));
    return work;
  }

  /** Refund an account's unused paid credit, one refund of an account at a time (accountLock). */
  async function refundUnused(uid: string, why: string) {
    const ledger = deps.ledger!;
    const at = now().getTime();
    const lock = accountLock(uid);
    if (deps.payments && !(await deps.payments.lock(lock, at))) return "busy";
    try {
      // A request that never ended gives its credit back first, so it is refunded too.
      await ledger.expireStale(at);
      if ((await ledger.balance(uid)).availableMicro <= 0) return "nothing";
      // Automatic: unused purchased credit goes straight back to the cards that paid, no approval needed.
      const auto =
        deps.stripe?.secretKey && deps.payments
          ? await refundToCards(uid, why)
          : { refunds: [], refundedMicro: 0, unsureMicro: 0, failed: true };
      // Anything a card refund couldn't cover (Stripe refused, or the payment was busy) is set aside
      // and refunded by hand (refund_requests). Credit Practice Lab gave away isn't money to refund.
      const manual = auto.failed
        ? await ledger.requestRefund({
            uid,
            reason: `${why} (automatic refund incomplete)`,
            now: now().getTime(),
          })
        : null;
      return { auto, manual };
    } finally {
      await deps.payments?.unlock(lock);
    }
  }

  /**
   * Refund an account's unused paid credit to the cards that paid for it, newest purchase first, each
   * payment's share of what it charged (sales tax included). Paid credit is spent first (decided 7
   * December), so what's refundable is the paid credit left (ledger.refundableMicro); granted credit
   * is never refunded. The credit comes off first, so it
   * can't be spent while the refund runs; if Stripe refuses, it's put back. If Stripe never says, it stays
   * off and a person checks (requestRefundCheck). Called under the account's lock. The entry is a `refund`
   * under the payment's `pi:` ref prefix, so when Stripe's charge.refunded webhook follows,
   * refundedFor() already counts it and the webhook finds nothing left to take.
   */
  async function refundToCards(uid: string, reason: string) {
    const ledger = deps.ledger!;
    const payments = deps.payments!;
    const send = deps.stripe!.fetch;
    const secretKey = deps.stripe!.secretKey;
    let left = await ledger.refundableMicro(uid);
    const refunds: {
      paymentIntent: string;
      cents: number;
      currency: string;
      micro: number;
    }[] = [];
    let failed = false;
    let unsureMicro = 0;
    for (const purchase of await ledger.purchases(uid)) {
      if (left <= 0) break;
      const pi = purchase.ref;
      if (!pi?.startsWith("pi_")) continue;
      const at = now().getTime();
      if (!(await payments.lock(pi, at))) {
        failed = true;
        continue;
      }
      try {
        await payments.renewLock(accountLock(uid), at);
        // Read again under the lock: a webhook or a new request may have used some since.
        left = Math.min(left, await ledger.refundableMicro(uid));
        const already = await ledger.refundedFor(pi);
        const portion = Math.min(left, purchase.amountMicro - already);
        if (portion <= 0) continue;
        const charge = await paymentCharge({
          fetch: send,
          secretKey,
          paymentIntent: pi,
        });
        // The cumulative refunded cents that give back this much credit (never more).
        let cumulative = Math.min(
          charge.amount,
          Math.floor(
            (charge.amount * (already + portion)) / purchase.amountMicro,
          ),
        );
        let take =
          refundCredit(purchase.amountMicro, charge.amount, cumulative) -
          already;
        while (take > portion && cumulative > charge.amountRefunded)
          take =
            refundCredit(purchase.amountMicro, charge.amount, --cumulative) -
            already;
        // Never more than the credit taken is worth: Stripe's total can lack money taken back here (a dispute,
        // a refund that couldn't be delivered).
        const cents = Math.min(
          cumulative - charge.amountRefunded,
          Math.round((charge.amount * take) / purchase.amountMicro),
        );
        if (cents <= 0 || take <= 0) continue;
        // Unique per attempt, under the payment's "pi:" prefix that refundedFor() sums.
        const ref = `${pi}:${cumulative}:auto-${newId()}`;
        const taken = await ledger.credit({
          uid,
          kind: "refund",
          amountMicro: -take,
          ref,
          note: `Refund of ${(cents / 100).toFixed(2)} to your card`,
          now: at,
        });
        if (!taken.ok) {
          failed = true;
          continue;
        }
        try {
          await createRefund({
            fetch: send,
            secretKey,
            paymentIntent: pi,
            amountCents: cents,
            idempotencyKey: `credit-refund:${ref}`,
            metadata: { uid, reason: reason.slice(0, 200) },
          });
        } catch (error) {
          console.error(
            `Automatic refund of ${pi} failed: ${(error as Error).message}`,
          );
          if (error instanceof RefundUnknownError) {
            // It may have been made: the credit stays off, and Stripe's webhook or a person settles it.
            left -= take;
            unsureMicro += take;
            await ledger.requestRefundCheck({
              uid,
              paymentIntent: pi,
              closesAtCents: cumulative,
              key: newId(),
              amountMicro: take,
              reason: `Stripe didn't answer: check ${pi} for a refund of ${(cents / 100).toFixed(2)}, and refund it there only if it's missing (${reason})`,
              now: now().getTime(),
            });
            continue;
          }
          // The refund didn't happen: cancel the entry above (refundedFor nets the two to zero).
          await ledger.credit({
            uid,
            kind: "refund",
            amountMicro: take,
            ref: `${ref}:undo`,
            note: "Refund didn't go through; credit restored",
            now: now().getTime(),
          });
          failed = true;
          continue;
        }
        refunds.push({
          paymentIntent: pi,
          cents,
          currency: charge.currency,
          micro: take,
        });
        left -= take;
      } catch (error) {
        // Logged for `wrangler tail`; the credit falls back to a refund request for a person.
        console.error(
          `Automatic refund of ${pi} stopped: ${(error as Error).message}`,
        );
        failed = true;
      } finally {
        await payments.unlock(pi);
      }
    }
    return {
      refunds,
      refundedMicro: refunds.reduce((sum, r) => sum + r.micro, 0),
      unsureMicro,
      failed,
    };
  }

  /** Selling credits needs the flag, the ledger and both Stripe secrets. */
  /** Billing is on for everyone, or (while testing) for staff accounts. */
  function billingFor(uid: string) {
    return config.billing.live || Boolean(deps.staff?.includes(uid));
  }

  function purchasesAreOpen(uid: string) {
    return Boolean(
      billingFor(uid) &&
      deps.ledger &&
      deps.payments &&
      deps.stripe?.secretKey &&
      deps.stripe.webhookSecret,
    );
  }

  // Start buying a credit pack: a Stripe Checkout page. Credit is added only by the verified webhook.
  app.post(
    "/free/checkout",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      // The iOS and Android apps sell nothing (App Store and Play rules): buying credits happens on the website.
      // A server rule, so an app build that somehow showed a Buy button still couldn't start a checkout.
      if (NATIVE_APP_ORIGINS.includes(c.req.header("origin") ?? ""))
        return c.json(
          {
            error: "Buying credits happens on the website.",
            code: "app_purchase",
          },
          403,
        );
      if (!purchasesAreOpen(c.get("uid")))
        return c.json(
          { error: "Buying credits isn't open yet.", code: "billing_off" },
          503,
        );
      // Tax is only set up for the US so far. Cloudflare sets this header itself; none counts as elsewhere.
      const countries = config.billing.sellCountries ?? [];
      if (
        countries.length &&
        !countries.includes(c.req.header("cf-ipcountry")?.toUpperCase() ?? "")
      )
        return c.json(
          {
            error:
              "Credit packs are only sold in the United States for now. Everything free still works where you are.",
            code: "country",
          },
          403,
        );
      const input = (await c.req.json().catch(() => null)) as {
        pack?: unknown;
        returnTo?: unknown;
        placement?: unknown;
      } | null;
      // Bought from a build that ran short of credits: Stripe sends the buyer back to that Workshop
      // page (one of these paths only, so it can't send anyone elsewhere), which offers Continue.
      const back =
        typeof input?.returnTo === "string" &&
        WORKSHOP_RETURN.test(input.returnTo)
          ? input.returnTo
          : null;
      const pack = config.billing.packs.find((p) => p.id === input?.pack);
      if (!(await appChecked(c)))
        return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
      if (!pack)
        return c.json({ error: "Choose one of the credit packs." }, 400);
      const origin = c.req.header("origin")!;
      // One random analytics order id per checkout (investigation 06): the app looks the order up by it
      // when Stripe sends the buyer back, and sends it as GA4's transaction id once the order is paid.
      // Not a Stripe id; Stripe never sees it.
      const order = crypto.randomUUID();
      try {
        const session = await createCheckoutSession({
          fetch: deps.stripe!.fetch,
          secretKey: deps.stripe!.secretKey,
          uid: c.get("uid"),
          pack,
          automaticTax: config.billing.automaticTax,
          idempotencyKey: `checkout:${order}`,
          // `order` lets the app confirm the order (GET /free/checkout/order) before its GA4 `purchase`
          // event. The pack and price are still there for app builds from before that (purchase-measurement.ts).
          // Bought from a build that ran short of credits: back to that Workshop page instead of Settings.
          successUrl: back
            ? `${origin}${back}?credits=bought&order=${order}&pack=${encodeURIComponent(pack.id)}&cents=${pack.priceCents}`
            : `${origin}/settings?credits=bought&order=${order}&pack=${encodeURIComponent(pack.id)}&cents=${pack.priceCents}#billing`,
          cancelUrl: back
            ? `${origin}${back}?credits=cancelled&order=${order}`
            : `${origin}/settings?credits=cancelled&order=${order}#billing`,
        });
        // What was sold, so the payment can be checked against it when Stripe reports it paid.
        await deps.payments!.recordCheckout(
          {
            id: session.id,
            uid: c.get("uid"),
            pack: pack.id,
            creditMicro: pack.creditMicro,
            priceCents: pack.priceCents,
            currency: "usd",
            analyticsId: order,
            placement: checkoutPlacement(input?.placement),
          },
          now().getTime(),
        );
        return c.json({ url: session.url, order });
      } catch (error) {
        return c.json(
          { error: `Couldn't start the payment: ${(error as Error).message}` },
          502,
        );
      }
    },
  );

  /**
   * The signed-in buyer's own order, by the analytics order id from Stripe's return address
   * (investigation 06). `paid` only once the verified webhook has added the credit; `refunded` when any
   * of it was refunded or disputed since. Someone else's order, or an unknown id, is a 404 either way.
   * No Stripe ids in the answer. The app sends GA4's `purchase` only on `paid`.
   */
  app.get("/free/checkout/order", async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.payments || !deps.ledger)
      return c.json(
        { error: "Billing isn't set up.", code: "billing_off" },
        503,
      );
    const found = await deps.payments.buyerOrder(
      c.get("uid"),
      c.req.query("order") ?? "",
    );
    if (!found)
      return c.json({ error: "No such order.", code: "no_order" }, 404);
    let status: "paid" | "pending" | "refunded" = found.status;
    if (found.paymentRef) {
      const credited = await deps.ledger.purchase(found.paymentRef);
      if (!credited) status = "pending";
      else if ((await deps.ledger.refundedFor(found.paymentRef)) > 0)
        status = "refunded";
    }
    return c.json({
      order: found.order,
      status,
      pack: found.pack,
      priceCents: found.priceCents,
      currency: found.currency,
    });
  });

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
    ) => Promise<WorkResult<E>>,
    failure: string,
    /** For a fix: the tier of the model that made the tool being fixed. */
    repairTier?: FreeTier,
    /** The model and effort the musician chose, used for paid runs. `payWith` skips the other purse. */
    chosen?: {
      model?: string;
      effort?: Effort;
      payWith?: "free" | "credits";
      autoModel?: boolean;
      runId?: string;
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
    // Choosing free AI never falls through onto paid credits. Omitting payWith keeps the old order.
    if (
      !begun.ok &&
      begun.reason === "used_up" &&
      chosen?.payWith !== "free" &&
      billingFor(uid) &&
      deps.ledger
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
    );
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
    ) => Promise<WorkResult<E>>,
    failure: string,
    requested:
      | { model?: string; effort?: Effort; autoModel?: boolean; runId?: string }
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
            "You've used your free AI and don't have enough credits for this request. Buy credits in Settings, or add your own OpenRouter key.",
          code: "no_credits",
        },
        402,
      );
    }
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
        ? { candidates: autoCandidates(allowed), fallback: model }
        : false;
    c.header("X-Paid", "1");
    return respond(
      c,
      tier,
      work,
      failure,
      holdMicro,
      async (outcome, costMicro, upstreamMicro) => {
        // `late`: if the hold expired meanwhile, a delivered result is still charged (capped at the hold).
        // The buyer pays only the known cost; `upstreamMicro` also counts calls whose cost wasn't reported.
        const settled = await ledger.settle({
          id: holdId,
          costMicro,
          upstreamMicro,
          ok: outcome.ok,
          now: now().getTime(),
          late: true,
          ...(outcome.reason ? { reason: outcome.reason } : {}),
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
        } satisfies RunCost;
      },
      {
        stopAtUsd: holdUsd / 2,
        unknownCallUsd: holdUsd / 4,
        maxTokens: options.maxTokens ?? config.billing.paidMaxTokens,
        balanceLimited: Boolean(
          options.holdUpToUsd && holdMicro < toMicro(options.holdUpToUsd),
        ),
      },
      deps.paidChat ?? deps.chat,
      true,
      undefined,
      auto,
      requested?.runId,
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
  ) {
    c.header("X-Free-Model", tier.model);
    const { model: chat, totals } = metered(upstreamChat, limits);
    if (paid) paidRuns.add(chat);
    c.header("Content-Type", "application/x-ndjson; charset=utf-8");
    c.header("Cache-Control", "no-store");
    // The whole run is kept alive with waitUntil, not only its settling: if the browser goes away
    // (a closed tab, a reload, a phone locking), Cloudflare cancels the request's own promises,
    // which used to strand the run unsettled, holding the user's slot or credit for 15 minutes and
    // refusing their next build as "busy" (docs/plans/build-reliability.md).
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
          .startRunResult(uid, runId, paid, now().getTime())
          .catch(() => {
            runId = undefined;
          });
      // The request's final event (the tool, the notes, the plan), kept for the app to collect.
      let finalEvent: E | undefined;
      let errorCode: string | undefined;
      // A paid build that ran short of credit partway keeps its draft here, for `resume`.
      let paused: BuildDraft | undefined;
      const send = (event: E): Promise<unknown> => {
        if (!["status", "progress", "model", "error"].includes(event.type))
          finalEvent = event;
        if (detached) return Promise.resolve();
        const written = out.write(`${JSON.stringify(event)}\n`);
        return runId
          ? written.catch(() => {
              detached = true;
            })
          : written;
      };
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
        if (!slot || replaced || watchAbort.signal.aborted) return replaced;
        let mine = true;
        try {
          mine = await store.owns(slot.uid, slot.runId);
        } catch {
          mine = true;
        }
        if (mine || watchAbort.signal.aborted) return false;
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
                  const timer = setTimeout(resolve, SLOT_CHECK_MS);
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
        if (await lostSlot()) await tellReplaced();
        else {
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
        } else if (
          paid &&
          limits?.balanceLimited &&
          error instanceof CostLimitError &&
          !controller.signal.aborted
        ) {
          // Ran short of the credit it could hold: stop here, keep the draft, say how to carry on.
          errorCode = CREDITS_SHORT_CODE;
          paused = error.draft;
          outcome = {
            ok: false,
            error: CREDITS_SHORT,
            reason: "credits_short",
          };
          await send({
            type: "error",
            message: CREDITS_SHORT,
            code: CREDITS_SHORT_CODE,
            resumable: Boolean(paused && runId),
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
        if (outcome.ok && finalLater) {
          // What it really cost, read after settling; nothing when it couldn't be read (fail-soft).
          const cost = isRunCost(settledWith) ? settledWith : undefined;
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
                  paid && outcome.ok && !settleFailure ? costMicro : 0,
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

  /** Read and check a JSON body, or answer with what's wrong. */
  async function body<S extends z.ZodType>(
    c: Context<Env>,
    schema: S,
  ): Promise<{ data: z.infer<S> } | { response: Response }> {
    if (
      !(c.req.header("content-type") ?? "")
        .toLowerCase()
        .startsWith("application/json")
    )
      return { response: c.json({ error: "Send JSON." }, 415) };
    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    return parsed.success
      ? { data: parsed.data }
      : { response: c.json({ error: describeIssues(parsed.error) }, 400) };
  }

  // What became of a request whose stream broke (9 December: iOS drops it while Safari is in the
  // background, and the app showed "Load failed" for a tool that had been built). Only your own runs.
  app.get("/free/run/:id", async (c) => {
    const id = c.req.param("id");
    if (!RunIdSchema.safeParse(id).success)
      return c.json({ error: "Not a run id." }, 400);
    c.header("Cache-Control", "no-store");
    const row = await store.runResult(c.get("uid"), id);
    if (!row) return c.json({ status: "unknown" } satisfies RunStatus);
    const paid = row.paid === 1;
    // Still "running" long after the deadline: the Worker was stopped before it could record the end.
    if (
      row.status === "running" &&
      now().getTime() - row.startedAt >
        (deps.runDeadlineMs ?? RUN_DEADLINE_MS) + 60_000
    ) {
      return c.json({
        status: "failed",
        error: "The request stopped without finishing.",
        paid,
        charged: false,
      } satisfies RunStatus);
    }
    if (row.status === "running")
      return c.json({ status: "running", paid } satisfies RunStatus);
    if (row.status === "done")
      return c.json({
        status: "done",
        event: row.result ? JSON.parse(row.result) : undefined,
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
    return c.json({ cancelled: await store.cancelRunResult(c.get("uid"), id) });
  });

  // A build can include the current tool plus up to three shrunk pictures (see PROMPT_IMAGE_LIMITS).
  app.post(
    "/free/generate",
    bodyLimit({ maxSize: 2 * 1024 * 1024 }),
    async (c) => {
      const read = await body(c, GenerateRequestSchema);
      if ("response" in read) return read.response;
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
      // Carrying on from a paid build of yours that ran short of credits: its draft, if still kept.
      const resumeFrom =
        read.data.resume && read.data.payWith === "credits"
          ? pausedDraft(
              (await store
                .runResult(c.get("uid"), read.data.resume)
                .catch(() => null)
                .then((row) =>
                  row?.errorCode === CREDITS_SHORT_CODE ? row.result : null,
                )) ?? null,
            )
          : null;
      return run<GenerateEvent>(
        c,
        kind,
        async (tier, chat, signal, send, auto) => {
          const request = {
            ...read.data,
            model: tier.model,
            effort: tier.effort,
          };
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
          const resume =
            resumeFrom && config.billing.paidModels.includes(resumeFrom.model)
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
              onEvent: (event) => void send(event),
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
        },
        "Generation failed",
        repairTier,
        {
          model: read.data.model,
          effort: read.data.effort,
          payWith: read.data.payWith,
          autoModel: read.data.autoModel,
          runId: read.data.runId,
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
        autoModel: read.data.autoModel,
        runId: read.data.runId,
      },
    );
  });

  // Page help (docs/plans/page-help-chat.md): the "?" chat. Paid with credits only, never the free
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
        await send({ type: "answer", text, usage });
        return { title: "Page help" };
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
        noCredits:
          "Page help uses credits, and you don't have enough. Add credits in Settings › Plan & billing.",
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

  // The admin chat (admin-chat.ts): staff ask questions about the site, its code and integrations,
  // with the docs bundle (admin-context.ts) as the system prompt. It spends the paid key within
  // ADMIN_CHAT_MONTHLY_USD a month, counted in free_budget under
  // "admin-chat:YYYY-MM", apart from the free AI's budget.
  const staffOnly = (c: Context<Env>) =>
    deps.staff?.includes(c.get("uid"))
      ? null
      : c.json({ error: "Staff only.", code: "staff_only" }, 403);

  // What touches money also needs a sign-in from the last few minutes (E2, Bryan 20 December 2026), so a
  // browser left signed in isn't enough. The admin page asks for it first (admin/fresh-sign-in.ts).
  const freshStaffOnly = (c: Context<Env>) => {
    const refused = staffOnly(c);
    if (refused) return refused;
    const age = now().getTime() - (c.get("user").authTimeMs ?? 0);
    return age <= FRESH_SIGN_IN_MS
      ? null
      : c.json(
          { error: "Sign in again to do this.", code: "sign_in_again" },
          403,
        );
  };

  // The admin page's Home and Money (docs/proposals/admin-panel.md): counts and lists, read only.
  app.get("/free/admin/overview", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    const at = now();
    const { period, capMicro, resetsAt } = budgetPeriod(config, at);
    const [budget, chatBudget, credit, reports, welcome] = await Promise.all([
      store.budget(period),
      store.budget(adminChatPeriod(at)),
      deps.upstream ? deps.upstream().catch(() => null) : Promise.resolve(null),
      deps.adminReports
        ? deps.adminReports.overview(at.getTime())
        : Promise.resolve(null),
      deps.welcome
        ? deps.welcome.store.stats(at.getTime()).catch(() => null)
        : Promise.resolve(null),
    ]);
    return c.json({
      freeBudget: { period, capMicro, resetsAt, ...budget },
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
        lowUsd: config.billing.upstreamLowUsd,
        stopUsd: config.billing.upstreamStopUsd,
      },
      paidKey: PAID_KEY,
      billingLive: config.billing.live,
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
          await store.charge(period, toMicro(result.usage?.cost ?? 0.05));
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
          if (controller.signal.aborted) return;
          const message = isSpendingLimit(error)
            ? "The paid OpenRouter key (OPENROUTER_PAID_KEY) is out of credit or at its limit. Top up OpenRouter, or raise the key's limit."
            : failureMessage(error, "The admin chat couldn't answer");
          await send({ type: "error", message });
        }
      });
    },
  );

  // Feedback that can earn credits (reward-feedback.ts). The sender sends and reads their own;
  // staff read everyone's and award credits, a ledger grant spent on paid AI (OPENROUTER_PAID_KEY).
  const creditsToMicro = (credits: number) =>
    Math.round((credits / config.billing.creditsPerUsd) * 1_000_000);
  const microToCredits = (micro: number | null) =>
    micro === null
      ? null
      : Math.round((micro / 1_000_000) * config.billing.creditsPerUsd);
  const rewardView = ({
    uid: _uid,
    awardedMicro,
    ...rest
  }: RewardFeedback) => ({
    ...rest,
    awardedCredits: microToCredits(awardedMicro),
  });

  app.post(
    "/free/reward-feedback",
    bodyLimit({ maxSize: 32 * 1024 }),
    async (c) => {
      if (!deps.rewardFeedback)
        return c.json(
          { error: "Feedback rewards aren't set up on the Worker." },
          503,
        );
      const input = (await c.req.json().catch(() => null)) as {
        topic?: unknown;
        message?: unknown;
        page?: unknown;
      } | null;
      const topic = REWARD_TOPICS.find((t) => t === input?.topic) as
        | RewardTopic
        | undefined;
      const message =
        typeof input?.message === "string" ? input.message.trim() : "";
      const page =
        typeof input?.page === "string" &&
        /^\/[\w\-/.]{0,200}$/.test(input.page)
          ? input.page
          : null;
      if (!topic) return c.json({ error: "Unknown feedback topic." }, 400);
      if (!message) return c.json({ error: "Write your feedback first." }, 400);
      if (message.length > REWARD_LIMITS.message)
        return c.json(
          { error: `Keep it under ${REWARD_LIMITS.message} characters.` },
          400,
        );
      const saved = await deps.rewardFeedback.submit({
        uid: c.get("uid"),
        topic,
        message,
        page,
        now: now().getTime(),
      });
      if (!saved)
        return c.json(
          {
            error: `You've sent ${REWARD_LIMITS.perAccountPerDay} messages today. Send more tomorrow.`,
            code: "limit",
          },
          429,
        );
      return c.json({ ok: true, feedback: rewardView(saved) });
    },
  );

  app.get("/free/reward-feedback", async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.rewardFeedback) return c.json({ enabled: false, items: [] });
    return c.json({
      enabled: true,
      items: (await deps.rewardFeedback.mine(c.get("uid"))).map(rewardView),
    });
  });

  app.get("/free/admin/reward-feedback", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.rewardFeedback || !deps.ledger)
      return c.json({ enabled: false, items: [] });
    const status = c.req.query("status");
    const items = await deps.rewardFeedback.list(
      status === "new" || status === "awarded" || status === "declined"
        ? { status }
        : {},
    );
    return c.json({
      enabled: true,
      defaultCredits: 500,
      maxCredits: REWARD_LIMITS.maxAwardCredits,
      items: items.map((item) => ({
        ...item,
        awardedCredits: microToCredits(item.awardedMicro),
      })),
    });
  });

  app.post(
    "/free/admin/reward-feedback/award",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      const refused = freshStaffOnly(c);
      if (refused) return refused;
      if (!deps.rewardFeedback || !deps.ledger)
        return c.json({ error: "Credits aren't set up on the Worker." }, 503);
      const input = (await c.req.json().catch(() => null)) as {
        id?: unknown;
        credits?: unknown;
      } | null;
      const id = typeof input?.id === "string" ? input.id : "";
      const credits = typeof input?.credits === "number" ? input.credits : NaN;
      if (!id) return c.json({ error: "Which feedback?" }, 400);
      if (
        !Number.isInteger(credits) ||
        credits < 1 ||
        credits > REWARD_LIMITS.maxAwardCredits
      ) {
        return c.json(
          {
            error: `Award a whole number of credits from 1 to ${REWARD_LIMITS.maxAwardCredits}.`,
          },
          400,
        );
      }
      const result = await deps.rewardFeedback.award({
        id,
        amountMicro: creditsToMicro(credits),
        by: c.get("uid"),
        now: now().getTime(),
        ledger: deps.ledger,
      });
      if (!result.ok) {
        return result.reason === "not_found"
          ? c.json(
              {
                error: "That feedback isn't there any more.",
                code: "not_found",
              },
              404,
            )
          : c.json(
              {
                error: "This feedback has already been awarded.",
                code: "already_awarded",
              },
              409,
            );
      }
      const { feedback } = result;
      return c.json({
        ok: true,
        credits,
        feedback: {
          ...feedback,
          awardedCredits: microToCredits(feedback.awardedMicro),
        },
      });
    },
  );

  app.post(
    "/free/admin/reward-feedback/decide",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      const refused = staffOnly(c);
      if (refused) return refused;
      if (!deps.rewardFeedback)
        return c.json(
          { error: "Feedback rewards aren't set up on the Worker." },
          503,
        );
      const input = (await c.req.json().catch(() => null)) as {
        id?: unknown;
        status?: unknown;
      } | null;
      const id = typeof input?.id === "string" ? input.id : "";
      const status =
        input?.status === "declined" || input?.status === "new"
          ? input.status
          : null;
      if (!id || !status)
        return c.json(
          { error: "Say which feedback, and declined or new." },
          400,
        );
      const feedback = await deps.rewardFeedback.decide(
        id,
        status,
        c.get("uid"),
        now().getTime(),
      );
      if (!feedback)
        return c.json(
          { error: "That feedback isn't there any more.", code: "not_found" },
          404,
        );
      return c.json({
        ok: true,
        feedback: {
          ...feedback,
          awardedCredits: microToCredits(feedback.awardedMicro),
        },
      });
    },
  );

  // The publish-time check (decision 7): a low-cost model reads a tool before it's published. Paid
  // from the free budget, not the user's allowance; when the budget is spent it says "unchecked"
  // and the app publishes anyway. Past the account's daily limit it answers 429, which every version of
  // the app also takes as "unchecked".
  app.post("/free/moderate", bodyLimit({ maxSize: 64 * 1024 }), async (c) => {
    const input = (await c.req.json().catch(() => null)) as {
      title?: unknown;
      description?: unknown;
      text?: unknown;
    } | null;
    if (!input || typeof input.title !== "string")
      return c.json(
        { error: "Send the tool's title, description and text." },
        400,
      );
    const { period, capMicro } = budgetPeriod(config, now());
    if (!(await store.hasBudget(period, capMicro)))
      return c.json({ verdict: "unchecked", reason: "" });
    const allowed = await deps.moderationUses?.take({
      id: newId(),
      uid: c.get("uid"),
      now: now().getTime(),
      perDay: config.moderationsPerDay,
    });
    if (!allowed)
      return c.json(
        {
          error: "You've checked a lot of tools today. Try again tomorrow.",
          code: "moderation_limit",
        },
        429,
      );
    try {
      // Publishing waits for this with no way to cancel, and carries on unchecked without it: one quick try more.
      const result = await completeUnlessRefused(
        deps.chat,
        {
          model: config.moderation.model,
          effort: config.moderation.effort,
          maxTokens: SHORT_ANSWER_TOKENS,
          messages: moderationPrompt({
            title: input.title.slice(0, MODERATION_LIMITS.title),
            description: String(input.description ?? "").slice(
              0,
              MODERATION_LIMITS.description,
            ),
            text: String(input.text ?? "").slice(0, MODERATION_LIMITS.text),
          }),
        },
        { policy: "once" },
      );
      await store.charge(period, toMicro(result.usage?.cost ?? 0.001));
      return c.json({
        ...parseVerdict(result.text),
        model: config.moderation.model,
      });
    } catch {
      return c.json({ verdict: "unchecked", reason: "" });
    }
  });

  // A drawing of a tool someone built, in the site's own style (picture.ts). It is part of what the tool cost: a
  // tool built with credits pays for it in credits, anything else is the owners', inside its own monthly cap.
  // "none" is a normal answer: the card keeps the drawing of its category.
  app.post("/free/picture", bodyLimit({ maxSize: 420 * 1024 }), async (c) => {
    c.header("Cache-Control", "no-store");
    const limits = config.pictures;
    if (!deps.pictures || limits.monthlyUsd <= 0)
      return c.json({ status: "none", reason: "off" });
    if (!(await appChecked(c)))
      return c.json({ status: "none", reason: "app_check" }, 403);
    const request = pictureRequest(await c.req.json().catch(() => null));
    if (!request) return c.json({ error: "Send the tool's title." }, 400);
    // Kept going if the app leaves, so the drawing is always settled (never a hold left open).
    return keepAlive(drawPicture(c, deps.pictures, request));
  });

  async function drawPicture(
    c: Context<Env>,
    pictures: NonNullable<FreeAppDeps["pictures"]>,
    request: PictureRequest,
  ): Promise<Response> {
    const limits = config.pictures;
    /** Whoever pays for the drawing pays for the check and the choice before it. */
    const make = (paid: boolean) =>
      makePicture(request, {
        chat: (paid && deps.paidChat) || deps.chat,
        text: config.moderation,
        draw: (prompt) => pictures.draw(prompt, paid),
      });
    const none = (drawn: { blocked?: boolean; step?: PictureStep }) =>
      c.json({
        status: "none",
        reason: drawn.blocked ? "blocked" : "failed",
        ...(drawn.step ? { step: drawn.step } : {}),
      });
    const uid = c.get("uid");
    const id = crypto.randomUUID();
    // Who paid for the build is read from its own record, never taken from the app.
    const run =
      request.run && deps.ledger && billingFor(uid)
        ? await store.runResult(uid, request.run)
        : null;
    const build = chargedBuild(run);
    const holdId = build && `${PICTURE_HOLD_PREFIX}${build.ref}`;
    const before = holdId ? await deps.ledger!.holdState(holdId) : null;
    // One picture a build: never charged twice. One that failed, or never reached the app (the tab was
    // closed), is drawn again at the owners' cost.
    if (before === "open") return c.json({ status: "none", reason: "limit" });
    if (build && holdId && before === null && deps.ledger) {
      const at = now().getTime();
      if (
        (await deps.ledger.countHolds(
          uid,
          PICTURE_HOLD_PREFIX,
          at - 24 * 60 * 60 * 1000,
        )) >= limits.paidPerDay
      )
        return c.json({ status: "none", reason: "limit" });
      const paid = await deps.ledger
        .hold({
          id: holdId,
          uid,
          amountMicro: toMicro(limits.reserveUsd),
          now: at,
        })
        // Asked twice at once: the other one has it.
        .catch(() => ({ ok: false }));
      if (!paid.ok) return c.json({ status: "none", reason: "credits" });
      const drawn = await make(true);
      // Charged only for a picture they get, and only what OpenRouter says it cost.
      const settled = await deps.ledger.settle({
        id: holdId,
        costMicro: drawn.ok ? toMicro(drawn.costUsd ?? 0) : 0,
        ok: drawn.ok,
        now: now().getTime(),
        late: true,
      });
      if (!drawn.ok) return none(drawn);
      // What the build cost in all, for the app's one cost line.
      const chargedMicro = build.chargedMicro + (settled?.chargedMicro ?? 0);
      const balance = await deps.ledger.balance(uid).catch(() => null);
      const credits = (micro: number) =>
        Math.round((micro / 1_000_000) * config.billing.creditsPerUsd);
      return c.json({
        status: "drawn",
        image: drawn.image,
        cost: {
          paid: true,
          credits: credits(chargedMicro),
          chargedMicro,
          ...(balance
            ? { balanceCredits: credits(Math.max(0, balance.availableMicro)) }
            : {}),
          ref: build.ref,
        } satisfies RunCost,
      });
    }
    const held = await pictures.uses.begin({
      id,
      uid,
      now: now(),
      reserveMicro: toMicro(limits.reserveUsd),
      monthlyMicro: toMicro(limits.monthlyUsd),
      perDay: deps.staff?.includes(uid) ? limits.staffPerDay : limits.perDay,
    });
    if (!held) return c.json({ status: "none", reason: "limit" });
    const drawn = await make(false);
    if (drawn.costUsd !== undefined)
      await pictures.uses.settle(id, toMicro(drawn.costUsd));
    if (!drawn.ok) return none(drawn);
    return c.json({ status: "drawn", image: drawn.image });
  }

  // Completion codes for shared routines (decision 8): see codes.ts.
  // Song Studio stems (stems.ts): what the next song costs, a ticket to the separation service, and
  // the service's report. The song itself goes from the app straight to that service.
  const stemsWords = (limits: StemsLimits, code: string): string => {
    switch (code) {
      case "stems_sign_in":
        return `You've used today's ${limits.visitorDaily} free separations without an account. Sign in for ${limits.accountDaily} a day, or try again tomorrow.`;
      case "stems_daily":
        return `You've used today's ${limits.accountDaily} free separations. Try again tomorrow.`;
      case "stems_all":
        return "Free separations are used up for today. Try again tomorrow.";
      default:
        return "Separating isn't available right now.";
    }
  };
  const visitorKeys = async (
    c: Context<Env>,
    secret: string,
    device: string,
  ) => ({
    device: await stemsHash(secret, "device", device),
    network: await stemsHash(
      secret,
      "network",
      networkOf(c.req.header("cf-connecting-ip") ?? ""),
    ),
  });

  app.post(
    "/free/stems/status",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      if (!deps.stems)
        return c.json(
          { error: "Separating a song isn't set up yet.", code: "unavailable" },
          404,
        );
      const { secret, uses, limits } = deps.stems;
      const input = (await c.req.json().catch(() => null)) as {
        device?: unknown;
      } | null;
      const uid = c.get("uid");
      const at = now().getTime();
      let quote: StemsQuote;
      if (uid) quote = await uses.accountQuote(uid, at, limits);
      else {
        const device = deviceOf(input?.device);
        if (!device)
          return c.json(
            { error: "Reload the page and try again.", code: "stems_device" },
            400,
          );
        const keys = await visitorKeys(c, secret, device);
        quote = await uses.visitorQuote(keys.device, keys.network, at, limits);
      }
      if (quote.pay === "none")
        return c.json({ ...quote, error: stemsWords(limits, quote.code) });
      return c.json(quote);
    },
  );

  app.post(
    "/free/stems/ticket",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      if (!deps.stems)
        return c.json(
          { error: "Separating a song isn't set up yet.", code: "unavailable" },
          404,
        );
      if (!(await appChecked(c)))
        return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
      const { url, secret, uses, limits } = deps.stems;
      const input = (await c.req.json().catch(() => null)) as {
        device?: unknown;
      } | null;
      // An app from before 21 December may also send what it agreed to pay: nothing is charged now.
      const refuse = (code: string) =>
        c.json({ error: stemsWords(limits, code), code }, 429);
      const at = now().getTime();
      const nonce = newId();
      const ticket = async () =>
        c.json({ url, pay: "free", ...(await stemsToken(secret, at, nonce)) });
      const uid = c.get("uid");

      if (!uid) {
        const device = deviceOf(input?.device);
        if (!device)
          return c.json(
            { error: "Reload the page and try again.", code: "stems_device" },
            400,
          );
        const keys = await visitorKeys(c, secret, device);
        const took = await uses.takeVisitor(
          nonce,
          keys.device,
          keys.network,
          at,
          limits,
        );
        return took === "ok" ? ticket() : refuse(took);
      }
      const took = await uses.takeAccount(nonce, uid, at, limits);
      return took === "ok" ? ticket() : refuse(took);
    },
  );

  // The separation service's report on one ticket (services/stems/app.py), signed with the shared
  // secret. Not under /free: no account, no browser. A try comes back on "failed". Repeats change nothing.
  app.post("/stems/settle", bodyLimit({ maxSize: 1024 }), async (c) => {
    if (!deps.stems) return c.json({ error: "not set up" }, 404);
    const body = await c.req.text();
    const signature = c.req.header("x-stems-signature") ?? "";
    if (!(await reportSignatureOk(deps.stems.secret, body, signature)))
      return c.json({ error: "bad signature" }, 401);
    const input = (() => {
      try {
        return JSON.parse(body) as {
          nonce?: unknown;
          ok?: unknown;
          at?: unknown;
        };
      } catch {
        return null;
      }
    })();
    const at = now().getTime();
    if (
      !input ||
      typeof input.nonce !== "string" ||
      typeof input.ok !== "boolean" ||
      typeof input.at !== "number" ||
      Math.abs(at / 1000 - input.at) > 600
    )
      return c.json({ error: "bad report" }, 400);
    const row = await deps.stems.uses.report(input.nonce, input.ok);
    if (!row) return c.json({ error: "unknown ticket" }, 404);
    // A song paid for before 21 December 2026 still has its credit held: it goes back, since nothing is
    // charged now.
    if (row.kind === "paid" && deps.ledger)
      await deps.ledger.settle({
        id: `${STEMS_HOLD_PREFIX}${input.nonce}`,
        costMicro: 0,
        ok: false,
        now: at,
        late: true,
      });
    return c.json({ settled: row.first });
  });

  // Song Studio notes (notes.ts): whether the service writes the next song, a ticket to it, and its report.
  // Free for everyone, signed in or not, up to the month's budget; a refusal means the usual way, said plainly.
  const notesWords = (perDay: number, code: string): string => {
    switch (code) {
      case "notes_monthly":
        return "Writing each instrument apart is used up for everyone this month.";
      case "notes_daily_all":
        return "Writing each instrument apart is used up for today. Try again tomorrow.";
      case "notes_daily":
      case "notes_network":
        return `Each instrument can be written apart for ${perDay} songs a day. Try again tomorrow.`;
      default:
        return "Writing each instrument apart isn't available right now.";
    }
  };
  /** Who asks for notes: the account, or this browser and its network (keyed hashes); null without either. */
  const notesWho = async (
    c: Context<Env>,
    secret: string,
    input: { device?: unknown } | null,
  ): Promise<NotesWho | null> => {
    const uid = c.get("uid");
    if (uid) return { uid };
    const device = deviceOf(input?.device);
    if (!device) return null;
    return {
      device: await notesHash(secret, "device", device),
      network: await notesHash(
        secret,
        "network",
        networkOf(c.req.header("cf-connecting-ip") ?? ""),
      ),
    };
  };

  app.post(
    "/free/notes/status",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      if (!deps.notes || deps.notes.limits.monthly <= 0)
        return c.json({ offered: false, code: "unavailable" }, 404);
      const { secret, uses, limits } = deps.notes;
      const input = (await c.req.json().catch(() => null)) as {
        device?: unknown;
      } | null;
      const who = await notesWho(c, secret, input);
      if (!who)
        return c.json(
          { error: "Reload the page and try again.", code: "notes_device" },
          400,
        );
      const code = await uses.refusal(who, now().getTime(), limits);
      return code
        ? c.json({
            offered: false,
            code,
            error: notesWords(limits.perDay, code),
          })
        : c.json({ offered: true });
    },
  );

  app.post(
    "/free/notes/ticket",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      if (!deps.notes || deps.notes.limits.monthly <= 0)
        return c.json(
          { error: notesWords(0, "unavailable"), code: "unavailable" },
          404,
        );
      if (!(await appChecked(c)))
        return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
      const { url, secret, uses, limits } = deps.notes;
      const input = (await c.req.json().catch(() => null)) as {
        device?: unknown;
      } | null;
      const who = await notesWho(c, secret, input);
      if (!who)
        return c.json(
          { error: "Reload the page and try again.", code: "notes_device" },
          400,
        );
      const at = now().getTime();
      const nonce = newId();
      const took = await uses.take(nonce, who, at, limits);
      if (took !== "ok")
        return c.json(
          { error: notesWords(limits.perDay, took), code: took },
          429,
        );
      return c.json({ url, ...(await notesToken(secret, at, nonce)) });
    },
  );

  // The transcription service's report on one ticket (services/transcription/app.py), signed with the notes key.
  // Not under /free: no account, no browser. Kept for the record; every ticket counts against the budget.
  app.post("/notes/settle", bodyLimit({ maxSize: 1024 }), async (c) => {
    if (!deps.notes) return c.json({ error: "not set up" }, 404);
    const body = await c.req.text();
    const signature = c.req.header("x-notes-signature") ?? "";
    if (!(await notesReportOk(deps.notes.secret, body, signature)))
      return c.json({ error: "bad signature" }, 401);
    const input = (() => {
      try {
        return JSON.parse(body) as {
          nonce?: unknown;
          ok?: unknown;
          at?: unknown;
        };
      } catch {
        return null;
      }
    })();
    if (
      !input ||
      typeof input.nonce !== "string" ||
      typeof input.ok !== "boolean" ||
      typeof input.at !== "number" ||
      Math.abs(now().getTime() / 1000 - input.at) > 600
    )
      return c.json({ error: "bad report" }, 400);
    if (!(await deps.notes.uses.report(input.nonce, input.ok)))
      return c.json({ error: "unknown ticket" }, 404);
    return c.json({ settled: true });
  });

  const codesReady = (c: Context<Env>) =>
    deps.codeSecret
      ? null
      : c.json(
          { error: "Completion codes aren't set up.", code: "not_configured" },
          503,
        );

  app.post(
    "/free/practice/start",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      const off = codesReady(c);
      if (off) return off;
      const input = (await c.req.json().catch(() => null)) as {
        shareId?: unknown;
      } | null;
      const shareId =
        typeof input?.shareId === "string" ? input.shareId.slice(0, 100) : "";
      if (!shareId) return c.json({ error: "Which shared routine?" }, 400);
      const token: StartToken = {
        v: 1,
        kind: "start",
        uid: c.get("uid"),
        shareId,
        at: now().getTime(),
      };
      return c.json({ token: await sign(deps.codeSecret!, token) });
    },
  );

  app.post(
    "/free/practice/finish",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      const off = codesReady(c);
      if (off) return off;
      const input = (await c.req.json().catch(() => null)) as {
        token?: unknown;
        seconds?: unknown;
        title?: unknown;
        results?: unknown;
      } | null;
      const start =
        typeof input?.token === "string"
          ? await open<StartToken>(deps.codeSecret!, input.token, "start")
          : null;
      const at = now().getTime();
      if (
        !start ||
        start.uid !== c.get("uid") ||
        at - start.at > MAX_SESSION_MS
      )
        return c.json(
          {
            error:
              "This practice session can't be certified. Start the routine again.",
          },
          400,
        );
      // Scores are what each tool reported on the student's device: signed so they can't be edited later, not checked.
      const results = cleanScores(input?.results);
      const code = {
        uid: start.uid,
        shareId: start.shareId,
        title: String(input?.title ?? "").slice(0, 80),
        seconds: creditedSeconds(Number(input?.seconds) || 0, start.at, at),
        at,
        ...(results.length ? { results } : {}),
      };
      return c.json({
        code: await signCode(deps.codeSecret!, code),
        seconds: code.seconds,
      });
    },
  );

  app.post(
    "/free/practice/verify",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      const off = codesReady(c);
      if (off) return off;
      const input = (await c.req.json().catch(() => null)) as {
        code?: unknown;
      } | null;
      const code =
        typeof input?.code === "string"
          ? await openCode(deps.codeSecret!, input.code)
          : null;
      if (!code) return c.json({ valid: false });
      return c.json({
        valid: true,
        shareId: code.shareId,
        uid: code.uid,
        title: code.title,
        seconds: code.seconds,
        at: code.at,
        ...(code.results ? { results: code.results } : {}),
      });
    },
  );

  // Stripe tells us about payments here (outside /free/*: no sign-in, it's verified by signature).
  // Each event is applied once: purchases by payment intent, refunds by refund event.
  /**
   * Stripe's webhook (security audit, 1 December). Each verified event is handled once and recorded.
   * Changes to one payment happen one at a time; a refund or dispute that arrives before its
   * purchase is answered "retry later" so Stripe sends it again. Credit that can't be taken back
   * because it was spent is recorded as a shortfall to reconcile.
   */
  // Read before any sign-in, so the body is capped (security audit, 9 December 2026); Stripe's events
  // are a few kilobytes.
  app.post(
    "/stripe/webhook",
    bodyLimit({ maxSize: WEBHOOK_BODY_BYTES }),
    async (c) => {
      if (!deps.ledger || !deps.payments || !deps.stripe?.webhookSecret)
        return c.json({ error: "Billing isn't set up." }, 503);
      const ledger = deps.ledger;
      const payments = deps.payments;
      const payload = await c.req.text();
      const ok = await verifyStripeSignature(
        payload,
        c.req.header("stripe-signature"),
        deps.stripe.webhookSecret,
        Math.floor(now().getTime() / 1000),
      );
      if (!ok) return c.json({ error: "Bad signature." }, 400);
      const event = JSON.parse(payload) as {
        id: string;
        type: string;
        data: { object: Record<string, unknown> };
      };
      if (await payments.processed(event.id))
        return c.json({ received: true, duplicate: true });
      const object = event.data.object;
      const at = now().getTime();
      const pi = object.payment_intent ? String(object.payment_intent) : null;
      const done = async (note?: string) => {
        await payments.markProcessed(
          { id: event.id, type: event.type, paymentIntent: pi, note },
          at,
        );
        return c.json({ received: true });
      };
      const retry = (why: string) => c.json({ error: why, retry: true }, 503);
      if (pi && !(await payments.lock(pi, at)))
        return retry("Another change to this payment is in progress.");
      try {
        if (
          (event.type === "checkout.session.completed" ||
            event.type === "checkout.session.async_payment_succeeded") &&
          object.payment_status === "paid"
        ) {
          const checkout = await payments.checkout(String(object.id));
          if (!checkout)
            return await done("No matching checkout; no credit added.");
          const metadata = object.metadata as
            | Record<string, unknown>
            | null
            | undefined;
          const paidTotal = Number(object.amount_total);
          const packPrice =
            metadata?.[PACK_PRICE_IS_TOTAL] === "true"
              ? paidTotal
              : Number(object.amount_subtotal ?? object.amount_total);
          if (
            packPrice !== checkout.priceCents ||
            String(object.currency ?? "").toLowerCase() !== checkout.currency
          ) {
            return await done(
              `Checkout reported ${packPrice} ${String(object.currency)}, expected ${checkout.priceCents} ${checkout.currency}; no credit added.`,
            );
          }
          const ref = pi ?? checkout.id;
          await ledger.credit({
            uid: checkout.uid,
            kind: "purchase",
            amountMicro: checkout.creditMicro,
            ref,
            note: `${checkout.pack} pack, ${(packPrice / 100).toFixed(2)} ${checkout.currency.toUpperCase()}`,
            now: at,
          });
          await payments.markPaid(checkout.id, ref, at);
          return await done();
        }
        if (
          event.type === "charge.refunded" ||
          event.type === "charge.dispute.created"
        ) {
          if (!pi) return await done("No payment on this event.");
          const purchase = await ledger.purchase(pi);
          if (!purchase)
            return retry("The purchase for this payment isn't recorded yet.");
          const checkout = await payments.checkoutForPayment(pi);
          const dispute = event.type === "charge.dispute.created";
          // A refund carries the cumulative refunded amount; a dispute, the amount disputed.
          const paidCents = dispute
            ? (checkout?.priceCents ?? Number(object.amount))
            : Number(object.amount);
          const backCents = dispute
            ? Number(object.amount)
            : Number(object.amount_refunded);
          if (!(paidCents > 0 && backCents > 0))
            return await done("Nothing refunded.");
          // One dispute a payment: told again, it has nothing more to take. Only what it couldn't take is
          // written up again, in case the first try stopped before that.
          const disputed = dispute
            ? await ledger.refundEntry(`${pi}:dispute`)
            : null;
          if (disputed && (await ledger.refundEntry(`${pi}:dispute-won`)))
            return await done();
          const disputeTook = -(disputed?.amountMicro ?? 0);
          const already = (await ledger.refundedFor(pi)) - disputeTook;
          const back = refundCredit(
            purchase.amountMicro,
            paidCents,
            Math.min(backCents, paidCents),
          );
          // A dispute comes on top of what was refunded before it, up to the whole purchase.
          const owed = dispute
            ? Math.min(purchase.amountMicro - already, back)
            : back - already;
          const closeRequests = () =>
            ledger.closeRefundRequests({
              uid: purchase.uid,
              paymentIntent: pi,
              cents: backCents,
              leeway: Math.ceil(purchase.amountMicro / paidCents),
              now: at,
            });
          if (owed <= 0) {
            if (!dispute) await closeRequests();
            return await done();
          }
          // A refund request already took this credit off the balance to be refunded by hand
          // (ledger.requestRefund), under a ref refundedFor() doesn't count. This is that refund
          // arriving: put the set-aside credit back first, so it is what gets taken below, under the
          // payment's ref. Without this the credit was taken a second time, from granted credit or
          // another purchase, or written up as a shortfall. Paid credit both ways (a positive refund).
          if (!dispute) {
            const setAside = Math.min(
              owed,
              await ledger.setAsideMicro(purchase.uid),
            );
            if (setAside > 0)
              await ledger.credit({
                uid: purchase.uid,
                kind: "refund",
                amountMicro: setAside,
                ref: `refund-request:matched:${pi}:${backCents}`,
                note: "Set-aside credit matched to its card refund",
                now: at,
              });
          }
          const { availableMicro } = await ledger.balance(purchase.uid);
          const take = disputed ? disputeTook : Math.min(owed, availableMicro);
          const ref = dispute ? `${pi}:dispute` : `${pi}:${backCents}`;
          const what = dispute
            ? "Dispute"
            : `Refund of ${(backCents / 100).toFixed(2)}`;
          if (take > 0 && !disputed) {
            const taken = await ledger.credit({
              uid: purchase.uid,
              kind: "refund",
              amountMicro: -take,
              ref,
              note: `${what}${take < owed ? " (credit partly used)" : ""}`,
              now: at,
            });
            // A paid hold landed after the balance was read: try again rather than record nothing
            // (bug hunt M). A duplicate means this refund is already taken; carry on.
            if (!taken.ok && taken.reason === "insufficient")
              return retry(
                "The balance changed while taking back refunded credit.",
              );
          }
          if (take < owed)
            await payments.recordShortfall(
              {
                ...(dispute ? { id: ref } : {}),
                uid: purchase.uid,
                paymentIntent: pi,
                amountMicro: owed - take,
                reason: `${what}: credit already spent`,
              },
              at,
            );
          if (!dispute) await closeRequests();
          return await done();
        }
        // A refund that was made and then couldn't reach the card: the money came back to Stripe, so a person
        // has to send it another way and close the request. The credit stays off. (Older Stripe API versions send the second name.)
        if (
          (event.type === "refund.failed" ||
            event.type === "charge.refund.updated") &&
          object.status === "failed" &&
          pi
        ) {
          const purchase = await ledger.purchase(pi);
          const cents = Number(object.amount);
          // Only while its credit is off the balance: a refund Stripe refused at once was put back.
          if (!purchase || !(cents > 0) || (await ledger.refundedFor(pi)) <= 0)
            return await done("No credit taken for this refund.");
          const checkout = await payments.checkoutForPayment(pi);
          await ledger.requestRefundCheck({
            uid: purchase.uid,
            paymentIntent: pi,
            closesAtCents: null,
            key: String(object.id),
            amountMicro: refundCredit(
              purchase.amountMicro,
              checkout?.priceCents ?? cents,
              cents,
            ),
            reason: `Stripe couldn't deliver the refund of ${(cents / 100).toFixed(2)} on ${pi}: send it another way`,
            now: at,
          });
          return await done();
        }
        if (
          event.type === "charge.dispute.closed" &&
          // "warning_closed": the bank only asked about the charge and took no money.
          (object.status === "won" || object.status === "warning_closed") &&
          pi
        ) {
          // The dispute was decided for us, or never became one: give back the credit it took. A positive refund under the
          // payment's "pi:" prefix, like the ":undo" entries, so refundedFor() nets the dispute to zero
          // and a later refund (dashboard or in-app) can take this credit back.
          const taken = await ledger.refundEntry(`${pi}:dispute`);
          if (taken)
            await ledger.credit({
              uid: taken.uid,
              kind: "refund",
              amountMicro: -taken.amountMicro,
              ref: `${pi}:dispute-won`,
              note:
                object.status === "won"
                  ? "Dispute won; credit restored"
                  : "Inquiry closed; credit restored",
              now: at,
            });
          // What it couldn't take back, because it was spent, isn't owed any more either.
          await payments.clearDisputeShortfall(pi, at);
          return await done();
        }
        return await done("Not handled.");
      } finally {
        if (pi) await payments.unlock(pi);
      }
    },
  );

  return app;
}
