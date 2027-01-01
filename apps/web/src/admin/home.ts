/**
 * The admin page's groups and its Home ("Needs attention"), without React or data loading, so the
 * rules are tested on their own (docs/proposals/operations/admin-panel.md).
 */

export const GROUPS = [
  { id: "home", label: "Home" },
  { id: "people", label: "People" },
  { id: "money", label: "Money" },
  { id: "messages", label: "Messages" },
  { id: "growth", label: "Growth" },
  { id: "system", label: "System" },
  { id: "docs", label: "Docs" },
] as const;

export type GroupId = (typeof GROUPS)[number]["id"];

export const groupOf = (param: string | undefined): GroupId | null =>
  param === undefined
    ? "home"
    : (GROUPS.find((g) => g.id === param)?.id ?? null);

/** What GET /free/admin/overview answers (apps/worker/src/app.ts). */
export interface AdminOverview {
  freeBudget: {
    period: string;
    capMicro: number;
    spentMicro: number;
    reservedMicro: number;
    resetsAt: string;
    /** What a build sets aside: with less than this left, builds are refused. Absent on an older Worker. */
    buildMicro?: number;
  };
  /** Free builds on the Anthropic credit: null when switched off or not read; absent on an older Worker. */
  buildPool?: {
    open: boolean;
    stop: { reason: string; until: number } | null;
  } | null;
  /** OpenRouter turns the free AI's key away. Absent when it isn't checked. */
  freeKeyRefused?: boolean;
  adminChat: { spentMicro: number; capUsd: number };
  /** remainingUsd is the smaller of the account's credit (accountUsd) and what's left of the paid key's limit (keyUsd). */
  upstream: {
    level: "ok" | "low" | "out" | "unknown";
    remainingUsd: number | null;
    accountUsd?: number | null;
    keyUsd?: number | null;
    /** Whether the account's balance could be read (it needs OPENROUTER_MANAGEMENT_KEY). */
    account?: "known" | "unknown";
    accountProblem?: "no_management_key" | "read_failed";
    /** Why the paid key itself couldn't be read; absent on an older Worker. */
    keyProblem?: "refused" | "read_failed";
    lowUsd: number;
    stopUsd: number;
  };
  paidKey: { limitUsd: number; expiresOn: string };
  billingLive: boolean;
  /** For cardUsd; absent on an older Worker. */
  creditsPerUsd?: number;
  setup: Partial<Record<SetupKey, boolean>>;
  /** The Worker's staff list (STAFF_UIDS): Firebase uids that see payments and Worker numbers. */
  staff?: string[];
  reports: {
    refunds: { open: number; openMicro: number };
    shortfalls: { open: number; openMicro: number };
    rewardFeedback: { new: number };
    purchases30d: { count: number; cents: number };
    outstandingMicro: number;
    lastStripeEventAt: number | null;
    relay7d: { holds: number; chargedMicro: number };
    /** Card disputes Stripe opened that haven't closed. */
    disputes?: { open: number };
    /** Dropbox accounts connected to My files; absent on an older Worker. */
    dropbox?: { connected: number };
  } | null;
  /** The welcome email for new accounts (apps/worker/src/accounts/welcome-email.ts); absent on an older Worker. */
  welcomeEmail?: WelcomeEmailStats;
}

export interface WelcomeEmailStats {
  /** Whether RESEND_API_KEY and WELCOME_REPLY_TO are set on the Worker. */
  configured: boolean;
  /** Staff can turn it off; on by default. */
  enabled: boolean;
  sent: number;
  failed: number;
  skipped: number;
  sentToday: number;
  dailyMax: number;
  lastSentAt: number | null;
}

export type SetupKey =
  | "paidKey"
  | "managementKey"
  | "relay"
  | "stripe"
  | "stripeWebhook"
  | "completionCodes"
  | "feedbackIssues"
  | "staff"
  | "welcomeEmail"
  | "signInLinks";

/** The Worker's yes/no setup flags, in the words the Setup list uses, and what each one unlocks. */
export const SETUP_ITEMS: { key: SetupKey; label: string; why: string }[] = [
  {
    key: "paidKey",
    label: "Paid OpenRouter key (OPENROUTER_PAID_KEY)",
    why: "Paid AI, page help and the admin chat",
  },
  {
    key: "managementKey",
    label: "OpenRouter management key (OPENROUTER_MANAGEMENT_KEY)",
    why: "Shows the OpenRouter balance here",
  },
  {
    key: "relay",
    label: "Live-lesson relay (TURN_KEY_ID, TURN_KEY_API_TOKEN)",
    why: "Calls that can't connect directly",
  },
  {
    key: "stripe",
    label: "Stripe secret key",
    why: "Selling credit and refunds to cards",
  },
  {
    key: "stripeWebhook",
    label: "Stripe webhook secret",
    why: "Purchases add credit",
  },
  {
    key: "completionCodes",
    label: "Completion codes (PRACTICE_CODE_SECRET)",
    why: "Certified shared routines",
  },
  {
    key: "feedbackIssues",
    label: "GitHub token for feedback issues",
    why: "Feedback becomes GitHub issues",
  },
  {
    key: "staff",
    label: "Staff accounts (STAFF_UIDS)",
    why: "Worker numbers and Award buttons here",
  },
  {
    key: "welcomeEmail",
    label: "Welcome email (RESEND_API_KEY, WELCOME_REPLY_TO)",
    why: "New accounts get a welcome email",
  },
  {
    key: "signInLinks",
    label: "Sign-in links from the app (SIGN_IN_HANDOFF_KEY, SIGN_IN_HANDOFF)",
    why: "The app's links open the website signed in",
  },
];

/** Settings the panel can't read; Bryan ticks them, with the date, in admin/setup. */
export const MANUAL_CHECKS = [
  {
    id: "ttl",
    label:
      "Firestore 30-day deletion (TTL) on liveLessons, transcript, signals",
    how: "Google Cloud → Firestore → Time to live (A6 in human tasks)",
  },
  {
    id: "topup",
    label: "OpenRouter auto top-up on (below $25, add $50)",
    how: "OpenRouter → Settings → Credits",
  },
  {
    id: "paidKeyLimit",
    label: "Paid key's $300 limit and 31 May 2027 expiry still right",
    how: "OpenRouter → Keys → MusicLabPaidAutoTopUp",
  },
  {
    id: "modal",
    label: "Song Studio spend and monthly limit",
    how: "Modal → Usage and billing → practice-lab-stems and practice-lab-notes",
  },
  {
    id: "bing",
    label: "Bing sitemap and IndexNow",
    how: "Bing Webmaster Tools; docs/features/operations/search-and-indexing.md",
  },
  {
    id: "salesTax",
    label: "NJ sales tax return filed this quarter",
    how: "Due quarterly even with no sales",
  },
] as const;

/**
 * From `limit` people on, Dropbox gives two weeks to get the app approved, and then lets nobody new connect
 * (docs/human-tasks.md#a35). Once it is approved, take this and its line in attentionItems out.
 */
export const DROPBOX_PEOPLE = { warnFrom: 35, limit: 50 } as const;

export type Tone = "danger" | "warning" | "info";
export interface AttentionItem {
  id: string;
  tone: Tone;
  text: string;
  href: string;
}

const DAY = 86_400_000;
export const usd = (micro: number) =>
  `${micro < 0 ? "−" : ""}$${(Math.abs(micro) / 1e6).toFixed(2)}`;

/**
 * What credit cost on the card: what to give back for it. Credit is counted in dollars of AI
 * spend, and one credit is one cent of the price.
 */
export const cardUsd = (micro: number, creditsPerUsd: number) =>
  usd((micro * creditsPerUsd) / 100);

/** Why Anthropic shut the pool of free builds. */
export const poolStopWhy = (reason: string): string =>
  ({
    no_credit: "Anthropic says the credit is used up",
    limit: "the Anthropic spending limit is reached",
    key: "Anthropic refused the key",
  })[reason] ?? reason;

/** What Home couldn't read, so it never says "All clear" over it; null when everything was read. */
export function unreadText(unread: {
  overview: boolean;
  reports: boolean;
}): string | null {
  const what = [
    unread.overview && "money and Worker items",
    unread.reports && "open reports",
  ].filter(Boolean);
  return what.length ? `Couldn't read ${what.join(" or ")}.` : null;
}

/** Whole UTC days from today to `isoDay`, 0 on the day itself, as the daily email counts them (Worker, admin/alerts.ts). */
export function daysUntil(isoDay: string, now: number): number {
  return Math.round(
    (Date.parse(`${isoDay}T00:00:00Z`) - Math.floor(now / DAY) * DAY) / DAY,
  );
}

export interface AttentionInput {
  overview: AdminOverview | null;
  openReports: number | null;
  sandboxOk: boolean | null;
  /** When the Advertising snapshot was checked (ms). */
  adsCheckedAt: number | null;
  now: number;
}

/**
 * Everything waiting on an admin, worst first. Each line links to its section. Unknowns (a count that
 * didn't load) are left out rather than guessed.
 */
export function attentionItems({
  overview,
  openReports,
  sandboxOk,
  adsCheckedAt,
  now,
}: AttentionInput): AttentionItem[] {
  const items: AttentionItem[] = [];
  const add = (id: string, tone: Tone, text: string, href: string) =>
    items.push({ id, tone, text, href });
  const plural = (n: number, one: string, many = `${one}s`) =>
    `${n} ${n === 1 ? one : many}`;

  if (sandboxOk === false)
    add(
      "sandbox",
      "danger",
      "The sandbox isn't responding: tools can't open.",
      "/admin/system#health",
    );
  if (overview) {
    const r = overview.reports;
    if (r?.refunds.open)
      add(
        "refunds",
        "danger",
        `${plural(r.refunds.open, "refund request")} to make by hand in Stripe (${overview.creditsPerUsd ? `${cardUsd(r.refunds.openMicro, overview.creditsPerUsd)} to cards` : `${usd(r.refunds.openMicro)} of credit`}).`,
        "/admin/money#refunds",
      );
    if (r?.disputes?.open)
      add(
        "disputes",
        "danger",
        `${plural(r.disputes.open, "card dispute")} open: answer in Stripe before its deadline.`,
        "/admin/money#disputes",
      );
    if (r?.shortfalls.open)
      add(
        "shortfalls",
        "danger",
        `${plural(r.shortfalls.open, "credit shortfall")} to resolve (${usd(r.shortfalls.openMicro)}).`,
        "/admin/money#shortfalls",
      );

    const { spentMicro, reservedMicro, capMicro, buildMicro } =
      overview.freeBudget;
    const used = capMicro ? (spentMicro + reservedMicro) / capMicro : 0;
    const { stop, open: poolOpen } = overview.buildPool ?? {};
    if (stop)
      add(
        "pool",
        "warning",
        `Free builds on the Anthropic credit are stopped: ${poolStopWhy(stop.reason)}. They are tried again after ${new Date(stop.until).toLocaleString()}.`,
        "/admin/money#pool",
      );
    if (used >= 1)
      add(
        "free",
        poolOpen ? "warning" : "danger",
        poolOpen
          ? `OpenRouter's free AI is used up for ${overview.freeBudget.period}: free builds go on from the Anthropic credit, and other free AI is refused to new people until it resets.`
          : `Free AI is used up for ${overview.freeBudget.period}: new people are refused until it resets.`,
        "/admin/money#limits",
      );
    else if (buildMicro && spentMicro + reservedMicro + buildMicro > capMicro)
      add(
        "free",
        poolOpen ? "warning" : "danger",
        `${poolOpen ? "OpenRouter's free AI" : "Free AI"} has too little left for a build (${usd(spentMicro + reservedMicro)} of ${usd(capMicro)} used): ${poolOpen ? "free builds go on from the Anthropic credit." : "new builds are refused until it resets."}`,
        "/admin/money#limits",
      );
    else if (used >= 0.8)
      add(
        "free",
        "warning",
        `Free AI is ${Math.round(used * 100)}% used (${usd(spentMicro + reservedMicro)} of ${usd(capMicro)}).`,
        "/admin/money#limits",
      );

    const days = daysUntil(overview.paidKey.expiresOn, now);
    if (days < 0)
      add(
        "paidKey",
        "danger",
        "The paid OpenRouter key has expired: paid AI stops. Renew it on OpenRouter.",
        "/admin/money#limits",
      );
    else if (days <= 60)
      add(
        "paidKey",
        days <= 14 ? "danger" : "warning",
        `The paid OpenRouter key expires ${days === 0 ? "today" : `in ${plural(days, "day")}`} (${overview.paidKey.expiresOn}). Renew or raise it.`,
        "/admin/money#limits",
      );

    if (overview.upstream.level === "out")
      add(
        "upstream",
        "danger",
        "OpenRouter credit is out: paid AI is paused. Add credit on OpenRouter.",
        "/admin/money#limits",
      );
    else if (overview.upstream.level === "low")
      add(
        "upstream",
        "warning",
        "OpenRouter credit is running low. Check auto top-up.",
        "/admin/money#limits",
      );
    if (overview.upstream.keyProblem === "refused")
      add(
        "upstreamKey",
        "danger",
        "OpenRouter refuses the paid key (deleted, disabled or mistyped): paid AI fails. Check the key on OpenRouter.",
        "/admin/money#limits",
      );
    if (overview.freeKeyRefused)
      add(
        "freeKey",
        "danger",
        "OpenRouter refuses the free AI's key (deleted, disabled or mistyped): free AI fails. Check the key on OpenRouter.",
        "/admin/money#limits",
      );
    // 8 December 2026: without the management key only the paid key's own limit was visible, and
    // the shared account ran dry unseen.
    if (overview.upstream.account === "unknown")
      add(
        "upstreamAccount",
        "warning",
        overview.upstream.accountProblem === "read_failed"
          ? "OpenRouter account balance couldn't be read just now: paid AI can't pause before the account runs out."
          : "OpenRouter account balance not visible: add OPENROUTER_MANAGEMENT_KEY, or paid AI can't pause before the account runs out.",
        "/admin/money#limits",
      );

    const dropbox = r?.dropbox?.connected ?? 0;
    if (dropbox >= DROPBOX_PEOPLE.limit)
      add(
        "dropbox",
        "danger",
        `${dropbox} people have connected Dropbox: press Apply for production in the Dropbox app console today. Two weeks after the ${DROPBOX_PEOPLE.limit}th, nobody new can connect without its approval.`,
        "/admin#numbers",
      );
    else if (dropbox >= DROPBOX_PEOPLE.warnFrom)
      add(
        "dropbox",
        "warning",
        `${dropbox} people have connected Dropbox. At ${DROPBOX_PEOPLE.limit}, apply for its approval the same day (A35 in human tasks).`,
        "/admin#numbers",
      );

    if (r?.rewardFeedback.new)
      add(
        "rewards",
        "info",
        `${plural(r.rewardFeedback.new, "feedback message")} waiting for an award decision.`,
        "/admin/money#rewards",
      );
    const missing = SETUP_ITEMS.filter(
      (item) => overview.setup[item.key] === false,
    ).length;
    if (missing)
      add(
        "setup",
        "info",
        `${plural(missing, "Worker setting")} not set up.`,
        "/admin/system#setup",
      );
  }
  if (openReports)
    add(
      "reports",
      "warning",
      `${plural(openReports, "open report")} on community tools.`,
      "/admin/people#moderation",
    );
  if (adsCheckedAt !== null && now - adsCheckedAt > 7 * DAY)
    add(
      "ads",
      "info",
      `The Advertising snapshot is ${Math.floor((now - adsCheckedAt) / DAY)} days old: recheck Google Ads.`,
      "/admin/growth#advertising",
    );

  const rank: Record<Tone, number> = { danger: 0, warning: 1, info: 2 };
  return items.sort((a, b) => rank[a.tone] - rank[b.tone]);
}
