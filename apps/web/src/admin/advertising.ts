/** Manual audit only. Never present these values as live Google Ads API data. */
export const ADS_REVIEW = {
  checked: "December 5, 2026",
  account: "541-016-8637",
  campaign: "Practice Lab Campaign",
  budget: "$50 campaign total",
  dates: "December 5–30, 2026 (Google Ads account time zone: GMT)",
  status: "Enabled · Eligible (Learning)",
  delivery: "Billing blocker cleared on recheck · Ad pending review",
};
const ads = "https://ads.google.com/aw";
const account = "ocid=667684736";
export const ADS_LINKS = [
  { label: "Campaigns — status, budget and pause", url: `${ads}/campaigns?${account}` },
  { label: "Billing — balance and next payment", url: `${ads}/billing/summary?${account}&billingId=8731950399` },
  { label: "Billing settings", url: `${ads}/billing/settings?${account}&billingId=8731950399` },
  { label: "Ads — review and copy", url: `${ads}/ads?${account}` },
  { label: "Ad assets", url: `${ads}/unifiedassetreport/rsaassetdetails?${account}&entityId=833840797648&adGroupIdForEntity=201003830605&isPMax=false&adId=833840797648` },
  { label: "Management runbook", url: "https://github.com/bgoonz/MusicLab/blob/main/docs/features/google-ads.md" },
];
export const ADS_ISSUES = [
  { title: "Billing updated; backup assignment needs confirmation", detail: "After the owner updated payment methods, a fresh billing page no longer showed the account billing blocker. Summary lists a $10 manual payment on Dec 5, $0 balance and no upcoming payment. Settings still showed No backup payment method; adding a method does not confirm its backup assignment. Ad review is still pending." },
  { title: "Ad is under review", detail: "The enabled responsive search ad is Pending / Under review and cannot run yet. Ad strength is Poor; that score is a copy recommendation, not a disapproval." },
  { title: "Traffic extends beyond Google Search", detail: "Search partners and Display Network are checked, and AI Max is on. Review these before spending the small pilot budget; they differ from the earlier Search-only plan." },
  { title: "Bidding and measurement need review", detail: "Target ROAS is 200% and the account-default goal is Page views. Confirm the goal fires correctly and has meaningful values before relying on return-based bidding. A page view is not a completed practice or purchase." },
  { title: "Copy and destination need a final pass", detail: "Published copy differs from the draft and includes AI and faster-improvement claims. The ad table links to http://www.practicelabmusic.com/. Confirm the final HTTPS destination and redirects in Ads; review every asset combination for accuracy." },
  { title: "Payment profile scope remains unverified", detail: "This Ads balance does not establish the balance of linked Google Cloud accounts. Verify the payments profile and linked Cloud billing account before treating the card as isolated from other Google services." },
];
