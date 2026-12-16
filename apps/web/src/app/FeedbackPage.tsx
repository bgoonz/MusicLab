import { Link, useLocation, useSearchParams } from "react-router";
import { ContactForm } from "./ContactForm";
import { usePageMeta } from "./page-meta";
import { PAID_LIMIT_TOPIC } from "./PaidLimitNotice";
import { RewardFeedbackForm } from "./RewardFeedbackForm";
import { PageHeader } from "../ui";
import { feedbackAppLine } from "./app-versions";
import { useAppVersion } from "./use-app-version";
import { IS_NATIVE } from "../platform";

export { FEEDBACK_FORM } from "./ContactForm";

/** Send feedback straight to the maintainer through Formspree. */
export function FeedbackPage() {
  usePageMeta("Feedback | Practice Lab", "Send feedback about Practice Lab.", {
    index: false,
  });
  const location = useLocation();
  const state = location.state as { from?: string; topic?: string } | null;
  const from = state?.from ?? "";
  const [search] = useSearchParams();
  // From the app, the email says which version and build sent it (never the public issue).
  const appVersion = useAppVersion();
  // Reporting a paid spending limit (from PaidLimitNotice) or answering the promotion banner
  // (/feedback?reward) can earn credits: that feedback goes to the Worker with the account, and
  // staff award the credits from the admin page. Neither is filed as a public issue.
  // The phone apps have no AI builder and never offer credits (App Review 3.1.1, M-1 of
  // professionalization pass 3): there, both open the ordinary feedback form below, and the
  // build leaves these two forms out.
  if (!IS_NATIVE && state?.topic === PAID_LIMIT_TOPIC) {
    return (
      <main className="page narrow feedback">
        <PageHeader size="small" title="Report the AI limit" />
        <RewardFeedbackForm
          topic="paid-limit"
          page={from}
          initialMessage={
            "Paid AI stopped with a spending limit.\nWhat I was doing: "
          }
          sendLabel="Send report"
          intro={
            <p className="muted">
              Practice Lab is still in testing, so its AI spending has set
              limits. Tell us what you were doing when it stopped. Once we've
              read it, we'll add <strong>$5 of credits (500)</strong> to your
              account, usually within a day or two.
            </p>
          }
          sent={
            <>
              <p data-testid="feedback-sent">
                Thanks for the report! We'll add your $5 of credits once we've
                read it.
              </p>
              <p>
                <Link to={from || "/"}>Back to practicing</Link>
              </p>
            </>
          }
        />
      </main>
    );
  }
  if (!IS_NATIVE && search.has("reward")) {
    return (
      <main className="page narrow feedback">
        <PageHeader size="small" title="Brutal, actionable feedback" />
        <RewardFeedbackForm
          topic="promotion"
          page={from}
          intro={
            <>
              <p>
                Tell me what's confusing, broken, slow or missing, and what
                you'd change. Be specific: which page, what you tried, what you
                expected.
              </p>
              <p className="muted">
                If I use your feedback, I'll add{" "}
                <strong>$5 of free credits (500)</strong> to your account for
                paid AI.
              </p>
            </>
          }
          sent={
            <>
              <p data-testid="feedback-sent">
                Thanks! I read every one. If I use it, the credits will show up
                in your account. Got more? Write it below.
              </p>
              <p>
                <Link to={from || "/"}>Back to practicing</Link>
              </p>
            </>
          }
        />
      </main>
    );
  }

  return (
    <main className="page narrow feedback">
      <PageHeader size="small" title="Send feedback" />
      <ContactForm
        subject="Practice Lab feedback"
        page={from}
        fileIssue
        extra={appVersion ? { app: feedbackAppLine(appVersion) } : undefined}
        intro={
          <>
            <p className="muted">
              Ideas, bugs, a tool you wish existed: it all goes straight to the
              person who builds Practice Lab.
            </p>
            <p className="muted">
              Reporting a security problem? Use the{" "}
              <Link to="/about#contact">About page form</Link> instead. That
              message is emailed privately and is not posted on GitHub.
            </p>
          </>
        }
        sent={
          <>
            <p data-testid="feedback-sent">
              Thanks! Your message was sent. Got another? Write it below.
            </p>
            <p>
              <Link to={from || "/"}>Back to practicing</Link>
            </p>
          </>
        }
      />
    </main>
  );
}
