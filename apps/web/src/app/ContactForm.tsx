import { useState, type ReactNode } from "react";
import { FREE_API } from "../services/generation";
import { classes } from "./classes";
import { messageHasSecret } from "./public-feedback";
import styles from "./ContactForm.module.css";

const c = classes(styles);

/** The Formspree form id (formspree.io/f/{id}), set at build time. Empty: no contact or feedback form. */
export const FEEDBACK_FORM: string = import.meta.env.VITE_FORMSPREE_FORM ?? "";

type SendState = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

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
export function ContactForm({ subject, page = "", intro, messageLabel = "Message", sendLabel = "Send", sent, fileIssue = false, initialMessage = "", extra = {} }: ContactFormProps) {
  const [message, setMessage] = useState(initialMessage);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<SendState>({ kind: "idle" });

  if (!FEEDBACK_FORM) return <p className={c("muted")}>The contact form isn't set up on this copy of Practice Lab.</p>;

  async function send() {
    setState({ kind: "sending" });
    try {
      const response = await fetch(`https://formspree.io/f/${encodeURIComponent(FEEDBACK_FORM)}`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), ...(email.trim() ? { email: email.trim() } : {}), ...extra, page, _subject: subject }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { errors?: { message: string }[] } | null;
        throw new Error(body?.errors?.map((e) => e.message).join(" ") || `The form service answered ${response.status}.`);
      }
      // The issue is a copy for the work queue: the email is what counts, so a failure here is ignored.
      // A message that looks like a key is emailed only. The Worker refuses it too.
      if (fileIssue && FREE_API && !messageHasSecret(message.trim())) {
        void fetch(`${FREE_API}/feedback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: message.trim(), page }),
        }).catch(() => undefined);
      }
      setState({ kind: "sent" });
      setMessage("");
    } catch (error) {
      setState({ kind: "error", message: (error as Error).message });
    }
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
      {state.kind === "sent" && <div className={c("feedback-sent")} role="status">{sent}</div>}
      <label>
        <span>{messageLabel}</span>
        <textarea required rows={7} maxLength={5000} value={message} data-testid="feedback-message" onChange={(event) => { setMessage(event.target.value); if (state.kind === "sent") setState({ kind: "idle" }); }} />
      </label>
      <label>
        <span>Your email <span className={c("muted")}>(optional, if you'd like a reply)</span></span>
        <input type="email" maxLength={200} value={email} autoComplete="email" onChange={(event) => setEmail(event.target.value)} />
      </label>
      <div className={c("row")}>
        <button type="submit" className={c("primary")} data-testid="feedback-send" disabled={state.kind === "sending" || !message.trim()}>
          {state.kind === "sending" ? "Sending…" : sendLabel}
        </button>
        {state.kind === "error" && <span className={c("error")} role="alert">Couldn't send: {state.message}</span>}
      </div>
      {fileIssue && messageHasSecret(message) && (
        <p className={c("error small")} role="status">This looks like a key or token. It will be emailed privately and will not be posted on GitHub. Take it out if you didn't mean to include it.</p>
      )}
      <p className={c("muted small")}>
        Sent with Formspree. Your message and email (if you give one) are only used to read and answer it.
        {fileIssue && FREE_API && " Your message (never your email) is also posted as an issue on Practice Lab's public GitHub page, so requests can be tracked: leave out anything private, including keys."}
      </p>
    </form>
  );
}
