/** Manual audit only. Never present these values as live Google Ads API data. */
export const ADS_REVIEW = {
  checked: "December 7, 2026",
  account: "541-016-8637",
  campaign: "Practice Lab Campaign",
  budget: "$50 campaign total",
  dates: "December 5–30, 2026 (Google Ads account time zone: GMT)",
  status: "Enabled · Serving (283 impressions, 0 clicks, $0 by Dec 7)",
  delivery: "Google Search only · Maximize clicks, $1.25 max CPC · AI Max off",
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
  { title: "No clicks yet", detail: "283 impressions and 0 clicks by Dec 7 under the old settings. On Dec 7 the campaign moved to Google Search only (Search partners and Display off), Maximize clicks with a $1.25 max CPC, and AI Max off. Recheck clicks and cost after a few days on the new settings." },
  { title: "Conversions are practice and purchases", detail: "GA4 property 566350845 is linked (personalized advertising off, auto-tagging on). Primary conversions: practice_activated (once per session) and purchase (live Dec 7). The old About Us page-view action is secondary. begin_checkout and free_builds_used reach GA4 from Dec 7 and can be marked as key events there." },
  { title: "Ad strength is Poor", detail: "The responsive search ad is serving; Poor is a copy recommendation, not a disapproval. More distinct headlines and descriptions would raise it. Published copy includes AI and faster-improvement claims: review every combination for accuracy." },
  { title: "Destination is still http://www.", detail: "The ad links to http://www.practicelabmusic.com/. Point it at the HTTPS address, ideally a drill page such as /practice/metronome-with-silent-bars, where visitors already start." },
  { title: "Backup payment assignment needs confirmation", detail: "A fresh billing page on Dec 5 showed no billing blocker, a $10 manual payment and $0 balance. Settings still showed No backup payment method; adding a method does not confirm its backup assignment." },
  { title: "Payment profile scope remains unverified", detail: "This Ads balance does not establish the balance of linked Google Cloud accounts. Verify the payments profile and linked Cloud billing account before treating the card as isolated from other Google services." },
];
