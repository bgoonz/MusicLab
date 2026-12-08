import { ADS_ISSUES, ADS_LINKS, ADS_REVIEW } from "./advertising";
import { classes } from "../app/classes";
import { Card } from "../ui";
import styles from "./AdminPage.module.css";

const c = classes(styles);

export function Advertising() {
  return (
    <Card
      as="section"
      pad="lg"
      id="advertising"
      className={c("admin-card")}
      aria-labelledby="advertising-title"
    >
      <h2 id="advertising-title">Advertising</h2>
      <p className={c("muted small")}>
        Manually checked {ADS_REVIEW.checked}. This snapshot does not refresh
        from Google Ads. Open the dashboards for current status and spend.
      </p>
      <div className={c("stats")}>
        <div className={c("ui-card tone-muted pad-sm stat")}>
          <strong>{ADS_REVIEW.campaign}</strong>
          <span className={c("stat-label")}>
            Google Ads {ADS_REVIEW.account}
          </span>
        </div>
        <div className={c("ui-card tone-muted pad-sm stat")}>
          <strong>{ADS_REVIEW.budget}</strong>
          <span className={c("stat-label")}>{ADS_REVIEW.dates}</span>
        </div>
        <div className={c("ui-card tone-muted pad-sm stat")}>
          <strong>{ADS_REVIEW.status}</strong>
          <span className={c("stat-label")}>{ADS_REVIEW.delivery}</span>
        </div>
      </div>
      <p>
        <strong>The campaign is enabled and not serving yet.</strong> The
        billing blocker cleared on the December 5 recheck. The ad is still under
        review. Once it is approved, this campaign can start spending. The $50
        total applies to this campaign only, not the whole account.
      </p>
      <ul className={c("admin-links")}>
        {ADS_LINKS.map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noreferrer">
              {link.label}
            </a>
          </li>
        ))}
      </ul>
      <h3>Issues to review</h3>
      <ul className={c("admin-list")}>
        {ADS_ISSUES.map((issue) => (
          <li key={issue.title}>
            <div className={c("issue-copy")}>
              <strong>{issue.title}</strong>
              <p className={c("small")}>{issue.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <details>
        <summary>Daily management routine</summary>
        <ol>
          <li>
            Check the correct Ads account and choose Today or a range including
            the launch date. “Last 30 days” can end yesterday.
          </li>
          <li>
            Review billing warnings, next automatic payment, ad approval and
            campaign status. Resolving billing can allow the enabled campaign to
            spend.
          </li>
          <li>
            Check campaign cost against the $50 total, dates, search terms and
            network/device breakdown. Do not accept recommendations that raise
            budget or expand traffic without reviewing them.
          </li>
          <li>
            If you need spending to stop, open Campaigns, use the status control
            beside Practice Lab Campaign, choose Pause, and confirm the Paused
            status in Google Ads. This Admin page cannot pause ads.
          </li>
          <li>
            Record dated cost, clicks, impressions, meaningful practice outcomes
            and changes in the runbook. Reconcile Google Ads cost with Billing
            activity; reporting can lag.
          </li>
        </ol>
      </details>
      <p className={c("muted small")}>
        One separate Performance Max draft remains unfinished. No live Google
        Ads controls or automatic monitoring are connected here.
      </p>
    </Card>
  );
}
