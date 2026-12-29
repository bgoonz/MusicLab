import { apiFetch, messageHasSecret } from "@practice-lab/protocol";
import { t } from "../i18n";

/**
 * Whether a feedback message looks like a credential, so the browser can skip the public GitHub
 * copy. One list with the Worker, which checks again and is the real gate (packages/protocol).
 */
export { messageHasSecret };

export type FeedbackChannel = { ok: true } | { ok: false; error: string };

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
  fetchImpl?: typeof fetch,
): Promise<FeedbackDelivery> {
  const text = input.message.trim();
  const postIssue =
    input.fileIssue && Boolean(input.api) && !messageHasSecret(text);

  // Sent once each: a repeat could be a second email or a second issue.
  const email = apiFetch(
    "never",
    `https://formspree.io/f/${encodeURIComponent(input.formId)}`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: text,
        ...(input.email.trim() ? { email: input.email.trim() } : {}),
        ...input.extra,
        page: input.page,
        _subject: input.subject,
      }),
    },
    { fetch: fetchImpl },
  )
    .then(async (response) => {
      if (response.ok) return { ok: true as const };
      const body = (await response.json().catch(() => null)) as {
        errors?: { message: string }[];
      } | null;
      return {
        ok: false as const,
        error:
          body?.errors?.map((entry) => entry.message).join(" ") ||
          t("The form service answered {status}.", { status: response.status }),
      };
    })
    .catch(() => ({
      ok: false as const,
      error: t("The email couldn't be sent."),
    }));

  const issue = postIssue
    ? apiFetch(
        "never",
        `${input.api.replace(/\/$/, "")}/feedback`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, page: input.page }),
        },
        { fetch: fetchImpl },
      )
        .then(async (response) => {
          const body = (await response.json().catch(() => null)) as {
            issue?: unknown;
            error?: unknown;
          } | null;
          if (response.ok && typeof body?.issue === "number")
            return { ok: true as const, number: body.issue };
          return {
            ok: false as const,
            error:
              typeof body?.error === "string"
                ? body.error
                : t("The public issue couldn't be filed."),
          };
        })
        .catch(() => ({
          ok: false as const,
          error: t("The public issue couldn't be filed."),
        }))
    : Promise.resolve(null);

  const [emailResult, issueResult] = await Promise.all([email, issue]);
  return { email: emailResult, issue: issueResult };
}
