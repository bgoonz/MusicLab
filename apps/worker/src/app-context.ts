import type { ReportAlertDeps } from "./community/report-alert";
import type { StemsLimits, StemsUses } from "./song-studio/stems";
import type { PoolStore } from "./build-pool/store";
import type { NotesLimits, NotesUses } from "./song-studio/notes";
import type { DrawOutcome, PictureUses } from "./pictures/picture";
import type { DocsLibrary } from "./admin/docs-library";
import type { AdminReports } from "./admin/admin-reports";
import {
  summarizeTemplates,
  type ChatModel,
  type GeneratorSources,
} from "@practice-lab/generator";
import type { BuildCallStore } from "./ai/build-calls";
import type { Context } from "hono";
import type { z } from "zod";
import type {
  VerifiedUser,
  VerifyAppCheck,
  VerifyToken,
} from "./accounts/auth";
import type {
  WelcomeConfig,
  WelcomeEmailStore,
} from "./accounts/welcome-email";
import type { ModerationUses } from "./community/moderation-uses";
import type { FreeConfig } from "./config";
import type { FreeStore } from "./ai/store";
import type { HandOver, RunHost } from "./ai/build-host";
import type { CreditLedger } from "./credits/ledger";
import type { PaymentRecords } from "./credits/payments";
import type { UpstreamCredit } from "./ai/upstream";
import type { AdminContext } from "./admin/admin-context";
import type { ReadLessonRoom } from "./teaching/lesson-room";
import type { RewardFeedbackStore } from "./feedback/reward-feedback";
import type { RunEngine } from "./ai/run-engine";

/** What the Worker's app (app.ts), its run engine (run-engine.ts) and its route groups (routes/) share. */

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
    /** The service takes a separated song's six parts (NOTES_PARTS). */
    parts?: boolean;
  };
  /**
   * The monthly pool of free builds (build-pool/): Anthropic with CLAUDE_API_KEY, its books, and what people and
   * networks are hashed with. Absent unless it's switched on with a key and a renewal day.
   */
  pool?: { chat: ChatModel; store: PoolStore; hashKey: string };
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
  /** Gives a build a Durable Object of its own, so it outlives the page; absent where that is off. */
  handOver?: HandOver;
  /** Set where this app runs inside that Durable Object (build-host.ts). */
  host?: RunHost;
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

export type Env = {
  /** Set only by the Worker itself, on a request the monthly pool passed on (routes/ai.ts), so it doesn't come back. */
  Bindings: { withoutPool?: true };
  Variables: { uid: string; user: VerifiedUser };
};

export const APP_CHECK_FAILED =
  "This request couldn't be confirmed as coming from the Practice Lab app. Reload the page and try again.";

/** What the run engine (run-engine.ts) needs of the app. */
export interface RunContext {
  deps: FreeAppDeps;
  config: FreeConfig;
  store: FreeStore;
  now: () => Date;
  newId: () => string;
  appChecked(c: Context<Env>): Promise<boolean>;
  billingFor(uid: string): boolean;
}

/** What every route group (routes/) gets, built once per app in createFreeApp (app.ts). */
export interface AppContext
  extends RunContext, Pick<RunEngine, "run" | "paidRun"> {
  templates: ReturnType<typeof summarizeTemplates>;
  /** The page help's site guide. */
  siteGuide: string;
  purchasesAreOpen(uid: string): boolean;
  /** Keeps work going even if the app goes away. */
  keepAlive<T>(work: Promise<T>): Promise<T>;
  /** Read and check a JSON body, or answer with what's wrong. */
  body<S extends z.ZodType>(
    c: Context<Env>,
    schema: S,
  ): Promise<{ data: z.infer<S> } | { response: Response }>;
  /** Null for staff, else the refusal to answer with. */
  staffOnly(c: Context<Env>): Response | null;
  /** The same, and signed in within the last few minutes (what touches money). */
  freshStaffOnly(c: Context<Env>): Response | null;
}
