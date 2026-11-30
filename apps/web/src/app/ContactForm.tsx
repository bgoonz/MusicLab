import { useState, type ReactNode } from "react";
import { classes } from "./classes";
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
  /** Shown in place of the form once the message is sent. */
  sent: ReactNode;
}

/** A message (and optional reply email) sent straight to the maintainer through Formspree. */
export function ContactForm({ subject, page = "", intro, messageLabel = "Message", sendLabel = "Send", sent }: ContactFormProps) {
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<SendState>({ kind: "idle" });

  if (!FEEDBACK_FORM) return <p className={c("muted")}>The contact form isn't set up on this copy of Practice Lab.</p>;
  if (state.kind === "sent") return <>{sent}</>;

  async function send() {
    setState({ kind: "sending" });
    try {
      const response = await fetch(`https://formspree.io/f/${encodeURIComponent(FEEDBACK_FORM)}`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), ...(email.trim() ? { email: email.trim() } : {}), page, _subject: subject }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { errors?: { message: string }[] } | null;
        throw new Error(body?.errors?.map((e) => e.message).join(" ") || `The form service answered ${response.status}.`);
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
      <label>
        <span>{messageLabel}</span>
        <textarea required rows={7} maxLength={5000} value={message} data-testid="feedback-message" onChange={(event) => setMessage(event.target.value)} />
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
      <p className={c("muted small")}>Sent with Formspree. Your message and email (if you give one) are only used to read and answer it.</p>
    </form>
  );
}
