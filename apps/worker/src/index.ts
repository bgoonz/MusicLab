import { BuildCallStore } from "./ai/build-calls";
import { createAnthropicModel } from "./build-pool/anthropic";
import { PoolStore, poolPeriod } from "./build-pool/store";
import { ModerationUses } from "./community/moderation-uses";
import { NotesUses } from "./song-studio/notes";
import { StemsUses } from "./song-studio/stems";
import { drawPicture, PictureUses } from "./pictures/picture";
import { AdminReports } from "./admin/admin-reports";
import { createOpenRouterModel } from "@practice-lab/generator";
import { createFreeApp } from "./app";
import { createFeedbackApp, forgetOldSends } from "./feedback/feedback";
import { appCheckVerifier, firebaseVerifier } from "./accounts/auth";
import { firestoreLessonRooms } from "./teaching/lesson-room";
import {
  communityImage,
  isCommunityImagePath,
} from "./community/community-image";
import { budgetPeriod, readConfig, toMicro } from "./config";
import { sources } from "./ai/sources";
import { listedSources } from "./ai/template-status";
import { FreeStore, type D1Database } from "./ai/store";
import {
  BuildHost,
  handOverTo,
  type HostNamespace,
  type HostState,
  type RunHost,
} from "./ai/build-host";
import { CreditLedger } from "./credits/ledger";
import { RewardFeedbackStore } from "./feedback/reward-feedback";
import { PaymentRecords } from "./credits/payments";
import { keyRefused, upstreamCredit } from "./ai/upstream";
import { buildAdminContext, type AdminContext } from "./admin/admin-context";
import { adminDocs } from "./admin/admin-docs";
import { docsLibrary } from "./admin/docs-library";
import { deployMeta } from "./deploy-meta";
import { withSettings } from "./settings";
import { runDailyAlert, sendAlert, type SendEmail } from "./admin/alerts";
import { WelcomeEmailStore, welcomeConfig } from "./accounts/welcome-email";
import { HandoffStore, createHandoffApp, signerFrom } from "./accounts/handoff";
import {
  cloudDeps,
  createCloudApp,
  forgetDeletedAccount,
  sweepUnused,
} from "./files/cloud";

/** The admin chat's docs bundle, built once per Worker instance from the docs bundled at build time. */
let adminContext: AdminContext | undefined;

interface Env {
  DB: D1Database;
  /** OpenRouter key for free AI; give it a tight monthly limit in OpenRouter. */
  OPENROUTER_API_KEY?: string;
  /** OpenRouter key for requests paid with credits (optional; without it they use OPENROUTER_API_KEY). */
  OPENROUTER_PAID_KEY?: string;
  /** Anthropic API key for the monthly pool of free builds (docs/plans/ai-and-money/monthly-build-pool.md); used only with POOL_LIVE. */
  CLAUDE_API_KEY?: string;
  /** Optional OpenRouter management key, to read the account's remaining credit. */
  OPENROUTER_MANAGEMENT_KEY?: string;
  /** Comma-separated Firebase uids of staff (see FreeAppDeps.staff). A secret, so ids stay out of the repo. */
  STAFF_UIDS?: string;
  GITHUB_TOKEN?: string;
  TURN_KEY_ID?: string;
  TURN_KEY_API_TOKEN?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  PRACTICE_CODE_SECRET?: string;
  /** Song Studio stems: the separation service's address and the shared ticket secret. */
  STEMS_URL?: string;
  STEMS_SECRET?: string;
  /** Song Studio notes: MuScriptor's address (a var in wrangler.toml); its tickets' key comes from STEMS_SECRET. */
  NOTES_URL?: string;
  NOTES_PARTS?: string;
  NOTES_PIANO?: string;
  /** Optional Cloudflare Email Routing binding for the daily alert, with ALERT_TO and ALERT_FROM (docs/features/operations/admin-alerts.md). */
  ALERT_EMAIL?: SendEmail;
  /** Resend API key and the reply-to address for the welcome email (docs/features/app/welcome-email.md). */
  RESEND_API_KEY?: string;
  WELCOME_REPLY_TO?: string;
  /** A service-account JSON key, for sign-in links from the app (handoff.ts). Used only with SIGN_IN_HANDOFF "true". */
  SIGN_IN_HANDOFF_KEY?: string;
  /** My files sync (files/cloud.ts): the Google client's and the Dropbox app's secret, and the key that scrambles everyone's connection. */
  GOOGLE_DRIVE_CLIENT_SECRET?: string;
  DROPBOX_APP_SECRET?: string;
  CLOUD_TOKEN_KEY?: string;
  /** One Durable Object for each build that may outlive its page (ai/build-host.ts; on with BACKGROUND_BUILDS). */
  BUILD_RUNS?: HostNamespace;
  /** Set by BuildRun below, never by Cloudflare: this request runs inside a build's Durable Object. */
  RUN_HOST?: RunHost;
  [name: string]: unknown;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

/** A build's own Durable Object (ai/build-host.ts): it answers with this same Worker, told that it is the host. */
export class BuildRun extends BuildHost {
  constructor(state: HostState, env: Env) {
    super(state, {
      app: (request, host) =>
        worker.fetch(
          request,
          { ...env, RUN_HOST: host },
          { waitUntil: (work) => this.keep(work) },
        ),
      store: new FreeStore(env.DB),
      ledger: new CreditLedger(env.DB),
    });
  }
}

/** Cloudflare Workers entry point: the free-builds API (see app.ts) and feedback issues (feedback.ts). */
const worker = {
  async fetch(
    request: Request,
    bindings: Env,
    context: ExecutionContext,
  ): Promise<Response> {
    const env = withSettings(bindings);
    const { pathname } = new URL(request.url);
    // Public pictures of published community tools, for search results and link previews.
    if (isCommunityImagePath(pathname)) {
      const cache = (
        globalThis as unknown as {
          caches?: { default?: Parameters<typeof communityImage>[1]["cache"] };
        }
      ).caches?.default;
      return communityImage(request, {
        projectId: String(env.FIREBASE_PROJECT_ID ?? ""),
        ...(cache ? { cache } : {}),
        waitUntil: (promise) => context.waitUntil(promise),
      });
    }
    // Which commit is live, read by scripts/deploy.mjs before the next Worker deploy.
    if (pathname === "/deploy-meta" && request.method === "GET")
      return deployMeta(env);
    if (pathname === "/feedback" || pathname === "/feedback/pictures") {
      return createFeedbackApp({
        appOrigins: String(env.APP_ORIGINS ?? "")
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean),
        repo: String(env.FEEDBACK_REPO ?? ""),
        token: env.GITHUB_TOKEN,
        hashSecret: env.STEMS_SECRET || env.GITHUB_TOKEN,
        db: env.DB,
        ...(env.ALERT_EMAIL && env.ALERT_TO && env.ALERT_FROM
          ? {
              sendPictures: (subject, text, pictures) =>
                sendAlert(
                  env.ALERT_EMAIL!,
                  String(env.ALERT_FROM),
                  String(env.ALERT_TO),
                  subject,
                  text,
                  new Date(),
                  pictures,
                ),
            }
          : {}),
      }).fetch(request);
    }
    // Sign-in links from the app to the website (handoff.ts): off unless SIGN_IN_HANDOFF and its key are set.
    if (pathname.startsWith("/handoff/")) {
      const projectId = String(env.FIREBASE_PROJECT_ID ?? "");
      return createHandoffApp({
        enabled: env.SIGN_IN_HANDOFF === "true" && Boolean(projectId),
        signer: () => signerFrom(env.SIGN_IN_HANDOFF_KEY),
        store: new HandoffStore(env.DB),
        verify: firebaseVerifier(projectId),
        origins: String(env.APP_ORIGINS ?? "")
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean),
      }).fetch(request);
    }
    // My files sync (files/cloud.ts): off unless CLOUD_SYNC or CLOUD_SYNC_DROPBOX names the platform.
    const cloud = () =>
      cloudDeps(
        env,
        env.DB,
        firebaseVerifier(String(env.FIREBASE_PROJECT_ID ?? "")),
      );
    if (pathname.startsWith("/cloud/"))
      return createCloudApp(cloud()).fetch(request);
    // Before the credits code, which answers most accounts early: an account being deleted leaves no Drive or Dropbox key.
    if (pathname === "/free/credits/refund" && request.method === "POST")
      context.waitUntil(
        forgetDeletedAccount(request.clone(), cloud()).catch(() =>
          console.error("a deleted account's cloud connections stayed"),
        ),
      );
    if (!env.OPENROUTER_API_KEY)
      return Response.json(
        { error: "Free builds aren't set up (no OPENROUTER_API_KEY secret)." },
        { status: 503 },
      );
    const config = readConfig(env);
    const staff = String(env.STAFF_UIDS ?? "")
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);
    const store = new FreeStore(env.DB);
    const app = createFreeApp({
      config,
      store,
      ...(env.RUN_HOST
        ? { host: env.RUN_HOST }
        : env.BUILD_RUNS
          ? {
              handOver: handOverTo(
                env.BUILD_RUNS,
                String(env.BACKGROUND_BUILDS ?? ""),
                staff,
                store,
              ),
            }
          : {}),
      ledger: new CreditLedger(env.DB),
      rewardFeedback: new RewardFeedbackStore(env.DB),
      adminReports: new AdminReports(env.DB),
      buildCalls: new BuildCallStore(env.DB),
      ...(env.INDEXNOW_KEY
        ? { indexNow: { key: String(env.INDEXNOW_KEY) } }
        : {}),
      // Yes/no only, for the admin page's Setup list: never a value.
      setup: {
        paidKey: Boolean(env.OPENROUTER_PAID_KEY),
        managementKey: Boolean(env.OPENROUTER_MANAGEMENT_KEY),
        relay: Boolean(env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN),
        stripe: Boolean(env.STRIPE_SECRET_KEY),
        stripeWebhook: Boolean(env.STRIPE_WEBHOOK_SECRET),
        completionCodes: Boolean(env.PRACTICE_CODE_SECRET),
        feedbackIssues: Boolean(env.GITHUB_TOKEN),
        staff: Boolean(String(env.STAFF_UIDS ?? "").trim()),
        welcomeEmail: Boolean(env.RESEND_API_KEY && env.WELCOME_REPLY_TO),
        signInLinks: Boolean(
          env.SIGN_IN_HANDOFF === "true" && env.SIGN_IN_HANDOFF_KEY,
        ),
      },
      reportAlert: {
        db: env.DB,
        siteUrl: config.appOrigins[0] ?? "https://practicelabmusic.com",
        ...(env.ALERT_EMAIL && env.ALERT_TO && env.ALERT_FROM
          ? {
              send: (subject: string, text: string) =>
                sendAlert(
                  env.ALERT_EMAIL!,
                  String(env.ALERT_FROM),
                  String(env.ALERT_TO),
                  subject,
                  text,
                  new Date(),
                ),
            }
          : {}),
      },
      welcome: welcomeConfig(
        env,
        new WelcomeEmailStore(env.DB),
        config.appOrigins[0] ?? "https://practicelabmusic.com",
      ),
      payments: new PaymentRecords(env.DB),
      ...(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET
        ? {
            stripe: {
              secretKey: env.STRIPE_SECRET_KEY,
              webhookSecret: env.STRIPE_WEBHOOK_SECRET,
            },
          }
        : {}),
      ...(env.PRACTICE_CODE_SECRET
        ? { codeSecret: env.PRACTICE_CODE_SECRET }
        : {}),
      ...(env.STEMS_URL && env.STEMS_SECRET
        ? {
            stems: {
              url: env.STEMS_URL,
              secret: env.STEMS_SECRET,
              uses: new StemsUses(env.DB),
              limits: config.stems,
            },
          }
        : {}),
      ...(env.NOTES_URL && env.STEMS_SECRET
        ? {
            notes: {
              url: env.NOTES_URL,
              secret: env.STEMS_SECRET,
              uses: new NotesUses(env.DB),
              limits: config.notes,
              parts: config.notesParts,
            },
          }
        : {}),
      ...(config.pool.live && config.pool.renewsDay && env.CLAUDE_API_KEY
        ? {
            pool: {
              chat: createAnthropicModel({ apiKey: env.CLAUDE_API_KEY }),
              store: new PoolStore(env.DB),
              hashKey: `build-pool:${env.CLAUDE_API_KEY}`,
            },
          }
        : {}),
      moderationUses: new ModerationUses(env.DB),
      pictures: {
        uses: new PictureUses(env.DB),
        // Paid with credits, it is drawn on the paid key, so the free key's limit stays for free AI.
        draw: (prompt, paid) =>
          drawPicture(prompt, {
            apiKey:
              (paid && env.OPENROUTER_PAID_KEY) || env.OPENROUTER_API_KEY!,
            model: config.pictures.model,
          }),
      },
      verify: firebaseVerifier(config.firebaseProjectId),
      ...(env.APP_CHECK_PROJECT_NUMBER
        ? {
            verifyAppCheck: appCheckVerifier(
              String(env.APP_CHECK_PROJECT_NUMBER),
            ),
          }
        : {}),
      staff,
      docs: docsLibrary,
      // The credit check guards paid AI, so it reads the paid key's limit (when there's no management key).
      upstream: () =>
        upstreamCredit({
          apiKey: env.OPENROUTER_PAID_KEY ?? env.OPENROUTER_API_KEY!,
          ...(env.OPENROUTER_MANAGEMENT_KEY
            ? { managementKey: env.OPENROUTER_MANAGEMENT_KEY }
            : {}),
          lowUsd: config.billing.upstreamLowUsd,
          stopUsd: config.billing.upstreamStopUsd,
          now: Date.now(),
        }),
      chat: createOpenRouterModel({
        apiKey: env.OPENROUTER_API_KEY,
        referer: config.appOrigins[0],
      }),
      ...(env.OPENROUTER_PAID_KEY
        ? {
            paidChat: createOpenRouterModel({
              apiKey: env.OPENROUTER_PAID_KEY,
              referer: config.appOrigins[0],
            }),
          }
        : {}),
      // Without the templates admins hid or deleted on the live site (read from Firestore, kept a minute).
      sources: await listedSources(sources, {
        projectId: config.firebaseProjectId,
      }),
      ...(env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN
        ? {
            turn: {
              keyId: env.TURN_KEY_ID,
              apiToken: env.TURN_KEY_API_TOKEN,
              lessonRooms: firestoreLessonRooms(config.firebaseProjectId),
            },
          }
        : {}),
      waitUntil: (promise) => context.waitUntil(promise),
      // The admin chat spends the paid key (the owner's choice, 4 December), never the free one.
      ...(env.OPENROUTER_PAID_KEY
        ? {
            adminChat: {
              chat: createOpenRouterModel({
                apiKey: env.OPENROUTER_PAID_KEY,
                appTitle: "Practice Lab admin chat",
                referer: config.appOrigins[0],
              }),
              context: (adminContext ??= buildAdminContext(adminDocs)),
            },
          }
        : {}),
    });
    return app.fetch(request);
  },
  /** The daily admin alert (cron in wrangler.toml): emails only when something needs Bryan. */
  async scheduled(
    _controller: unknown,
    bindings: Env,
    context: ExecutionContext,
  ): Promise<void> {
    const env = withSettings(bindings);
    // Apart from the alert: none stops another.
    context.waitUntil(
      new PoolStore(env.DB)
        .forget(Date.now())
        .catch((error: unknown) => console.error("pool forget failed", error)),
    );
    context.waitUntil(
      forgetOldSends(env.DB, new Date()).catch((error: unknown) =>
        console.error("feedback sweep failed", error),
      ),
    );
    context.waitUntil(
      sweepUnused(
        cloudDeps(env, env.DB, async () => null),
        Date.now(),
      ).catch((error: unknown) => console.error("cloud sweep failed", error)),
    );
    const config = readConfig(env);
    const store = new FreeStore(env.DB);
    context.waitUntil(
      store
        .sweepRunResults(Date.now())
        .catch((error: unknown) =>
          console.error("AI results sweep failed", error),
        ),
    );
    const reports = new AdminReports(env.DB);
    const to = String(env.ALERT_TO ?? "");
    const from = String(env.ALERT_FROM ?? "");
    const apiKey = env.OPENROUTER_PAID_KEY ?? env.OPENROUTER_API_KEY;
    context.waitUntil(
      runDailyAlert(
        {
          overview: (now) => reports.overview(now),
          budget: async (now) => {
            const { period, capMicro } = budgetPeriod(config, now);
            return {
              period,
              capMicro,
              buildMicro: toMicro(config.reserveUsd),
              ...(await store.budget(period)),
            };
          },
          ...(config.pool.live && config.pool.renewsDay && env.CLAUDE_API_KEY
            ? {
                poolOpen: async () => {
                  const at = new Date();
                  const { period } = poolPeriod(config.pool.renewsDay, at);
                  const pool = new PoolStore(env.DB);
                  return (
                    await pool.state(period, at.getTime(), config.pool.limits)
                  ).open;
                },
              }
            : {}),
          ...(apiKey
            ? {
                upstream: () =>
                  upstreamCredit({
                    apiKey,
                    ...(env.OPENROUTER_MANAGEMENT_KEY
                      ? { managementKey: env.OPENROUTER_MANAGEMENT_KEY }
                      : {}),
                    lowUsd: config.billing.upstreamLowUsd,
                    stopUsd: config.billing.upstreamStopUsd,
                    now: Date.now(),
                  }),
              }
            : {}),
          // Checked apart when the paid key is the one checked above.
          ...(env.OPENROUTER_PAID_KEY && env.OPENROUTER_API_KEY
            ? { freeKeyRefused: () => keyRefused(env.OPENROUTER_API_KEY!) }
            : {}),
          adminUrl: `${config.appOrigins[0] ?? "https://practicelabmusic.com"}/admin`,
          ...(env.ALERT_EMAIL && to && from
            ? {
                send: (subject: string, text: string) =>
                  sendAlert(
                    env.ALERT_EMAIL!,
                    from,
                    to,
                    subject,
                    text,
                    new Date(),
                  ),
              }
            : {}),
        },
        new Date(),
      ).then(
        () => undefined,
        (error: unknown) => console.error("daily alert failed", error),
      ),
    );
  },
};

export default worker;
