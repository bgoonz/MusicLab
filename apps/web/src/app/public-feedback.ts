/**
 * Whether a feedback message looks like a credential, so the browser can skip the public GitHub
 * copy. The Worker (`apps/worker/src/feedback.ts`) repeats these patterns and is the real gate.
 */
const SECRET_PATTERNS = [
  /\bsk_(?:live|test)_[A-Za-z0-9]{8,}/,
  /\brk_(?:live|test)_[A-Za-z0-9]{8,}/,
  /\bsk-or-v1-[A-Za-z0-9]{8,}/,
  /\bsk-ant-[A-Za-z0-9_-]{8,}/,
  /\bghp_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{16,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----/,
  /\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{8,}/,
];

export function messageHasSecret(message: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(message));
}

export type FeedbackChannel =
  | { ok: true }
  | { ok: false; error: string };

export interface FeedbackDelivery {
  email: FeedbackChannel;
  /** Null when no public issue was attempted (private form, or the message looks like a key). */
  issue: ({ ok: true; number: number } | { ok: false; error: string }) | null;
}

/**
 * Email through Formspree and, when asked, a public GitHub issue through the Worker.
 * Each request runs on its own: a failure of one does not stop the other. The issue never
 * includes the email address.
 */
export async function deliverFeedback(
  input: {
    formId: string;
    api: string;
    fileIssue: boolean;
    message: string;
    email: string;
    page: string;
    subject: string;
    extra: Record<string, string>;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<FeedbackDelivery> {
  const text = input.message.trim();
  const postIssue = input.fileIssue && Boolean(input.api) && !messageHasSecret(text);

  const email = fetchImpl(`https://formspree.io/f/${encodeURIComponent(input.formId)}`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      message: text,
      ...(input.email.trim() ? { email: input.email.trim() } : {}),
      ...input.extra,
      page: input.page,
      _subject: input.subject,
    }),
  }).then(async (response) => {
    if (response.ok) return { ok: true as const };
    const body = (await response.json().catch(() => null)) as { errors?: { message: string }[] } | null;
    return { ok: false as const, error: body?.errors?.map((entry) => entry.message).join(" ") || `The form service answered ${response.status}.` };
  }).catch(() => ({ ok: false as const, error: "The email couldn't be sent." }));

  const issue = postIssue
    ? fetchImpl(`${input.api.replace(/\/$/, "")}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, page: input.page }),
      }).then(async (response) => {
        const body = (await response.json().catch(() => null)) as { issue?: unknown; error?: unknown } | null;
        if (response.ok && typeof body?.issue === "number") return { ok: true as const, number: body.issue };
        return { ok: false as const, error: typeof body?.error === "string" ? body.error : "The public issue couldn't be filed." };
      }).catch(() => ({ ok: false as const, error: "The public issue couldn't be filed." }))
    : Promise.resolve(null);

  const [emailResult, issueResult] = await Promise.all([email, issue]);
  return { email: emailResult, issue: issueResult };
}
