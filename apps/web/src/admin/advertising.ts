/** Manual audit only. Never present these values as live Google Ads API data. */
export const ADS_REVIEW = {
  checked: "December 7, 2026",
  account: "541-016-8637",
  campaign: "Practice Lab Campaign",
  budget: "$50 campaign total",
  dates: "December 5–30, 2026 (Google Ads account time zone: GMT)",
  status: "Enabled · Search only · Maximize clicks, $1.25 max CPC",
  delivery:
    "Serving · 462 impressions, 4 clicks, $2.33 to Dec 7 · Ad edited Dec 7, no policy issues",
};
const ads = "https://ads.google.com/aw";
const account = "ocid=667684736";
export const ADS_LINKS = [
  {
    label: "Campaigns — status, budget and pause",
    url: `${ads}/campaigns?${account}`,
  },
  {
    label: "Billing — balance and next payment",
    url: `${ads}/billing/summary?${account}&billingId=8731950399`,
  },
  {
    label: "Billing settings",
    url: `${ads}/billing/settings?${account}&billingId=8731950399`,
  },
  { label: "Ads — review and copy", url: `${ads}/ads?${account}` },
  {
    label: "Ad assets",
    url: `${ads}/unifiedassetreport/rsaassetdetails?${account}&entityId=833840797648&adGroupIdForEntity=201003830605&isPMax=false&adId=833840797648`,
  },
  {
    label: "Management runbook",
    url: "https://github.com/bgoonz/MusicLab/blob/main/docs/features/google-ads.md",
  },
];
export const ADS_ISSUES = [
  {
    title: "Keywords reset to the drill on Dec 7",
    detail:
      'All four early clicks came from song-chord lookups on broad "chords". All 14 broad chord keywords are paused; phrase and exact drill keywords, "online metronome" and "metronome online" were added, plus negatives (lyrics, tabs, song, "chords for", "ultimate guitar"). "silent bar metronome" and "metronome that goes silent" are Not eligible for low search volume. Watch search terms for a few days.',
  },
  {
    title: "Ad now lands on the silent-bar drill",
    detail:
      "Final URL is https://practicelabmusic.com/practice/metronome-with-silent-bars, with silent-bar headlines and descriptions. Broad ear-training and music-lab keywords still run and land on the same page, which may not match what those searchers want.",
  },
  {
    title: "Conversions are new",
    detail:
      "practice_activated and purchase are imported from GA4 as primary conversions; the old About Us page-view action is secondary. Bidding stays Maximize clicks until conversions accumulate.",
  },
  {
    title: "Backup payment assignment unconfirmed",
    detail:
      "The billing blocker cleared on Dec 5. Settings showed No backup payment method; adding a method does not confirm its backup assignment.",
  },
  {
    title: "Payment profile scope remains unverified",
    detail:
      "This Ads balance does not establish the balance of linked Google Cloud accounts. Verify the payments profile and linked Cloud billing account before treating the card as isolated from other Google services.",
  },
];
