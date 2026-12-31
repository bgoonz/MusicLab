import { apiFetch } from "@practice-lab/protocol";
import type { D1Database } from "../ai/store";

/**
 * The welcome email (Bryan, 9 December 2026): one short email to a new account, sent once.
 *
 * The app asks for it (POST /free/welcome) right after a Google sign-in that created the account. The
 * Worker sends it only when all of these hold, else it skips and logs:
 * - it's set up: the RESEND_API_KEY and WELCOME_REPLY_TO secrets exist (docs/features/app/welcome-email.md);
 * - staff haven't turned it off on the admin page (worker_settings 'welcome_email' = 'off');
 * - the ID token has a verified email address and the sign-in is fresh (within FRESH_SIGN_IN_MS);
 * - fewer than `dailyMax` have gone out today (UTC), below Resend's free 100 a day.
 * A row in welcome_emails is claimed before sending (uid is the primary key), so it's sent at most
 * once per account whatever retries. A send that fails twice (the second try carries the same
 * idempotency key) is recorded and never tried again. No email address is stored.
 */

export const FRESH_SIGN_IN_MS = 60 * 60_000;
const DAY = 86_400_000;
const SETTING = "welcome_email";

export interface WelcomeConfig {
  apiKey: string;
  /** "Practice Lab <welcome@practicelabmusic.com>": an address on the domain verified in Resend. */
  from: string;
  /** Where replies go: an address Bryan reads. */
  replyTo: string;
  /** The site's address, for links. */
  site: string;
  dailyMax: number;
  fetch?: typeof fetch;
  /** How long one send may take before it counts as failed. */
  timeoutMs?: number;
}

export interface WelcomeClaims {
  uid: string;
  email?: string | undefined;
  emailVerified?: boolean | undefined;
  name?: string | undefined;
  /** When this sign-in happened (ms), from the token's auth_time. */
  authTimeMs?: number | undefined;
}

export type WelcomeOutcome =
  | { status: "sent" }
  | { status: "failed"; reason: string }
  | {
      status: "skipped";
      reason:
        | "not_configured"
        | "turned_off"
        | "no_verified_email"
        | "not_fresh"
        | "already"
        | "daily_limit";
    };

export interface WelcomeStats {
  /** Whether the secrets are in place (yes/no only). */
  configured: boolean;
  enabled: boolean;
  sent: number;
  failed: number;
  skipped: number;
  sentToday: number;
  dailyMax: number;
  lastSentAt: number | null;
}

const dayStart = (now: number) => Math.floor(now / DAY) * DAY;

export class WelcomeEmailStore {
  constructor(private readonly db: D1Database) {}

  async enabled(): Promise<boolean> {
    const row = await this.db
      .prepare("SELECT value FROM worker_settings WHERE key = ?")
      .bind(SETTING)
      .first<{ value: string }>();
    return row?.value !== "off";
  }

  async setEnabled(on: boolean, by: string, now: number): Promise<void> {
    await this.db
      .prepare(
        "INSERT INTO worker_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by",
      )
      .bind(SETTING, on ? "on" : "off", now, by)
      .run();
  }

  /**
   * Takes this account's one welcome email, if it hasn't had one and today's limit isn't reached, in
   * one statement so two requests at once can't both take it. "already" or "daily_limit" otherwise;
   * at the limit the account is marked skipped, so it isn't tried again later.
   */
  async claim(
    uid: string,
    now: number,
    dailyMax: number,
  ): Promise<"claimed" | "already" | "daily_limit"> {
    const { meta } = await this.db
      .prepare(
        "INSERT INTO welcome_emails (uid, status, created_at) SELECT ?, 'sending', ? WHERE (SELECT COUNT(*) FROM welcome_emails WHERE created_at >= ? AND status != 'skipped') < ? ON CONFLICT(uid) DO NOTHING",
      )
      .bind(uid, now, dayStart(now), dailyMax)
      .run();
    if (meta.changes) return "claimed";
    const { meta: marked } = await this.db
      .prepare(
        "INSERT INTO welcome_emails (uid, status, reason, created_at, done_at) VALUES (?, 'skipped', 'daily_limit', ?, ?) ON CONFLICT(uid) DO NOTHING",
      )
      .bind(uid, now, now)
      .run();
    return marked.changes ? "daily_limit" : "already";
  }

  async finish(
    uid: string,
    status: "sent" | "failed",
    reason: string | null,
    now: number,
  ): Promise<void> {
    await this.db
      .prepare(
        "UPDATE welcome_emails SET status = ?, reason = ?, done_at = ? WHERE uid = ? AND status = 'sending'",
      )
      .bind(status, reason, now, uid)
      .run();
  }

  async stats(
    now: number,
  ): Promise<Omit<WelcomeStats, "configured" | "dailyMax">> {
    const [counts, today, last, enabled] = await Promise.all([
      this.db
        .prepare(
          "SELECT status, COUNT(*) AS n FROM welcome_emails GROUP BY status",
        )
        .all<{ status: string; n: number }>(),
      this.db
        .prepare(
          "SELECT COUNT(*) AS n FROM welcome_emails WHERE status = 'sent' AND created_at >= ?",
        )
        .bind(dayStart(now))
        .first<{ n: number }>(),
      this.db
        .prepare(
          "SELECT MAX(done_at) AS at FROM welcome_emails WHERE status = 'sent'",
        )
        .first<{ at: number | null }>(),
      this.enabled(),
    ]);
    const by = (status: string) =>
      Number(counts.results.find((r) => r.status === status)?.n ?? 0);
    // A send still 'sending' after the Worker stopped is counted as failed: it won't be retried.
    return {
      enabled,
      sent: by("sent"),
      failed: by("failed") + by("sending"),
      skipped: by("skipped"),
      sentToday: Number(today?.n ?? 0),
      lastSentAt: last?.at ?? null,
    };
  }
}

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );

/** A first name fit for "Hi …": from the Google profile name, without anything odd. */
export function firstName(name: string | undefined): string | null {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}\p{M}'’.-]{1,40}$/u.test(first) ? first : null;
}

/** The email itself: subject, plain text and HTML. */
export function welcomeMessage(
  site: string,
  name: string | undefined,
): { subject: string; text: string; html: string } {
  const hi = firstName(name);
  const link = (path: string) => `${site}${path}`;
  const items: [string, string, string][] = [
    [
      "Library",
      "/",
      "tools to practice with: metronomes, ear training, fretboard and rhythm drills, ready to open.",
    ],
    [
      "Templates",
      "/templates",
      "starting points you can copy and make your own.",
    ],
    ["Community", "/community", "tools other musicians have built and shared."],
    [
      "Build a tool with AI",
      "/new",
      "describe the practice tool you want and the AI builds it. Your account comes with 2 free AI builds.",
    ],
  ];
  const subject = "Welcome to Practice Lab";
  const text = [
    hi ? `Hi ${hi},` : "Hi,",
    "",
    "Thanks for making a Practice Lab account. Your tools, routines and practice history now save to your account and follow you to any device.",
    "",
    "A few places to start:",
    ...items.map(
      ([label, path, what]) => `- ${label} (${link(path)}): ${what}`,
    ),
    "",
    `Guides to how it all fits together: ${link("/guides")}`,
    "",
    "Questions or ideas? Just reply to this email; a real person reads it.",
    "",
    "Happy practicing,",
    "Practice Lab",
    site,
    "",
    "--",
    `This is a one-time welcome email for your new account. We don't send newsletters, so you won't get more email from us unless you ask. Privacy policy: ${link("/privacy")}`,
    "",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f5f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d1d1f;line-height:1.5">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px">
<p style="margin:0 0 16px">${hi ? `Hi ${escapeHtml(hi)},` : "Hi,"}</p>
<p style="margin:0 0 16px">Thanks for making a Practice Lab account. Your tools, routines and practice history now save to your account and follow you to any device.</p>
<p style="margin:0 0 8px">A few places to start:</p>
<ul style="margin:0 0 16px;padding-left:20px">
${items.map(([label, path, what]) => `<li style="margin:0 0 6px"><a href="${escapeHtml(link(path))}" style="color:#2f5bd3;font-weight:600">${escapeHtml(label)}</a>: ${escapeHtml(what)}</li>`).join("\n")}
</ul>
<p style="margin:0 0 16px"><a href="${escapeHtml(link("/guides"))}" style="color:#2f5bd3">Guides</a> show how it all fits together.</p>
<p style="margin:0 0 16px">Questions or ideas? Just reply to this email; a real person reads it.</p>
<p style="margin:0">Happy practicing,<br>Practice Lab<br><a href="${escapeHtml(site)}" style="color:#2f5bd3">${escapeHtml(site.replace(/^https?:\/\//, ""))}</a></p>
</div>
<p style="max-width:520px;margin:16px auto 0;font-size:12px;color:#6e6e73">This is a one-time welcome email for your new account. We don't send newsletters, so you won't get more email from us unless you ask. <a href="${escapeHtml(link("/privacy"))}" style="color:#6e6e73">Privacy policy</a></p>
</body></html>`;
  return { subject, text, html };
}

/** Sends one email through Resend's API. Throws with a short reason on failure (never the address). */
export async function sendWithResend(
  config: WelcomeConfig,
  to: string,
  message: { subject: string; text: string; html: string },
  idempotencyKey: string,
): Promise<void> {
  let response: Response;
  try {
    response = await apiFetch(
      "keyed",
      "https://api.resend.com/emails",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
          // Resend drops a repeat with the same key for 24 hours: a second try can't send a second email.
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          from: config.from,
          to: [to],
          reply_to: config.replyTo,
          subject: message.subject,
          text: message.text,
          html: message.html,
          headers: {
            "List-Unsubscribe": `<mailto:${config.replyTo}?subject=unsubscribe>`,
          },
        }),
      },
      { fetch: config.fetch, timeoutMs: config.timeoutMs ?? 10_000 },
    );
  } catch (error) {
    throw new Error(
      `network: ${(error as Error).name || "error"}`.slice(0, 200),
    );
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      name?: unknown;
    } | null;
    throw new Error(
      `http_${response.status}${typeof body?.name === "string" ? `: ${body.name.slice(0, 60)}` : ""}`,
    );
  }
}

export const DEFAULT_FROM = "Practice Lab <welcome@practicelabmusic.com>";
export const DEFAULT_DAILY_MAX = 90;

/** A single mailbox: one @, a dotted domain, and no spaces or angle brackets. */
function isReplyAddress(value: string): boolean {
  const at = value.indexOf("@");
  if (at <= 0 || value.indexOf("@", at + 1) !== -1) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (/[\s<>]/.test(local) || /[\s<>]/.test(domain)) return false;
  const dot = domain.lastIndexOf(".");
  return dot > 0 && dot < domain.length - 1;
}

/**
 * The Worker's welcome settings from its env: the secrets RESEND_API_KEY and WELCOME_REPLY_TO (both
 * needed, or nothing is sent), and the optional vars WELCOME_FROM and WELCOME_DAILY_MAX.
 */
export function welcomeConfig(
  env: Record<string, unknown>,
  store: WelcomeEmailStore,
  site: string,
): { store: WelcomeEmailStore; config?: WelcomeConfig; dailyMax: number } {
  const max = Number(env.WELCOME_DAILY_MAX);
  const dailyMax = Number.isInteger(max) && max >= 0 ? max : DEFAULT_DAILY_MAX;
  const apiKey =
    typeof env.RESEND_API_KEY === "string" ? env.RESEND_API_KEY.trim() : "";
  const replyTo =
    typeof env.WELCOME_REPLY_TO === "string" ? env.WELCOME_REPLY_TO.trim() : "";
  if (!apiKey || !isReplyAddress(replyTo)) return { store, dailyMax };
  const from =
    typeof env.WELCOME_FROM === "string" && env.WELCOME_FROM.trim()
      ? env.WELCOME_FROM.trim()
      : DEFAULT_FROM;
  return {
    store,
    dailyMax,
    config: { apiKey, replyTo, from, site: site.replace(/\/$/, ""), dailyMax },
  };
}

export interface WelcomeDeps {
  store: WelcomeEmailStore;
  /** Absent until Bryan's setup is done: then nothing is sent. */
  config?: WelcomeConfig | undefined;
  now: () => number;
  log?: (line: string) => void;
}

/** Decides, claims and sends. Never throws: the account works whatever happens here. */
export async function sendWelcome(
  deps: WelcomeDeps,
  claims: WelcomeClaims,
): Promise<WelcomeOutcome> {
  const log = deps.log ?? ((line: string) => console.log(line));
  const skip = (
    reason: Extract<WelcomeOutcome, { status: "skipped" }>["reason"],
  ): WelcomeOutcome => {
    log(`welcome email skipped (${reason})`);
    return { status: "skipped", reason };
  };
  try {
    const config = deps.config;
    if (!config) return skip("not_configured");
    if (!claims.email || claims.emailVerified !== true)
      return skip("no_verified_email");
    const now = deps.now();
    if (
      claims.authTimeMs === undefined ||
      now - claims.authTimeMs > FRESH_SIGN_IN_MS
    )
      return skip("not_fresh");
    if (!(await deps.store.enabled())) return skip("turned_off");
    const claim = await deps.store.claim(claims.uid, now, config.dailyMax);
    if (claim !== "claimed") return skip(claim);
    try {
      await sendWithResend(
        config,
        claims.email,
        welcomeMessage(config.site, claims.name),
        `welcome-${claims.uid}`,
      );
    } catch (error) {
      const reason = (error as Error).message.slice(0, 200) || "error";
      await deps.store
        .finish(claims.uid, "failed", reason, deps.now())
        .catch(() => undefined);
      log(`welcome email failed (${reason})`);
      return { status: "failed", reason };
    }
    await deps.store.finish(claims.uid, "sent", null, deps.now());
    log("welcome email sent");
    return { status: "sent" };
  } catch (error) {
    // D1 itself failed: log it and move on. A claimed row stays 'sending' and is never retried.
    const reason = `error: ${(error as Error).message ?? "unknown"}`.slice(
      0,
      200,
    );
    log(`welcome email failed (${reason})`);
    return { status: "failed", reason };
  }
}
