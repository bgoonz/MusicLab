import { useState, type ReactNode } from "react";
import { FREE_API } from "../services/generation";
import { classes } from "./classes";
import {
  deliverFeedback,
  messageHasSecret,
  type FeedbackDelivery,
} from "./public-feedback";
import styles from "./ContactForm.module.css";
import { Button, Field, Notice } from "../ui";

const c = classes(styles);

/** The Formspree form id (formspree.io/f/{id}), set at build time. Empty: no contact or feedback form. */
export const FEEDBACK_FORM: string = import.meta.env.VITE_FORMSPREE_FORM ?? "";

type SendState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "error"; message: string }
  | { kind: "sent"; delivery: FeedbackDelivery };

interface ContactFormProps {
  /** Subject line of the email Formspree sends. */
  subject: string;
  /** The page the message is about, included so replies have context. */
  page?: string;
  intro?: ReactNode;
  messageLabel?: string;
  sendLabel?: string;
  /** Shown above the form once a message is sent; the form stays, empty, for another one. */
  sent: ReactNode;
  /** Also file the message (never the email) as a public GitHub issue, so requests become a work queue. */
  fileIssue?: boolean;
  /** Text the message box starts with. */
  initialMessage?: string;
  /** Extra fields for the email only (never the public issue), e.g. the account to credit. */
  extra?: Record<string, string>;
}

/** A message (and optional reply email) sent straight to the maintainer through Formspree. */
export function ContactForm({
  subject,
  page = "",
  intro,
  messageLabel = "Message",
  sendLabel = "Send",
  sent,
  fileIssue = false,
  initialMessage = "",
  extra = {},
}: ContactFormProps) {
  const [message, setMessage] = useState(initialMessage);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<SendState>({ kind: "idle" });

  if (!FEEDBACK_FORM)
    return (
      <p className={c("muted")}>
        The contact form isn't set up on this copy of Practice Lab.
      </p>
    );

  async function send() {
    setState({ kind: "sending" });
    const delivery = await deliverFeedback({
      formId: FEEDBACK_FORM,
      api: FREE_API,
      fileIssue,
      message,
      email,
      page,
      subject,
      extra,
    });
    if (!delivery.email.ok && !delivery.issue?.ok) {
      const parts = [delivery.email.error];
      if (delivery.issue && !delivery.issue.ok)
        parts.push(delivery.issue.error);
      setState({ kind: "error", message: parts.join(" ") });
      return;
    }
    setState({ kind: "sent", delivery });
    setMessage("");
  }

  return (
    <form
      className={c("feedback-form")}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {intro}
      {state.kind === "sent" && state.delivery.email.ok && (
        <Notice tone="good" className={c("feedback-sent")} role="status">
          {sent}
          {state.delivery.issue?.ok && (
            <p data-testid="feedback-issue">
              Also filed as public GitHub issue #{state.delivery.issue.number}.
            </p>
          )}
          {state.delivery.issue && !state.delivery.issue.ok && (
            <p data-testid="feedback-issue-error">
              The public issue wasn't filed: {state.delivery.issue.error} The
              email still went through.
            </p>
          )}
        </Notice>
      )}
      {state.kind === "sent" &&
        !state.delivery.email.ok &&
        state.delivery.issue?.ok && (
          <Notice tone="good" className={c("feedback-sent")} role="status">
            <p data-testid="feedback-issue">
              Filed as public GitHub issue #{state.delivery.issue.number}. The
              email didn't send: {state.delivery.email.error}
            </p>
          </Notice>
        )}
      <Field label={messageLabel}>
        <textarea
          required
          rows={7}
          maxLength={5000}
          value={message}
          data-testid="feedback-message"
          onChange={(event) => {
            setMessage(event.target.value);
            if (state.kind === "sent") setState({ kind: "idle" });
          }}
        />
      </Field>
      <Field
        label={
          <>
            Your email{" "}
            <span className={c("muted")}>
              (optional, if you'd like a reply)
            </span>
          </>
        }
      >
        <input
          type="email"
          maxLength={200}
          value={email}
          autoComplete="email"
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <div className={c("row")}>
        <Button
          type="submit"
          variant="primary"
          data-testid="feedback-send"
          disabled={state.kind === "sending" || !message.trim()}
        >
          {state.kind === "sending" ? "Sending…" : sendLabel}
        </Button>
        {state.kind === "error" && (
          <span className={c("error")} role="alert">
            Couldn't send: {state.message}
          </span>
        )}
      </div>
      {fileIssue && messageHasSecret(message) && (
        <p className={c("error small")} role="status">
          This looks like a key or token. It will be emailed privately and will
          not be posted on GitHub. Take it out if you didn't mean to include it.
        </p>
      )}
      <p className={c("muted small")}>
        Sent with Formspree. Your message and email (if you give one) are only
        used to read and answer it.
        {fileIssue &&
          FREE_API &&
          " The same message, without your email, is also posted as an issue on Practice Lab's public GitHub page. The email and the issue are sent separately, so one can succeed if the other doesn't. Leave out anything private, including keys."}
      </p>
    </form>
  );
}
