import { buildSiteGuide, summarizeTemplates } from "@practice-lab/generator";
import { HELP_HIDDEN_PATHS, describeIssues } from "@practice-lab/protocol";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import type { z } from "zod";
import type { FreeAppDeps, Env, AppContext } from "./app-context";
import { REFUSALS, SIGNED_OUT, createRunEngine } from "./ai/run-engine";
import { offerRoute, accountRoutes } from "./routes/account";
import { relayRoutes } from "./routes/relay";
import { poolRoutes } from "./routes/pool";
import { buildPoolRoutes } from "./routes/build-pool";
import { billingRoutes } from "./routes/billing";
import { aiRoutes } from "./routes/ai";
import { adminRoutes } from "./routes/admin";
import { rewardFeedbackRoutes } from "./routes/reward-feedback";
import { moderateRoutes } from "./routes/moderate";
import { pictureRoutes } from "./routes/pictures";
import { songStudioRoutes } from "./routes/song-studio";
import { codeRoutes } from "./routes/codes";
import { stripeWebhookRoutes } from "./routes/stripe-webhook";

export type { FreeAppDeps } from "./app-context";
export { SMALL_BODY_BYTES, WEBHOOK_BODY_BYTES } from "./app-context";
export {
  CREDITS_SHORT,
  CostLimitError,
  PAID_UNCHARGED_LIMIT_CODE,
  RUN_DEADLINE_MS,
} from "./ai/run-engine";
export {
  NATIVE_APP_ORIGINS,
  WORKSHOP_RETURN,
  refundCredit,
} from "./routes/billing";
export { validIceServers } from "./routes/relay";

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

  /** Work that must finish even if the app goes away: Cloudflare drops a request's promises when it does. */
  function keepAlive<T>(work: Promise<T>): Promise<T> {
    deps.waitUntil?.(work.catch(() => {}));
    return work;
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

  const staffOnly = (c: Context<Env>) =>
    deps.staff?.includes(c.get("uid"))
      ? null
      : c.json({ error: "Staff only.", code: "staff_only" }, 403);

  // What touches money also needs a sign-in from the last few minutes (E2, Bryan 20 December 2026), so a
  // browser left signed in isn't enough. The admin page asks for it first (admin/fresh-sign-in.ts). A session
  // from a sign-in link (accounts/handoff.ts) never counts: its sign-in time is new although nobody signed in.
  const freshStaffOnly = (c: Context<Env>) => {
    const refused = staffOnly(c);
    if (refused) return refused;
    const { authTimeMs = 0, signInProvider } = c.get("user");
    const signedIn = Boolean(signInProvider) && signInProvider !== "custom";
    return signedIn && now().getTime() - authTimeMs <= FRESH_SIGN_IN_MS
      ? null
      : c.json(
          { error: "Sign in again to do this.", code: "sign_in_again" },
          403,
        );
  };

  const shared = { deps, config, store, now, newId, appChecked, billingFor };
  // One for the whole app: every route group reads the same one.
  const ctx: AppContext = {
    ...shared,
    ...createRunEngine(shared),
    templates,
    siteGuide,
    purchasesAreOpen,
    keepAlive,
    body,
    staffOnly,
    freshStaffOnly,
  };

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

  // The offer is public: registered before the sign-in check below.
  offerRoute(app, ctx);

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
        c.req.path === "/free/notes/again" ||
        c.req.path === "/free/notes/status" ||
        // The monthly pool builds for anyone while it lasts (Bryan, 30 December 2026). A build it doesn't take
        // gets the refusal below from its route.
        (deps.pool &&
          (c.req.path === "/free/pool" ||
            c.req.path === "/free/generate" ||
            c.req.path.startsWith("/free/run/"))))
    ) {
      c.set("uid", "");
      return next();
    }
    const user = token ? await deps.verify(token) : null;
    if (!user) return c.json(SIGNED_OUT, REFUSALS.signed_out.status);
    c.set("uid", user.uid);
    c.set("user", user);
    return next();
  });

  // In this order: Hono tries routes in the order they were registered.
  accountRoutes(app, ctx);
  relayRoutes(app, ctx);
  poolRoutes(app, ctx);
  buildPoolRoutes(app, ctx);
  billingRoutes(app, ctx);
  aiRoutes(app, ctx);
  adminRoutes(app, ctx);
  rewardFeedbackRoutes(app, ctx);
  moderateRoutes(app, ctx);
  pictureRoutes(app, ctx);
  songStudioRoutes(app, ctx);
  codeRoutes(app, ctx);
  stripeWebhookRoutes(app, ctx);

  return app;
}
