import type { PictureLimits } from "./pictures/picture";
import type { PoolLimits } from "./build-pool/store";
import type { NotesLimits } from "./song-studio/notes";
import type { StemsLimits } from "./song-studio/stems";
import { EFFORTS, type Effort, type FreeTier } from "@practice-lab/protocol";
import type { Limits } from "./ai/store";
import { parsePacks, type CreditPack } from "./credits/stripe";

/** The settings from wrangler.toml [vars] and settings.ts, read into numbers and lists. */
export interface FreeConfig {
  limits: Limits;
  /** Which model each free build uses, in order; `limits.builds` is their total. */
  tiers: FreeTier[];
  /** The model, effort and number of free requests for everything else (lesson notes, the planner). */
  assists: FreeTier;
  /** Monthly cap in US dollars after the launch period. */
  monthlyCapUsd: number;
  /** A higher cap for the launch period, which runs until the end of `launchEnds` (UTC, YYYY-MM-DD). */
  launchCapUsd: number;
  launchEnds: string;
  /** Held from the budget while a run is in progress; the real cost is charged when it ends. */
  reserveUsd: number;
  /** The same for a lesson-notes or planner request, which costs far less. */
  assistReserveUsd: number;
  /**
   * Asked once when a build's own model keeps failing with provider errors (BUILD_FALLBACK_MODEL;
   * Claude Sonnet 5.5 when unset, "none" to turn it off).
   */
  buildFallbackModel?: string;
  /** The monthly pool of free builds on Anthropic's own API (build-pool/). Off without a renewal day. */
  pool: {
    live: boolean;
    /** The day of the month the credits come back, 1 to 31; 0 when not set. */
    renewsDay: number;
    limits: PoolLimits;
    tier: FreeTier;
  };
  /** The low-cost model for the publish-time check, as model:effort (MODERATION_MODEL). */
  moderation: { model: string; effort: FreeTier["effort"] };
  /** Publish-time checks one account may ask for in 24 hours (MODERATIONS_PER_DAY). */
  moderationsPerDay: number;
  firebaseProjectId: string;
  appOrigins: string[];
  /** Paid credits (phase 19). Off unless BILLING_LIVE is "true" and Stripe secrets are set. */
  billing: {
    live: boolean;
    packs: CreditPack[];
    /**
     * How credits are shown: 1 credit for each cent a pack costs, so a $5 pack is 500 credits and the
     * ledger's model cost (millionths of a dollar) is never shown as money. From the first pack.
     */
    creditsPerUsd: number;
    /** Held from a paid request's credit while it runs; it's charged its real cost, at most this. */
    holdUsd: number;
    /** A paid tool build or fix holds up to this much (PAID_BUILD_HOLD_USD, $2), or the buyer's available credit if less, but at least `holdUsd`. */
    buildHoldUsd: number;
    /** Our free budget finishes a build whose credits run out (FINISH_FREE). */
    finishFree: boolean;
    /** Stripe Tax on checkout (STRIPE_TAX="true"); needs Stripe Tax turned on in the dashboard. */
    automaticTax: boolean;
    /** Countries packs are sold in (SELL_COUNTRIES, two-letter codes); empty or missing sells everywhere. */
    sellCountries?: readonly string[];
    /** Paid checkout needs a Firebase App Check token too (APP_CHECK="true"; decision 15). */
    appCheck: boolean;
    /**
     * Credit charged for one hour of TURN relay in a live lesson. Cloudflare bills about $0.05 per GB
     * past 1,000 GB a month, and an hour of a relayed lesson is a few GB, so $1 is several times the cost.
     */
    turnHourUsd: number;
    /** Relay hours one account can buy per day, which bounds what one person can run up. */
    turnDailyHours: number;
    /**
     * Relay hours everyone together can buy per rolling day (TURN_SERVICE_DAILY_HOURS), so a bug or
     * many accounts at once can't run up the Cloudflare bill. Past it, calls stay direct-only.
     */
    turnServiceDailyHours: number;
    /** Models a paid request may use (PAID_MODELS); anything else falls back to the first. Defaults to the free tiers' models. */
    paidModels: string[];
    /** Output tokens one model call in a paid request may produce, which bounds a single call's cost. */
    paidMaxTokens: number;
    /** OpenRouter credit (USD) below which the admin page warns, and at which paid AI stops. */
    upstreamLowUsd: number;
    upstreamStopUsd: number;
  };
  /**
   * Page help (docs/plans/page-help-chat.md): the "?" chat, paid with credits only. One fixed model
   * chosen here, a small hold per question, and a daily limit per account.
   */
  /** Song Studio stems: free songs a day signed out, signed in, and for everyone (stems.ts). */
  stems: StemsLimits;
  /** Song Studio notes: the monthly budget in songs and the brakes (notes.ts). */
  notes: NotesLimits;
  /** The notes service takes a separated song's six parts, a model for each (NOTES_PARTS). */
  notesParts: boolean;
  /** Drawn pictures of the tools people build: the model, the monthly cap and the brakes (picture.ts). */
  pictures: PictureLimits;
  help: {
    model: string;
    effort: FreeTier["effort"];
    holdUsd: number;
    dailyMax: number;
    maxTokens: number;
  };
  /**
   * The admin chat (staff only): models the picker offers (ADMIN_CHAT_MODELS, the first is the
   * default), its effort, output tokens per answer, and a monthly spending cap in US dollars.
   */
  adminChat: {
    models: string[];
    effort: FreeTier["effort"];
    maxTokens: number;
    monthlyCapUsd: number;
  };
  /**
   * "Auto" model choice for free AI (FREE_AUTO_MODELS): the models a free lesson or planner request may
   * be given when the musician leaves the model to Auto (on since 9 December). Free builds always use
   * their FREE_TIERS model (Bryan, 11 December), whatever this says. Empty: lessons and the planner keep
   * FREE_ASSISTS and ignore Auto. Paid requests always honour Auto, choosing among PAID_MODELS (tool
   * requests only Sonnet 5.5 and Opus 5.5 of them, TOOL_AUTO_MODELS in the generator, and Opus 5.6 for a hard new tool).
   */
  freeAutoModels: string[];
}

export function readConfig(env: Record<string, unknown>): FreeConfig {
  const number = (name: string, fallback: number) => {
    const value = Number(env[name] ?? fallback);
    if (!Number.isFinite(value) || value < 0)
      throw new Error(`${name} must be a number`);
    return value;
  };
  // The budget for Song Studio's notes is counted in songs of about 1.5 cents. With a model for each part a song costs more, so
  // the same money is fewer songs, every song counted as the dear kind.
  const notesParts = String(env.NOTES_PARTS ?? "").trim() === "1";
  const notesCost = notesParts
    ? Math.max(1, number("NOTES_PARTS_COST", 12))
    : 1;
  const tiers = parseTiers(
    String(
      env.FREE_TIERS ??
        "anthropic/claude-opus-5.5:low:2,openai/gpt-6.2-sol:medium:10",
    ),
  );
  const assists = parseTiers(
    String(env.FREE_ASSISTS ?? "deepseek/deepseek-v4.1-flash:medium:10"),
  );
  if (assists.length !== 1)
    throw new Error("FREE_ASSISTS is one model:effort:count");
  const projectId = String(env.FIREBASE_PROJECT_ID ?? "");
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is required");
  const packs = parsePacks(
    String(
      env.CREDIT_PACKS ??
        "small:500:3571429,medium:1000:7142857,large:2500:17857143",
    ),
  );
  return {
    limits: {
      builds: tiers.reduce((sum, tier) => sum + tier.builds, 0),
      repairsPerBuild: number("FREE_REPAIRS_PER_BUILD", 2),
      assists: assists[0]!.builds,
      failures: number("FREE_FAILURES", 6),
    },
    tiers,
    assists: assists[0]!,
    monthlyCapUsd: number("MONTHLY_CAP_USD", 100),
    launchCapUsd: number("LAUNCH_CAP_USD", 50),
    launchEnds: String(env.LAUNCH_ENDS ?? ""),
    reserveUsd: number("RESERVE_USD", 1),
    assistReserveUsd: number("ASSIST_RESERVE_USD", 0.05),
    buildFallbackModel: buildFallback(String(env.BUILD_FALLBACK_MODEL ?? "")),
    pool: poolConfig(env, number, number("FREE_REPAIRS_PER_BUILD", 2)),
    moderation: moderationModel(
      String(env.MODERATION_MODEL ?? ""),
      assists[0]!.model,
    ),
    moderationsPerDay: number("MODERATIONS_PER_DAY", 30),
    firebaseProjectId: projectId,
    appOrigins: String(env.APP_ORIGINS ?? "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    billing: {
      live: String(env.BILLING_LIVE ?? "") === "true",
      packs,
      creditsPerUsd: packs[0]
        ? packs[0].priceCents / (packs[0].creditMicro / 1_000_000)
        : 100,
      holdUsd: number("PAID_HOLD_USD", 1),
      buildHoldUsd: number("PAID_BUILD_HOLD_USD", 2),
      finishFree: env.FINISH_FREE !== "false",
      automaticTax: String(env.STRIPE_TAX ?? "") === "true",
      sellCountries: String(env.SELL_COUNTRIES ?? "")
        .split(",")
        .map((code) => code.trim().toUpperCase())
        .filter(Boolean),
      appCheck: String(env.APP_CHECK ?? "") === "true",
      turnHourUsd: number("TURN_HOUR_USD", 1),
      turnDailyHours: number("TURN_DAILY_HOURS", 4),
      turnServiceDailyHours: number("TURN_SERVICE_DAILY_HOURS", 100),
      paidModels: String(env.PAID_MODELS ?? "")
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean)
        .concat(tiers.map((t) => t.model))
        .filter((m, i, all) => all.indexOf(m) === i),
      paidMaxTokens: number("PAID_MAX_TOKENS", 32_000),
      upstreamLowUsd: number("UPSTREAM_LOW_USD", 20),
      upstreamStopUsd: number("UPSTREAM_STOP_USD", 5),
    },
    freeAutoModels: String(env.FREE_AUTO_MODELS ?? "")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
    // Song Studio stems: each ticket is one song on the GPU service (about 2 cents, 3 at most). Free for
    // everyone, a day at a time, nothing charged (Bryan, 21 December 2026; stems.ts).
    stems: {
      visitorDaily: number("STEMS_VISITOR_PER_DAY", 2),
      accountDaily: number("STEMS_ACCOUNT_PER_DAY", 10),
      allDaily: number("STEMS_ALL_DAILY", 50),
    },
    // Song Studio notes: MuScriptor on a T4 at Modal, about a cent a song (20 December 2026: a 2-minute song
    // 36 s of GPU work, 50 s from a cold start). Free for everyone up to the month's budget (Bryan, 20 December).
    notes: {
      monthly: Math.floor(number("NOTES_MONTHLY_MAX", 2000) / notesCost),
      daily: Math.floor(number("NOTES_DAILY_MAX", 200) / notesCost),
      perDay: number("NOTES_PER_DAY", 15),
      networkDaily: number("NOTES_NETWORK_DAILY", 30),
      // A piano alone, on Dettato's machine only: its share of what a song counts as.
      piano: Math.max(1, number("NOTES_PIANO_COST", 3)) / notesCost,
      takesPiano: String(env.NOTES_PIANO ?? "").trim() === "1",
    },
    // Whether the notes service takes a separated song as its six parts, a model for each (31 December 2026). Off until
    // the service that does is deployed; the app then sends them.
    notesParts,
    pictures: {
      model:
        String(env.PICTURES_MODEL ?? "").trim() ||
        "recraft/recraft-v4-styles-vector",
      monthlyUsd: number("PICTURES_MONTHLY_USD", 0),
      perDay: number("PICTURES_PER_DAY", 5),
      staffPerDay: number("PICTURES_STAFF_PER_DAY", 60),
      paidPerDay: number("PICTURES_PAID_PER_DAY", 20),
      reserveUsd: number("PICTURES_RESERVE_USD", 0.08),
    },
    help: {
      model:
        String(env.HELP_MODEL ?? "").trim() || "anthropic/claude-haiku-5.5",
      effort: helpEffort(String(env.HELP_EFFORT ?? "low")),
      holdUsd: number("HELP_HOLD_USD", 0.0714),
      dailyMax: number("HELP_DAILY_MAX", 60),
      maxTokens: number("HELP_MAX_TOKENS", 1500),
    },
    adminChat: {
      models: listOr(
        String(env.ADMIN_CHAT_MODELS ?? ""),
        ADMIN_CHAT_DEFAULT_MODELS,
      ),
      effort: helpEffort(String(env.ADMIN_CHAT_EFFORT ?? "low")),
      maxTokens: number("ADMIN_CHAT_MAX_TOKENS", 4000),
      monthlyCapUsd: number("ADMIN_CHAT_MONTHLY_USD", 10),
    },
  };
}

/** POOL_* (settings.ts, wrangler.toml). "2:6" is a day's number, then the month's. */
function poolConfig(
  env: Record<string, unknown>,
  number: (name: string, fallback: number) => number,
  repairsPerBuild: number,
): FreeConfig["pool"] {
  const pair = (name: string, fallback: string) => {
    const text = String(env[name] ?? fallback);
    const [day, month, more] = text.split(":").map(Number);
    if (more !== undefined || !(day! >= 0) || !(month! >= 0))
      throw new Error(`${name} must be two numbers, like ${fallback}`);
    return [day!, month!] as const;
  };
  const renewsDay = number("POOL_RENEWS_DAY", 0);
  if (!Number.isInteger(renewsDay) || renewsDay > 31)
    throw new Error("POOL_RENEWS_DAY is a day of the month");
  const [personDaily, personMonthly] = pair("POOL_PERSON", "2:6");
  const [networkDaily, networkMonthly] = pair("POOL_NETWORK", "4:15");
  return {
    live: String(env.POOL_LIVE ?? "") === "true",
    renewsDay,
    limits: {
      capUsd: number("POOL_CAP_USD", 95),
      dailyUsd: number("POOL_DAILY_USD", 8),
      reserveUsd: number("POOL_RESERVE_USD", 2),
      personDaily,
      personMonthly,
      networkDaily,
      networkMonthly,
      networkUsd: number("POOL_NETWORK_USD", 10),
      repairsPerBuild,
    },
    tier: parseTiers(
      `${String(env.POOL_MODEL ?? "anthropic/claude-opus-5.5:medium")}:1`,
    )[0]!,
  };
}

/** The build fallback model: the setting, Sonnet 5.5 when unset, nothing for "none". */
export function buildFallback(value: string): string | undefined {
  const model = value.trim();
  if (model.toLowerCase() === "none") return undefined;
  return model || "anthropic/claude-sonnet-5.5";
}

/** The admin chat's models when ADMIN_CHAT_MODELS is unset: a good default first, then a cheaper and a stronger one. */
export const ADMIN_CHAT_DEFAULT_MODELS = [
  "anthropic/claude-sonnet-5.5",
  "anthropic/claude-haiku-5.5",
  "anthropic/claude-opus-5.5",
  "openai/gpt-6.2-sol",
  "google/gemini-4-carbon",
];

/** A comma-separated list, or the fallback when it's empty. */
function listOr(text: string, fallback: string[]): string[] {
  const list = text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return list.length ? [...new Set(list)] : [...fallback];
}

function helpEffort(text: string): FreeTier["effort"] {
  if (!(EFFORTS as readonly string[]).includes(text))
    throw new Error("HELP_EFFORT must be an effort level");
  return text as FreeTier["effort"];
}

/** "model:effort" (effort last, since a model id can contain a colon); the backup model, on low effort, when unset. */
export function moderationModel(
  text: string,
  fallback: string,
): { model: string; effort: FreeTier["effort"] } {
  const value = text.trim();
  if (!value) return { model: fallback, effort: "low" };
  const at = value.lastIndexOf(":");
  const effort = value.slice(at + 1);
  if (at > 0 && (effort === "low" || effort === "medium" || effort === "high"))
    return { model: value.slice(0, at), effort };
  return { model: value, effort: "low" };
}

/** "model:effort:builds,model:effort:builds", e.g. "anthropic/claude-opus-5.5:low:2,openai/gpt-6.2-sol:medium:10". */
export function parseTiers(text: string): FreeTier[] {
  const tiers = text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      // From the right, since a model id can itself contain a colon ("…:free").
      const pieces = part.split(":");
      const builds = pieces.pop();
      const effort = pieces.pop();
      const model = pieces.join(":");
      if (!model || !/^[\w.-]+\/[\w.:-]+$/.test(model))
        throw new Error(`FREE_TIERS: "${part}" needs a model id`);
      if (!EFFORTS.includes(effort as Effort))
        throw new Error(
          `FREE_TIERS: "${part}" needs an effort (${EFFORTS.join(", ")})`,
        );
      const count = Number(builds);
      if (!Number.isInteger(count) || count < 1)
        throw new Error(`FREE_TIERS: "${part}" needs a whole number of builds`);
      return { model, effort: effort as Effort, builds: count };
    });
  if (!tiers.length) throw new Error("FREE_TIERS is empty");
  return tiers;
}

/** The tier for a user's build number `index` (0 = their first); past the end, the last tier. */
export function tierFor(tiers: FreeTier[], index: number): FreeTier {
  let start = 0;
  for (const tier of tiers) {
    if (index < start + tier.builds) return tier;
    start += tier.builds;
  }
  return tiers.at(-1)!;
}

export const toMicro = (usd: number) => Math.round(usd * 1_000_000);

/**
 * The budget period a moment falls in, and its cap. Everything up to the end of the launch day
 * shares one "launch" budget; after that each UTC calendar month ("2027-01") has its own.
 */
export function budgetPeriod(
  config: FreeConfig,
  now: Date,
): { period: string; capMicro: number; resetsAt: string } {
  const day = now.toISOString().slice(0, 10);
  const nextMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  ).toISOString();
  if (config.launchEnds && day <= config.launchEnds) {
    const [y, m, d] = config.launchEnds.split("-").map(Number);
    return {
      period: "launch",
      capMicro: toMicro(config.launchCapUsd),
      resetsAt: new Date(Date.UTC(y!, m! - 1, d! + 1)).toISOString(),
    };
  }
  return {
    period: day.slice(0, 7),
    capMicro: toMicro(config.monthlyCapUsd),
    resetsAt: nextMonth,
  };
}
