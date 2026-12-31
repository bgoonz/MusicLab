import { BuildCallStore } from "./ai/build-calls";
import { PoolStore, type PoolLimits } from "./build-pool/store";
import { ModerationUses } from "./community/moderation-uses";
import { NotesUses, type NotesLimits } from "./song-studio/notes";
import { StemsUses, type StemsLimits } from "./song-studio/stems";
import { PictureUses, type DrawOutcome } from "./pictures/picture";
import type { ChatModel, CompletionRequest } from "@practice-lab/generator";
import type { FreeStatus, GenerateEvent } from "@practice-lab/protocol";
import { createFreeApp } from "./app";
import type { FreeAppDeps } from "./app-context";
import { BuildHost, handOverTo, type HostNamespace } from "./ai/build-host";
import { readConfig, type FreeConfig } from "./config";
import { FreeStore } from "./ai/store";
import type { VerifyToken } from "./accounts/auth";
import { CreditLedger } from "./credits/ledger";
import type { ReadLessonRoom } from "./teaching/lesson-room";
import { PaymentRecords } from "./credits/payments";
import { stripeSignature } from "./credits/stripe";
import { d1 } from "./test-d1";
import type { UpstreamCredit } from "./ai/upstream";
import { AdminReports } from "./admin/admin-reports";
import { createDocsLibrary } from "./admin/docs-library";

/** Shared by the Worker's app-*.test.ts files: a free app on a test database (`setup`), and what several areas use. */

export const TOOL_REPLY = `Done.\n\`\`\`html\n<script type="application/lab-manifest">{"id":"x","version":1,"sdkVersion":"0","title":"Drone Lab","category":"Technique","description":"A drone.","instructions":"Play long tones against it."}</script>\n<script>lab.sound.drone("A3")</script>\n\`\`\``;
export const APP = "https://practice-lab.example";
export const BASE_TOOL = {
  manifest: {
    id: "drone-lab",
    version: 1,
    sdkVersion: "0",
    title: "Drone Lab",
    category: "Technique",
    description: "A drone.",
    permissions: [],
  },
  html: "<p>x</p>",
};

/** A different tool each time (the service tells tools apart by their HTML). */
export function numberedTools() {
  let n = 0;
  return () =>
    TOOL_REPLY.replace(
      'lab.sound.drone("A3")',
      `lab.sound.drone("A3"); // ${++n}`,
    );
}
export type ToolEvent = Extract<GenerateEvent, { type: "tool" }>;
export const toolOf = (result: { events?: GenerateEvent[] }) =>
  (result.events!.at(-1) as ToolEvent).tool;
export const fix = (base: unknown) => ({
  mode: "repair",
  base,
  errors: ["Oops"],
});

export const LESSON_REPLY =
  "```json\n" +
  JSON.stringify({
    title: "Ear training",
    summary: "We worked on fifths.",
    topics: ["intervals"],
    notes: "## Fifths",
    plan: [],
  }) +
  "\n```";
export const PLAN_REPLY =
  '```json\n{"reply":"Rest tomorrow.","actions":[]}\n```';

export function setup(
  options: {
    config?: Partial<FreeConfig>;
    reply?: string | ((request: CompletionRequest) => string);
    cost?: number;
    now?: Date;
    ledger?: CreditLedger;
    payments?: PaymentRecords;
    stripe?: { secretKey: string; webhookSecret: string; fetch?: typeof fetch };
    codeSecret?: string;
    stems?: Partial<StemsLimits>;
    notes?: Partial<NotesLimits>;
    /** The monthly pool of free builds, switched on, on this chat model. */
    pool?: {
      chat: ChatModel;
      limits?: Partial<PoolLimits>;
      renewsDay?: number;
    };
    /** The notes service takes a separated song's six parts (NOTES_PARTS). */
    notesParts?: boolean;
    draw?: (prompt: string, paid: boolean) => Promise<DrawOutcome>;
    staff?: string[];
    docs?: boolean;
    turn?: {
      keyId: string;
      apiToken: string;
      fetch?: typeof fetch;
      lessonRooms?: ReadLessonRoom;
    };
    paidChat?: ChatModel;
    chat?: ChatModel;
    adminReports?: boolean;
    /** Plan new tools first, as live. */
    brief?: boolean;
    buildCalls?: boolean;
    runDeadlineMs?: number;
    indexNow?: { key: string; fetch?: typeof fetch };
    waitUntil?: (promise: Promise<unknown>) => void;
    /** Checks sign-ins in place of the fake one ("good-<uid>"). */
    verify?: VerifyToken;
    upstream?: () => Promise<UpstreamCredit>;
    /** How long ago everyone signed in (just now, unless said). */
    signedInAgoMs?: number;
    /** How everyone signed in (with Google, unless said). */
    signInProvider?: string;
    /** Builds outlive their page (BACKGROUND_BUILDS): each runs in a stand-in for its Durable Object. */
    background?: boolean;
  } = {},
) {
  const config: FreeConfig = {
    ...readConfig({
      FIREBASE_PROJECT_ID: "p",
      APP_ORIGINS: APP,
      LAUNCH_ENDS: "2026-12-31",
      SHOW_THINKING: "on",
    }),
    ...options.config,
  };
  if (options.pool)
    config.pool = {
      ...config.pool,
      live: true,
      renewsDay: options.pool.renewsDay ?? 12,
      limits: { ...config.pool.limits, ...options.pool.limits },
    };
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = options.chat ?? {
    complete: async (request) => {
      calls.push(request);
      const text =
        typeof options.reply === "function"
          ? options.reply(request)
          : (options.reply ?? TOOL_REPLY);
      return {
        text,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 10,
          completionTokens: 20,
          cachedTokens: 0,
          cost: options.cost ?? 0.1,
        },
      };
    },
  };
  const db = d1();
  const store = new FreeStore(db);
  let clock = options.now ?? new Date("2026-12-05T12:00:00Z");
  const deps: FreeAppDeps = {
    config,
    store,
    verify:
      options.verify ??
      (async (token) =>
        token.startsWith("good-")
          ? {
              uid: token.slice(5),
              authTimeMs: clock.getTime() - (options.signedInAgoMs ?? 0),
              signInProvider: options.signInProvider ?? "google.com",
            }
          : null),
    verifyAppCheck: async (token) => token === "visitor-check",
    chat,
    sources: { reference: "ref", conventions: "conv", templates: [] },
    ...(options.ledger ? { ledger: options.ledger } : {}),
    ...(options.payments ? { payments: options.payments } : {}),
    ...(options.stripe ? { stripe: options.stripe } : {}),
    ...(options.codeSecret ? { codeSecret: options.codeSecret } : {}),
    ...(options.turn ? { turn: options.turn } : {}),
    ...(options.stems
      ? {
          stems: {
            url: "https://stems.example/separate",
            secret: "stems-secret",
            uses: new StemsUses(db as never),
            limits: { ...STEMS_LIMITS, ...options.stems },
          },
        }
      : {}),
    ...(options.notes
      ? {
          notes: {
            url: "https://notes.example/transcribe",
            secret: "stems-secret",
            uses: new NotesUses(db as never),
            limits: { ...NOTES_LIMITS, ...options.notes },
            ...(options.notesParts ? { parts: true } : {}),
          },
        }
      : {}),
    ...(options.pool
      ? {
          pool: {
            chat: options.pool.chat,
            store: new PoolStore(db),
            hashKey: "pool-secret",
          },
        }
      : {}),
    moderationUses: new ModerationUses(db),
    ...(options.draw
      ? { pictures: { uses: new PictureUses(db), draw: options.draw } }
      : {}),
    ...(options.staff ? { staff: options.staff } : {}),
    ...(options.docs
      ? {
          docs: createDocsLibrary(
            {
              "docs/rules.md": "# Working rules\n\nSee [setup](setup.md).",
              "packages/sdk/REFERENCE.md":
                "# SDK reference\n\nOPENROUTER_API_KEY=sk-or-v1-abcdefghijklmnop\n",
            },
            { "docs/a/pic.png": "data:image/png;base64,iVBORw==" },
            ["apps/worker/src/app.ts", "docs/rules.md"],
            [],
            "2026-12-21T21:53:00+00:00",
          ),
        }
      : {}),
    ...(options.paidChat ? { paidChat: options.paidChat } : {}),
    ...(options.adminReports
      ? {
          adminReports: new AdminReports(db),
          setup: { paidKey: true, relay: false },
        }
      : {}),
    ...(options.buildCalls ? { buildCalls: new BuildCallStore(db) } : {}),
    ...(options.runDeadlineMs ? { runDeadlineMs: options.runDeadlineMs } : {}),
    ...(options.indexNow ? { indexNow: options.indexNow } : {}),
    ...(options.waitUntil ? { waitUntil: options.waitUntil } : {}),
    ...(options.upstream ? { upstream: options.upstream } : {}),
    retrySleep: async () => {},
    // The scripted replies are whole files with no brief (brief.ts and edits.ts have their own tests).
    brief: options.brief ?? false,
    edits: false,
    now: () => clock,
  };
  const hosts = testHosts(deps);
  const app = createFreeApp({
    ...deps,
    ...(options.background
      ? { handOver: handOverTo(hosts.namespace, "everyone", [], store) }
      : {}),
  });
  const request = (
    path: string,
    init: {
      user?: string;
      body?: unknown;
      origin?: string;
      replace?: boolean;
      /** Confirmed as coming from the real app, as the monthly pool asks. */
      appCheck?: boolean;
    } = {},
  ) =>
    app.request(path, {
      method: init.body ? "POST" : "GET",
      headers: {
        Origin: init.origin ?? APP,
        ...(init.user ? { Authorization: `Bearer good-${init.user}` } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.replace ? { "X-Replace-Running": "1" } : {}),
        ...(init.appCheck ? { "X-Firebase-AppCheck": "visitor-check" } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  const status = async (user: string) =>
    (await (await request("/free/status", { user })).json()) as FreeStatus;
  const build = async (
    user: string,
    body: unknown = {
      mode: "create",
      prompt: "a drone",
      model: "openai/gpt-6.2-sol",
      effort: "high",
    },
    replace = false,
  ) => {
    const response = await request("/free/generate", { user, body, replace });
    if (!response.headers.get("content-type")?.includes("ndjson"))
      return {
        status: response.status,
        json: (await response.json()) as { error: string; code: string },
      };
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as GenerateEvent);
    return { status: response.status, events };
  };
  const assist = async (user: string, path: "/free/lesson" | "/free/plan") => {
    const body =
      path === "/free/lesson"
        ? {
            transcript: "We worked on fifths.",
            model: "anthropic/claude-opus-5.5",
          }
        : {
            messages: [{ role: "user", text: "Plan my week" }],
            context: "{}",
            model: "anthropic/claude-opus-5.5",
            effort: "high",
          };
    const response = await request(path, { user, body });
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
        .map((line) => JSON.parse(line) as { type: string }),
    };
  };
  return {
    request,
    status,
    build,
    assist,
    calls,
    store,
    db,
    app,
    hosts,
    setClock: (next: Date) => {
      clock = next;
    },
    now: () => clock.getTime(),
  };
}

/**
 * Cloudflare's part of a build's Durable Object: one object per name, its storage and alarm, and what it is
 * kept in memory for. `restart` is a crash or a deploy: the storage stays, the memory goes.
 */
function testHosts(deps: FreeAppDeps) {
  const kept = new Map<string, Map<string, unknown>>();
  const alarms = new Map<string, number>();
  const live = new Map<string, BuildHost>();
  const work: Promise<unknown>[] = [];
  const object = (name: string) => {
    const found = live.get(name);
    if (found) return found;
    const storage = kept.get(name) ?? new Map<string, unknown>();
    kept.set(name, storage);
    const host: BuildHost = new BuildHost(
      {
        storage: {
          get: async <T>(key: string) => storage.get(key) as T | undefined,
          put: async (key, value) => void storage.set(key, value),
          deleteAll: async () => storage.clear(),
          setAlarm: async (at) => void alarms.set(name, at),
        },
        waitUntil: (promise) => void work.push(promise),
      },
      {
        app: async (request, runHost) =>
          createFreeApp({
            ...deps,
            host: runHost,
            waitUntil: (promise) => host.keep(promise),
          }).fetch(request),
        store: deps.store,
        ledger: deps.ledger ?? new CreditLedger(d1()),
        now: () => deps.now!().getTime(),
      },
    );
    live.set(name, host);
    return host;
  };
  const namespace: HostNamespace = {
    idFromName: (name) => name,
    get: (id) => ({ fetch: (request) => object(id as string).fetch(request) }),
  };
  return {
    namespace,
    alarms,
    storage: (name: string) => kept.get(name),
    restart: (name: string) => void live.delete(name),
    ring: (name: string) => object(name).alarm(),
    /** Every build's work so far has ended. */
    settled: () => Promise.all(work),
  };
}

/** A signed-out visitor's build from `ip`, read to the end. */
export async function visitFrom(
  app: ReturnType<typeof createFreeApp>,
  ip: string,
) {
  const response = await app.request("/free/generate", {
    method: "POST",
    headers: {
      Origin: APP,
      "Content-Type": "application/json",
      "CF-Connecting-IP": ip,
      "X-Firebase-AppCheck": "visitor-check",
    },
    body: JSON.stringify({ mode: "create", prompt: "a drone" }),
  });
  return { status: response.status, body: await response.text() };
}

export const STEMS_LIMITS: StemsLimits = {
  visitorDaily: 2,
  accountDaily: 10,
  allDaily: 50,
};

export const NOTES_LIMITS: NotesLimits = {
  monthly: 2000,
  daily: 200,
  perDay: 3,
  networkDaily: 5,
};

// Buying credits: the packs on sale, a Stripe Checkout, and its signed webhook.
export const live = (
  ledger: CreditLedger,
  fetcher?: typeof fetch,
  payments?: PaymentRecords,
) =>
  setup({
    ledger,
    payments: payments ?? new PaymentRecords(d1()),
    config: { billing: BILLING },
    stripe: {
      secretKey: "sk_test",
      webhookSecret: "whsec_test",
      ...(fetcher ? { fetch: fetcher } : {}),
    },
  });
export const BILLING: FreeConfig["billing"] = {
  live: true,
  holdUsd: 1,
  buildHoldUsd: 2,
  finishFree: true,
  automaticTax: false,
  appCheck: false,
  turnHourUsd: 1,
  turnDailyHours: 4,
  turnServiceDailyHours: 100,
  paidModels: ["openai/gpt-6.2-sol"],
  paidMaxTokens: 32_000,
  upstreamLowUsd: 20,
  upstreamStopUsd: 5,
  packs: [{ id: "small", priceCents: 500, creditMicro: 2_500_000 }],
  creditsPerUsd: 200,
};
export const checkoutFetch = (async () =>
  Response.json({
    id: "cs_1",
    url: "https://checkout.stripe.com/pay",
  })) as unknown as typeof fetch;
/** A ledger and payment records on one database, like the Worker's D1. */
export const books = () => {
  const db = d1();
  return { ledger: new CreditLedger(db), payments: new PaymentRecords(db) };
};
export const signed = async (event: unknown) => {
  const payload = JSON.stringify(event);
  const t = Math.floor(new Date("2026-12-05T12:00:00Z").getTime() / 1000);
  return {
    payload,
    signature: `t=${t},v1=${await stripeSignature(payload, "whsec_test", t)}`,
  };
};
export const webhook = async (
  app: {
    request: (path: string, init: RequestInit) => Response | Promise<Response>;
  },
  event: unknown,
  sig?: string,
) => {
  const { payload, signature } = await signed(event);
  return app.request("/stripe/webhook", {
    method: "POST",
    headers: {
      "stripe-signature": sig ?? signature,
      "content-type": "application/json",
    },
    body: payload,
  });
};
export const paid = (
  id = "evt_1",
  {
    subtotal = 500,
    total = subtotal,
    legacy = false,
  }: { subtotal?: number; total?: number; legacy?: boolean } = {},
) => ({
  id,
  type: "checkout.session.completed",
  data: {
    object: {
      id: "cs_1",
      payment_status: "paid",
      payment_intent: "pi_1",
      amount_subtotal: subtotal,
      amount_total: total,
      currency: "usd",
      metadata: legacy ? {} : { pack_price_is_total: "true" },
    },
  },
});
