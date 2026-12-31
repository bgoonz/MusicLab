import { Link, useLocation, useSearchParams } from "react-router";
import { ContactForm } from "./ContactForm";
import { usePageMeta } from "../page-meta";
import { PAID_LIMIT_TOPIC } from "../credits/PaidLimitNotice";
import { RewardFeedbackForm } from "./RewardFeedbackForm";
import { PageHeader } from "../../ui";
import { feedbackAppLine } from "../banners/app-versions";
import { useAppVersion } from "../banners/use-app-version";
import { IS_NATIVE } from "../../platform";
import { t } from "../../i18n";
import { Text } from "../text/RichText";
import { feedbackScene } from "../../art/pages";

export { FEEDBACK_FORM } from "./feedback-form";

/** Send feedback straight to the maintainer through Formspree. */
export function FeedbackPage() {
  usePageMeta(
    t("Feedback | Practice Lab"),
    t("Send feedback about Practice Lab."),
    { index: false },
  );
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
        <PageHeader
          art={feedbackScene}
          size="small"
          title={t("Report the AI limit")}
        />
        <RewardFeedbackForm
          topic="paid-limit"
          page={from}
          initialMessage={t(
            "Paid AI stopped with a spending limit.\nWhat I was doing: ",
          )}
          sendLabel={t("Send report")}
          intro={
            <p className="muted">
              <Text>
                {t(
                  "Practice Lab is still in testing, so its AI spending has set limits. Tell us what you were doing when it stopped. Once we've read it, we'll add **$5 of credits (500)** to your account, usually within a day or two.",
                )}
              </Text>
            </p>
          }
          sent={
            <>
              <p data-testid="feedback-sent">
                {t(
                  "Thanks for the report! We'll add your $5 of credits once we've read it.",
                )}
              </p>
              <p>
                <Link to={from || "/"}>{t("Back to practicing")}</Link>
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
        <PageHeader
          art={feedbackScene}
          size="small"
          title={t("Share your feedback")}
        />
        <RewardFeedbackForm
          topic="promotion"
          page={from}
          intro={
            <>
              <p>
                {t(
                  "Tell us what's confusing, broken, slow or missing, and what you'd change. Specifics help most: which page, what you tried, what you expected.",
                )}
              </p>
              <p className="muted">
                <Text>
                  {t(
                    "If we use your feedback, we'll add **500 free credits** to your account for paid AI.",
                  )}
                </Text>
              </p>
            </>
          }
          sent={
            <>
              <p data-testid="feedback-sent">
                {t(
                  "Thanks! We read every message. If we use yours, the credits will show up in your account. Got more? Write it below.",
                )}
              </p>
              <p>
                <Link to={from || "/"}>{t("Back to practicing")}</Link>
              </p>
            </>
          }
        />
      </main>
    );
  }

  return (
    <main className="page narrow feedback">
      <PageHeader art={feedbackScene} size="small" title={t("Send feedback")} />
      <ContactForm
        subject="Practice Lab feedback"
        page={from}
        fileIssue
        speakAndShow
        extra={appVersion ? { app: feedbackAppLine(appVersion) } : undefined}
        intro={
          <>
            <p className="muted">
              {t(
                "Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.",
              )}
            </p>
            <p className="muted">
              <Text>
                {t(
                  "Reporting a security problem? Use the [About page form](/about#contact) instead. That message is emailed privately and is not posted on GitHub.",
                )}
              </Text>
            </p>
          </>
        }
        sent={
          <>
            <p data-testid="feedback-sent">
              {t("Thanks! Your message was sent. Got another? Write it below.")}
            </p>
            <p>
              <Link to={from || "/"}>{t("Back to practicing")}</Link>
            </p>
          </>
        }
      />
    </main>
  );
}
