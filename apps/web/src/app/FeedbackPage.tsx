import { Link, useLocation } from "react-router";
import { ContactForm } from "./ContactForm";
import { usePageMeta } from "./page-meta";

export { FEEDBACK_FORM } from "./ContactForm";

/** Send feedback straight to the maintainer through Formspree. */
export function FeedbackPage() {
  usePageMeta("Feedback | Practice Lab", "Send feedback about Practice Lab.", { index: false });
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "";

  return (
    <main className="page narrow feedback">
      <h1>Send feedback</h1>
      <ContactForm
        subject="Practice Lab feedback"
        page={from}
        fileIssue
        intro={<p className="muted">Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.</p>}
        sent={
          <>
            <p data-testid="feedback-sent">Thanks! Your message was sent. Got another? Write it below.</p>
            <p><Link to={from || "/"}>Back to practicing</Link></p>
          </>
        }
      />
    </main>
  );
}
