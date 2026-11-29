import { useState } from "react";
import { Link, useLocation } from "react-router";

/** The Formspree form id (formspree.io/f/{id}), set at build time. Empty: no feedback form. */
export const FEEDBACK_FORM: string = import.meta.env.VITE_FORMSPREE_FORM ?? "";

type SendState = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

/** Send feedback straight to the maintainer through Formspree. */
export function FeedbackPage() {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "";
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<SendState>({ kind: "idle" });

  async function send() {
    setState({ kind: "sending" });
    try {
      const response = await fetch(`https://formspree.io/f/${encodeURIComponent(FEEDBACK_FORM)}`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), ...(email.trim() ? { email: email.trim() } : {}), page: from, _subject: "Practice Lab feedback" }),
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
    <main className="page narrow feedback">
      <h1>Send feedback</h1>
      {!FEEDBACK_FORM ? (
        <p className="muted">Feedback isn't set up on this copy of Practice Lab.</p>
      ) : state.kind === "sent" ? (
        <>
          <p data-testid="feedback-sent">Thanks! Your message was sent.</p>
          <p><Link to={from || "/"}>Back to practicing</Link></p>
        </>
      ) : (
        <form
          className="feedback-form"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <p className="muted">Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.</p>
          <label>
            <span>Message</span>
            <textarea required rows={7} maxLength={5000} value={message} data-testid="feedback-message" onChange={(event) => setMessage(event.target.value)} />
          </label>
          <label>
            <span>Your email <span className="muted">(optional, if you'd like a reply)</span></span>
            <input type="email" maxLength={200} value={email} autoComplete="email" onChange={(event) => setEmail(event.target.value)} />
          </label>
          <div className="row">
            <button type="submit" className="primary" data-testid="feedback-send" disabled={state.kind === "sending" || !message.trim()}>
              {state.kind === "sending" ? "Sending…" : "Send"}
            </button>
            {state.kind === "error" && <span className="error" role="alert">Couldn't send: {state.message}</span>}
          </div>
          <p className="muted small">Sent with Formspree. Your message and email (if you give one) are only used to read and answer your feedback.</p>
        </form>
      )}
    </main>
  );
}
