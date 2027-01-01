import { PAID_KEY, type AdminOverview } from "./admin-reports";
import type { UpstreamCredit } from "../ai/upstream";

/**
 * The daily admin alert (Bryan, 7 December): once a day a cron runs this, and an email goes out only
 * when something needs him. The same checks as the admin page's "Needs attention", without the ones
 * only the browser can see (sandbox, reports in Firestore). Reminders about the paid key's expiry go
 * out 60, 30 and 14 days before, and every day from 7 days before.
 *
 * Sending uses Cloudflare Email Routing's send_email binding, which Bryan sets up once
 * (docs/features/operations/admin-alerts.md). Without it the check only logs (`wrangler tail`).
 */

const DAY = 86_400_000;
const REMINDER_DAYS = [60, 30, 14];
/** From here on the reminder goes out every day, so a missed check can't lose it. */
const DAILY_REMINDER_FROM = 7;

/** `null` where the check itself failed: said in the email, since silence means all is well. */
export interface AlertInput {
  reports: AdminOverview | null;
  budget: {
    period: string;
    spentMicro: number;
    reservedMicro: number;
    capMicro: number;
    /** What a build sets aside: with less than this left, builds are refused. */
    buildMicro: number;
  } | null;
  /** Whether free builds go on from the Anthropic credit (build-pool/) when that budget is used up. */
  poolOpen?: boolean;
  upstream: UpstreamCredit | null;
  /** OpenRouter turns the free AI's key away. */
  freeKeyRefused?: boolean;
  now: number;
}

const usd = (micro: number) => `$${(micro / 1e6).toFixed(2)}`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Whole UTC days from today to isoDay (0 on the day itself). */
export function daysUntil(isoDay: string, now: number): number {
  return Math.round(
    (Date.parse(`${isoDay}T00:00:00Z`) - Math.floor(now / DAY) * DAY) / DAY,
  );
}

/** The lines of today's alert, worst first; empty means no email. */
export function alertLines({
  reports,
  budget,
  poolOpen,
  upstream,
  freeKeyRefused,
  now,
}: AlertInput): string[] {
  const lines: string[] = [];
  if (!reports)
    lines.push(
      "The daily check couldn't read payments, refunds and disputes. Look at Admin > Money.",
    );
  if (!budget)
    lines.push(
      "The daily check couldn't read how much free AI is used. Look at Admin > Money.",
    );
  if (reports?.refunds.open)
    lines.push(
      // No amount: credit is counted in AI spend, which isn't what the card gets back. Admin shows that.
      `${plural(reports.refunds.open, "refund request")} to refund by hand in Stripe. Admin > Money shows how much.`,
    );
  if (reports?.shortfalls.open)
    lines.push(
      `${plural(reports.shortfalls.open, "credit shortfall")} to resolve (${usd(reports.shortfalls.openMicro)}).`,
    );
  if (reports?.disputes.open)
    lines.push(
      `${plural(reports.disputes.open, "card dispute")} open in Stripe: answer before the deadline Stripe shows.`,
    );
  const used = budget?.capMicro
    ? (budget.spentMicro + budget.reservedMicro) / budget.capMicro
    : 0;
  if (budget && used >= 1)
    lines.push(
      poolOpen
        ? `OpenRouter's free AI is used up for ${budget.period}: free builds go on from the Anthropic credit, and other free AI is refused to new people until it resets.`
        : `Free AI is used up for ${budget.period}: new people are refused until it resets.`,
    );
  else if (
    budget &&
    budget.spentMicro + budget.reservedMicro + budget.buildMicro >
      budget.capMicro
  )
    lines.push(
      `${poolOpen ? "OpenRouter's free AI" : "Free AI"} has too little left for a build (${usd(budget.spentMicro + budget.reservedMicro)} of ${usd(budget.capMicro)} used): ${poolOpen ? "free builds go on from the Anthropic credit." : "new builds are refused until it resets."}`,
    );
  else if (budget && used >= 0.8)
    lines.push(
      `Free AI is ${Math.round(used * 100)}% used (${usd(budget.spentMicro + budget.reservedMicro)} of ${usd(budget.capMicro)}).`,
    );
  if (upstream?.level === "out")
    lines.push(
      "OpenRouter credit is out: paid AI is paused. Add credit on OpenRouter or raise the paid key's limit.",
    );
  else if (upstream?.level === "low")
    lines.push(
      `OpenRouter credit is low: ${upstream.remainingUsd === null ? "unknown" : `$${upstream.remainingUsd.toFixed(2)}`} left. Check auto top-up and the paid key's $${PAID_KEY.limitUsd} limit.`,
    );
  if (upstream?.keyProblem === "refused")
    lines.push(
      "OpenRouter refuses the paid key (deleted, disabled or mistyped): paid AI fails. Check the key on OpenRouter.",
    );
  else if (upstream?.keyProblem)
    lines.push("The paid OpenRouter key couldn't be checked today.");
  if (freeKeyRefused)
    lines.push(
      "OpenRouter refuses the free AI's key (deleted, disabled or mistyped): free AI fails. Check the key on OpenRouter.",
    );
  // 8 December 2026: the account ran dry while only the paid key's own limit was visible.
  if (upstream?.account === "unknown") {
    lines.push(
      upstream.accountProblem === "read_failed"
        ? "OpenRouter's account balance couldn't be read today, so paid AI can't pause before the account runs out. Check the management key on OpenRouter."
        : "OpenRouter's account balance isn't visible: add OPENROUTER_MANAGEMENT_KEY (cd apps/worker && npx wrangler secret put OPENROUTER_MANAGEMENT_KEY), or paid AI can't pause before the account runs out.",
    );
  }
  const days = daysUntil(PAID_KEY.expiresOn, now);
  if (days < 0)
    lines.push(
      `The paid OpenRouter key expired on ${PAID_KEY.expiresOn}: paid AI has stopped. Renew it on OpenRouter.`,
    );
  else if (days === 0)
    lines.push(
      `The paid OpenRouter key expires today (${PAID_KEY.expiresOn}). Renew it on OpenRouter.`,
    );
  else if (days <= DAILY_REMINDER_FROM || REMINDER_DAYS.includes(days))
    lines.push(
      `Reminder: the paid OpenRouter key expires in ${plural(days, "day")} (${PAID_KEY.expiresOn}). Renew or raise it.`,
    );
  if (reports?.rewardFeedback.new && lines.length)
    lines.push(
      `Also: ${plural(reports.rewardFeedback.new, "feedback message")} waiting for an award decision.`,
    );
  return lines;
}

export function alertText(
  lines: string[],
  adminUrl: string,
): { subject: string; text: string } {
  return {
    subject: `Practice Lab: ${lines.length === 1 ? lines[0]!.slice(0, 80) : `${lines.length} things need you`}`,
    text: `${lines.map((l) => `- ${l}`).join("\n")}\n\nOpen the admin page: ${adminUrl}\n\n(Sent by the Practice Lab Worker's daily check. It only emails when something needs you.)\n`,
  };
}

/** Cloudflare's send_email binding. */
export interface SendEmail {
  send(message: unknown): Promise<void>;
}

/** A file sent with an email. Its name and type are the Worker's own words, never a sender's. */
export interface EmailAttachment {
  name: string;
  type: string;
  base64: string;
}

/** Base64 in lines of 76, as email requires. */
const base64Lines = (base64: string) =>
  (base64.match(/.{1,76}/g) ?? []).join("\r\n");

function base64Text(text: string) {
  let binary = "";
  for (const byte of new TextEncoder().encode(text))
    binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** A plain-text email, with any attachments, as raw MIME for Cloudflare's EmailMessage. */
export function rawEmail(
  from: string,
  to: string,
  subject: string,
  text: string,
  now: Date,
  attachments: EmailAttachment[] = [],
): string {
  const id = `<${now.getTime()}.${Math.random().toString(36).slice(2)}@${from.split("@")[1] ?? "practicelab"}>`;
  const head = [
    `From: Practice Lab <${from}>`,
    `To: ${to}`,
    `Subject: ${subject.replace(/[\r\n]+/g, " ")}`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: ${id}`,
    "MIME-Version: 1.0",
  ];
  if (attachments.length) {
    // Every part is base64, which has no "-", so nothing sent can end a part early.
    const boundary = `--practice-lab-${crypto.randomUUID()}`;
    return [
      ...head,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: base64",
      "",
      base64Lines(base64Text(text)),
      ...attachments.flatMap((file) => [
        `--${boundary}`,
        `Content-Type: ${file.type}; name="${file.name}"`,
        `Content-Disposition: attachment; filename="${file.name}"`,
        "Content-Transfer-Encoding: base64",
        "",
        base64Lines(file.base64),
      ]),
      `--${boundary}--`,
      "",
    ].join("\r\n");
  }
  return [
    ...head,
    "Content-Type: text/plain; charset=utf-8",
    // Base64 keeps every line short, however long one of the text's is: mail servers may refuse one over 998 bytes.
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(base64Text(text.replace(/\r?\n/g, "\r\n"))),
  ].join("\r\n");
}

export async function sendAlert(
  binding: SendEmail,
  from: string,
  to: string,
  subject: string,
  text: string,
  now: Date,
  attachments: EmailAttachment[] = [],
): Promise<void> {
  // The runtime's own module; only loaded when the binding exists (never in tests or the build).
  const name = "cloudflare:email";
  const { EmailMessage } = (await import(/* @vite-ignore */ name)) as {
    EmailMessage: new (from: string, to: string, raw: string) => unknown;
  };
  await binding.send(
    new EmailMessage(
      from,
      to,
      rawEmail(from, to, subject, text, now, attachments),
    ),
  );
}

export interface DailyAlertDeps {
  overview(now: number): Promise<AdminOverview>;
  budget(now: Date): Promise<NonNullable<AlertInput["budget"]>>;
  poolOpen?: () => Promise<boolean>;
  upstream?: () => Promise<UpstreamCredit>;
  freeKeyRefused?: () => Promise<boolean>;
  adminUrl: string;
  /** Sends the email; without it the alert is only logged. */
  send?: (subject: string, text: string) => Promise<void>;
  log?: (line: string) => void;
}

/** The cron's job: check, and email only when something's wrong. Returns the lines found. */
export async function runDailyAlert(
  deps: DailyAlertDeps,
  now: Date,
): Promise<string[]> {
  const log = deps.log ?? ((line: string) => console.log(line));
  const failed = (what: string) => (error: unknown) => {
    log(`daily alert: couldn't read ${what}: ${String(error)}`);
    return null;
  };
  const [reports, budget, poolOpen, upstream, freeKeyRefused] =
    await Promise.all([
      deps.overview(now.getTime()).catch(failed("payments")),
      deps.budget(now).catch(failed("the free AI budget")),
      deps.poolOpen ? deps.poolOpen().catch(() => false) : false,
      deps.upstream ? deps.upstream().catch(() => null) : null,
      deps.freeKeyRefused ? deps.freeKeyRefused().catch(() => false) : false,
    ]);
  const lines = alertLines({
    reports,
    budget,
    poolOpen,
    upstream,
    freeKeyRefused,
    now: now.getTime(),
  });
  if (!lines.length) {
    log("daily alert: nothing needs attention");
    return lines;
  }
  const { subject, text } = alertText(lines, deps.adminUrl);
  if (!deps.send) {
    log(`daily alert (no ALERT_EMAIL binding, not sent): ${subject}\n${text}`);
    return lines;
  }
  // Once more if it fails: a missed email looks like a quiet day.
  await deps.send(subject, text).catch(() => deps.send!(subject, text));
  log(`daily alert sent: ${subject}`);
  return lines;
}
