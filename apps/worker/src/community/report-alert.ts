import type { D1Database } from "../ai/store";

/**
 * An email to Bryan as soon as someone reports a Community tool (App Review 1.2 and 4.7.1: reports
 * get a timely response). The app files the report in Firestore (reports/, underReview/) as before,
 * then asks the Worker (POST /free/report-alert, signed in only) to send this; the Worker can't read
 * Firestore, so the daily alert can't see reports on its own. Sent through the same Email Routing
 * binding as the daily alert (ALERT_EMAIL, ALERT_TO, ALERT_FROM: docs/features/operations/admin-alerts.md).
 *
 * Limits use the feedback_sends table (no migration), with "report:<uid>" as the sender, so one
 * account can't flood the inbox. Nothing about the reporter is in the email.
 */

export const REPORT_ALERT_LIMITS = {
  perReporterPerDay: 5,
  allPerDay: 30,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const REASON_MAX = 500;

export interface ReportAlertInput {
  publishedId: string;
  reason: string;
}

/** The request body, or null when it isn't one the app sends. */
export function parseReportAlert(body: unknown): ReportAlertInput | null {
  if (!body || typeof body !== "object") return null;
  const { publishedId, reason } = body as Record<string, unknown>;
  if (typeof publishedId !== "string" || !/^[\w-]{1,200}$/.test(publishedId))
    return null;
  if (typeof reason !== "string" || !reason.trim()) return null;
  return { publishedId, reason: reason.trim().slice(0, REASON_MAX) };
}

/** The email: which tool, the reason as written, and where to act. */
export function reportAlertText(
  input: ReportAlertInput,
  siteUrl: string,
): { subject: string; text: string } {
  return {
    subject: "Practice Lab: a Community tool was reported",
    text: [
      "Someone reported a Community tool. It stays public, out of search, until you review it.",
      "",
      `Tool: ${siteUrl}/community/${input.publishedId}`,
      `Reason: ${input.reason.replace(/\s+/g, " ")}`,
      "",
      `Dismiss or unpublish it under Admin: ${siteUrl}/admin`,
      "App Review expects reports to be looked at promptly (within a day).",
    ].join("\n"),
  };
}

/** Counts this send if it's within the limits; false when one of them is reached. */
export async function takeReportAlertSlot(
  db: D1Database,
  uid: string,
  now: Date,
): Promise<boolean> {
  const sender = `report:${uid}`;
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const result = await db
    .prepare(
      `INSERT INTO feedback_sends (sender, sent_at) SELECT ?1, ?2
       WHERE (SELECT COUNT(*) FROM feedback_sends WHERE sender = ?1 AND sent_at > ?3) < ?4
         AND (SELECT COUNT(*) FROM feedback_sends WHERE sender LIKE 'report:%' AND sent_at > ?3) < ?5`,
    )
    .bind(
      sender,
      now.toISOString(),
      since,
      REPORT_ALERT_LIMITS.perReporterPerDay,
      REPORT_ALERT_LIMITS.allPerDay,
    )
    .run();
  return result.meta.changes > 0;
}

export interface ReportAlertDeps {
  db: D1Database;
  siteUrl: string;
  /** Sends the email; without it (no ALERT_EMAIL binding) the alert is only logged. */
  send?: (subject: string, text: string) => Promise<void>;
  log?: (line: string) => void;
}

export type ReportAlertOutcome =
  "sent" | "logged" | "limited" | "invalid" | "failed";

export async function reportAlert(
  deps: ReportAlertDeps,
  uid: string,
  body: unknown,
  now: Date,
): Promise<ReportAlertOutcome> {
  const log = deps.log ?? ((line: string) => console.log(line));
  const input = parseReportAlert(body);
  if (!input) return "invalid";
  if (!(await takeReportAlertSlot(deps.db, uid, now))) return "limited";
  const { subject, text } = reportAlertText(input, deps.siteUrl);
  if (!deps.send) {
    log(`report alert (no ALERT_EMAIL binding, not sent): ${text}`);
    return "logged";
  }
  try {
    await deps.send(subject, text);
    return "sent";
  } catch (error) {
    log(`report alert failed: ${(error as Error).message}`);
    return "failed";
  }
}
