import { Link, useLocation } from "react-router";
import { ContactForm } from "./ContactForm";
import { usePageMeta } from "./page-meta";
import { PAID_LIMIT_TOPIC } from "./PaidLimitNotice";
import { useServices } from "./services";

export { FEEDBACK_FORM } from "./ContactForm";

/** Send feedback straight to the maintainer through Formspree. */
export function FeedbackPage() {
  usePageMeta("Feedback | Practice Lab", "Send feedback about Practice Lab.", { index: false });
  const location = useLocation();
  const state = location.state as { from?: string; topic?: string } | null;
  const from = state?.from ?? "";
  const { user } = useServices();
  // Reporting a paid spending limit (from PaidLimitNotice) earns $5 of credits, added by hand; the
  // email carries the account id so the right account gets them. Not filed as a public issue.
  const reward = state?.topic === PAID_LIMIT_TOPIC && !user.isGuest;

  if (reward) {
    return (
      <main className="page narrow feedback">
        <h1>Report the AI limit</h1>
        <ContactForm
          subject="Practice Lab: paid AI limit report ($5 reward)"
          page={from}
          extra={{ account: user.id, reward: "500 credits" }}
          initialMessage={"Paid AI stopped with a spending limit.\nWhat I was doing: "}
          sendLabel="Send report"
          intro={<p className="muted">Practice Lab is still in testing, so its AI spending has set limits. Tell us what you were doing when it stopped. Once we've read it, we'll add <strong>$5 of credits (500)</strong> to your account, usually within a day or two. Your account is attached to this report so the credits reach you.</p>}
          sent={
            <>
              <p data-testid="feedback-sent">Thanks for the report! We'll add your $5 of credits once we've read it.</p>
              <p><Link to={from || "/"}>Back to practicing</Link></p>
            </>
          }
        />
      </main>
    );
  }

  return (
    <main className="page narrow feedback">
      <h1>Send feedback</h1>
      <ContactForm
        subject="Practice Lab feedback"
        page={from}
        fileIssue
        intro={
          <>
            <p className="muted">Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.</p>
            <p className="muted">Reporting a security problem? Use the <Link to="/about#contact">About page form</Link> instead. That message is emailed privately and is not posted on GitHub.</p>
          </>
        }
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
