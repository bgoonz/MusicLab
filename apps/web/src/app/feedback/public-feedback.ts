import { apiFetch, messageHasSecret } from "@practice-lab/protocol";
import { t } from "../../i18n";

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
  /** Whether the pictures reached the owner. Null when there were none. */
  pictures: { ok: boolean } | null;
}

/**
 * Pictures (JPEG data URLs from preparePromptImage) to the Worker, which emails them to the owner with the message
 * and never posts them. Also by itself, to try pictures again after their message went.
 */
export async function deliverPictures(
  input: { api: string; message: string; page: string; pictures: string[] },
  fetchImpl?: typeof fetch,
): Promise<{ ok: boolean }> {
  if (!input.api) return { ok: false };
  try {
    // Sent once: a repeat could be a second email.
    const response = await apiFetch(
      "never",
      `${input.api.replace(/\/$/, "")}/feedback/pictures`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: input.message.trim(),
          page: input.page,
          pictures: input.pictures,
        }),
      },
      { fetch: fetchImpl },
    );
    const body = (await response.json().catch(() => null)) as {
      pictures?: unknown;
    } | null;
    return { ok: response.ok && body?.pictures === input.pictures.length };
  } catch {
    return { ok: false };
  }
}

/**
 * Email through Formspree and, when asked, a public GitHub issue through the Worker.
 * Each request runs on its own: a failure of one does not stop the other. The issue never
 * includes the email address. Pictures follow in a request of their own, whatever became of the message.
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
    pictures?: string[];
  },
  fetchImpl?: typeof fetch,
): Promise<FeedbackDelivery> {
  const text = input.message.trim();
  const postIssue =
    input.fileIssue && Boolean(input.api) && !messageHasSecret(text);

  const pictures = input.pictures ?? [];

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
        ...(pictures.length
          ? { pictures: `${pictures.length} added, in a separate email` }
          : {}),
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
          body: JSON.stringify({
            message: text,
            page: input.page,
            ...(pictures.length ? { pictures: pictures.length } : {}),
          }),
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
  return {
    email: emailResult,
    issue: issueResult,
    pictures: pictures.length
      ? await deliverPictures(
          { api: input.api, message: text, page: input.page, pictures },
          fetchImpl,
        )
      : null,
  };
}
