import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { apiFetch, messageHasSecret } from "@practice-lab/protocol";
import type { EmailAttachment } from "../admin/alerts";
import type { D1Database } from "../ai/store";
import { MAX_BYTES, feedbackPictures, pictureCount } from "./pictures";

export interface FeedbackDeps {
  appOrigins: string[];
  /** "owner/name" of the GitHub repository the issues go to. */
  repo: string;
  /** A GitHub token that can create issues there (the GITHUB_TOKEN secret). Unset: feedback is refused. */
  token?: string;
  db: D1Database;
  /** Emails the owner a message's pictures. Without it (no ALERT_EMAIL binding) pictures are refused. */
  sendPictures?: (
    subject: string,
    text: string,
    pictures: EmailAttachment[],
  ) => Promise<void>;
  fetch?: typeof fetch;
  now?: () => Date;
}

/** How many messages one sender, and everyone together, can turn into issues. */
export const FEEDBACK_LIMITS = {
  perSenderPerHour: 5,
  perSenderPerDay: 20,
  allPerDay: 100,
};

const MAX_MESSAGE = 5000;

/**
 * A message that looks like a credential. One list with the browser's check, in
 * packages/protocol (secrets.ts); the Worker's check is the real gate.
 */
export { messageHasSecret };

/**
 * A page path safe to print on a public issue. `null` means the path is private (a room, a tool
 * record, a lesson) and must not be printed. `""` means there is no usable path.
 */
const PRIVATE_PAGE =
  /^\/(?:live\/.+|t\/.+|routines\/.+|shared\/.+|lessons\/(?!new$).+|settings(?:\/.*)?|admin(?:\/.*)?|calendar(?:\/.*)?|profile(?:\/.*)?|posts\/.+|dev\/.+|audio(?:\/.*)?)$/;

export function publicIssuePage(page: string): string | null {
  if (!page) return "";
  if (!/^\/[\w\-/.]{0,200}$/.test(page)) return "";
  if (PRIVATE_PAGE.test(page)) return null;
  return page;
}

/** The issue title: the message's first line, shortened. */
export function issueTitle(message: string) {
  const line = message.trim().split(/\r?\n/)[0]!.replace(/\s+/g, " ").trim();
  return `Feedback: ${line.length > 70 ? `${line.slice(0, 69).trimEnd()}…` : line}`;
}

/**
 * The issue body. The message is quoted as written, except that @mentions are broken (so a message
 * can't notify GitHub users) and nothing about the sender is included: no email, no account. Pictures
 * that were emailed are only counted: the issue is public, and they are not.
 */
export function issueBody(
  message: string,
  page: string | null,
  date: Date,
  pictures = 0,
) {
  const quoted = message
    .trim()
    .replace(/@(?=\w)/g, "@​")
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");
  const where =
    page === null
      ? "Sent from a private page"
      : page
        ? `Sent from \`${page.replace(/`/g, "")}\``
        : "Sent from the feedback form";
  const privately = pictures
    ? `\n\n${pictureCount(pictures)}, sent privately.`
    : "";
  return `${quoted}${privately}\n\n---\n${where} on ${date.toISOString().slice(0, 10)}. Filed automatically from Practice Lab's feedback form.`;
}

async function senderKey(ip: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`practice-lab-feedback:${ip}`),
  );
  return [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * POST /feedback { message, page?, pictures?, private? } → { ok: true, issue: number | null, pictures?: number }
 *
 * Files a message from the app's feedback form as a GitHub issue labelled "feedback", so requests
 * become a queue of work. The email copy still goes through Formspree from the browser; this only
 * makes the issue, and never sees the sender's email.
 *
 * Pictures (data URLs) go to the owner by email first, with the message; `pictures` in the answer is how many
 * went. With `private`, or when the message looks like a key, only that email is sent and no issue is made.
 */
export function createFeedbackApp(deps: FeedbackDeps) {
  const now = deps.now ?? (() => new Date());
  const app = new Hono();
  app.use(
    "/feedback",
    cors({
      origin: deps.appOrigins,
      allowMethods: ["POST", "OPTIONS"],
      allowHeaders: ["Content-Type"],
      maxAge: 86_400,
    }),
  );

  app.post("/feedback", bodyLimit({ maxSize: MAX_BYTES }), async (c) => {
    if (!deps.token)
      return c.json(
        { error: "Feedback issues aren't set up (no GITHUB_TOKEN secret)." },
        503,
      );
    const body = (await c.req.json().catch(() => null)) as {
      message?: unknown;
      page?: unknown;
      pictures?: unknown;
      private?: unknown;
    } | null;
    const message =
      typeof body?.message === "string" ? body.message.trim() : "";
    const page = publicIssuePage(
      typeof body?.page === "string" ? body.page : "",
    );
    if (!message) return c.json({ error: "Write a message first." }, 400);
    if (message.length > MAX_MESSAGE)
      return c.json({ error: `Keep it under ${MAX_MESSAGE} characters.` }, 400);
    const withPictures =
      Array.isArray(body?.pictures) && body.pictures.length > 0;
    const secret = messageHasSecret(message);
    // Before the rate-limit write, so a refused key doesn't use up the sender's issue quota.
    if (secret && !withPictures) {
      return c.json(
        {
          error:
            "That message looks like it includes a key or token. Remove it and send again. Nothing was posted. To report a security problem, use the contact form on the About page, which is not published.",
        },
        400,
      );
    }

    const at = now();
    const sender = await senderKey(
      c.req.header("CF-Connecting-IP") ?? "unknown",
    );
    const since = (ms: number) => new Date(at.getTime() - ms).toISOString();
    // One statement checks every limit and records the send, so messages sent at the same moment
    // can't all pass a count taken before any of them was recorded (security audit, task 32).
    // Report alerts share the table ("report:<uid>") and have their own limits (report-alert.ts).
    const recorded = await deps.db
      .prepare(
        `INSERT INTO feedback_sends (sender, sent_at) SELECT ?1, ?2
         WHERE (SELECT COUNT(*) FROM feedback_sends WHERE sender = ?1 AND sent_at > ?3) < ?4
           AND (SELECT COUNT(*) FROM feedback_sends WHERE sender = ?1 AND sent_at > ?5) < ?6
           AND (SELECT COUNT(*) FROM feedback_sends
                WHERE sender NOT LIKE 'report:%' AND sent_at > ?5) < ?7`,
      )
      .bind(
        sender,
        at.toISOString(),
        since(3_600_000),
        FEEDBACK_LIMITS.perSenderPerHour,
        since(86_400_000),
        FEEDBACK_LIMITS.perSenderPerDay,
        FEEDBACK_LIMITS.allPerDay,
      )
      .run();
    if (recorded.meta.changes !== 1) {
      return c.json(
        {
          error:
            "Lots of feedback has come in just now. Your message was still emailed; it'll be filed later.",
        },
        429,
      );
    }
    // Old rows are only needed for a day.
    await deps.db
      .prepare("DELETE FROM feedback_sends WHERE sent_at < ?")
      .bind(since(2 * 86_400_000))
      .run();

    // Before the issue, which says how many went. A failure here never stops the message.
    let sent = 0;
    if (withPictures) {
      const pictures = feedbackPictures(body!.pictures);
      if (pictures && deps.sendPictures) {
        try {
          await deps.sendPictures(
            `Practice Lab feedback: ${pictureCount(pictures.length)}`,
            `${message}\n\n---\nSent from ${typeof body?.page === "string" && body.page ? body.page.slice(0, 300) : "the feedback form"} on ${at.toISOString().slice(0, 10)}.\nThe pictures are private: they are in this email only. If the sender left an address, it is in the Formspree email with the same message.\n`,
            pictures,
          );
          sent = pictures.length;
        } catch (error) {
          console.error(
            "feedback pictures not sent",
            error instanceof Error ? error.message : "",
          );
        }
      }
    }
    const answer = withPictures ? { pictures: sent } : {};
    if (withPictures && (secret || body?.private === true))
      return c.json({ ok: true, issue: null, ...answer });

    // A repeat would open a second issue, so the sender presses again instead.
    const response = await apiFetch(
      "never",
      `https://api.github.com/repos/${deps.repo}/issues`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${deps.token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "User-Agent": "practice-lab-feedback",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify({
          title: issueTitle(message),
          body: issueBody(message, page, at, sent),
          labels: ["feedback"],
        }),
      },
      { fetch: deps.fetch },
    ).catch(() => null);
    if (!response?.ok) {
      console.error(
        "GitHub refused the feedback issue",
        response?.status,
        await response?.text().catch(() => ""),
      );
      return c.json({ error: "Couldn't file the issue.", ...answer }, 502);
    }
    const issue = (await response.json()) as { number: number };
    return c.json({ ok: true, issue: issue.number, ...answer });
  });
  return app;
}
